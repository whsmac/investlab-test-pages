import {validDay} from '../market/phase15-model.mjs';

// Metadata only. No eligibility override, raw prices, account keys or inferred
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
  return {id,label,source,classification,count:rows.length,previous,latest,issues};
 });
}
