import {PUBLIC_SCALAR_HISTORY} from '../src/market/phase15-public-scalar-history.mjs';
// Personal study only. Compare the signal at each pattern endpoint without
// reading a later outcome or changing the set of analogues.
import {readFileSync} from 'node:fs';
import {publishedSnapshot} from './phase25-tracker-audit.mjs';
import {forecast,horizons} from '../src/analysis/phase25-market-forecast.mjs';
import {monthlyPairs} from './phase25-extended-consensus.mjs';
import {finraRows} from './phase25-finra-history.mjs';
import {nqDirections} from './phase25-nq-history.mjs';

const dir=process.argv[3];
const csv=name=>readFileSync(dir+'/'+name+'.csv','utf8');
const {indices,items}=await publishedSnapshot(process.argv[2],new Date(),new Map());
const readers=new Map();
for(const [id,source] of Object.entries({m2:'연준 H.6',pce_headline:'BEA PCEPI',pce_core:'BEA PCEPILFE',
 ppi_headline:'BLS WPUFD4',ppi_core:'BLS WPUFD49104 대안'})){
 const rows=csv(id+(id.startsWith('ppi')?'-245':'-244')).trimEnd().split(/\r?\n/).map(line=>line.split(','));
 readers.set(id,monthlyPairs(rows,source+' 보고 지수 · 수정 가능'));
}
readers.set('margin_debt',monthlyPairs(finraRows(dir),'FINRA 보고 잔고 · 공개 시차 추정'));
const weekly=JSON.parse(readFileSync(dir+'/tff252/weekly.json','utf8'));
const editions=['kyiv253','kyiv253b'].map(name=>JSON.parse(readFileSync(dir+'/tff252/'+name+'.json','utf8')));
const context={};
for(const [symbol,rows] of indices){
 const asOf=rows.at(-1).date;
 if(asOf!=='2026-12-29')throw Error('보관 기준일 확인');
 readers.set('nasdaq100_futures',nqDirections(csv('nq-247/market-data'),csv('nq-247/free-ai'),
  rows.map(r=>r.date),csv('nq-247/openbb')));
 const previous=new Map(rows.map((r,i)=>[r.date,rows[i-1]?.date]));
 for(const id of ['on_rrp','srf']){
  const series=PUBLIC_SCALAR_HISTORY[id];
  const reports=new Map(series.rows.filter(r=>!r.estimated&&r.date<asOf).map(r=>[r.date,r.value]));
  readers.set(id,day=>{
   const date=previous.get(day),previousDate=previous.get(date);
   if(!reports.has(date)||!reports.has(previousDate))return;
   return {previousDate,date,signs:[Math.sign(reports.get(date)-reports.get(previousDate))],
    source:series.source+' · '+series.basis+' · 보고 · 대안',url:series.url,notice:series.notice};
  });
 }
 const closes=new Map(rows.map(r=>[r.date,r.close]));
 const root=symbol==='NDX'?'NQ':'ES';
 const positions=weekly.map(({from,to,[root]:change},i)=>{
  if(!closes.has(from)||!closes.has(to)||from>=to||to>asOf||![1,0,-1].includes(change)||
     (i&&from!==weekly[i-1].to))throw Error('CFTC 관측기간 확인');
  return {from,to,change,index:Math.sign(closes.get(to)-closes.get(from))};
 });
 const reports=editions.map((edition,i)=>{
  const r=edition.positions_by_contract[root];
  const {asset_mgr_long:long,asset_mgr_short:short,asset_mgr_net:net,total_open_interest:oi}=r;
  if(edition.source_url!=='https://www.cftc.gov/files/dea/history/fut_fin_xls_2026.zip'||
     edition.generated_at.slice(0,10)!==['2026-06-27','2026-07-03'][i]||
     r.cftc_code!==(root==='ES'?'13874A':'209742')||r.status!=='ok'||r.report_date!=='2026-06-23 00:00:00'||
     ![long,short,oi].every(Number.isSafeInteger)||long<0||short<0||oi<=0||Math.max(long,short)>oi||
     long-short!==net)throw Error('CFTC 추가 관측 확인');
  return {long,short,net,oi};
 });
 if(JSON.stringify(reports[0])!==JSON.stringify(reports[1]))throw Error('CFTC 판본 불일치');
 const date='2026-06-23',firstSession=rows.find(r=>r.date>'2026-06-27')?.date;
 if(!closes.has(date)||firstSession!=='2026-06-29')throw Error('지수 거래일 연결 확인');
 const june={date,firstSession,netPct:Number((reports[0].net*100/reports[0].oi).toFixed(2))};
 context[symbol]={asOf,root,positions,june,periods:{}};
 for(const h of horizons){
  const {actual,cases}=forecast(rows,'risk',items,true,h);
  const period=context[symbol].periods[h]={cases:cases.length,from:actual[0].date,signals:{}};
  if(cases.some(c=>c.outcomeEnd>=period.from))throw Error('사례 중복');
  for(const [id,read] of readers){
   const current=read(asOf);
   if(!current)continue;
   const past=cases.map(c=>read(c.end)).filter(Boolean);
   const sign=current.signs[0];
   period.signals[id]={source:current.source,url:current.url,notice:current.notice,previous:current.previousDate,date:current.date,sign,
    linked:past.length,matched:past.filter(p=>p.signs[0]===sign).length};
  }
 }
}
console.log('// Offline reference counts only. Never use to weight forecasts.\nexport const riskContext='+JSON.stringify(context,null,1)+';');
