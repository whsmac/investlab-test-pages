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
  return {id,label,source,classification,count:rows.length,previous,latest,issues,release:releaseReference(id,source,latest)};
 });
}

// Calendar checks in the 1.5 development record, 2026-12-28/29. These
// identify releases, not the vintage of a stored or subsequently revised row.
const releases=[
 [['cpi_headline','cpi_core'],'2026-11','2026-12-10','U.S. Bureau of Labor Statistics','https://www.bls.gov/news.release/cpi.htm'],
 [['ppi_headline','ppi_core'],'2026-11','2026-12-15','U.S. Bureau of Labor Statistics','https://www.bls.gov/news.release/ppi.htm'],
 [['pce_headline','pce_core'],'2026-11','2026-12-23','U.S. Bureau of Economic Analysis','https://bea.gov/news/2026/personal-income-and-outlays-november-2026'],
 [['sofr'],'2026-12-24','2026-12-28','Federal Reserve Bank of New York','https://www.newyorkfed.org/markets/reference-rates/sofr/'],
 [['fed_target_range'],'2026-12-10','2026-12-09','Federal Reserve Board','https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm'],
 [['fed_assets','fed_treasuries'],'2026-12-23','2026-12-28','Federal Reserve Board','https://www.federalreserve.gov/releases/h41/20261228/'],
 [['m2'],'2026-11','2026-12-22','Federal Reserve Board H.6','https://www.federalreserve.gov/releases/h6/20261222/']
];
export function releaseReference(id,source,latest){
 const ref=releases.find(([ids,period,,provider])=>ids.includes(id)&&period===latest?.period&&source===provider);
 if(!ref)return null;
 const [,,date,,url]=ref;
 const state=!latest.published?'저장판 발표일 미확인':latest.published===date?'발표일 일치':'발표일 불일치';
 return {date,url,state,kind:id==='fed_target_range'?'정책 발표 (기준은 효력일)':'공식 발표'};
}
