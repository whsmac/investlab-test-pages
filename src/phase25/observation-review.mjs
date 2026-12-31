import {alternativeEditions} from './alternative-editions.mjs';
import {endpointReview,rateEditions,treasuryCrosscheck} from './rate-editions.mjs';
import {inflationEditions} from './inflation-editions.mjs';
import {reportedObservation,isBoardBalance,matchesWeeklyAverage,announcedPolicy,creditEditionSummary,consecutiveEdition,boardEdition,pendingReason,timestampDay,publicationDay,closeBoundaryDay,collectionDayKst} from './observation-status.mjs';
import {fundingReview,purchasingPower} from './funding-review.mjs';
import {inflationBreadth} from './inflation-breadth.mjs';
import {policyStress,closingIntervals,heldAlignments,policyAlignment,valuationDates} from './held-alignment.mjs';
import {inflationRates} from '../market/phase15-analytics.mjs';
import {releases} from './release-calendar.mjs';
import {validDay} from '../market/phase15-model.mjs';

export function collectionLabel(last){
 if(!last?.collectedUtc)return '';
 return last.retrieved?'수집 '+last.retrieved+' KST':'수집 '+last.collectedUtc+' UTC';
}

// Owner-only descriptive comparison. No eligibility override, raw prices, account keys or inferred
// release dates. In particular a collection timestamp is not a release date.
function coordinates(row,monthly){
 if(!row||!validDay(row.date))return null;
 const published=publicationDay(row);
 const collected=timestampDay(row.collectedAt);
 return {period:monthly?row.date.slice(0,7):row.date,
  published:validDay(published)?published:null,
  collectedUtc:validDay(collected)?collected:null,
  retrieved:row.retrievedOn==null?collectionDayKst(row.collectedAt):validDay(row.retrievedOn)?row.retrievedOn:null};
}
// Only show the direction between consecutive stored readings. Never pass
// this summary to a forecast, assumption picker or issue record.
function storedChange(id,item,a,b){
 if(!a||!b||pendingReason(a)||pendingReason(b)||b.breakBefore||(a.estimated??item.estimated)!==(b.estimated??item.estimated)||item.archiveCoverage?.complete===false||
    id==='nasdaq100_forward_pe'||a.source!==b.source)return null;
 if(isBoardBalance(id)&&(matchesWeeklyAverage(id,a)||matchesWeeklyAverage(id,b)))return null;
 const direction=(x,y)=>!Number.isFinite(x)||!Number.isFinite(y)?null:y>x?'상승':y<x?'하락':'보합';
 if(id!=='fed_target_range')return direction(a.value,b.value);
 const low=direction(a.value?.lower,b.value?.lower),high=direction(a.value?.upper,b.value?.upper);
 return low&&high?'하한 '+low+' / 상한 '+high:null;
}

// Owner-only descriptive view. Never return raw numbers, feed the
// direction into the forecast or turn a missing month into a prior period.
export function storedTrend(id,item,alternative=alternativeEditions(item)){
 const monthly=/^(cpi|ppi|pce)_(headline|core)$/.test(id)||id==='m2'||alternative?.cadence==='월간';
 const quarterly=alternative?.cadence==='분기';
 const weekly=isBoardBalance(id);
 if(!monthly&&!quarterly&&!weekly&&!['on_rrp','srf','sofr','us2y','btc'].includes(id))return null;
 const step=monthly?3:weekly||quarterly?4:20;
 const rows=item?.rows?.slice(-step-1);
 if(rows?.length!==step+1||rows.some(r=>!validDay(r.date)||!r.source||!Number.isFinite(r.value)))return null;
 // Do not combine revised tables, backdate a release, or treat weekly
 // averages as Wednesday balances. This window is descriptive only.
 if(alternative&&(!alternative.latestRelease||rows.some(r=>publicationDay(r)!==alternative.latestRelease)))return null;
 if(weekly&&rows.some(r=>new Date(r.date).getUTCDay()!==3||r.source!=='Federal Reserve Board'||
    (r.unit??item.unit)!=='USD 백만'||(r.estimated??item.estimated)!==false||r.alternativeDefinition||item.alternativeDefinition))return null;
 const cadence=monthly?'월간':quarterly?'분기':weekly?'주간':'일간';
 const changes=[];
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i],gap=(Date.parse(b.date)-Date.parse(a.date))/86400000;
  const move=storedChange(id,item,a,b);
  if(!move||gap<=0||!consecutiveEdition(id,cadence,a,b)||
     (cadence==='일간'&&(id==='btc'?gap!==1:gap>4)))return null;
  changes.push(move);
 }
 if(id==='m2'&&rows[0].date<'2026-07-01')return null;
 const first=rows[0],last=rows.at(-1);
 const period=d=>monthly?d.slice(0,7):d;
 return {from:period(first.date),through:period(last.date),direction:storedChange(id,item,first,last),
  unit:monthly?'개월':quarterly?'분기':weekly?'주':'관측일',step,
  up:changes.filter(v=>v==='상승').length,down:changes.filter(v=>v==='하락').length,
  flat:changes.filter(v=>v==='보합').length};
}

