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

export function reviewHeld(session,archive){
 if(!session.length||!archive?.items)return [];
 const common=session[0].entries.filter(e=>e.usage==='양쪽 보류'&&session.every(group=>
  group.entries.some(v=>v.id===e.id&&v.usage==='양쪽 보류')));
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
  return {id,label,source,classification,movement,count:rows.length,previous,latest,issues,release:releaseReference(id,source,latest)};
 });
}

export function releaseReference(id,source,latest){
 const ref=releases.find(([ids,period,,provider])=>ids.includes(id)&&period===latest?.period&&source===provider);
 if(!ref)return null;
 const [,,date,,url]=ref;
 const state=!latest.published?'저장판 발표일 미확인':latest.published===date?'발표일 일치':'발표일 불일치';
 return {date,url,state,kind:id==='fed_target_range'?'정책 발표 (기준은 효력일)':'공식 발표'};
}
