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
const context={};
for(const [symbol,rows] of indices){
 const asOf=rows.at(-1).date;
 if(asOf!=='2026-12-29')throw Error('보관 기준일 확인');
 readers.set('nasdaq100_futures',nqDirections(csv('nq-247/market-data'),csv('nq-247/free-ai'),
  rows.map(r=>r.date),csv('nq-247/openbb')));
 context[symbol]={asOf,periods:{}};
 for(const h of horizons){
  const {actual,cases}=forecast(rows,'risk',items,true,h);
  const period=context[symbol].periods[h]={cases:cases.length,from:actual[0].date,signals:{}};
  if(cases.some(c=>c.outcomeEnd>=period.from))throw Error('사례 중복');
  for(const [id,read] of readers){
   const current=read(asOf);
   if(!current)continue;
   const past=cases.map(c=>read(c.end)).filter(Boolean);
   const sign=current.signs[0];
   period.signals[id]={source:current.source,previous:current.previousDate,date:current.date,sign,
    linked:past.length,matched:past.filter(p=>p.signs[0]===sign).length};
  }
 }
}
console.log('// Offline reference counts only. Never use to weight forecasts.\nexport const riskContext='+JSON.stringify(context,null,1)+';');
