import {modelRoles} from '../src/phase25/model-roles.mjs';
import {forecast} from '../src/analysis/phase25-market-forecast.mjs';
import {weightedRise} from '../src/phase25/case-balance.mjs';

export function weightAudit(rows,symbol,h,items,replay){
 const result={n:0,rises:0,riseFalls:0,alerts:0,falls:0,losses:0,hits:0,usage:{},reference:{},alertUsage:{}};
 let error=0,hold=0;
 for(let i=rows.length-721;i+h<rows.length;i+=h){
  const history=rows.slice(0,i+1),{date,close:base}=rows[i];
  const data=replay?new Map():new Map([...items].map(([k,v])=>[k,{...v,rows:(v.rows??[]).filter(r=>r.date<=date)}]));
  const f=forecast(history,'consensus',data,true,h);
  const a=replay?.(history,h);
  if(replay?a.predicted==null:f.estimates.length!==h)continue;
  const inputs=replay?a.inputs:f.coverage.used;
  if(inputs.some(v=>v.date>date||v.published>date||v.previousDate>=v.date)||f.cases.some(c=>c.outcomeEnd>=f.actual[0].date))throw Error('입력 시점 확인');
  const ids=new Set([symbol==='NDX'?'nasdaq100':'sp500',...inputs.map(v=>v.id)]);
  const refs=replay?a.held.filter(v=>v.date):modelRoles(symbol,'consensus',f).filter(v=>v.role==='참고');
  for(const id of ids)result.usage[id]=(result.usage[id]??0)+1;
  for(const {id} of refs)if(!ids.has(id))result.reference[id]=(result.reference[id]??0)+1;
  const predicted=replay?a.predicted:f.estimates.at(-1).close;
  const down=f.cases.filter(c=>c.futurePathPct[h-1]<0).length;
  const weight=replay?Math.round(a.downWeight*10000):f.downsideWeight;
  if(!Number.isInteger(weight)||weight<0||weight>10000)throw Error('하락 비중 확인');
  result.n++;
  if(predicted>base){
   result.rises++;
   result.riseFalls+=Number(rows[i+h].close<base);
  }
  if(!weightedRise(base,predicted,down,f.cases.length,weight))continue;
  const actual=rows[i+h].close;
  result.alerts++;
  for(const id of ids)result.alertUsage[id]=(result.alertUsage[id]??0)+1;
  result.falls+=Number(actual<base);
  result.hits+=Number(actual>base);
  result.losses+=Number(Math.abs(predicted-actual)>Math.abs(base-actual));
  error+=100*Math.abs(predicted/actual-1);
  hold+=100*Math.abs(base/actual-1);
 }
 if(result.alerts)Object.assign(result,{error:+(error/result.alerts).toFixed(4),hold:+(hold/result.alerts).toFixed(4)});
 return result;
}
