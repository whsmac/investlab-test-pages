import {releases} from './release-calendar.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Owner-only descriptive comparison. No eligibility override, raw prices, account keys or inferred
// release dates. In particular a collection timestamp is not a release date.
function coordinates(row,monthly){
 if(!row||!validDay(row.date))return null;
 const published=row.sourcePublishedOn??row.releaseDate??row.publishedAt?.slice(0,10);
 const collected=row.collectedAt?.slice(0,10);
 return {period:monthly?row.date.slice(0,7):row.date,
  published:validDay(published)?published:null,
  collectedUtc:validDay(collected)?collected:null,
  retrieved:validDay(row.retrievedOn)?row.retrievedOn:null};
}
// Only show the direction between consecutive stored readings. Never pass
// this summary to a forecast, assumption picker or issue record.
function storedChange(id,item,a,b){
 if(!a||!b||b.breakBefore||item.archiveCoverage?.complete===false||
    id==='nasdaq100_forward_pe'||a.source!==b.source)return null;
 const direction=(x,y)=>!Number.isFinite(x)||!Number.isFinite(y)?null:y>x?'상승':y<x?'하락':'보합';
 if(id!=='fed_target_range')return direction(a.value,b.value);
 const low=direction(a.value?.lower,b.value?.lower),high=direction(a.value?.upper,b.value?.upper);
 return low&&high?'하한 '+low+' / 상한 '+high:null;
}

// Owner-only descriptive view. Never return raw numbers, feed the
// direction into the forecast or turn a missing month into a prior period.
export function storedTrend(id,item){
 const monthly=/^(cpi|ppi|pce)_(headline|core)$/.test(id)||id==='m2';
 const weekly=['fed_assets','fed_treasuries'].includes(id);
 if(!monthly&&!weekly&&!['on_rrp','srf','sofr','us2y','btc'].includes(id))return null;
 const step=monthly?3:weekly?4:20;
 const rows=item?.rows?.slice(-step-1);
 if(rows?.length!==step+1||rows.some(r=>!validDay(r.date)||!r.source||!Number.isFinite(r.value)))return null;
 const month=d=>12*Number(d.slice(0,4))+Number(d.slice(5,7));
 const changes=[];
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i],gap=(Date.parse(b.date)-Date.parse(a.date))/86400000;
  const move=storedChange(id,item,a,b);
  if(!move||gap<=0||(monthly?month(b.date)-month(a.date)!==1:
     weekly?gap!==7:id==='btc'?gap!==1:gap>4))return null;
  changes.push(move);
 }
 if(id==='m2'&&rows[0].date<'2026-07-01')return null;
 const first=rows[0],last=rows.at(-1);
 const period=d=>monthly?d.slice(0,7):d;
 return {from:period(first.date),through:period(last.date),direction:storedChange(id,item,first,last),
  unit:monthly?'개월':weekly?'주':'관측일',step,
  up:changes.filter(v=>v==='상승').length,down:changes.filter(v=>v==='하락').length,
  flat:changes.filter(v=>v==='보합').length};
}

export function reviewHeld(session,archive,coverage=[]){
 if(!archive?.items)return [];
 // Fixed private files may have expired while fresh public history is
 // available. Describe omissions without claiming a private forecast exists.
 const groups=session.length?session:coverage;
 if(!session.length&&(coverage.length!==2||!coverage.every(r=>['v20','v21','v22','v24','v25','v26'].includes(r.version)&&r.version===coverage[0].version&&r.used>0&&
    r.date===coverage[0].date&&!r.entries.some(e=>e.role==='전망 보류'))))return [];
 const omitted=e=>session.length?e.usage==='양쪽 보류':e.role!=='모델 입력'&&archive.items.has(e.id);
 const common=groups[0].entries.filter(e=>omitted(e)&&groups.every(group=>
  group.entries.some(v=>v.id===e.id&&omitted(v))));
 return common.map(({id,label,classification,source})=>{
  const item=archive.items.get(id),rows=item?.rows??[],monthly=item?.datePrecision==='month';
  const older=rows.at(-2),recent=rows.at(-1);
  const previous=coordinates(older,monthly),latest=coordinates(recent,monthly);
  const issues=[];
  if(!latest)issues.push('관측 없음');
  else{
   if(!previous)issues.push('직전 관측 없음');
   if(previous&&previous.period>=latest.period)issues.push('관측 순서 확인');
   if(recent.breakBefore)issues.push('이력 단절');
   if(!latest.published)issues.push('발표일 미확인');
   else if(latest.published.slice(0,latest.period.length)<latest.period)issues.push('발표일과 관측기간 확인');
   if(!latest.collectedUtc)issues.push('수집 시각 미확인');
  }
  if(item?.alternativeDefinition)issues.push('대안 정의');
  if(item?.archiveCoverage?.complete===false)issues.push('부분 복원');
  if(item?.private||item?.modelEligible===false)issues.push('조회 전용');
  const movement=previous&&latest&&previous.period<latest.period?storedChange(id,item,older,recent):null;
  return {id,label,source,classification,movement,trend:storedTrend(id,item),count:rows.length,previous,latest,issues,release:releaseReference(id,source,latest)};
 });
}

export function releaseReference(id,source,latest){
 const ref=releases.find(([ids,period,,provider])=>ids.includes(id)&&period===latest?.period&&source===provider);
 if(!ref)return null;
 const [,,date,,url]=ref;
 const state=!latest.published?'저장판 발표일 미확인':latest.published===date?'발표일 일치':'발표일 불일치';
 return {date,url,state,kind:id==='fed_target_range'?'정책 발표 (기준은 효력일)':'공식 발표'};
}