// Compare rates, not index levels. Retain only the direction of the
// change in each rate, never account values or a proposed market vote.
export function inflationDirection(id,item){
 if(!/^(cpi|ppi|pce)_(headline|core)$/.test(id)||item?.valueBasis!=='monthly-index-level'||
    item.estimated||item.archiveCoverage?.complete===false)return null;
 const sa=item.seasonallyAdjustedRows,raw=item.rows;
 if(!sa?.length||!raw?.length||sa.at(-1).date!==raw.at(-1).date)return null;
 const period=raw.at(-1).date;
 const direction=(rows,key,n)=>{
  const sample=rows.slice(-n-2);
  if(sample.length!==n+2||sample.some((r,i)=>r.estimated||pendingReason(r)||r.source!==raw.at(-1).source||
    !validDay(r.date)||i&&r.breakBefore))return null;
  const options={basis:item.valueBasis};
  const old=inflationRates(sample.slice(0,-1),options)?.[key]?.value;
  const current=inflationRates(sample,options)?.[key]?.value;
  if(!Number.isFinite(old)||!Number.isFinite(current))return null;
  return Math.abs(current-old)<1e-9?'보합':current>old?'상승':'하락';
 };
 return {period:period.slice(0,7),basis:id.startsWith('pce_')?'계절조정':'비조정',
  yoy:direction(raw,'yoy',12),mom:direction(sa,'mom',1),annual:direction(sa,'annualized3m',3)};
}

// Pair by calendar month, never by row number. Keep directions local to
// the owner review. Missing months consume a slot in the 12-month window.
function priceHistory(id,item){
 const raw=item.rows,sa=item.seasonallyAdjustedRows,source=raw.at(-1).source;
 const history=[];
 for(let end=raw.length;end>Math.max(0,raw.length-12);end--){
  const row=raw[end-1];
  if(!source||row.source!==source||!validDay(row.date))continue;
  const adjusted=sa.findLastIndex(r=>r.date===row.date)+1;
  if(!adjusted)continue;
  const direction=inflationDirection(id,{...item,rows:raw.slice(Math.max(0,end-14),end),
   seasonallyAdjustedRows:sa.slice(Math.max(0,adjusted-5),adjusted)});
  if(direction)history.push(direction);
 }
 return history;
}

export function priceAlignment(held,pair){
 const sides=['headline','core'].map(s=>held.find(r=>r.id===pair.family+'_'+s&&r.source===pair.source)?.priceHistory);
 if(sides.some(s=>!s?.length))return null;
 const end=Date.parse(pair.period+'-01T00:00:00Z');
 const first=new Date(end);
 first.setUTCMonth(first.getUTCMonth()-11);
 const start=first.toISOString().slice(0,7);
 const counts={};
 for(const key of ['mom','annual','yoy']){
  const c=counts[key]={up:0,down:0,flat:0,different:0,missing:12};
  for(const month of new Set(sides[0].map(r=>r.period))){
   if(month<start||month>pair.period)continue;
   const [a,b]=sides.map(rows=>rows.filter(r=>r.period===month&&r.basis===pair.basis));
   if(a.length!==1||b.length!==1||!a[0][key]||!b[0][key])continue;
   const direction=a[0][key];
   c.missing--;
   c[direction!==b[0][key]?'different':direction==='상승'?'up':direction==='하락'?'down':'flat']++;
  }
 }
 return {start,counts};
}

