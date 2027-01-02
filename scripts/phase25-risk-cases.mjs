// Personal offline replay. Keep daily quotes outside the public tree.
import {flowPairs} from './phase25-flow-pairs.mjs';
import {readFileSync} from 'node:fs';
import {publishedSnapshot} from './phase25-tracker-audit.mjs';
import {forecast,horizons} from '../src/analysis/phase25-market-forecast.mjs';
import {PUBLIC_HOSTED_RISK} from '../src/market/phase15-public-scalar-history.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
import {VIX_B185_SOURCE_AUDIT as audit} from '../src/market/phase15-vix-policy.mjs';

const {indices,items}=await publishedSnapshot(process.argv[2],new Date(),new Map());
function replay(key,file){
 const quotes=new Map();
 let previous='';
 for(const line of readFileSync(process.argv[3]+'/'+file,'utf8').trim().split(/\r?\n/)){
  const [date,value,...extra]=line.split(',');
  if(extra.length||!validDay(date)||date<=previous||!Number.isFinite(+value)||+value<=0)throw Error('위험지표 원값·정렬 확인 '+date);
  quotes.set(date,+value);
  previous=date;
 }
 const {date:asOf,value,prior}=PUBLIC_HOSTED_RISK[key];
 const dates=[...quotes.keys()];
 if((key==='vix'&&(dates[0]!==audit.first||dates.filter(d=>d<=audit.commonThrough).length!==audit.matchingCloses))||
  quotes.get(asOf)!==value||quotes.get('2026-12-28')!==prior)throw Error('1.5 위험지표 표본·종가 확인');
 return compare(quotes,asOf);
}
function compare(quotes,asOf){
 const dates=[...quotes.keys()],previous=dates.at(-1);
 const results={};
 for(const [symbol,rows] of indices){
  if(rows.at(-1).date!==asOf)throw Error('기준일 변경 시 저장값 재대조 필요');
  const sessions=new Map(rows.map((r,i)=>[r.date,i]));
  // Use the completed session preceding each endpoint, never a later close.
  function direction(start,end){
   const a=rows[sessions.get(start)-1]?.date,b=rows[sessions.get(end)-1]?.date;
   if(!quotes.has(a)||!quotes.has(b)||a>=b||end>asOf)return null;
   return Math.sign(quotes.get(b)-quotes.get(a));
  }
  results[symbol]={linked:rows.filter(r=>quotes.has(r.date)).length,total:rows.length,periods:{}};
  for(const h of horizons){
   const {actual,cases}=forecast(rows,'risk',items,true,h);
   const query=direction(actual[0].date,asOf);
   if(query===null)throw Error('비교 구간 위험지표 누락');
   let matched=0,linked=0;
   for(const c of cases){
    if(c.outcomeEnd>=actual[0].date)throw Error('비교 구간 중복');
    const sign=direction(c.start,c.end);
    if(sign===null)continue;
    linked++;
    if(sign===query)matched++;
   }
   results[symbol].periods[h]={cases:cases.length,linked,matched};
  }
 }
 return {asOf,from:dates[0],through:previous,count:dates.length,excluded:dates.filter(d=>d>asOf).length,results};
}
const riskCases={vix:replay('vix','vix-daily-reported.csv'),hy_spread:replay('hy_spread','hy-joined-reported.csv')};
const read=name=>readFileSync(process.argv[3]+'/'+name,'utf8');
const day=PUBLIC_HOSTED_RISK.vix.date;
const {quotes,conflicts}=flowPairs(read('btc-farside-mirror.csv'),read('btc-bitbo-mirror.csv'),day);
if(conflicts.join()!=='2026-12-29'||quotes.size!==743)throw Error('ETF 재게시 자료 판본 확인');
for(const line of read('btc-etf-dec-reported.csv').trim().split(/\r?\n/)){
 const [date,value]=line.split(',');
 if(quotes.get(date)!==Number(value))throw Error('ETF 기존 보고값 차이 '+date);
}
riskCases.btc_etf={...compare(quotes,day),conflicts};
console.log('// Personal offline comparison. No prices or weights.\nexport const riskCases='+JSON.stringify(riskCases,null,1)+';');
