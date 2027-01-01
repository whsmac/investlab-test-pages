// A known late publication on one side must not mask a missing date on
// the other. Review primary reference observations, including singletons.
import {observationTiming} from './case-reports.mjs';

export function pendingTiming(id,r,end){
 if(r.direct||r.reason)return [];
 const pending=[];
 for(const side of ['from','to']){
  const timing=observationTiming(id,r,end,side);
  if(timing?.key==='unknown'||timing?.key==='same')pending.push({side,timing});
 }
 return pending;
}

export function addTimingReview(index,symbol,asOf,end,{id,label},r){
 for(const {side,timing} of pendingTiming(id,r,end)){
  const v=r[side+'Value'];
  const fields=[asOf,id,label,r[side],typeof v==='number'?v:v.lower+'~'+v.upper,
   r.unit,r.kind,r.source,r[side+'Url'],r.upperUrl,r[side+'Edition'],r[side+'Vintage'],r[side+'First']];
  const key=JSON.stringify(fields);
  if(!index.has(key))index.set(key,{fields,uses:new Set()});
  const role=r.status==='참고 단일값'?'단일값':side==='from'?'A':'B';
  index.get(key).uses.add(symbol+' '+end+' '+role+' · '+timing.label);
 }
}

export function timingReviewRows(index){
 return [['전망 기준일','지표 ID','지표','관측 기준','값','단위','보고·추정','출처','원문','상한 원문',
  '발표·보도일','인용판','확인된 최초 발표일','참조 횟수','지수·사례 종료일·관측 위치·공개 시점(모델 제외)'],
  ...[...index.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,r])=>[
   ...r.fields,r.uses.size,[...r.uses].sort().join(' | ')])];
}