export function reviewHeld(session,archive,coverage=[]){
 if(!archive?.items)return [];
 // Fixed private files may have expired while fresh public history is
 // available. Describe omissions without claiming a private forecast exists.
 const groups=session.length?session:coverage;
 // The fallback calculation for a different picker selection is not a v3 issue.
 const selectedV3=!session.length&&coverage.length===2&&validDay(coverage[0].date)&&coverage.every(r=>r.version==='v3'&&r.selected)&&
  ['NDX','SPX'].every(symbol=>coverage.some(r=>r.symbol===symbol));
 if(!session.length&&(coverage.length!==2||!coverage.every(r=>(selectedV3||['v20','v21','v22','v24','v25','v26','v27','v29','v31','v32','v43','v47','v52','v54','v59','v63','v67','v73','v79','v86','v132','v90','v99','v118','v93','v119','v133'].includes(r.version))&&r.version===coverage[0].version&&r.used>0&&
    r.date===coverage[0].date&&!r.entries.some(e=>e.role==='전망 보류'))))return [];
 const omitted=e=>session.length?e.usage==='양쪽 보류':e.role!=='모델 입력'&&archive.items.has(e.id);
 const common=groups[0].entries.filter(e=>omitted(e)&&groups.every(group=>
  group.entries.some(v=>v.id===e.id&&omitted(v))));
 return common.map(({id,label,classification:entryKind,source:entrySource})=>{
  const item=archive.items.get(id),rows=item?.rows??[],monthly=item?.datePrecision==='month';
  const older=rows.at(-2),recent=rows.at(-1);
  // A separate personal comparison can use a different edition. Describe
  // the actual archive rows here, without copying the comparison labels.
  const source=recent?.source||item?.binding?.source||entrySource||'출처 미확인';
  const estimated=recent?.estimated??item?.estimated;
  const classification=estimated===true?'추정':estimated===false?'보고':entryKind??'미확인';
  const previous=coordinates(older,monthly),latest=coordinates(recent,monthly);
  const issues=[];
  if(!latest)issues.push('관측 없음');
  else{
   if(!previous)issues.push('직전 관측 없음');
   if(previous&&previous.period>=latest.period)issues.push('관측 순서 확인');
   if(recent.breakBefore)issues.push('이력 단절');
   if(selectedV3&&latest.period>coverage[0].date.slice(0,latest.period.length))issues.push('지수 기준일 이후 관측');
   const pending=pendingReason(recent);
   if(pending)issues.push(pending);
   if(older&&pendingReason(older))issues.push('직전 관측 · '+pendingReason(older));
   if(selectedV3&&latest.published&&latest.published>coverage[0].date)issues.push('지수 기준일 이후 발표');
   if(!latest.published)issues.push('발표일 미확인');
   else if(latest.published.slice(0,latest.period.length)<latest.period&&!announcedPolicy(id,source,recent))issues.push('발표일과 관측기간 확인');
   if(!latest.collectedUtc)issues.push('수집 시각 미확인');
   else{
    if(recent.retrievedOn!=null&&recent.retrievedOn!==collectionDayKst(recent.collectedAt)){
     latest.retrieved=null;
     issues.push('보관 수집일과 한국 시각 불일치');
    }
    if(selectedV3&&closeBoundaryDay(recent.collectedAt)>coverage[0].date)
     issues.push('지수 기준일 마감 후 수집');
   }
  }
  if(selectedV3)for(const group of coverage){
   const w=group.entries.find(e=>e.id===id)?.windows;
   if(w&&group===coverage[0])issues.push('보관판 주기 · '+w.cadence+(item.alternativeDefinition?' 대안':''));
   if(w?.current&&group===coverage[0]){
    const pair=w.current;
    const period=d=>monthly?d.slice(0,7):d;
    issues.push('기준일 내 발표 확인 · '+period(pair.from)+' → '+period(pair.through)+' · '+pair.source+' '+pair.kind+
     (w.yoy?' · 전년 동월 포함 네 관측 중 최종 발표 ':' · 두 판본 중 늦은 발표 ')+pair.published+
     (pair.receipt==='byClose'?' · 마감까지 수집 확인':pair.receipt==='afterClose'?' · 마감 후 수집 포함':' · 수집 시점 미확인')+' · 입력 제외');
   }
   if(w?.h6){
    const {first,last,matched,distinct,comparable}=w.h6;
    issues.push(group.symbol+' · 연준 H.6 M2 보고판 '+first+' ~ '+last+' · 발표일 다음 날부터 과거 '+w.total+
     '구간 중 '+matched+'구간 대응 (서로 다른 발표판 '+distinct+'개) · 2026년 7월 이후 같은 정의의 월 쌍 '+comparable+
     '구간 · 최초 가용 시각 미확인 · 입력 제외');
   }
   if(w)issues.push([group.symbol+(w.h6?' 월별 최종판 기준':w.yoy?' 전년비 기준':'')+' 과거 '+w.total+'구간 중 관측 쌍 '+w.observed+'개',
    '기준일까지 발표 확인 '+w.published+'개',
    w.receipts&&'발표 확인분 중 마감까지 수집 '+w.receipts.byClose+'개 · 마감 후 수집 포함 '+w.receipts.afterClose+'개 · 수집 시점 미확인 '+w.receipts.unknown+'개',
    w.undated&&'발표일 미확인 '+w.undated+'개',
    w.late&&'발표·이용 시점 불일치 '+w.late+'개','표본 기준 '+w.minimum+'개 (날짜 대조 전용)'].filter(Boolean).join(' · '));
  }
  const alt=alternativeEditions(item);
  if(alt)issues.push([alt.source+' '+alt.series+' '+alt.kind,alt.first+' ~ '+alt.last+' 관측 '+alt.observations+'개',
   '발표일 '+alt.editions+'개'+(alt.latestRelease?' (최근 '+alt.latestRelease+')':''),
   '발표일 미확인 '+alt.undated+'개','같은 발표일 내 연속 비교 '+alt.pairs+'쌍',alt.note,'과거 입력 소급 제외'].join(' · '));
  const endpoint=endpointReview(item);
  if(endpoint)issues.push(endpoint);
  const rates=rateEditions(item);
  if(rates){
   const {source,kind,first,last,basis,metric,averageDates,overlap,matched,undated,missing,differences,held}=rates;
   issues.push([source+' '+kind+' · '+first+' ~ '+last,
    basis?basis+' · 날짜만 대조 '+overlap+'일':'동일 관측일 '+metric+' 일치 '+matched+'건',
    averageDates.length&&'주간 평균과 일치 · 수요일 잔액 확인 필요 '+averageDates.join(', '),
    differences.length&&'수치 대조 필요 '+differences.join(', '),held.length&&'판정 보류 '+held.join(', '),
    missing.length&&'보관본에 없음 '+missing.join(', '),undated&&'대조일 중 보관판 발표일 미확인 '+undated+'일'].filter(Boolean).join(' · '));
  }
  const treasury=treasuryCrosscheck(item);
  if(treasury)issues.push(['연준 H.15 · FRED DGS2 보고 '+treasury.first+' ~ '+treasury.last,
   '미 재무부 2년물 일치 '+treasury.matched+'일',treasury.different&&'차이 '+treasury.different+'일',
   treasury.held&&'보류 '+treasury.held+'일',treasury.missing&&'보관본에 없음 '+treasury.missing+'일',
   '2026-12-30 공개판 · 사후 대조 전용'].filter(Boolean).join(' · '));
  const prices=inflationEditions(item);
  if(prices){
   const {source,kind,first,last,basis,matched,pending,missing,differences}=prices;
   issues.push([source+' '+kind+' · '+first+' ~ '+last+' 공개 관측월',basis+' 보고 지수 전년비 소수 1자리 일치 '+matched+'개월',
    pending&&'잠정 등 제외 '+pending+'개월',missing&&'비교 자료 부족 '+missing+'개월',
    differences.length&&'발표판 대조 필요 '+differences.join(', '),'최초 발표 시점 확인과 별도'].filter(Boolean).join(' · '));
  }
  const credit=creditEditionSummary(item);
  if(credit)issues.push(credit);
  if(alt||item?.alternativeDefinition)issues.push('대안 정의');
  if(item?.archiveCoverage?.complete===false)issues.push('부분 복원');
  if(item?.private||item?.modelEligible===false)issues.push('조회 전용');
  const mixed=older&&recent&&(older.estimated??item.estimated)!==(recent.estimated??item.estimated);
  if(mixed)issues.push('보고·추정 구분 변경');
  const ordered=previous&&latest&&previous.period<latest.period;
  const comparable=ordered&&consecutiveEdition(id,item.cadence,older,recent);
  if(ordered&&!comparable)issues.push('직전 관측과 기간·단위·계약 기준 대조 필요');
  const movement=comparable?storedChange(id,item,older,recent):null;
  const inflation=inflationDirection(id,item);
  return {id,label,source,classification,...(prices?.evidence.length?{editionLinks:prices.evidence}:{}),inflation,...(inflation?{priceHistory:priceHistory(id,item)}:{}),movement,trend:storedTrend(id,item,alt),count:rows.length,previous,latest,issues,release:releaseReference(id,source,latest)};
 });
}

