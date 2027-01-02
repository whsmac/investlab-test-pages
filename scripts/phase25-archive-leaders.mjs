import {directionCounts,countDirections} from '../src/phase25/pair-direction.mjs';
import {commonSample} from './phase25-common-sample.mjs';
import {interimLow} from '../src/phase25/interim-loss.mjs';
import {recoveryPath,leaderDip,dipCounts,countDip} from '../src/phase25/leader-dip.mjs';
import {forecast,horizons} from '../src/analysis/phase25-market-forecast.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {downside} from '../src/phase25/downside.mjs';
import {priorRanking} from './phase25-leader-replay.mjs';

const span=5280;
const ids=['risk','path','trend','wave','consensus'];
const avg=(rows,k)=>rows.length?Number((rows.reduce((s,r)=>s+r[k],0)/rows.length).toFixed(3)):null;
function describe(rows){
 const falls=rows.filter(r=>r.actual<r.base);
 const {hit,worst}=downside(rows);
 return {n:rows.length,hits:rows.filter(r=>r.correct).length,up:rows.filter(r=>r.actual>r.base).length,
  error:avg(rows,'error'),hold:avg(rows,'holdError'),falls:falls.length,hit,worst,
  fallError:avg(falls,'error'),fallHold:avg(falls,'holdError')};
}

// Each call receives only the history ending at the origin. The realized
// endpoint is joined after the selection, including in the warm-up period.
export function archiveLeaders(full,symbol,consensus){
 const start=full.length-1-span;
 if(start<=720||full.some((r,i)=>!(r.close>0)||!Number.isFinite(r.close)||i&&r.date<=full[i-1].date))throw Error('장기 종가 확인');
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 const periods=horizons.map(h=>{
  const series=ids.map(id=>({id,horizon:h,samples:[]}));
  const recovery={n:0,relapse:0,sessions:[]};
  const dips=dipCounts(),fallUsage={},fallCases=[];
  const pair={directions:directionCounts(),skipped:0,shared:{},firstOnly:{},secondOnly:{}};
  const selected=[],usage={},wins={},allInputs={};
  let held=0,ties=0;
  for(let i=start-720;i+h<full.length;i+=h){
   const history=full.slice(0,i+1),{date:asOf,close:base}=full[i];
   const v3=consensus(history,h);
   if(v3.inputs.some(v=>v.date>asOf||v.published>asOf||v.previousDate>=v.date))throw Error('시점 확인 '+asOf);
   for(const row of series){
    if(row.id==='consensus'){
     row.predicted=v3.predicted;
     row.inputs=[...new Set([index,...v3.inputs.map(v=>v.id)])];
    }else{
     const f=forecast(history,row.id,new Map(),true,h);
     if(f.cases.some(c=>c.outcomeEnd>=f.actual[0].date||c.futurePathPct.length!==h))throw Error('비교 구간 확인');
     row.predicted=f.estimates.length===h?f.estimates.at(-1).close:null;
     row.inputs=[index];
    }
    row.ready=row.predicted!=null;
    if(row.ready&&(!Number.isFinite(row.predicted)||row.predicted<=0))throw Error('전망값 확인');
   }
   const ranked=i<start?[]:priorRanking(series,h,full[i-720].date,asOf);
   const leaders=ranked.filter(v=>v.points===ranked[0].points);
   if(i>=start){
    if(!leaders.length)held++;
    if(leaders.length>1)ties++;
   }
   const {date,close:actual}=full[i+h];
   if(i>=start){
    if(leaders.length!==1||!ranked[1]||ranked[1].points===ranked[2]?.points)pair.skipped++;
    else{
     const [a,b]=ranked.slice(0,2).map(v=>series.find(r=>r.id===v.id));
     countDirections(pair.directions,base,a.predicted,b.predicted,actual);
     for(const id of new Set([...a.inputs,...b.inputs])){
      const group=!a.inputs.includes(id)?pair.secondOnly:!b.inputs.includes(id)?pair.firstOnly:pair.shared;
      group[id]=(group[id]??0)+1;
     }
    }
   }
   for(const {id,ready,predicted,samples,inputs} of series){
    if(!ready)continue;
    const s={asOf,date,base,predicted,actual,correct:Math.sign(predicted-base)===Math.sign(actual-base),
     error:100*Math.abs(predicted-actual)/actual,holdError:100*Math.abs(base-actual)/actual};
    if(id==='consensus')s.direct=inputs;
    samples.push(s);
    if(i<start)continue;
    if(id==='consensus')for(const k of inputs)allInputs[k]=(allInputs[k]??0)+1;
    if(leaders.length!==1||leaders[0].id!==id)continue;
    const low=interimLow(base,full.slice(i+1,i+h));
    const event=leaderDip(base,predicted,low,actual);
    countDip(dips,event);
    if(event?.breach){
     const path=recoveryPath(base,full.slice(i+1,i+h));
     if(path.recovered){
      recovery.n++;
      recovery.relapse+=Number(event.down);
      recovery.sessions.push(path.sessions);
     }
    }
    if(actual<base){
     for(const k of inputs)fallUsage[k]=(fallUsage[k]??0)+1;
     if(h===240)fallCases.push({asOf,date,id,inputs,v3Inputs:series.find(row=>row.id==='consensus').ready?series.find(row=>row.id==='consensus').inputs:[],
      change:Number((100*(actual/base-1)).toFixed(2)),lowDate:low.date,loss:Number(low.loss.toFixed(2))});
    }
    selected.push(s);
    wins[id]=(wins[id]??0)+1;
    for(const k of inputs)usage[k]=(usage[k]??0)+1;
   }
  }
  if(selected.length+held+ties!==span/h||Object.keys(allInputs).some(k=>!trackerDefinitions.some(d=>d.id===k)))throw Error('표본·지표 확인');
  // Restrict both input counts and comparisons to the same completed origins.
  const evaluation=series.map(r=>({...r,samples:r.samples.filter(s=>s.asOf>=full[start].date)}));
  const v3=evaluation.find(r=>r.id==='consensus').samples;
  const comparable=v3.filter(s=>evaluation.every(r=>r.samples.some(p=>p.asOf===s.asOf)));
  const common=commonSample(evaluation,ids,h);
  if(!common.n||common.n!==comparable.length)throw Error('공통 평가일 확인');
  common.up=comparable.filter(s=>s.actual>s.base).length;
  common.falls=comparable.filter(s=>s.actual<s.base).length;
  common.usage={};
  for(const s of comparable)for(const id of s.direct)common.usage[id]=(common.usage[id]??0)+1;
  const declines=commonSample(evaluation.map(r=>({...r,samples:r.samples.filter(s=>s.actual<s.base)})),ids,h);
  for(const row of common.scores)row.fallHits=declines.scores?.find(r=>r.id===row.id)?.hits??0;
  common.scores.sort((a,b)=>a.error-b.error||b.hits-a.hits);
  const sorted=recovery.sessions.sort((a,b)=>a-b);
  recovery.median=sorted.length?(sorted[Math.floor(sorted.length/2)]+sorted[Math.floor((sorted.length-1)/2)])/2:null;
  delete recovery.sessions;
  return {h,pair,common,held,ties,wins,usage,dips,recovery,fallUsage,fallCases,...describe(selected),consensus:{...describe(v3),usage:allInputs}};
 });
 return {from:full[start].date,asOf:full.at(-1).date,periods};
}
