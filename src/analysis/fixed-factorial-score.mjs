// Shared scoring core for fixed chronological research plans. Callers validate source and plan.
import {matchFactorial,FACTORIAL_POLICY} from './wave-factorial.mjs';
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null,ratio=(n,d)=>d?n/d:null;
export function scoreFixedFactorial({ticker,window,horizon,thresholdPct,alertThresholdPct,slots,rows,features}){
 const ix=new Map(rows.map((r,i)=>[r.date,i])),map=new Map(rows.map(r=>[r.date,r.close])),audit=[],points=[];
 for(const slot of slots){
  const i=ix.get(slot.anchor),anchor=rows[i],query=rows.slice(Math.max(0,i-window+1),i+1),future=slot.expectedOutcomeSessions.map(d=>map.get(d)??null);
  const status=anchor.close===null?'MISSING_ANCHOR':query.length<window||query.some(r=>r.close===null)?'MISSING_QUERY_SESSIONS':slot.pendingCalendarTail?'PENDING_CALENDAR_TAIL':future.some(v=>v===null)?'MISSING_OUTCOME_SESSIONS':null;
  if(status){audit.push({anchor:slot.anchor,status});continue;}
  const match=matchFactorial(features,{ticker,asOf:slot.anchor,window,horizon,thresholdPct});
  const counts=match.models?Object.fromEntries(Object.entries(match.models).map(([id,m])=>[id,m.matchCount])):null;
  if(match.status!=='RESEARCH_ONLY'){audit.push({anchor:slot.anchor,status:match.status,candidateCount:match.candidateCount,maxNonoverlapCandidates:match.maxNonoverlapCandidates,counts});continue;}
  const actual=future.map(v=>100*(v/anchor.close-1)),event=Number(actual.some(v=>v<=-thresholdPct));
  const scores=Object.entries(match.models).map(([id,m])=>({id,pathMAE:mean(actual.map((v,j)=>Math.abs(v-m.medianPath[j]))),terminalMAE:Math.abs(actual.at(-1)-m.medianPath.at(-1)),directionHit:Number(Math.sign(actual.at(-1))===Math.sign(m.medianPath.at(-1))),pointCoverage:mean(actual.map((v,j)=>Number(v>=m.p10Path[j]&&v<=m.p90Path[j]))),frequency:m.observedEventFrequency,brier:(m.observedEventFrequency-event)**2,alert:m.observedEventFrequency>=alertThresholdPct/100}));
  points.push({anchor:slot.anchor,outcomeEnd:slot.expectedOutcomeSessions.at(-1),event,flatPathMAE:mean(actual.map(Math.abs)),scores});
  audit.push({anchor:slot.anchor,status:'PAIRED',candidateCount:match.candidateCount,maxNonoverlapCandidates:match.maxNonoverlapCandidates,counts});
 }
 const events=points.filter(p=>p.event).length;
 const metrics=Object.keys(FACTORIAL_POLICY.models).map(id=>{
  const ss=points.map(p=>({...p.scores.find(s=>s.id===id),event:p.event})),tp=ss.filter(s=>s.alert&&s.event).length,fp=ss.filter(s=>s.alert&&!s.event).length;
  return {id,n:ss.length,pathMAE:mean(ss.map(s=>s.pathMAE)),terminalMAE:mean(ss.map(s=>s.terminalMAE)),directionAccuracy:mean(ss.map(s=>s.directionHit)),pointCoverage:mean(ss.map(s=>s.pointCoverage)),brier:mean(ss.map(s=>s.brier)),tp,fp,fn:events-tp,tn:ss.length-events-fp,recall:ratio(tp,events),precision:ratio(tp,tp+fp),falsePositiveRate:ratio(fp,ss.length-events)};
 });
 const delta=(a,b,k)=>a[k]===null||b[k]===null?null:b[k]-a[k];
 const contrasts=[['A','B'],['A','C'],['B','D'],['C','D']].map(([from,to])=>{const a=metrics.find(m=>m.id===from),b=metrics.find(m=>m.id===to);return {from,to,pathMAEDelta:delta(a,b,'pathMAE'),brierDelta:delta(a,b,'brier'),recallDelta:delta(a,b,'recall'),falsePositiveDelta:delta(a,b,'falsePositiveRate')}});

 return {planned:audit.length,paired:points.length,events,coverage:ratio(points.length,audit.length),flatPathMAE:mean(points.map(p=>p.flatPathMAE)),audit,points,metrics,contrasts};
}