export function releaseReference(id,source,latest){
 const board=boardEdition(id,source,latest?.period);
 const ref=board?[[id],latest.period,board.date,source,board.url,true]:
  releases.find(([ids,period,,provider])=>ids.includes(id)&&period===latest?.period&&source===provider);
 if(!ref)return null;
 const [,,date,,url,afterClose]=ref;
 const state=!latest.published?'저장판 발표일 미확인':latest.published===date?'발표일 일치':'발표일 불일치';
 return {date,url,state,...(afterClose?{afterClose:true}:{}),kind:id==='fed_target_range'?'정책 발표 (기준은 효력일)':'공식 발표'};
}

// NY Fed operations and SOFR have separate clocks. Use exact observation
// dates only, never a publication date or a fabricated zero for a gap.
export function operationContext(items,held){
 const ids=['on_rrp','srf','sofr'];
 if(!ids.every(id=>held.some(r=>r.id===id)))return null;
 const sources=ids.map(id=>items.get(id));
 if(sources.some((x,i)=>x?.estimated!==false||x.unit!==(i===2?'%':'USD 백만')||
    !x.rows?.length||x.archiveCoverage?.complete===false))return null;
 const maps=sources.map(x=>new Map(x.rows.map(r=>[r.date,r])));
 if(maps.some((m,i)=>m.size!==sources[i].rows.length))return null;
 const days=[...maps[2].keys()].sort().slice(-20);
 if(days.length<2||days.some(d=>!validDay(d)))return null;
 const counts=[0,0,0,0],dates=[];
 const byOperation=counts.map(()=>({up:0,down:0,flat:0}));
 let prior=null;
 for(const day of days){
  const rows=maps.map(m=>m.get(day));
  const previous=prior;
  prior=null;
  if(rows.some((r,i)=>!reportedObservation(r,'Federal Reserve Bank of New York',sources[i].unit))||
     rows[0].value<0||rows[1].value<0)continue;
  const group=Number(rows[0].value>0)+2*Number(rows[1].value>0);
  counts[group]++;
  prior=rows[2];
  if(previous&&!rows.some(r=>r.breakBefore)&&consecutiveEdition('sofr','일간',previous,prior)&&Date.parse(day)-Date.parse(previous.date)<=4*86400000){
   const delta=prior.value-previous.value;
   byOperation[group][delta>0?'up':delta<0?'down':'flat']++;
  }
  dates.push(day);
 }
 if(!dates.length)return null;
 return {first:dates[0],last:dates.at(-1),common:dates.length,missing:days.length-dates.length,
  byOperation,zero:counts[0],reverseOnly:counts[1],repoOnly:counts[2],both:counts[3]};
}

