import {minimumCases} from '../src/analysis/phase25-market-forecast.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

// Count input use, never outcomes. Consecutive forecast windows overlap.
export function dailyInputs(full,symbol,h,replay,observed){
 if(full.length<240)throw Error('최근 240거래일 확인');
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 const usage=Object.fromEntries(trackerDefinitions.map(d=>[d.id,{n:0,short:0}]));
 let ready=0,caseShort=0,inputShort=0;
 for(let i=full.length-240;i<full.length;i++){
  const date=full[i].date;
  const result=replay(full.slice(0,i+1),h);
  observed?.(date,result);
  if(result.predicted==null){
   if(result.cases<minimumCases[h])caseShort++;
   else inputShort++;
   continue;
  }
  ready++;
  const ids=new Set([index]);
  for(const v of result.inputs){
   if(!usage[v.id]||v.date>date||v.published>date||v.previousDate>=v.date||v.comparable<result.minimum)throw Error('시점·비교 수 확인 '+v.id);
   ids.add(v.id);
  }
  for(const id of ids){
   const row=usage[id];
   row.n++;
   row.first??=date;
   row.last=date;
  }
  for(const v of result.held)if(v.date&&!ids.has(v.id)&&usage[v.id]){
   const row=usage[v.id];
   row.short++;
   const gap=result.minimum-v.comparable;
   if(gap>0&&(!row.nearest||gap<=row.nearest.minimum-row.nearest.comparable))
    row.nearest={date,comparable:v.comparable,minimum:result.minimum};
  }
 }
 return {h,caseShort,inputShort,from:full.at(-240).date,through:full.at(-1).date,ready,usage};
}
