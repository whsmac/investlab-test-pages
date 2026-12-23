import {eventRiskStudy,readEventRiskPacket} from './phase2-event-risk-study.mjs';
import {reviewRiskComponents} from './phase2-risk-component-review.mjs';

const format='INVESTLAB_EVENT_RISK_LOCAL_V2';
export function readStudyInput(input,consent){
 if(input?.format!==format){
  readEventRiskPacket(input,{consent});
  return {risk:input};
 }
 if(!consent||Object.keys(input).sort().join()!=='format,reviews,risk'||
    !Array.isArray(input.reviews)||!input.reviews.length||input.reviews.length>6)
  throw Error('위험지표 원본과 기준시점별 구성점수 1~6건 필요');
 readEventRiskPacket(input.risk,{consent});
 return input;
}

export function studyWithScores(input,options){
 const {risk,reviews}=readStudyInput(input,options.consent);
 const study=eventRiskStudy(risk,options);
 if(!reviews)return study;
 const selected=new Map();
 for(const entry of reviews){
  const snapshot=study.snapshots.find(s=>s.asOf===entry?.asOf);
  if(!snapshot||selected.has(snapshot.label))throw Error('사건 기준시점 불일치 또는 중복');
  const review=reviewRiskComponents(entry,{snapshot,ticker:options.ticker,now:options.asOf});
  selected.set(snapshot.label,review);
 }
 const columns=study.checkpointScope.map(({label,asOf,inScope})=>{
  const review=selected.get(label);
  const reason=!inScope?'범위 밖':!review?'기록 없음':
   Date.parse(review.recordedAt)>Date.parse(asOf)?'사후 기록':null;
  return {label,asOf,reason,method:reason?null:review.method,rising:0,comparable:0};
 });
 const rows=study.domains.map(({id,label})=>{
  const cells=[];
  for(const [i,col] of columns.entries()){
   const domain=col.reason?null:selected.get(col.label).domains.find(d=>d.id===id);
   const score=domain?.researchScore??null;
   const prior=cells.at(-1);
   const cell={score,domain,reason:col.reason??domain.reason,change:null,span:0,rate:null};
   if(score!==null&&prior?.score!=null&&col.method===columns[i-1].method){
    const days=(Date.parse(col.asOf)-Date.parse(columns[i-1].asOf))/86400000;
    const delta=score-prior.score;
    cell.change=Math.abs(delta)<1e-9?0:delta;
    cell.rate=cell.change/days;
    col.comparable++;
    if(cell.change>0){
     cell.span=prior.span+days;
     col.rising++;
    }
   }
   cells.push(cell);
  }
  return {id,label,cells};
 });
 return {...study,heatmap:{columns,rows}};
}