// Date-only intersection for the owner. Never read indicator values here.
// Month keys, collection timestamps and missing price days are not sessions.
export function heldTimeline(held,items,indices,references=[],onMonth){
 const [ndx,spx]=['NDX','SPX'].map(id=>indices?.get(id));
 const asOf=ndx?.at(-1)?.date;
 if(!held.length||!validDay(asOf)||spx?.at(-1)?.date!==asOf)return null;
 const moves=rows=>{
  const days=new Map();
  for(let i=1;i<rows.length;i++){
   const a=rows[i-1],b=rows[i],gap=Date.parse(b.date)-Date.parse(a.date);
   if(!validDay(a.date)||!validDay(b.date)||b.date>asOf||gap<=0)return null;
   if(gap>4*86400000||b.breakBefore||![a.close,b.close].every(x=>Number.isFinite(x)&&x>0))continue;
   days.set(b.date,{previous:a.date,change:100*(b.close/a.close-1)});
  }
  return days;
 };
 const a=moves(ndx),b=moves(spx);
 if(!a||!b)return null;
 const common=new Map();
 for(const [date,n] of a){
  const s=b.get(date);
  if(s&&n.previous===s.previous)common.set(date,{date,previous:n.previous,ndx:n.change,spx:s.change});
 }
 if(!common.size)return null;
 const intervals=closingIntervals(indices);
 const alignments=heldAlignments(held,items,intervals);
 const policy=references.find(r=>r.id==='fed_target_range'&&r.history?.windows)?.history;
 const entries=held.map(({id,label,source,classification,latest,release,issues})=>{
  const item=items.get(id),monthly=item?.datePrecision==='month';
  const observed=new Set(),published=new Set();
  for(const row of item?.rows??[]){
   const c=coordinates(row,monthly);
   if(!c||c.period>asOf.slice(0,c.period.length))continue;
   if(!monthly&&common.has(c.period))observed.add(c.period);
   if(c.published&&(c.published.slice(0,c.period.length)>=c.period||announcedPolicy(id,row.source,row))&&common.has(c.published))published.add(c.published);
  }
  // A verified after-close announcement requires the very next session
  // in both series. Never choose a later available close across a gap.
  const ref=releases.find(([ids,period,date])=>ids.includes(id)&&period===latest?.period&&date===release?.date);
  const board=boardEdition(id,source,latest?.period);
  const official=board?.date??ref?.[2];
  const conflict=official&&latest?.published&&latest.published!==official;
  const day=official??latest?.period;
  const afterClose=!!(board||ref?.[5]);
  const match=!day||day>asOf||conflict?null:afterClose?
   [...common.values()].find(r=>r.previous===day):common.get(day);
  const extra=id==='fed_target_range'?{regimes:policyAlignment(policy,intervals)}:
   id==='nasdaq100_forward_pe'?{availability:valuationDates(item,intervals,source)}:{};
  if(extra.regimes)extra.stress=policyStress(extra.regimes,intervals);
  return {id,label,source,classification,...extra,alignment:alignments.get(id),period:latest?.period,official,afterClose,
   partial:issues.includes('부분 복원'),alternative:issues.includes('대안 정의'),
   observations:monthly?null:observed.size,publications:published.size,match:match??null,
   reason:conflict?'발표일 불일치':match?null:afterClose?'장 마감 후 다음 공통 종가 미확인':'동일 날짜의 공통 종가 미확인'};
 });
 return {asOf,first:common.keys().next().value,total:common.size,entries,
  purchasing:purchasingPower(held,items,intervals,onMonth),
  daily:fundingReview(held,items,intervals),weekly:fundingReview(held,items,intervals,true),
  inflation:inflationBreadth(held,intervals)};
}

// Descriptive owner-only comparison of like periods, never a market vote.
export function inflationPairs(held){
 const pairs=[];
 for(const family of ['cpi','ppi','pce']){
  const [headline,core]=['headline','core'].map(k=>held.find(r=>r.id===family+'_'+k));
  if(!headline?.inflation||!core?.inflation||!headline.source||headline.source!==core.source||
     headline.inflation.period!==core.inflation.period||headline.inflation.basis!==core.inflation.basis)continue;
  const classify=key=>{
   const a=headline.inflation[key],b=core.inflation[key];
   if(!a||!b)return '보류';
   return a===b?'동반 '+a:'방향 차이';
  };
  pairs.push({family,source:headline.source,period:headline.inflation.period,basis:headline.inflation.basis,
   alternative:[headline,core].some(r=>r.issues.includes('대안 정의')),
   mom:classify('mom'),annual:classify('annual'),yoy:classify('yoy')});
 }
 return pairs;
}
