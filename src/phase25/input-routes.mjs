import {dramSessionAt} from './chip-references.mjs';
import {balanceBreakdown} from './balance-comparison.mjs';
import {isBoardBalance,unclosedMonth} from './observation-status.mjs';
import {earlierGpuOffer,priorReview} from './archived-reports.mjs';
import {operationBasis} from './rate-editions.mjs';
import {caseShares} from './case-review.mjs';
import {levels,evidenceLevel,caseStats,shortReasons,caseOverview,caseSummary,caseFields,caseColumns} from './case-overview.mjs';
import {referenceCasePanel} from './reference-case-panel.mjs';
import {referenceCoverage,referenceCounts} from './case-coverage.mjs';
import {sessionEvidenceFor} from './public-history-reference.mjs';
import {priceCitations,inflationSpread} from './inflation-editions.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {nyFedReceipt} from './scalar-reference.mjs';
import {referenceRelease,releaseBoundary,samplePublication} from './receipt-calendar.mjs';
import {caseDifference,reviewColumns} from './case-reports.mjs';
import {annual} from './earnings.mjs';
import {directReader,directionLabels,directionReason,dateReview,publicCsv} from './case-date.mjs';
import {issuedValue,publicComparison,publicValue,inputPairSource,benchmarkSourceSymbol} from './public-inputs.mjs';
import {trackerReference,reviewEdition} from './tracker-references.mjs';
import {holdSourceReview} from '../market/phase15-hold-source-review.mjs';
import {disposition,sourceGap} from './source-gaps.mjs';
import {intakeStatus,receiptStatus} from './intake-status.mjs';
import {comparisonEvidence,separateReference} from './comparison-evidence.mjs';
import {hostedCloseFacts,reportFacts} from './report-samples.mjs';
import {contextAnchor,comparisonIndex,monthlyCaseEvidence,priceIds,referenceHistory,referencePlot,directPlot,withStoredComparison,hostedPlot,chartTiming} from './reference-history.mjs';
import {heldEvidence} from './held-evidence.mjs';
import checks from './source-checks.mjs';
import {routeChecks} from './route-checks.mjs';
import {intakeRoutePlan} from '../market/phase15-intake-route-plan.mjs';
import {trackerSourceRoute} from '../market/phase15-tracker-source-routes.mjs';
import {addTrend,priorQuote} from './indicator-trend.mjs';
import {el,fold,select,plot} from './ui.mjs';

// Read-only join. A route is not a receipt, and a release date is not a value.
function reviewLinks(receipt,checked,checkedOn){
 const trail=checked?.trail;
 // Preserve the last reviewed source through holidays and failed checks.
 // Different dates on one URL are distinct observations, not extra votes.
 const links=[],seen=new Set();
 function add(r,scope,caption){
  if(!r?.timing||!r.url?.startsWith('https://'))return;
  const key=[r.date,r.url,r.kind,r.timing].join('|');
  if(seen.has(key))return;
  seen.add(key);
  links.push({scope,url:r.url,
   label:[caption,r.date,r.kind,new URL(r.url).hostname].join(' · '),
   timing:[r.timing,scope!=='current'&&receiptStatus(r),
    trail.sameDay.some(point=>point.date===r.date)&&'같은 관측일 · 종가 일치 미검증',
    checked.id==='nasdaq100_futures'&&!r.kind.includes('정산')&&'공식 정산가 미확인',
    checked.id==='btc_etf'&&r.url.startsWith('https://www.coinboss.com/')&&'CoinBoss 보고 · 출처 간 일치 판정과 별도',
    scope==='archive'&&!receipt&&checkedOn+' KST '+checked.status,
    scope==='archive'&&'보관 기록 · 수치 입력 제외'].filter(Boolean).join(' · ')});
 }
 add(receipt,'current','정기 점검');
 for(const extra of receipt?.extra??[])add(extra,'extra','추가 대조');
 if(trail){
  if(trail.latest!==trail.byClose)add(trail.latest,'archive','이전 점검 관측');
  add(trail.byClose,'archive','기준 종가까지 수집한 기록');
  for(const other of trail.sameDay)add(other,'archive','동일 관측일 대표 출처');
  for(const prior of trail.archived)add(prior,'archive',prior.checkedOn+' KST 이전 추가 대조');
 }
 return links;
}

export function inputRoutes(coverage,issued,{inputIssues,fx,cases,previous,items}={},asOf,now=new Date()){
 const ready=issued&&cases?.length&&previous&&validDay(asOf)&&cases.every(({start,end})=>{
  const prior=previous.get(end);
  return validDay(start)&&validDay(end)&&validDay(prior)&&start<=prior&&prior<end&&end<=asOf;
 });
 const review=intakeStatus(asOf,now);
 const reviewed=new Map(review?.rows
  .map(r=>[r.id,r]));
 const direct=new Map(coverage.used.map(v=>[v.id,v]));
 const excluded=new Map(coverage.excluded.map(v=>[v.id,v.reason]));
 const dates=new Map();
 const policy=issued&&coverage.events?.policy;
 if(policy)dates.set('fed_target_range',[policy.announced+' 발표 → '+policy.effective+' 효력 · 이후 거래일만 사용']);
 if(issued)for(const day of coverage.events?.sessions??[]){
  for(const event of day.events)for(const id of event.ids){
   const list=dates.get(id)??[];
   const comparison=day.peer?' · '+day.peer+' '+day.peerChange.toFixed(2)+'% · '+(day.direction>0?'상승':day.direction<0?'하락':'중립')+' 가정':'';
   const share=Number.isFinite(day.share)?' · 당일 통합 비중 '+(day.share*100).toFixed(2)+'%':'';
   const excess=day.excess?' · 기타 '+day.excess.count+'일 대비 초과 변동 반영률 '+(100*day.excess.ratio).toFixed(2)+'%'+(day.excess.ratio===0?' (발표일 대조만, 추가 조정 없음)':''):'';
   const follow=day.follow?' · v63 다음 거래일 '+(day.follow.date??'대조 보류')+(day.follow.confirmed?' 방향 유지':' 중립 처리'):'';
   list.push(event.date+' 발표 → '+day.date+' 종가'+comparison+share+excess+follow+(day.sectors?' · Yahoo Finance 보고 종가 기준 업종 동행 '+(100*day.sectors.support).toFixed(2)+'%':'')+(Number.isFinite(day.strength)?' · 동시 확인 강도 '+(100*day.strength).toFixed(2)+'%':''));
   dates.set(id,list);
  }
 }
 return intakeRoutePlan().map(route=>{
  const {id}=route;
  const input=issued?publicComparison(direct.get(id),asOf):undefined;
  const sessions=dates.get(id)??[];
  const window=id==='fed_target_range' && policy ? policy : null;
  const role=window?'변경 효력일 사용':input?.valuationProxy?'선행 배수 가정':input?.mix?'혼합 ASP 가정':input?'직접 입력':sessions.length?'발표일만 사용':'미사용';
  const evidence=!input&&heldEvidence(id);
  // Compare public receipt dates only. A matching day does not verify a quote.
  const checked=!input&&reviewed.get(id);
  const receipt=checked?.outcome==='new-observation'&&checked.date&&checked.url?.startsWith('https://')?checked:null;
  const update=receipt&&[
   review.checkedOn+' KST 점검',new URL(receipt.url).hostname,
   receipt.date+' 관측',receipt.kind,
   !receipt.later&&'점검 기록만 사용 · 수치 입력 제외',receiptStatus(receipt),receipt.timing
  ].filter(Boolean).join(' · ');
  const issue=inputIssues?.[id];
  const why=id==='usdkrw'&&fx?.fallbackFailed&&issue&&excluded.has(id)?
   issue+' · '+excluded.get(id):issue??excluded.get(id);
  const hold=!issued?coverage.hold??'전망 보류':null;
  const btc=id==='btc_etf'&&holdSourceReview(id);
  const original=trackerReference(id,input,fx,asOf);
  const reference=input||issue?original:withStoredComparison(id,original,items?.get(id),fx,asOf);
  const missing=reference?route.modeLabel+' · 참고 자료만 연결 · 공개 모델 입력 시계열 없음':'공개 모델 비교용 수치 이력 없음';
  const reviewCases=ready&&!input&&!window;
  const sessionEvidence=reviewCases?
   sessionEvidenceFor(id,cases,previous,asOf)??monthlyCaseEvidence(id,cases,previous,asOf):null;
  const separateHistory=reviewCases?referenceCoverage(id,previous,cases,asOf):null;
  const caseCounts=reviewCases?referenceCounts(id,cases,asOf,reference,sessionEvidence,separateHistory):null;
  const reason=[hold,why==='이력 없음'?missing:why,
   !input&&referenceHistory(id,asOf)?.label,sessionEvidence?.detail,!sessionEvidence&&caseCounts?.detail,caseCounts?.caution,
   update,
   evidence&&'별도 1.5 보관 기록 (전망 입력 제외) · '+evidence,
   btc&&btc.checkedOn+' 검토 · '+btc.candidate+' · '+btc.needed].filter(Boolean).join(' · ');
  return {route,input,window,sessions,role,sessionEvidence,separateHistory,caseCounts,reason:input?null:reason,reference,reviewLinks:reviewLinks(receipt,checked,review?.checkedOn)};
 });
}

// The calendar date of an observation is not its release timestamp.
// An empty label makes no claim that publication preceded the close.
export function referenceTiming(reference,asOf){
 if(!reference||!asOf)return '';
 const date=reference.date;
 if(unclosedMonth(date,asOf))return date===asOf.slice(0,7)?
  '해당 월 집계 · 기준 종가 전 공개 미확인':'기준일 이후';
 if(/^\d{4}-\d{2}-\d{2}/.test(date)&&date.slice(0,10)>asOf)return '기준일 이후';
 return reference.lateRelease?'기준 종가 이후 발표':'';
}

// Observation, publication and ingestion are separate clocks. Only confirmed
// later observations or releases belong in the after-close filter.
export function referenceAvailability(id,ref,asOf){
 // SOFR is dated by transaction day and published the next business day.
 // Do not infer that day's date or publication time from a retrieval log.
 if(id==='sofr'&&validDay(asOf)&&ref?.date===asOf)
  return {label:'유효일 다음 영업일 공표 · 기준 종가 이후',later:true};
 const label=referenceTiming(ref,asOf);
 if(label)return {label,later:true};
 const proof=ref?.modelDateProof;
 if(proof&&proof.date===ref.date&&proof.published===asOf)
  return {label:'모델 기준일 확인 보도 당일 · 공개 시각 미확인',later:false};
 const event=referenceRelease(id,ref);
 const boundary=releaseBoundary(event,asOf);
 if(boundary){
  const later=event.published>asOf||!!event.afterClose;
  if(ref.report&&event.published===ref.report.published)
   return {label:'재확인 보도 · 최초 공개 시각 미확인',later:false};
  return {label:boundary,later};
 }
 if(ref?.date<=asOf&&nyFedReceipt(id,ref.date,asOf)?.late)
  return {label:'종가 후 수집 · 발표 시각 미확인',later:false};
 return {label:'',later:false};
}

function releaseCitation(id,ref,asOf){
 const event=referenceRelease(id,ref);
 if(!event)return null;
 const pair=isBoardBalance(id)?balanceBreakdown(id,ref,event,asOf,referencePlot):inflationSpread(id,ref,asOf);
 const detail=[event.published,event.timing,releaseBoundary(event,asOf),pair?.detail].filter(Boolean).join(' · ');
 return {...pair,source:event.source,url:event.url,detail};
}

// Count dated evidence on the visible chart only. An observation date,
// later verification or file receipt does not establish availability.
export function referenceUseNote(chart,hosted,summary,asOf){
 if(!validDay(asOf))return '';
 const points=chart?.samples;
 if(points?.length){
  const counts={prior:0,sameDay:0,later:0,unknown:0};
  for(const p of points)counts[samplePublication(p,asOf).status]++;
  const {prior,sameDay,later,unknown}=counts;
  const collectedLate=points.filter(p=>p.receipt?.late).length;
  const checkedLater=points.filter(p=>p.crossCheck?.checked>asOf).length;
  return ['참고 그래프 '+points.length+'건','발표·보도일 연결 '+(prior+sameDay)+'건',
   points.every(p=>p.publicationKind==='공통 인용판')&&'인용판 1개 · 최초 공개일과 구분',
   sameDay&&'그중 당일 종가 전 공개 미확인 '+sameDay+'건',
   later&&'기준 종가 이후 발표·보도 '+later+'건',
   unknown&&'발표·보도일 미확인 '+unknown+'건',
   collectedLate&&'기준 종가 후 수집 '+collectedLate+'건 (발표 시각과 별도)',
   checkedLater&&'기준일 이후 출처 대조 '+checkedLater+'건 (계산 제외)'].filter(Boolean).join(' · ');
 }
 if(hosted)return ['외부 그래프 링크 · 원시 시계열 입력 제외',hosted.timing].filter(Boolean).join(' · ');
 if(summary)return ['개별 집계·전망 자료 · 연속 시계열 입력 제외',summary.timing].filter(Boolean).join(' · ');
 return '';
}

function referenceValue(id,value){
 return priceIds.includes(id)?value.toFixed(1):value.toLocaleString('ko-KR',{maximumFractionDigits:3});
}

// Keep the chart observation distinct from a card's other edition or metric.
export function observationReading(p,asOf){
 if(!p)return '';
 if(p.role?.includes('사후 참고'))return '사후 참고 · 계산 제외';
 const {published,status,boundary}=samplePublication(p,asOf);
 const timing=status==='sameDay'&&p.publicationKind==='공통 인용판'?
  '인용판 '+published+' · 종가 전 공개 미확인':boundary;
 // Collection and publication are separate events, even for the same observation.
 const credit=p.credit;
 const spread=credit?.spread!=null&&'등가 '+credit.spread+' bp ('+credit.spreadKind+')';
 const role=p.endpoint!==undefined?(p.endpoint?'직접 입력 '+p.endpoint:'과거 이력'):'';
 const history=p.endpoint==='직전값'&&p.daily?'과거 증감 ':'';
 return [role,history+pointChange(p),p.mood?.label,spread,credit?.checked>asOf&&'기준일 이후 확인',p.closeConflict?.checked>asOf&&'기준일 이후 대조',timing,p.receipt?.late&&'기준 종가 후 수집'].filter(Boolean).join(' · ');
}

function pointChange(p){
 // A same-day difference between reports is never a time-series change.
 const check=p.crossCheck;
 if(check?.difference>0&&(check.unit==='pt'||check.unit==='점')&&
    (p.comparisonHold||p.closeConflict)&&!p.closeConflict?.previous)
  return '출처 간 차이 '+check.difference.toLocaleString('ko-KR')+' '+check.unit+' · 마감값 불일치 · 증감 비교 보류';
 if(p.closeConflict)
  return (p.closeConflict.previous?'직전 마감값 불일치':'마감값 불일치')+' · 증감 비교 보류';
 if(p.sameSource)return '직전 비교 보류 · 동일 출처 '+p.sameSource.prior+' 대비 '+p.sameSource.amount+
  (p.sameSource.unit==='USD/칩'&&!p.session?' · 호가 시각 미확인':'');
 if(p.quoteHold)return p.quoteHold+' · 증감 비교 보류';
 if(p.excludeChange||p.comparisonHold)return '증감 비교 보류';
 if(p.monthly)return p.monthly.label;
 const change=p.estimateChange??p.daily??p.bounds?.[0]??p.balance;
 if(!change?.prior)return '';
 const {prior,delta,unit,display,gap}=change;
 const amount=display??(Number.isFinite(delta)?(delta>0?'+':'')+delta.toLocaleString('ko-KR')+' '+unit:'');
 if(!amount)return '';
 return [prior+' 대비 '+(p.bounds?'상·하한 각각 ':'')+amount,
  unit==='USD/칩'&&!p.session&&'호가 시각 미확인',gap&&'관측 간격 있음',change.week?.opposite&&'주간 평균과 방향 반대'].filter(Boolean).join(' · ');
}

function pointEvidence(chart,i,asOf){
 const p=chart.samples[i];
 const change=p.estimateChange??p.daily??p.bounds?.[0];
 const timing=p.published?[p.publicationKind,'발표·보도 '+p.published].filter(Boolean).join(' · '):
  !p.release&&!p.firstRelease?(p.edition?'최초 발표일 미확인':'게시일 미확인'):'';
 const detail=[p.upperUrl&&'하한',chart.labels[i]+' 기준',p.session,chart.kind,
  p.excludeChange,change?.detail??p.comparisonHold,p.sameSource?.detail,p.credit?.detail,p.benchmark?.detail,
  p.monthly?.note,p.edition,!p.balance?.week&&p.balance?.detail,p.role,timing,samplePublication(p,asOf).boundary]
  .filter(Boolean).join(' · ');
 return {detail,priorUrl:p.monthly?.url??change?.url};
}

function chartCitations(id,chart,asOf){
 const p=chart?.samples?.at(-1);
 if(!p)return [];
 const {detail,priorUrl}=pointEvidence(chart,chart.samples.length-1,asOf);
 const values=Object.entries(chart.lines).map(([unit,line])=>referenceValue(id,line.at(-1))+' '+unit);
 const refs=[{source:'참고 그래프 마지막 관측',url:p.url,
  detail:[chart.basis,values.join(' / '),p.source,detail].filter(Boolean).join(' · ')}];
 // The final observation is already cited above. Preserve earlier same-source
 // comparisons without promoting them to consecutive observations.
 for(const [i,q] of chart.samples.slice(0,-1).entries()){
  if(!q.sameSource)continue;
  refs.push({source:'동일 출처 별도 비교',url:q.url,
   detail:[chart.labels[i]+' 기준',q.source,chart.kind,referenceValue(id,q.value)+' '+q.sameSource.unit,q.sameSource.detail].join(' · ')});
 }
 if(p.upperUrl)refs.push({source:p.source,detail:'상한 원문',url:p.upperUrl});
 if(priorUrl&&priorUrl!==p.url)refs.push({source:'직전 관측',detail:'그래프 비교 원문',url:priorUrl});
 if(p.balance?.priorReceipt)refs.push(p.balance.priorReceipt);
 if(p.decision)refs.push({source:'적용 결정',detail:p.decision.detail,url:p.decision.url});
 if(p.release)refs.push({source:p.release.agency,url:p.release.link,
  detail:p.release.day+(p.release.afterClose?' 장 마감 후':'')+' 발표 · 최초 발표값 여부 미확인'});
 return refs;
}

export function routeComparison({input,reference}){
 if(input)return input.changeLabel?{change:input.changeLabel}:{hold:'직접 입력의 직전 보고값 대조 보류'};
 if(reference?.comparisonHold)return {hold:reference.comparisonHold};
 if(reference?.changeLabel)return {change:reference.changeLabel};
 return {hold:reference?'동일 기준 직전 관측 대조 보류':'공개 참고값 확인 대기'};
}

// Keep the card comparison with its own observation in detail and CSV.
// Never annotate a supplementary quote with a direct input's change.
function comparisonText(row,text){
 const {hold,change}=routeComparison(row);
 const label=hold??change;
 return text?.includes(label)?text:[text,label].filter(Boolean).join(' · ');
}

// Reuse the CSV rows. Never promote a reference to fill a missing model value.
export function routeDisplay(input,reference){
  const value=publicValue(input);
  // Group digits without changing decimals, ranges or CSV precision.
  const display=input?value||'수치 비교 보류':reference?.display||'수치 확인 대기';
  return display.replace(/^[-+]?\d{4,}(?=\.|\s|$)/,n=>n.replace(/\B(?=(\d{3})+$)/g,','));
}

// A historical discrepancy must not invalidate the current close or
// turn a date mismatch into a price conflict. Count each indicator once.
export function routeConflict(reference){
 const periods=(reference?.comparisons??[]).filter(c=>c.conflictPeriod);
 const labels=[...new Set(periods.map(c=>c.conflictPeriod))];
 const summary=[reference?.conflict&&'출처 충돌',labels.length&&labels.join('·')+' 출처 충돌'].filter(Boolean).join(' · ');
 return {summary,periods};
}

// Keep the same caveats beside the value in both views. Collection after
// close does not establish a late release or change the after-close filter.
function valueCaveats({route,input,reference},asOf){
 const timing=!input&&reference&&referenceAvailability(route.id,reference,asOf).label;
 const {summary}=routeConflict(reference);
 return [timing,summary&&input?'참고 자료 '+summary:summary].filter(Boolean).join(' · ');
}

// Later comparisons stay visible for review, with the timing on the
// change itself. Do not attach that timing to an issued model input.
function showComparison(parent,row,asOf,{change,hold}){
 if(!hold&&!change)return;
 const ref=row.reference;
 const later=!row.input&&!hold&&ref&&referenceAvailability(row.route.id,ref,asOf).later;
 const event=later&&referenceRelease(row.route.id,ref);
 const stamp=event?.afterClose&&event.published>=asOf?event.published+' 장 마감 후 발표 · ':
  later&&validDay(ref.published)&&ref.published>asOf?ref.published+' '+(ref.publicationKind||'공개')+' · ':'';
 el(parent,'span',later?'사후 참고 · '+stamp+change:hold||change).className=hold||later?'route-hold':'route-change';
}

function sourceLink(parent,label,url){
 if(!label||!url?.startsWith('https://'))return;
 const link=el(parent,'a',label);
 link.href=url;link.target='_blank';link.rel='noopener noreferrer';
}

function conflictLinks(entry,row,asOf,chartFor){
 const {route:{id},reference:ref}=row;
 const seen=new Set();
 function cite(label,url){
  if(seen.has(url))return;
  seen.add(url);
  sourceLink(entry,' · '+label+' ↗',url);
 }
 // Prefer the dated audit over two links to the same ETF table. Its
 // comparison counts are not observations of daily net flows.
 const audit=id==='btc_etf'&&reportFacts(id,asOf);
 if(audit){
  for(const {label,url} of audit.citations)cite(label,url);
  return;
 }
 const evidence=comparisonEvidence(id,ref,asOf,chartFor(row));
 if(!evidence?.points.some(point=>point.url===ref.url))
  cite(id==='btc_etf'?'Farside':ref.source,ref.url);
 if(evidence){
  el(entry,'small',[evidence.basis,evidence.timing].filter(Boolean).join(' · '));
  for(const point of evidence.points)cite(point.text,point.url);
 }else if(ref.cutoff?.alternate){
  el(entry,'small',ref.cutoff.detail);
  cite(ref.cutoff.source,ref.cutoff.url);
  cite(ref.cutoff.alternate.source,ref.cutoff.alternate.url);
 }
}

function indexButtons(parent,symbol,state,position){
 if(!state.switchTo)return;
 const group=el(parent,'div');
 group.className='route-indices';
 group.setAttribute('role','group');
 group.setAttribute('aria-label','지표 대조 지수');
 for(const id of ['NDX','SPX']){
  const button=el(group,'button',id);
  button.type='button';
  button.setAttribute('aria-pressed',String(symbol===id));
  button.onclick=()=>{if(symbol!==id)state.switchTo(id,position);};
 }
}

function laterCheck(checked,asOf){
 return validDay(checked)&&validDay(asOf)&&checked>asOf?'기준일 이후 확인 '+checked:'';
}

function cnnTiming(point,asOf){
 const other=point.alternate;
 if(!other||!validDay(point.published)||!validDay(other.checked)||other.checked<point.date)return '';
 return point.published+' 보도 · '+other.checked+' 대조 확인'+(other.checked>asOf?' (기준일 이후)':'');
}

// Recheck the reporting day when a later snapshot is viewed at an earlier cutoff.
function cutoffPoint(ref,asOf){
 const p=ref?.cutoff;
 if(!validDay(asOf)||!validDay(p?.date)||p.date>asOf||!Number.isFinite(p.value)||
    !p.source||!p.url?.startsWith('https://'))return;
 if(p.published!==undefined&&(!validDay(p.published)||p.published<p.date||p.published>=asOf))return;
 return p;
}

// The last stored observation can predate the forecast even when the
// headline is newer. It is not proof of availability at the forecast close.
export function observationContext({input,reference:ref,route},asOf,chart){
 if(input||!ref||!validDay(asOf))return;
 const point=cutoffPoint(ref,asOf);
 if(point&&ref.date>asOf){
  const other=point.alternate;
  const value=other?point.value+'점 / '+other.value+'점 · 출처 불일치':point.value+'점';
  return [point.date+' 관측 '+value,point.edition,cnnTiming(point,asOf),'보고 · 계산 제외'].filter(Boolean).join(' · ');
 }
 if(referenceAvailability(route.id,ref,asOf).later){
  const saved=observationSplit({route,reference:ref},asOf);
  if(saved.date&&saved.value&&!saved.conflict){
   if(saved.date===ref.date&&saved.value===ref.display&&saved.source===ref.source){
    if(saved.event?.published&&saved.laterEvent?.published>saved.event.published)
     return saved.event.published+' 동일 호가 보도 · '+saved.laterEvent.published+' 재보도';
    return;
   }
   if(isBoardBalance(route.id)){
    const release=saved.event?.published;
    return [saved.date+' 수요일 잔액 '+saved.value,release?release+' 발표':'발표일 미확인','보고 · 계산 제외'].join(' · ');
   }
   const basis={btc:'UTC 일말',srf:'전체 담보 · 시험 포함',dram_price:'DDR5 호가'}[route.id];
   const release=route.id==='sofr'&&saved.event?.published;
   const collection=saved.receipt?.late&&'기준 종가 후 수집';
   return [saved.date+' 관측 '+saved.value,basis,release&&release+' 발표',collection,laterCheck(saved.creditChecked,asOf),saved.kind,'계산 제외'].filter(Boolean).join(' · ');
  }
  return;
 }
 if(!ref.conflict&&!ref.comparisonHold&&ref.changeLabel&&ref.date<=asOf){
  return ref.priorLabel??priorQuote(route.id,chart,ref.date,routeDisplay(null,ref));
 }
}

function saveRouteCsv(csv,name){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 a.download=name;
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

// Recover only public, reported chart observations. A later headline keeps
// its own timestamp and never supplies a value or delta for this selection.
const archivedUnits=new Map([
 ['margin_debt','USD 백만'],
 ['on_rrp','USD 백만'],['srf','USD 백만'],['sofr','%'],['us2y','%'],
 ['fed_assets','USD 백만'],['fed_treasuries','USD 백만'],['bank_reserves','USD 백만'],['tga','USD 백만'],
 ['dow','pt'],['nasdaq','pt'],['sox','pt'],['cdx_ig','bp'],['cdx_hy','가격 포인트'],
 ['btc','USD/BTC'],['dram_price','USD/칩'],['nasdaq100_futures','pt']
]);
// A same-day report can sit between the selected observation and the
// later headline. Keep its citation separate from both prices and dates.
function excludedSession(id,point,asOf){
 if(point?.date!==asOf||!point.url?.startsWith('https://')||!point.source)return;
 if(id==='btc')return {url:point.url,source:point.source,
  reason:asOf+' UTC 일말은 미국 장 마감 후 · 당일 값 제외'};
 if(['dow','nasdaq'].includes(id)&&point.afterClose&&point.published===asOf&&point.session)
  return {url:point.url,source:point.source,reason:point.session+' · 당일 값 제외'};
}

function archivedReading(id,asOf){
 const unit=archivedUnits.get(id);
 if(!unit||!validDay(asOf))return;
 const plot=referencePlot(id,asOf);
 if(!plot?.kind?.startsWith('보고')||!plot.lines[unit])return;
 // UTC day-end is later than the US equity close on the same date.
 const eligible=p=>validDay(p.date)&&p.date<=asOf&&
  (id!=='margin_debt'||p.date.slice(0,7)<asOf.slice(0,7))&&(!['btc','sofr'].includes(id)||p.date<asOf)&&
  samplePublication(p,asOf).status!=='later'&&!p.estimated&&Number.isFinite(p.value)&&
  p.source&&p.url?.startsWith('https://');
 const i=plot.samples.findLastIndex(eligible);
 if(i<0)return;
 const p=plot.samples[i],a=plot.samples[i-1],move=p.daily??p.balance;
 if(id==='nasdaq100_futures'){
  const q=p.crossCheck;
  if(p.date!==asOf||!q?.url?.startsWith('https://')||q.url===p.url||!q.source||
     !Number.isFinite(q.value)||q.value===p.value||q.difference!==Math.abs(q.value-p.value))return;
  const hold='월물·CME 정산가 미확인 · 증감 비교 보류';
  const points=[p,q].map(x=>({url:x.url,date:p.date,value:x.value,text:p.date+' · '+x.source+' · '+x.value+' pt 보고'}));
  return {date:p.date,value:'',kind:'보고',source:p.source,url:p.url,other:q,
   conflict:p.value+' pt / '+q.value+' pt',note:'세션 마감 보도 불일치 · 모델 제외',
   archivedComparison:{hold,separate:{type:'출처·항목별 대조',basis:hold,timing:'공개 시각 미확인',points}}};
 }
 if(id==='margin_debt'){
  return {date:p.date,value:referenceValue(id,p.value)+' '+unit,source:p.source,url:p.url,kind:plot.kind,
   note:'FINRA 월말 잔고 · 게시일 미확인 · 사후 참고 · 모델 제외',
   archivedComparison:{hold:'월별 발표 당시 값 미확인 · 증감 보류'}};
 }
 const {published,boundary}=samplePublication(p,asOf);
 const event=published?{published,source:p.release?.agency??p.source,url:p.release?.link??p.url,
  timing:p.release?'발표일':'보도일'}:null;
 const format=q=>referenceValue(id,q.value)+' '+unit;
 const basis=operationBasis[id]??(id==='btc'?'UTC 일말 기준가격 · 장중가와 별도':
  id==='dram_price'?'DDR5 호가 · 체결가 아님':p.credit?'공식 종가 미확인':'');
 const excluded=i<plot.samples.length-1?excludedSession(id,plot.samples.at(-1),asOf):undefined;
 const note=[basis,laterCheck(p.credit?.checked,asOf),p.receipt?.late&&'종가 후 수집',
  boundary||(!published&&'종가 전 공개 미확인'),excluded?.reason,'1.5 관측 · 모델 제외'].filter(Boolean).join(' · ');
 let comparison={hold:p.comparisonHold||'같은 기준의 이전 관측 미확인'};
 if(a&&eligible(a)&&a.date<p.date&&!p.comparisonHold&&!p.excludeChange&&move?.prior===a.date&&
    Number.isFinite(move.delta)&&(!p.daily||move.value===a.value&&move.url===a.url)){
  comparison={start:a.date,end:p.date,prior:a.date+' '+format(a),url:a.url,
   change:pointChange(p),basis:[plot.basis,move.gapNote].filter(Boolean).join(' · ')||'보관 관측값 비교'};
 }
 return {date:p.date,value:format(p),source:p.source,url:p.url,kind:plot.kind,
  receipt:p.receipt,event,note,excluded,creditChecked:p.credit?.checked,archivedComparison:comparison};
}

// An earlier observation recovered later is evidence, never an issued input.
export function observationSplit({route,input,reference:ref},asOf){
 if(input){
  const value=validDay(input.date)&&input.date<=asOf&&input.id===route.id?issuedValue(input):'';
  return value?{value,date:input.date,kind:'보고',source:input.source,url:input.publicSourceUrl,note:'직접 입력'}:{note:'공개 입력값 확인 보류'};
 }
 if(!ref)return {note:'참고값 미확인'};
 const timing=referenceAvailability(route.id,ref,asOf);
 // Keep release metadata attached to the edition it actually describes.
 // Never copy a later edition's timestamps to its historical fallback.
 const event=referenceRelease(route.id,ref);
 const receipt=nyFedReceipt(route.id,ref.date,asOf);
 if(!timing.later){
  const held=!!ref.conflict;
  return {date:ref.date,value:held?'':ref.display,kind:ref.kind,source:ref.source,url:ref.url,
   event,receipt,held,note:[held&&(ref.comparisonHold||'출처 불일치 · 수치 보류'),timing.label,laterCheck(ref.finraReview,asOf),'참고'].filter(Boolean).join(' · ')};
 }
 const p=cutoffPoint(ref,asOf);
 const later={later:ref,laterEvent:event,laterTiming:route.id==='sofr'?'유효일 다음 영업일 공표':undefined,note:timing.label+' · 이전 관측 미확인'};
 if(!p){
  const review=priorReview(route.id,asOf);
  if(review)return {...later,review,note:review.date+' 기준 · '+review.checked+' 확인 · '+review.note};
  const archived=route.id==='gpu_price'?earlierGpuOffer(asOf):archivedReading(route.id,asOf);
  if(archived&&route.id==='gpu_price'&&(ref.conflict||ref.date!==archived.date||
     ref.source!==archived.source||ref.kind!==archived.kind||ref.display!==archived.value))return later;
  if(archived&&route.id==='margin_debt'){
   const checked=laterCheck(ref.finraReview,asOf);
   if(checked)archived.note+=' · '+checked;
  }
  return archived?{...later,...archived}:later;
 }
 const other=p.alternate;
 return {...later,date:p.date,value:other?'':p.value+'점',kind:'보고',source:p.source,url:p.url,
  conflict:other?p.value+'점 / '+other.value+'점':null,other,
  note:other?['출처 불일치 · 수치 보류',cnnTiming(p,asOf)].filter(Boolean).join(' · '): [p.edition,'관측일 기준 · 종가 전 공개 미확인'].filter(Boolean).join(' · ')};
}

// A receipt without a usable cutoff value is still a hold. Zero is valid.
export function observationHeld(r){
 return Boolean(r.held||r.conflict||(r.later&&(r.value==null||r.value==='')));
}

export function laterCaption(r){
 const {later, laterEvent:event}=r;
 if(!later)return;
 const repeated=r.date===later.date&&r.value===later.display&&r.source===later.source&&
  r.kind===later.kind&&r.event?.published&&event?.published>r.event.published;
 return ['사후',later.date+' 기준',r.laterTiming,repeated?'동일 관측 재보도':later.display,later.kind,
  event?.published,event?.timing,later.source].filter(Boolean).join(' · ');
}

// A chart may show a different edition or unit from the card. Only attach
// its previous quote and basis when both plotted endpoints reconcile.
function matchesReading(id,reading,chart,asOf){
 const [a,b]=chart.samples.slice(-2);
 if(!a?.source||!b?.source||!chart.kind||!chart.basis||!b.url?.startsWith('https://')||
    chart.labels.length!==chart.samples.length||
    (a.source!==b.source&&b.daily?.url!==a.url)||
    [a,b].some(p=>samplePublication(p,asOf).status==='later')||
    comparisonIndex(chart,chart.samples.length-1)!==chart.samples.length-2)return false;
 const [unit]=Object.keys(chart.lines);
 const values=chart.lines[unit];
 if(values.length!==chart.samples.length||values.at(-2)!==a.value||values.at(-1)!==b.value)return false;
 if(id==='gpu_price')return !!priorQuote(id,chart,reading.date,reading.value);
 const match=/^([-+]?\d+(?:\.(\d+))?)\s+(.+)$/.exec(reading.value.replaceAll(',',''));
 if(!match||Number(match[1])!==Number(b.value.toFixed(match[2]?.length??0)))return false;
 if(id==='m2')return unit==='USD 십억'&&match[3]==='십억 USD';
 if(id==='nand_price')return unit==='USD/wafer'&&match[3]==='USD (공개 호가 세션 평균)';
 return match[3]===unit;
}

// Compare only the observation selected for this cutoff. A newer headline
// and any separate series keep their own changes, units and provenance.
export function observationComparison(row,r,asOf,chartFor){
 const {input,reference:ref,route:{id}}=row;
 if(input){
  const pair=r.value&&inputPairSource(input,asOf);
  if(!pair||!input.changeLabel)return {hold:'직전 공개 입력값 확인 보류'};
  return {start:input.previousDate,end:input.date,basis:pair.source,change:input.changeLabel,prior:input.previousDate+' '+publicValue({...input,fields:[input.previousValue]}),url:pair.url};
 }
 if(r.later){
  if(r.review)return {hold:'같은 기준의 수치 미확인',basis:r.review.source};
  if(r.archivedComparison)return r.archivedComparison;
  const p=ref.cutoff,a=p?.prior;
  if(r.conflict){
   const hold='같은 날 출처 불일치 · 변화량 보류';
   const other=p.alternate;
   // The second publisher was checked later. Its retrieval date must
   // neither become a release date nor enter the historical observation.
   if(id!=='cnn_fear_greed'||!validDay(p.published)||p.published<p.date||p.published>asOf||
      !validDay(other?.checked)||other.checked<p.date||!Number.isFinite(other.value)||
      !other.url?.startsWith('https://')||!p.url.startsWith('https://')||other.value===p.value)return {hold};
   const timing=cnnTiming(p,asOf);
   const point=(q,note)=>({url:q.url,date:p.date,value:q.value,text:p.date+' · '+q.source+' · '+q.value+'점 · '+note});
   return {hold,separate:{type:'출처·항목별 대조',basis:'동일 관측일 2차 보고 · 공식 종가 미확인',timing,
    points:[point(p,p.published+' 보도'),point(other,other.checked+' 확인 · 발표일 미확인')]}};
  }
  // The API excerpt can end at the first point of a pair. Compare two
  // observations from the same saved daily series, never across feeds.
  if(id==='fear_greed'&&r.value&&!a&&p?.date===r.date&&p.source==='Alternative.me'){
   const samples=referencePlot(id,asOf)?.samples??[];
   const last=samples.at(-1),previous=samples.at(-2),move=last?.daily;
   if(previous&&last.date===p.date&&last.value===p.value&&last.source===p.source&&
      previous.source===last.source&&previous.url===last.url&&last.url?.startsWith('https://')&&
      !last.estimated&&!previous.estimated&&Date.parse(last.date)-Date.parse(previous.date)===86400000&&
      move?.prior===previous.date&&move.value===previous.value&&move.delta===last.value-previous.value)
    return {start:previous.date,end:last.date,basis:'Alternative.me · UTC 일별 보고값 · 모델 제외',
     change:previous.date+' 대비 '+(move.delta>0?'+':'')+move.delta+'점 (계산)',
     prior:previous.date+' '+previous.value+'점',url:previous.url};
  }
  if(!r.value||!validDay(a?.date)||a.date>=r.date||!Number.isFinite(a.value)||
     !a.url?.startsWith('https://')||Number((p.value-a.value).toFixed(2))!==p.delta)
   return {hold:'기준일 이내 비교 쌍 미확인'};
  return {start:a.date,end:r.date,basis:'기준일 관측 쌍 · 사후 표시값과 별도',change:a.date+' 대비 '+(p.delta>0?'+':'')+p.delta+'점 (계산)',prior:a.date+' '+a.value+'점',url:a.url};
 }
 const {change,hold}=routeComparison(row);
 if(hold||!r.value){
  const evidence=ref?.comparisonHold&&comparisonEvidence(id,ref,asOf,chartFor?.(row));
  const separate=evidence&&evidence.points.every(p=>!p.published||p.published<=asOf)?evidence:undefined;
  return {hold:hold||'관측값 확인 보류',separate};
 }
 // Some pairs have a different clock or source from the trend chart.
 // Use the exact evidence checked when the public change was calculated.
 const edge=ref.priorEvidence;
 if(edge){
  const {date:start,end,url,upperUrl,basis}=edge;
  const expected=id==='algo_buying'?ref.published:r.date;
  if(!validDay(start)||!validDay(end)||start>=end||end!==expected||end>asOf||
     !url?.startsWith('https://')||!ref.priorLabel?.startsWith(start+' ')||
     id==='fed_target_range'&&!upperUrl?.startsWith('https://'))return {hold:'비교 시점 또는 원문 확인 보류'};
  return {change,prior:ref.priorLabel,start,end,url,upperUrl,basis};
 }
 if(id==='dram_price')return {change,basis:dramSessionAt(ref.date)?
  '게시 변동률 · 직전 세션 호가 기준 · 일별 종가와 별도':'게시 변동률 · 직전 자료는 출처·호가 시각이 달라 제외'};
 const chart=chartFor?.(row);
 const prior=observationContext(row,asOf,chart);
 const [a,b]=chart?.samples?.slice(-2)??[];
 const [start,end]=chart?.labels?.slice(-2)??[];
 const pair=b?.daily??b?.balance??b?.estimateChange;
 // Only a validated comparison edge can supply a previous quote. In
 // particular, adjacent chart points can span a gap or another contract.
 if(!a||!b||!start||!end||start>=end||!a.date.startsWith(start)||!b.date.startsWith(end)||
    !r.date.startsWith(end)||!Number.isFinite(a.value)||!Number.isFinite(b.value)||
    !a.url?.startsWith('https://')||a.published>asOf||b.published>asOf||
    Object.keys(chart.lines).length!==1)return {change,prior};
 if(r.value!==ref.display||!matchesReading(id,r,chart,asOf))return {change,basis:'그래프 대조 보류 · 관측값·시점·단위 또는 출처 확인 필요'};
 if(b.monthly?.label===change&&!b.monthly.gap&&b.monthly.note?.startsWith(start+' '))
  return {change,start,end,prior:b.monthly.note.split(' · ')[0],url:a.url,basis:'표시 상승률 기준 · 전월 대비'};
 if(!pair||(pair.gap&&!change.startsWith(start+' 대비 '))||pair.prior!==start||pair.value!=null&&pair.value!==a.value||
    pair.url&&pair.url!==a.url)return {change,prior};
 const unit=Object.keys(chart.lines)[0];
 const label=prior||start+' '+a.value.toLocaleString('ko-KR',{maximumFractionDigits:6})+' '+unit;
 return {change,start,end,basis:chart.basis,prior:pair.gap?label+' · 전일 대비 아님':label,url:a.url};
}

// Show only the verified comparison pair for the displayed edition.
// A chart can cover another product, source or release of the same series.
export function displayComparisonContext(row,asOf,chart){
 const existing=observationContext(row,asOf,chart);
 if(existing||!validDay(asOf))return existing;
 const {input,reference:ref,route:{id}}=row;
 const reading=observationSplit(row,asOf);
 if(!reading.value||reading.later||reading.held||(!input&&ref.comparisonHold))return;
 const pair=observationComparison(row,reading,asOf,()=>chart);
 if(!pair.change||!pair.prior||!pair.url||!pair.start||!pair.end)return;
 if(input)return '직전 보고 · '+pair.prior;
 const b=chart?.samples?.at(-1);
 if(!b||pair.url!==chart.samples.at(-2)?.url||pair.start!==chart.labels.at(-2)||pair.end!==chart.labels.at(-1)||
    !matchesReading(id,reading,chart,asOf))return;
 if(id==='margin_debt'&&b.url===ref.url&&b.source===ref.source&&b.date.slice(0,7)===ref.date&&validDay(ref.finraReview))
  return [chart.kind,pair.prior,laterCheck(ref.finraReview,asOf),'발표일 미확인'].filter(Boolean).join(' · ');
 if(b.receipt?.late&&b.date===ref.date&&reading.receipt?.collectedAt===b.receipt.collectedAt)
  return chart.kind+' · '+pair.prior+' · '+b.date+' 관측분 기준 종가 후 수집';
 const credit=b.credit,check=laterCheck(credit?.checked,asOf);
 if(check&&credit.url===ref.url&&credit.source===ref.source&&b.date===ref.date)
  return chart.kind+' · '+pair.prior+' · '+b.date+' 관측분 '+check;
 const week=isBoardBalance(id)&&b.balance?.week;
 if(week?.opposite&&week.url===ref.url&&b.release?.day<asOf)
  return chart.kind+' · '+pair.prior+' · 주간 평균과 방향 반대';
 return chart.kind+' · '+pair.prior;
}

// A saved reconciliation or an annual outlook identifies the series.
// Neither supplies an observation in a historical case.
export function historicalLimit(id,stats,asOf){
 if(evidenceLevel(stats)!=='noValue'||!validDay(asOf))return;
 if(id==='sp500_growth_margin'){
  if(annual.published>asOf)return;
  return [annual.published,annual.source+' '+annual.target+' 전망 추정',
   '연간 전망 발표판 · 사례별 동일 전망 연도 수치 미확인 · 소급 적용 제외',annual.url];
 }
 const review=reviewColumns(id);
 if(validDay(review[0])&&review[0]<=asOf&&review[3])return review;
}

const shareFields={paired:'두 값 대조',single:'단일값',held:'제외·보류',before:'참고 대조 중 종료일 전 공개',after:'참고 대조 중 이후 공개 포함',unknown:'참고 대조 중 공개 시점 미확인',offset:'직접 비교 중 관측일 차이'};
function shareSummary(card,s){
 if(!s)return;
 const pct=n=>n.toFixed(2)+'%';
 const box=el(card,'div');
 box.className='coverage-share';
 el(box,'strong','두 값 대조 '+pct(s.paired));
 const bar=el(box,'div');
 bar.className='case-track';
 bar.setAttribute('aria-hidden','true');
 for(const n of [s.paired,s.single,s.held])el(bar,'i').style.flexGrow=String(n);
 el(box,'div','단일값 '+pct(s.single)+' · 제외·보류 '+pct(s.held));
 if(s.before!=null&&s.paired)el(box,'div','종료일 전 공개 '+pct(s.before)+' · 이후 포함 '+pct(s.after)+' · 시점 미확인 '+pct(s.unknown));
 if(s.offset)el(box,'div','관측일 차이 포함 '+pct(s.offset));
}

function observationPanel(overview,rows,asOf,symbol,selectRow,chartFor,coverage){
 if(!validDay(asOf))return;
 const records=rows.map(row=>observationSplit(row,asOf));
 const comparisons=records.map((r,i)=>observationComparison(rows[i],r,asOf,chartFor));
 const count=records.filter(r=>r.later).length;
 const held=records.filter(observationHeld).length;
 if(!records.some(r=>r.date||r.later))return;
 const panel=fold(overview,asOf+' 기준 · 이후 자료 '+count+'개 · 수치 보류 '+held+'개');
 panel.className+=' route-split';
 el(panel,'p','전체 지표 기준 · 관측일이 앞서도 종가 전에 공개됐다는 뜻은 아닙니다. 참고값은 모델 계산에서 제외합니다.');
 const stats=rows.map(caseStats);
 const withCases=stats.some(s=>s?.total);
 const groups=[
  ['review','사후 자료 또는 수치 보류',r=>r.later||observationHeld(r)],
  ['later','사후 자료',r=>r.later],
  ['held','수치 보류',observationHeld],
  ['change','기준 관측값 변화',(_,i)=>comparisons[i].change],
  ['pair','이전 원문 연결',(_,i)=>comparisons[i].url],
  ['hold','변화 비교 보류',(_,i)=>comparisons[i].hold],
  ['parallel','출처·항목별 대조',(_,i)=>comparisons[i].separate&&!comparisons[i].separate.change],
  ['extra','별도 자료 변화',(_,i)=>comparisons[i].separate?.change],
  ['estimate','추정·전망 포함',r=>/추정|전망/.test(r.kind)],
  ['release','발표·보도일 연결',r=>r.event],
  ['same','기준일 당일 발표·보도',r=>r.event?.published===asOf],
  ['receipt','뉴욕연준 수집 기록',r=>r.receipt],
  ['direct','직접 입력',(_,i)=>rows[i].role==='직접 입력'],
  ['priorReports','두 값 모두 종료일 전 공개된 사례 있음',(_,i)=>stats[i]?.publication?.before>0],
  ['all','전체',()=>true]
 ].map(([id,label,test])=>[id,label,records.flatMap((r,i)=>test(r,i)?[i]:[])]).filter(([,,ids])=>ids.length);
 const mode=select(panel,'관측 자료',Object.fromEntries(groups.map(([id,label,ids])=>[id,label+' '+ids.length+'개'])));

 const limits=rows.map((row,i)=>historicalLimit(row.route.id,stats[i],asOf));
 const group=()=>groups.find(([id])=>id===mode.value);
 let level='';
 const buttons=[];
 if(withCases){
  const toggle=el(panel,'label','과거 유사 사례와 함께 보기');
  toggle.className='split-toggle';
  const check=el(toggle,'input');
  check.type='checkbox';
  toggle.prepend(check);
  const chips=el(panel,'div');
  chips.className='case-levels split-levels';
  chips.hidden=true;
  const hint=el(panel,'small','선택한 지표를 과거 사례에서 확인한 자료별로 나눴습니다. 비중은 전체 유사 사례에 부여된 v3 가중치의 합입니다. 참고 지표는 모델 계산에서 제외합니다.');
  hint.hidden=true;
  for(const [key,label] of Object.entries(levels)){
   const button=el(chips,'button',label);
   button.type='button';
   const count=el(button,'strong');
   buttons.push({key,button,count});
   button.onclick=()=>{level=level===key?'':key;render();};
  }
  check.onchange=()=>{
   level='';
   hint.hidden=chips.hidden=!check.checked;
   grid.classList.toggle('show-cases',check.checked);
   render();
  };
 }
 const subset=el(panel,'button');
 subset.type='button';
 subset.className='split-export';
 const current=()=>{
  const [id,label,ids]=group();
  return level?[id+'-'+level,levels[level],ids.filter(i=>evidenceLevel(stats[i])===level)]:[id,label,ids];
 };
 const grid=el(panel,'div');
 grid.className='split-grid';
 function render(){
  grid.replaceChildren();
  const members=group()[2];
  for(const {key,button,count} of buttons){
   const n=members.filter(i=>evidenceLevel(stats[i])===key).length;
   count.textContent=n;
   button.disabled=!n;
   button.setAttribute('aria-pressed',String(level===key));
  }
  const [id,label,ids]=current();
  subset.hidden=id==='all';
  subset.textContent=label+' '+ids.length+'개 CSV';
  for(const i of ids){
   const r=records[i],b=el(grid,'button');
   b.type='button';
   el(b,'strong',rows[i].route.label);
   el(b,'b',r.conflict||r.value||'비교 보류');
   const {change,hold,prior,separate}=comparisons[i];
   if(change)el(b,'span',change).className='split-change';
   if(prior)el(b,'span',prior);
   if(comparisons[i].basis)el(b,'span',comparisons[i].basis);
   if(hold&&!r.note.includes(hold))el(b,'span',hold);
   if(separate&&r.conflict){
    el(b,'span',separate.timing).className='split-extra';
   }else if(separate){
    const [a,z]=separate.points;
    el(b,'span',separateReference(rows[i].route.id,separate,asOf)||
     ['별도 참고',a.date+' ~ '+z.date,separate.basis,separate.change].filter(Boolean).join(' · ')).className='split-extra';
   }
   el(b,'span',[r.date,r.kind,r.note].filter(Boolean).join(' · '));
   el(b,'span',[r.source,r.other?.source].filter(Boolean).join(' / '));
   if(r.event)el(b,'span',r.event.published+' '+r.event.timing+' · '+r.event.source);
   if(r.receipt)el(b,'span','1.5 수집 '+r.receipt.collectedAt+' · 발표 시각과 별도');
   if(r.later)el(b,'span',laterCaption(r)).className='split-later';
   if(mode.value==='priorReports'){
    const ends=coverage(i)?.beforeEnds;
    if(ends?.length)el(b,'span','두 값 공개 확인 · 사례 종료일 '+ends.join(' / ')).className='split-extra';
   }
   if(grid.classList.contains('show-cases')){
    caseSummary(b,stats[i]);
    shareSummary(b,coverage(i));
    if(limits[i])el(b,'span',limits[i].slice(0,3).join(' · ')).className='split-limit';
   }
   b.onclick=()=>{overview.open=false;selectRow(rows[i]);};
  }
 }
 mode.onchange=()=>{level='';render();};
 panel.ontoggle=()=>{if(panel.open&&!grid.childElementCount)render();};
 const download=el(panel,'button','전체 '+rows.length+'개 관측일 대조 CSV');
 download.type='button';
 download.onclick=()=>save(records.map((_,i)=>i),'');
 subset.onclick=()=>{
  const [id,,ids]=current();
  save(ids,'-'+id);
 };
 function save(ids,suffix){
  saveRouteCsv(publicCsv([
  ['지수','전망 기준일','지표 ID','지표','활용','관측 기준','관측값(종가 전 공개 보장 없음)','보고·추정','출처','원문','구분','불일치 값(출처 순)','대조 출처','대조 원문','사후 기준','사후 표시값','사후 보고·추정','사후 출처','사후 원문','관측 근거·제약',
   '발표·보도일','발표 구분','발표 출처','발표 원문','뉴욕연준 수집 시각(UTC)','수집 원문','사후 자료 발표·보도일','사후 발표 구분','사후 발표 출처','사후 발표 원문',
   '기준 관측값 변화','이전 관측 근거','이전 관측 별도 원문','변화 비교 보류 사유','별도 대조 구분','별도 기준','별도 변화량(기본값 제외)','별도 시점 구분','별도 관측 A','A 원문','별도 관측 B','B 원문','비교 시작','비교 종료','비교 기준·제약','목표 범위 상한 원문',...(withCases?[...caseColumns,'수치 미확보 · 대조일 또는 발표일','대조 자료·구분','과거 수치 제약','대조 자료 원문',...Object.values(shareFields).map(label=>'전체 사례 가중치 대비 · '+label+' (%)'),'두 값 모두 종료일 전 공개 · 사례 종료일']:[])],
  ...ids.map(i=>{
   const r=records[i];
   const {change,hold,prior,url,separate:e}=comparisons[i];
   return [symbol,asOf,rows[i].route.id,rows[i].route.label,rows[i].role,r.date,r.value,r.kind,r.source,r.url,r.note,r.conflict,r.other?.source,r.other?.url,r.later?.date,r.later?.display,r.later?.kind,r.later?.source,r.later?.url,
   r.review?.url||r.excluded?.url||cutoffPoint(r.later,asOf)?.detail||(r.held?rows[i].reference.note:undefined),
   r.event?.published,r.event?.timing,r.event?.source,r.event?.url,r.receipt?.collectedAt,r.receipt?.url,
   r.laterEvent?.published,r.laterEvent?.timing,r.laterEvent?.source,r.laterEvent?.url,
   change,prior,url,hold,e?.type,e?.basis,e?.change,e?.timing,e?.points[0].text,e?.points[0].url,e?.points[1].text,e?.points[1].url,
   comparisons[i].start,comparisons[i].end,comparisons[i].basis,comparisons[i].upperUrl,...(withCases?[...caseFields(rows[i]),...(limits[i]??['','','','']),...Object.keys(shareFields).map(k=>coverage(i)?.[k]),coverage(i)?.beforeEnds?.join(' / ')]:[])];
  })
 ]),'InvestLab-'+symbol+'-'+asOf+'-observations'+suffix+'.csv');
 }
}

function routeOverview(box,rows,asOf,symbol,state,chartFor,selectRow,cases,market){
 const direct=rows.filter(r=>r.role==='직접 입력').length;
 const overview=fold(box,rows.length+'개 지표 한눈에 보기 · 직접 입력 '+direct+'개');
 observationPanel(overview,rows,asOf,symbol,selectRow,chartFor,i=>dates?.coverage(i));
 const finder=el(overview,'div');
 finder.className='route-finder';
 indexButtons(finder,symbol,state,'list');
 const search=el(finder,'input');
 search.type='search';
 search.value=state.query??'';
 search.placeholder='지표명 · 코드 · 출처 검색';
 search.setAttribute('aria-label',search.placeholder);
 const total=el(finder,'output');
 const controls=el(overview,'div');
 controls.className='route-filters';
 const dated=cases?.length&&rows.every(r=>r.caseCounts||r.input?.caseDirections);
 if(state.caseMode==='date'&&state.caseEnd&&!cases?.some(s=>s.end===state.caseEnd)){
  state.caseMode='history';
  delete state.caseEnd;
 }
 const history=caseOverview(overview,rows,state,refresh,dated);
 const dates=dated?dateReview(overview,rows,cases,asOf,market,state,refresh,symbol,(id,end,button)=>{
  overview.open=false;
  selectRow(rows.find(r=>r.route.id===id),{end,button});
 },(end,filter)=>openOverview(null,end,filter)):null;
 const reset=el(overview,'button','검색·필터 초기화');
 reset.type='button';
 reset.className='route-reset';
 const filters=[];
 reset.onclick=()=>{
  search.value=state.query='';
  history?.reset();
  controls.firstElementChild.click();
  search.focus();
 };
 const grid=el(overview,'div');
 grid.className='route-overview';
 const normalize=text=>text.toLowerCase().replace(/\s+/g,'');
 // Index the same receipts as the folded detail without opening the charts.
 // The input date and any separately cited report date are independent.
 const keywords=rows.map(({route,input,reference})=>{
  const pair=inputPairSource(input,asOf);
  const release=!input&&reference&&referenceRelease(route.id,reference);
  const cutoff=reference?.cutoff;
  return [route.id,route.label,route.source,input?.source,input?.date,
   input&&(input.estimated?'추정':'보고'),pair?.ticker,benchmarkSourceSymbol(pair?.ticker),
   pair?.file,pair&&input.previousDate,
   reference?.source,reference?.date,reference?.kind,release?.source,release?.published,
   cutoff?.source,cutoff?.date,cutoff?.prior?.date,cutoff?.alternate?.source,
   ...(reference?.comparisons??[]).flatMap(c=>[c.source,c.comparisonSource])]
   .filter(Boolean).map(normalize).join(' ');
 });
 const trends=new Set(),contexts=new Set(),separate=new Set();
 const dateFilter=f=>['전체','직접 입력','그 외'].includes(f.name);
 let active;
 function refresh(){
  dates?.sync();
  const byDate=dates&&state.caseMode==='date';
  const incompatible=f=>!dateFilter(f)||(f.name==='직접 입력'&&dates.referenceOnly())||
   (f.name==='그 외'&&dates.directOnly());
  if(byDate&&filters.some(f=>f.members===active&&incompatible(f))){
   filters[0].button.click();return;
  }
  const terms=search.value.toLowerCase().trim().split(/\s+/);
  const searched=keywords.map((text,i)=>{
   if(byDate&&!dates.include(i))return false;
   const index=byDate?normalize([rows[i].route.id,rows[i].route.label,dates.text(i)].join(' ')):history?.active()?text+' '+normalize(history.text(i)):text;
   return terms.every(term=>index.includes(term));
  });
  history?.updateCounts(i=>searched[i]&&(!active||active.includes(i)));
  const matches=searched.map((found,i)=>found&&(!history||history.include(i)));
  for(const {name,button,members} of filters){
   button.hidden=!!byDate&&!dateFilter({name});
   const count=members.filter(i=>matches[i]).length;
   button.textContent=name+' '+count;
   button.disabled=!count&&name!=='전체'&&active!==members;
  }
  reset.hidden=!terms[0]&&!history?.active()&&(!active||active===filters[0]?.members);
  let count=0;
  rows.forEach((row,i)=>{
   const visible=matches[i]&&(!active||active.includes(i));
   grid.children[i].hidden=!visible;
   if(visible)count++;
  });
  if(byDate)dates.updateCount(count);
  grid.dispatchEvent(new Event('resultschange'));
  total.textContent=count?count+' / '+rows.length+'개':'검색 결과 없음';
 }
 search.oninput=()=>{state.query=search.value;refresh();};
 for(const row of rows){
  const {route,input,reference,role}=row;
  const card=el(grid,'button');
  card.type='button';
  card.dataset.id=route.id;
  el(card,'span',route.label);
  const statusLine=el(card,'span');
  const display=routeDisplay(input,reference);
  el(card,'b',display);
  const {change,hold}=routeComparison(row);
  showComparison(card,row,asOf,{change,hold});
  const date=input?input.date:reference?.date;
  const kind=input?(input.estimated?'추정':'보고'):reference?.kind;
  const baseIndex=route.id===({NDX:'nasdaq100',SPX:'sp500'})[symbol];
  const status=[role==='미사용'?(baseIndex?'예측 대상 지수':'가중치 제외'):role];
  if(!input&&reference&&role!=='직접 입력')status.push('참고');
  const caveats=valueCaveats(row,asOf);
  if(caveats){
   status.push(caveats);
   keywords[grid.children.length-1]+=' '+normalize(caveats);
  }
  const {summary}=routeConflict(reference);
  statusLine.textContent=status.join(' · ');
  if(input||role==='직접 입력')statusLine.className='route-used';
  if(date||kind)el(card,'span',[date,kind].filter(Boolean).join(' · '));
  // CPI gaps prevent a monthly delta, but the published observations
  // remain valid on either side of a gap. Keep the hold visible.
  const cpiGap=['cpi_headline','cpi_core'].includes(route.id)&&hold==='전월 공표 공백 · 비교 제외';
  let chart;
  if(((change&&!hold)||cpiGap)&&!summary&&date&&date.slice(0,10)<=asOf){
   chart=chartFor(row);
   const policy=route.id==='fed_target_range';
   if(input||policy||!chartTiming(route.id,reference,asOf,chart)){
    if(addTrend(card,chart,date,display,route.id))trends.add(row);
   }
  }
  const context=displayComparisonContext(row,asOf,chart);
  if(context){
   contexts.add(row);
   keywords[grid.children.length-1]+=' '+normalize(context);
   el(card,'span',context).className='route-prior';
  }
  // A saved UTC fixing and a StatMuse calendar-day pair have different
  // clocks. Keep both labels in sync with the detail view.
  if(hold&&!input&&(!context||route.id==='btc')){
   const evidence=comparisonEvidence(route.id,reference,asOf,chart??chartFor(row));
   const note=separateReference(route.id,evidence,asOf);
   if(note){
    separate.add(row);
    keywords[grid.children.length-1]+=' '+normalize([note,evidence.basis,...evidence.points.map(p=>p.text)].join(' '));
    el(card,'span',note).className='route-secondary';
   }
  }
  if(history)caseSummary(card,history.items[grid.children.length-1]);
  card.onclick=()=>{
   overview.open=false;
   selectRow(row);
  };
 }
 // Filter the existing cards without changing the detail selection or the full CSV.
 for(const [name,match] of [
  ['전체',()=>true],
  ['직접 입력',r=>r.role==='직접 입력'],
  ['그 외',r=>r.role!=='직접 입력'],
  ['비교 보류',r=>routeComparison(r).hold],
  ['출처 충돌',r=>!!routeConflict(r.reference).summary],
  ['기준 종가 이후',r=>!r.input&&referenceAvailability(r.route.id,r.reference,asOf).later],
  ['추이 그래프',r=>trends.has(r)],
  ['비교값 표시',r=>contexts.has(r)],
  ['별도 참고',r=>separate.has(r)]
 ]){
  const members=rows.flatMap((row,i)=>match(row)?[i]:[]);
  const count=members.length;
  if(!count||count===rows.length&&name!=='전체')continue;
  const button=el(controls,'button',name+' '+count);
  button.type='button';
  filters.push({name,button,members});
  button.setAttribute('aria-pressed',String(name==='전체'));
  button.onclick=()=>{
   for(const item of controls.children)item.setAttribute('aria-pressed',String(item===button));
   state.filter=name;active=members;refresh();
  };
  if(state.filter===name)button.click();
 }
 controls.hidden=controls.childElementCount<2;
 refresh();
 return openOverview;
 function openOverview(card,end,filter){
  if(end&&dates?.selectDate(end,filter)){
   search.value=state.query='';
   history.showDate();
   controls.firstElementChild.click();
  }
  box.open=true;
  overview.open=true;
  const target=end?overview.querySelector('.case-date select'):card&&!card.hidden?card:overview.querySelector('summary');
  target.focus({preventScroll:true});
  target.scrollIntoView({block:target===card?'center':'start'});
 }
}

function caseDirectionList(parent,input,item){
 const rows=input.caseDirections;
 const ready=rows?.length&&rows.length===input.windows.total;
 const counts=el(parent,'div');
 counts.className='route-directions direction-counts';
 const read=directReader(input,item);
 const verified=new Map();
 const totals={same:0,opposite:0,flat:0};
 if(ready)for(const event of rows){
  const pair=read(event);
  if(!pair)continue;
  verified.set(event.end,pair);
  totals[pair.direction]++;
 }
 const {same,opposite,flat}=ready?totals:input.directions;
 const comparable=ready?verified.size:input.comparable;
 for(const [key,label,n] of [['same','같은 방향',same],['opposite','반대 방향',opposite],
  ['flat','보합 포함',flat],['excluded','비교 제외',input.windows.total-comparable]]){
  const button=el(counts,'button');
  button.type='button';button.disabled=!ready||!n;
  button.dataset.filter=key;
  button.setAttribute('aria-pressed','false');
  el(button,'span',label);
  el(button,'strong',n+'건');
 }
 for(const [reason,n] of shortReasons(input))el(parent,'p','비교 제외 · '+reason+' '+n+'건');
 if(!ready)return;
 const offsets=new Map((input.sessionOffsets??[]).map(o=>[o.end,o]));
 if(offsets.size){
  const filter=el(counts,'button');
  filter.type='button';filter.dataset.filter='offset';
  filter.setAttribute('aria-pressed','false');
  el(filter,'span','관측일 차이');
  el(filter,'strong',offsets.size+'건');
 }
 const format=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:6});
 const labels=directionLabels;
 const drawer=fold(parent,'사례 종료일별 비교 · '+rows.length+'건');
 const list=el(drawer,'ol');
 list.className='case-directions';
 for(const {end,from,to,status} of [...rows].sort((a,b)=>b.end.localeCompare(a.end))){
  const cell=el(list,'li');
  cell.dataset.end=end;
  cell.dataset.result=status;
  cell.dataset.group=verified.has(end)?status:'excluded';
  el(cell,'time',end).dateTime=end;
  el(cell,'b',verified.has(end)?labels[status]:from?'보고값·방향 대조 필요':'비교 제외');
  el(cell,'span',from?'관측 '+from+' → '+to:directionReason(input,end,status));
  if(!from||to>end)continue;
  const offset=offsets.get(end);
  if(offset&&offset.prior===from&&offset.last===to){
   cell.dataset.offset='true';
   el(cell,'span','지수 거래일 '+offset.indexPrior+' → '+end).className='offset-days';
  }
  const pair=verified.get(end);
  if(!pair)continue;
  const delta=caseDifference(input.id,pair);
  if(delta)el(cell,'span','보고 '+format.format(pair.fromValue)+' → '+format.format(pair.toValue)+' '+input.unit+
   ' · 증감 '+(delta.value>0?'+':'')+format.format(delta.value)+' '+delta.unit);
 }
 const summary=drawer.querySelector('summary');
 const title=summary.textContent;
 function filterCases(active){
  for(const button of counts.children)button.setAttribute('aria-pressed',String(button===active));
  const key=active?.dataset.filter;
  for(const cell of list.children)cell.hidden=key==='offset'?!cell.dataset.offset:!!key&&cell.dataset.group!==key;
  summary.textContent=active?active.firstElementChild.textContent+' · '+active.lastElementChild.textContent:title;
 }
 for(const button of counts.children)button.onclick=()=>{
  filterCases(button.getAttribute('aria-pressed')==='true'?null:button);
  drawer.open=true;
 };
 drawer.ontoggle=()=>{if(!drawer.open)filterCases(null);};
 return (mode,end)=>{
  if(['paired','complete','partial'].includes(mode)){
   const latest=[...list.children].find(cell=>cell.dataset.group!=='excluded');
   if(!latest)return;
   end=latest.dataset.end;
  }else if(mode!=='date'){
   if(summary.textContent.endsWith(' · 선택 사례'))filterCases(null);
   return;
  }
  parent.open=drawer.open=true;
  filterCases(null);
  for(const cell of list.children)cell.hidden=cell.dataset.end!==end;
  summary.textContent=end+' · 선택 사례';
  return parent;
 };

}

export function inputRoutePanel(parent,coverage,issued,symbol,asOf,model,market,cases,previous,shortcut,state={}){
 const rows=inputRoutes(coverage,issued,{...market,cases,previous},asOf);
 for(const r of coverage.roles??[]){
  const entry=rows.find(v=>v.route.id===r.id);
  if(entry&&r.role==='직접 입력'){
   entry.role=r.role;
   entry.reason=r.reason;
   const series=market.items?.get(r.id)?.rows;
   const base=r.id===({NDX:'nasdaq100',SPX:'sp500'})[symbol];
   const observation=series?.findLast(v=>base?v.date===asOf:v.date<asOf);
   if(observation&&!observation.estimated&&Number.isFinite(observation.value)){
    entry.modelObservation={...observation,source:observation.source||'Yahoo Finance'};
   }
  }
 }
 const box=fold(parent,'제안 · 지표별 출처와 모델 사용 여부');

 // Retain the same snapshot for the cards, selection and CSV. Build the
 // citations and charts only when the user opens the panel.
 const shares=issued&&market?.model==='consensus'?caseShares(cases,coverage.weights):null;
 let panel;
 const prepare=()=>panel??=renderRoutes(box,rows,symbol,asOf,model,market,state,
  cases?.map(s=>({...s,prior:previous?.get(s.end),share:shares?.get(s.end)})));
 box.ontoggle=()=>{if(box.open)prepare();};
 if(shortcut){
  shortcut.hidden=false;
  shortcut.textContent=rows.length+'개 지표 보기';
  shortcut.onclick=()=>prepare().openOverview();
 }
 if(state.position)prepare();
 return ()=>{box.ontoggle=null;panel?.dispose();};
}

function renderRoutes(box,rows,symbol,asOf,model,market,state,cases){
 // Cache only this index and publication snapshot. Never reuse across switches.
 const plots=new Map();
 function chartFor(row){
  const id=row.route.id;
  if(!plots.has(id))plots.set(id,row.input?
   directPlot(row.input,market?.items?.get(id),asOf,market?.fx):row.reference?.chart??referencePlot(id,asOf));
  return plots.get(id);
 }
 const byId=new Map(rows.map(row=>[row.route.id,row]));
 const openOverview=routeOverview(box,rows,asOf,symbol,state,chartFor,(row,origin)=>{
  if(selectRow(row,true,origin))return;
  picker.focus({preventScroll:true});
  back.scrollIntoView({block:'start'});
 },cases,market);
 if(!asOf)el(box,'p','게시 지수와 전망 기준일을 확인할 수 없어 보관된 공개 참고자료만 표시합니다.');
 else el(box,'small','선택한 공개 모델 기준입니다. 1.5 수집 경로와 실제 입력을 구분하며, 계정 자료는 조회하지 않습니다.');
 el(box,'small','1.5 공개 참고 · '+reviewEdition+' 및 게시 보조 환율 · 전망 기준일 이후 자료가 포함될 수 있으며 계산에서 제외합니다.');
 const conflicts=rows.filter(r=>routeConflict(r.reference).summary);
 if(conflicts.length){
  const notes=fold(box,'출처 충돌 상세 · '+conflicts.length+'개');
  notes.ontoggle=()=>{
   if(!notes.open)return;
   notes.ontoggle=null;
   for(const row of conflicts){
    const {route,reference:r}=row;
    if(r.conflict){
     const entry=el(notes,'p',route.label+' · '+r.date+' · '+r.source+' '+r.display+' · '+r.kind+' · '+r.note);
     conflictLinks(entry,row,asOf,chartFor);
    }
    for(const c of routeConflict(r).periods){
     const entry=el(notes,'p',route.label+' · '+c.conflictPeriod+' · '+c.detail);
     sourceLink(entry,' · '+c.comparisonSource+' ↗',c.comparisonUrl);
     sourceLink(entry,' · '+c.source+' ↗',c.url);
    }
   }
  };
 }
 const types=['직접 입력','혼합 ASP 가정','선행 배수 가정','변경 효력일 사용','발표일만 사용','미사용'];
 const groups=types.map(role=>[role,rows.filter(r=>r.role===role)]).filter(([,list])=>list.length);
 const review=disposition();
 if(review){
  const panel=fold(box,'제안 v171 · 원자료 확보 상태와 이용 조건');
  el(panel,'p',review.checkedOn+' KST · '+review.summary);
  el(panel,'small','47개 중 제약을 기록한 항목만 분류합니다. 특정 사이트의 유료 표시나 접속 실패만으로 지표 전체를 확보 불가로 판단하지 않습니다. 공급사별 재고는 별도 항목입니다.');
  for(const r of review.items){
   const name=rows.find(x=>x.route.id===r.id)?.route.label??'별도 공급사 재고';
   const detail=fold(panel,name+' · '+r.label);
   if(r.required)el(detail,'small','1.5 B690 대조 대상 · '+r.required);
   el(detail,'p',r.reason??sourceGap(r.id)?.reason??'원문 대조 필요');
   for(const c of r.constraints){
    const a=el(detail,'a',new URL(c.url).hostname+' · '+c.label+' · '+c.checkedOn+' 확인 · '+c.kind);
    a.href=c.url;a.target='_blank';a.rel='noopener noreferrer';
   }
  }
 }
 const gaps=rows.filter(({route})=>sourceGap(route.id));
 if(gaps.length){
  const summary=fold(box,'제안 · 1.5 B320 출처·정의 제약 '+gaps.length+'개');
  el(summary,'small','2026-12-30 조사 기준 · 공개 참고판 사용 여부와 원표 확인 여부를 구분합니다. 제약이 따로 적히지 않은 항목도 원본 일치가 보장되지는 않습니다.');
  for(const {route:r,role} of gaps){
   const {label,reference}=sourceGap(r.id);
   const detail=fold(summary,r.label+' · '+role);
   el(detail,'p',label);
   if(!reference)continue;
   el(detail,'small',[reference.asOf??reference.referenceNote??'기준일 미확인',reference.kind].join(' · '));
   for(const link of reference.links){
    if(!link.url?.startsWith('https://'))continue;
    const a=el(el(detail,'p'),'a',(link.source??link.method??'출처')+' →');
    a.href=link.url;a.target='_blank';a.rel='noopener noreferrer';
   }
  }
  el(summary,'p','별도 재고 항목 · '+sourceGap('inventory').label);
 }
 const filter=select(box,'활용 구분',Object.fromEntries(groups.map(([role,list])=>[role,role+' '+list.length+'개'])));
 el(box,'button','전체 47개 공개 모델 사용 내역 저장 · CSV').onclick=()=>{
  saveRouteCsv(routeCsv(rows,symbol,asOf,model,market,chartFor),
   asOf?'InvestLab-'+symbol+'-'+asOf+'-47.csv':'InvestLab-public-references-47.csv');
 };
 const back=el(box,'button','↑ 지표 목록으로');
 back.type='button';
 back.onclick=()=>openOverview([...box.querySelectorAll('.route-overview button')].find(b=>b.dataset.id===state.id));
 indexButtons(box,symbol,state,'detail');
 const detail=el(box,'div');
 detail.className='route-detail';
 const steps=el(detail,'div');
 steps.className='route-steps';
 const previous=el(steps,'button','‹ 이전 지표');
 const counter=el(steps,'output');
 const next=el(steps,'button','다음 지표 ›');
 previous.type=next.type='button';
 const grid=box.querySelector('.route-overview');
 let matches=[],openCase,showSelection;
 function selectRow(row,jump=false,origin){
  if(!row)return;
  if(filter.value!==row.role){
   filter.value=row.role;
   draw(row.route.id);
  }else if(state.id!==row.route.id){
   picker.value=row.route.id;
   showSelection();
  }
  const target=openCase?.(state.caseMode,origin?.end??state.caseEnd);
  if(origin){
   const sources=target?.querySelector('.case-evidence')?.parentElement;
   if(sources)sources.open=true;
  }
  section.querySelector('.case-jump')?.remove();
  if(!target||!jump)return;
  const nav=document.createElement('nav');
  nav.className='case-jump';
  nav.tabIndex=-1;
  nav.setAttribute('aria-label','과거 사례 지표 이동');
  el(nav,'strong',symbol+' · '+row.route.label);
  const i=matches.indexOf(row);
  function action(label,callback,disabled=false){
   const button=el(nav,'button',label);
   button.type='button';
   button.disabled=disabled;
   button.onclick=callback;
  }
  action(origin?'근거 목록으로':'목록으로',()=>{
   back.click();
   if(origin?.button.isConnected){
    origin.button.focus({preventScroll:true});
    origin.button.scrollIntoView({block:'center'});
   }
  });
  const directEnd=target.querySelector('.case-directions li:not([hidden])')?.dataset.end;
  if(directEnd&&box.querySelector('.case-date'))action(directEnd+' 전체 보기',()=>viewDate(directEnd));
  if(!origin&&i>=0&&matches.length>1){
   action('‹ 이전',()=>selectRow(matches[i-1],true),i===0);
   el(nav,'output',(i+1)+' / '+matches.length);
   action('다음 ›',()=>selectRow(matches[i+1],true),i===matches.length-1);
  }
  target.before(nav);
  nav.focus({preventScroll:true});
  nav.scrollIntoView({block:'start'});
  return true;
 }
 function viewDate(end){
  openOverview([...grid.children].find(card=>card.dataset.id===state.id),end);
 }
 function updateSteps(){
  const i=matches.findIndex(row=>row.route.id===state.id);
  steps.hidden=i<0||matches.length<2;
  previous.disabled=i<=0;
  next.disabled=i<0||i===matches.length-1;
  counter.textContent=i<0?'':(i+1)+' / '+matches.length;
  previous.onclick=()=>selectRow(matches[i-1]);
  next.onclick=()=>selectRow(matches[i+1]);
 }
 function readMatches(){
  matches=[...grid.children].filter(card=>!card.hidden).map(card=>byId.get(card.dataset.id));
  updateSteps();
 }
 grid.addEventListener('resultschange',readMatches);
 readMatches();
 const audit=routeChecks(box,rows);
 const picker=select(detail,'지표 선택',{});
 const section=el(detail,'article');
 function saveReceipt(){
  // Read synchronously before removal, even if a toggle event is still queued.
  const point=state.readings?.get(state.id);
  const receipt=section.querySelector('.reference-plot details');
  if(point&&receipt)point.open=receipt.open;
 }
 function draw(selectedId){
  picker.replaceChildren();
  const list=groups.find(([role])=>role===filter.value)[1];
  for(const {route} of list)picker.add(new Option(route.label,route.id));
  if(selectedId)picker.value=selectedId;
  function show(){
   saveReceipt();
   openCase=undefined;
   section.replaceChildren();
   const selected=list.find(v=>v.route.id===picker.value);
   const {route:r,input,window,sessions,reason,reference}=selected;
   state.id=r.id;
   // All navigation paths share the detail selection, including index switches.
   grid.querySelector('[aria-current]')?.removeAttribute('aria-current');
   grid.querySelector('[data-id="'+r.id+'"]').setAttribute('aria-current','true');
   updateSteps();
   audit.select(r);
   const head=el(section,'div');
   head.className='route-value';
   el(head,'strong',routeDisplay(input,reference));
   const {change,hold}=routeComparison(selected);
   showComparison(head,selected,asOf,{change,hold});
   const date=input?input.date:reference?.date;
   const kind=input?(input.estimated?'추정':'보고'):reference?.kind;
   el(head,'small',[date,kind,valueCaveats(selected,asOf),selected.role==='미사용'?'참고 · 계산 제외':selected.role].filter(Boolean).join(' · '));
   const chart=chartFor(selected);
   const evidence=!input&&comparisonEvidence(r.id,reference,asOf,chart);
   const secondary=separateReference(r.id,evidence,asOf);
   const sourceBox=secondary&&fold(head,'');
   if(sourceBox){
    const toggle=sourceBox.querySelector('summary');
    el(toggle,'span',secondary).className='route-secondary';
    toggle.title='별도 참고값 출처와 기준일';
   }
   const context=displayComparisonContext(selected,asOf,chart);
   if(context)el(head,'span',context).className='route-prior';
   const hosted=!input&&hostedPlot(r.id,asOf);
   const timing=!input&&chartTiming(r.id,reference,asOf,chart,hosted);
   if(timing)el(section,'p',timing).className='route-timing';
   if(chart){
    const figure=el(section,'div');
    figure.className='reference-plot';
    el(figure,'b',[r.label,chart.basis,chart.kind,input?'입력값 이력':'참고 전용'].filter(Boolean).join(' · '));
    const formatValue=input?v=>publicValue({...input,fields:[v],unit:''}).trim():
     chart.samples?v=>referenceValue(r.id,v):undefined;
    // Read the plotted series, not the headline (which can quote another edition).
    const pointValue=i=>Object.entries(chart.lines).flatMap(([unit,line])=>{
     if(!Number.isFinite(line[i]))return [];
     const value=formatValue(line[i]);
     return [unit.endsWith(' %')?unit.slice(0,-2)+' '+value+'%':value+' '+unit];
    }).join(' / ');
    const canvasBox=el(figure,'div');
    const citation=chart.samples&&fold(figure,'선택한 관측값 출처');
    const stamp=citation&&el(citation.querySelector('summary'),'span');
    if(stamp)stamp.className='observation-stamp';
    // Only reuse a point if both its observation date and source still match.
    const readings=state.readings??=new Map();
    const saved=readings.get(r.id);
    const locate=key=>key&&chart.samples?chart.samples.findIndex((p,i)=>
     chart.labels[i]===key.date&&p.url===key.url&&p.source===key.source):-1;
    const pointKey=i=>({date:chart.labels[i],url:chart.samples[i].url,source:chart.samples[i].source});
    const restored=locate(saved);
    const anchor=contextAnchor(r.id,chart,evidence);
    let dates,compare,contextJump,returnTo=-1,observed=restored>=0?restored:chart.labels.length-1;
    const onRead=citation?i=>{
     observed=i;
     const sample=chart.samples[i];
     if(returnTo>=0&&comparisonIndex(chart,returnTo)!==i)returnTo=-1;
     readings.set(r.id,{...pointKey(i),origin:returnTo>=0?pointKey(returnTo):undefined});
     const {published}=samplePublication(sample,asOf);
     stamp.textContent=[chart.labels[i],chart.kind,published&&published!==chart.labels[i]&&
      published+(sample.publicationKind==='공통 인용판'?' 공통 인용판':' 발표·보도')].filter(Boolean).join(' · ');
     if(!citation.open||!dates)return;
     dates.selectedIndex=i;
     const target=returnTo>=0?returnTo:comparisonIndex(chart,i);
     compare.hidden=target<0;
     compare.textContent=target<0?'':(returnTo>=0?'돌아가기 · ':'비교 기준 · ')+chart.labels[target];
     compare.onclick=()=>{
      if(target<0)return;
      returnTo=returnTo>=0?-1:i;
      selectPoint(target);
     };
     if(contextJump){
      const latest=chart.samples.length-1;
      const back=i===anchor.index;
      contextJump.hidden=i!==latest&&!back;
      const destination=back?latest:anchor.index;
      contextJump.textContent=(back?'마지막 관측':anchor.label)+' · '+chart.labels[destination];
      contextJump.onclick=()=>selectPoint(destination);
     }
     const {source,url,upperUrl,release,crossCheck,receipt,monthly,balance,decision}=chart.samples[i];
     const {detail,priorUrl}=pointEvidence(chart,i,asOf);
     citation.querySelectorAll('a').forEach(a=>a.remove());
     const link=el(citation,'a');
     link.href=url;link.target='_blank';link.rel='noopener noreferrer';
     link.textContent=[source,pointValue(i),detail].filter(Boolean).join(' · ');
     if(chart.pair&&chart.samples[i].endpoint&&chart.pair.url!==url){
      const file=el(citation,'a',' · 1.5 게시 파일 '+chart.pair.source+' ↗');
      file.href=chart.pair.url;file.target='_blank';file.rel='noopener noreferrer';
     }
     if(priorUrl&&priorUrl!==url){
      const previous=el(citation,'a',monthly?' · 전월 원문 ↗':' · 직전 관측 원문 ↗');
      previous.href=priorUrl;previous.target='_blank';previous.rel='noopener noreferrer';
     }
     if(sample.mood){
      const other=el(citation,'a',' · '+sample.mood.note+' ↗');
      other.href=sample.mood.url;other.target='_blank';other.rel='noopener noreferrer';
     }
     if(receipt){
      const other=el(citation,'a',' · '+receipt.note+' ↗');
      other.href=receipt.url;other.target='_blank';other.rel='noopener noreferrer';
     }
     if(crossCheck){
      const other=el(citation,'a',' · '+crossCheck.source+' · '+crossCheck.detail+' ↗');
      other.href=crossCheck.url;other.target='_blank';other.rel='noopener noreferrer';
     }
     if(balance?.priorReceipt){
      const {source,detail,url}=balance.priorReceipt;
      const previous=el(citation,'a',' · '+source+' · '+detail+' ↗');
      previous.href=url;previous.target='_blank';previous.rel='noopener noreferrer';
     }
     if(upperUrl){
      const upper=el(citation,'a');
      upper.href=upperUrl;upper.target='_blank';upper.rel='noopener noreferrer';
      upper.textContent=' · 상한 원문 ↗';
     }
     if(decision){
      const policy=el(citation,'a',' · '+decision.detail+' ↗');
      policy.href=decision.url;policy.target='_blank';policy.rel='noopener noreferrer';
     }
     if(release){
      const event=el(citation,'a');
      event.href=release.link;event.target='_blank';event.rel='noopener noreferrer';
      event.textContent=' · '+release.agency+' '+(balance?.week?.detail??
       release.day+(release.afterClose?' 장 마감 후':'')+' 발표')+' · 최초 발표값 여부 미확인 ↗';
     }
    }:undefined;
    const selectPoint=plot(canvasBox,chart.lines,chart.labels,[],{calendar:true,sources:chart.sources,breaks:chart.breaks,solid:true,step:r.id==='fed_target_range',formatValue,onRead,
     readingNote:i=>observationReading(chart.samples?.[i],asOf)});
    // Keep an explicitly opened receipt only for this exact observation.
    if(restored>=0&&saved.open)citation.open=true;
    if(restored>=0){
     returnTo=locate(saved.origin);
     selectPoint?.(restored);
    }
    if(citation&&selectPoint)citation.ontoggle=()=>{
     if(!citation.isConnected||!citation.open)return;
     if(!dates){
      dates=select(citation,'관측일 선택',chart.labels.map((label,i)=>
       [label,pointValue(i)].filter(Boolean).join(' · ')+(chart.samples[i].endpoint?' · '+chart.samples[i].endpoint:'')+(chart.samples[i].sameSource?' · 동일 출처 비교':'')));
      dates.onchange=()=>selectPoint(dates.selectedIndex);
      compare=el(citation,'button');
      compare.type='button';
      if(anchor){
       contextJump=el(citation,'button');
       contextJump.type='button';
      }
      const jump=el(citation,'button','↑ 선택한 지점으로');
      jump.type='button';
      jump.onclick=()=>{
       const canvas=canvasBox.querySelector('canvas');
       canvas.focus({preventScroll:true});
       canvas.scrollIntoView({block:'center'});
      };
      if(chart.notice)el(citation,'div',chart.notice);
     }
     onRead(observed);
    };
   }
   const summary=!input&&!chart&&(hosted?hostedCloseFacts(r.id,asOf,reference,hosted):reportFacts(r.id,asOf));
   if(summary){
    el(section,'b',summary.basis+' · '+summary.kind);
    const facts=el(section,'dl');facts.className='reference-facts';
    for(const [name,number] of summary.facts){
     const cell=el(facts,'div');
     el(cell,'dt',name);el(cell,'dd',number);
    }
    const details=fold(section,'핵심 수치 출처');
    if(summary.timing&&!hosted)el(details,'p',summary.timing);
    if(summary.comparisonNote)el(details,'p',summary.comparisonNote);
    if(summary.exclusions){
     const dates=fold(details,'Farside 공통 기간 공란 · 일별 순유입 계산 제외');
     for(const group of summary.exclusions)el(dates,'p',group);
    }
    for(const {label,url} of summary.citations){
     const link=el(el(details,'p'),'a',label+' ↗');
     link.href=url;link.target='_blank';link.rel='noopener noreferrer';
    }
   }
   if(hosted){
    const link=el(el(section,'p'),'a',hosted.source+' · '+hosted.detail+' 그래프 ↗');
    link.href=hosted.image;link.target='_blank';link.rel='noopener noreferrer';
   }

   if(evidence){
    const title=[evidence.type,evidence.change,evidence.timing].filter(Boolean).join(' · ');
    const drawer=sourceBox||fold(section,title);
    if(sourceBox)el(drawer,'p',title);
    drawer.classList.add('comparison-evidence');
    el(drawer,'p',evidence.basis);
    for(const point of evidence.points){
     const link=el(el(drawer,'p'),'a',point.text+' ↗');
     link.href=point.url;link.target='_blank';link.rel='noopener noreferrer';
    }
   }
   openCase=referenceCasePanel(section,selected,cases,asOf,box.querySelector('.case-date')?viewDate:null);
   const provenance=input||window||reference?fold(section,'수치 출처와 기준일 · 보고/추정'):section;
   if(window)el(provenance,'p',window.source+' · '+window.effective+' 기준 · 보고');
   const value=publicValue(input);
   if(input)el(provenance,'p',(value?value+' · ':'')+input.source+' · '+input.date+' · '+(input.estimated?'추정':'보고')+' · '+comparisonText(selected,input.description??'과거 지표 변화 비교'));
   const pair=inputPairSource(input,asOf);
   if(pair){
    if(pair.directions){
     const stats=fold(section,'과거 '+input.windows.total+'개 사례 · 지표 방향 비교');
     openCase=caseDirectionList(stats,input,market?.items?.get(input.id));
     el(stats,'small','두 시점의 지표 변화 방향을 비교합니다. 보합과 비교 제외 사례는 가중치 조정에 기여하지 않습니다.');
    }
    const receipt=fold(provenance,'직접 입력 근거 · '+pair.ticker);
    el(receipt,'p',pair.detail);
    const file=el(receipt,'a',pair.source+' ↗');
    file.href=pair.url;file.target='_blank';file.rel='noopener noreferrer';
   }
   if(input?.publicSourceUrl){
    const origin=el(el(provenance,'p'),'a','입력 출처 · '+input.source);
    origin.href=input.publicSourceUrl;origin.target='_blank';origin.rel='noopener noreferrer';
   }
   if(reference){
    if(reference.cutoff){
     const {detail,source,url,prior:previous,alternate}=reference.cutoff;
     const prior=el(provenance,'p',detail+' · ');
     const anchor=el(prior,'a',source);
     anchor.href=url;anchor.target='_blank';anchor.rel='noopener noreferrer';
     const second=alternate??previous;
     if(second&&second.url!==url){
      const link=el(prior,'a',' · '+(alternate?alternate.source:'직전 종가 원문')+' ↗');
      link.href=second.url;link.target='_blank';link.rel='noopener noreferrer';
     }
    }
    const line=el(provenance,'p','1.5 공개 참고 (입력 제외) · '+[referenceAvailability(r.id,reference,asOf).label,reference.date].filter(Boolean).join(' · ')+' · '+reference.display+' · '+reference.kind+' · ');
    const link=el(line,'a',reference.source);
    link.href=reference.url;link.target='_blank';link.rel='noopener noreferrer';
    const proof=reference.modelDateProof;
    if(proof&&proof.date===reference.date&&proof.published<=asOf)
     sourceLink(line,' · 모델 기준일 근거 · '+proof.source+' ↗',proof.url);
    if(reference.note||!input)el(provenance,'small',input?reference.note:comparisonText(selected,reference.note));
    if(!input&&!reference.cutoff){
     const reading=observationSplit(selected,asOf);
     if(reading.review){
      const saved=el(provenance,'p',reading.note+' · ');
      const link=el(saved,'a',reading.review.source);
      link.href=reading.review.url;link.target='_blank';link.rel='noopener noreferrer';
     }
     if(reading.archivedComparison){
      const saved=el(provenance,'p',[reading.date,reading.conflict||reading.value,reading.kind,reading.note].join(' · ')+' · ');
      const link=el(saved,'a',reading.source);
      link.href=reading.url;link.target='_blank';link.rel='noopener noreferrer';
      if(reading.excluded&&reading.excluded.url!==reading.url)
       sourceLink(saved,' · 제외 근거 · '+reading.excluded.source+' ↗',reading.excluded.url);
      if(reading.other){
       const second=el(saved,'a',' · '+reading.other.source);
       second.href=reading.other.url;second.target='_blank';second.rel='noopener noreferrer';
      }
     }
     const comparison=observationComparison(selected,reading,asOf,chartFor);
     // A published move can lack a comparable prior quote. Keep the
     // reason with its source instead of inferring a price from a rounded rate.
     if(comparison.change&&comparison.basis&&!comparison.url)
      el(provenance,'small',comparison.basis);
     if(comparison.url){
      const {start,end,url,upperUrl,basis}=comparison;
      const proof=el(provenance,'p',[start+' → '+end,basis].filter(Boolean).join(' · ')+' · ');
      proof.className='comparison-original';
      for(const [href,title] of [[url,upperUrl?'이전 하한':'이전 관측 원문'],[upperUrl,'이전 상한']]){
       if(!href?.startsWith('https://'))continue;
       const a=el(proof,'a',title+' ↗ ');
       a.href=href;a.target='_blank';a.rel='noopener noreferrer';
      }
     }
    }
    const comparisons=[...(reference.comparisons??[])];
    const event=!input&&releaseCitation(r.id,reference,asOf);
    if(event)comparisons.unshift(event);
    const sources=comparisons.length?fold(provenance,'출처별 상세 대조 · '+comparisons.length+'건'):section;
    if(comparisons.length)sources.ontoggle=()=>{
     if(!sources.open)return;
     sources.ontoggle=null;
     const months=comparisons.filter(c=>c.gpuMonth);
     let history;
     for(const {source,url,detail,comparisonSource,comparisonUrl,gpuMonth} of comparisons){
      if(gpuMonth&&!history)history=fold(sources,'H100 월별 호가 추정 · '+months.length+'개월');
      const parent=gpuMonth?history:sources;
      const entry=el(parent,'p');
      sourceLink(entry,source,url);
      if(comparisonSource&&comparisonUrl!==url)sourceLink(entry,' · '+comparisonSource+' ↗',comparisonUrl);
      el(parent,'small',detail);
     }
    };
    if(reference.comparisonUrl)el(el(provenance,'p'),'a',r.id==='nasdaq100_forward_pe'?'XTB 비교 원문':r.id==='nasdaq100_growth_margin'?'구성사 분기 실적 집계':'별도 CDX 거래 집계 원문').href=reference.comparisonUrl;
   }
   if(sessions.length)el(section,'p',sessions.join(' / ')+' · 발표 수치 제외');
   if(reason){
    const reasonBox=chart||hosted||summary?fold(section,'직접 입력 제외 사유'):section;
    const note=!input&&referenceUseNote(chart,hosted,summary,asOf);
    if(note)el(reasonBox,'p',note);
    el(reasonBox,'p','직접 입력 제외 · '+(reference?reason:comparisonText(selected,reason)));
   }
   const originInfo=fold(section,'1.5 수집 경로와 트래커 대조');
   el(originInfo,'p','1.5 '+r.modeLabel+' · '+r.source);
   el(originInfo,'small',r.scope);
   for(const {url,label,timing} of selected.reviewLinks){
    const a=el(el(originInfo,'p'),'a',label);
    a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    el(originInfo,'small',timing);
   }
   const gap=sourceGap(r.id);
   if(gap)el(originInfo,'p','1.5 B320 · '+gap.label);
   const review=checks[r.id];
   if(review){
    el(originInfo,'p','형님 트래커 값·출처 대조 '+review[0]+' · '+review[1]);
    el(originInfo,'small','2026-12-29 · 1.5 B192·B285 보관 기록'+(review[2]?' · 참고 '+review[2]:'')+' · 모델 반영과 원본 일치 판정은 별개입니다.');
   }
   const ref=trackerSourceRoute(r.id);
   if(ref){
    el(originInfo,'p',ref.asOf+' · '+ref.kind+' · '+ref.limitation);
    for(const link of ref.routes){
     const a=el(el(originInfo,'p'),'a',link.source+' →');
     a.href=link.url;a.rel='noopener noreferrer';a.target='_blank';
     el(originInfo,'small',link.method+' · '+link.access);
    }
   }
  }
  showSelection=show;
  picker.onchange=()=>{show();if(state.caseMode==='date')openCase?.(state.caseMode,state.caseEnd);};show();
 }
 filter.onchange=()=>{
  draw();
  if(state.caseMode==='date')openCase?.(state.caseMode,state.caseEnd);
 };
 const restored=rows.find(row=>row.route.id===state.id);
 if(restored)filter.value=restored.role;
 draw(restored?.route.id);
 const position=state.position;
 if(position==='detail'&&state.caseMode==='date')openCase?.(state.caseMode,state.caseEnd);
 delete state.position;
 if(position){
  box.open=true;
  const inList=position==='list';
  box.querySelector('.route-overview').closest('details').open=inList;
  const button=box.querySelectorAll('.route-indices')[inList?0:1].querySelector('[aria-pressed=true]');
  requestAnimationFrame(()=>{
   if(!button.isConnected)return;
   button.focus({preventScroll:true});
   button.scrollIntoView({block:'center'});
  });
 }
 return {dispose(){saveReceipt();audit.dispose();},openOverview};
}

// Excel truncates cells beyond 32,767 characters. Preserve short exports
// verbatim and group consecutive source citations only when necessary.
function referenceText(note,comparisons,urls){
 const limit=32767;
 const render=(group,indexed)=>[note,...comparisons.map(({source,detail,url,comparisonSource,comparisonUrl},i)=>{
  const prefix=group&&i>0&&source===comparisons[i-1].source?'':source+' · ';
  const link=indexed&&url&&(indexed==='all'||!prefix)?'참고 링크 '+(urls.indexOf(url)+1)+'번':url;
  const other=comparisonUrl&&comparisonSource&&comparisonUrl!==url?
   ' · '+comparisonSource+' · 참고 링크 '+(urls.indexOf(comparisonUrl)+1)+'번':'';
  return prefix+detail+' · '+link+other;
 })].filter(Boolean).join(' / ');
 const text=render(false,false);
 if(text.length<=limit)return text;
 const grouped=render(true,false);
 if(grouped.length<=limit)return grouped;
 // Retain inline links for distinct reports before indexing the entire list.
 const repeated=render(true,'repeated');
 return repeated.length<=limit?repeated:render(true,'all');
}

// Both public exports use the same release, chart and report citations.
// A direct input needs its actual market chart, never a reference substitute.
export function routeEvidence(id,ref,asOf,direct,chart=direct?null:referencePlot(id,asOf)){
 const comparisons=[...(ref?.comparisons??[])];
 if(ref?.cutoff){
  const {prior,url,source}=ref.cutoff;
  comparisons.unshift(ref.cutoff);
  if(prior&&prior.url!==url)comparisons.push({source,detail:prior.date+' 직전 종가 보고',url:prior.url});
 }
 const event=!direct&&releaseCitation(id,ref,asOf);
 if(event)comparisons.push(event);
 const evidence=direct?undefined:comparisonEvidence(id,ref,asOf,chart);
 if(evidence){
  const {type,basis,change,timing,points}=evidence;
  const [a,b]=points;
  comparisons.push({source:type,detail:[basis,change,timing,a.text].filter(Boolean).join(' · '),url:a.url},
   {source:'대조 근거',detail:b.text,url:b.url});
 }
 const hosted=!direct&&hostedPlot(id,asOf);
 const timing=!direct&&ref&&chartTiming(id,ref,asOf,chart,hosted);
 if(priceIds.includes(id)&&chart?.samples)comparisons.push(...priceCitations(chart.samples));
 if(chart?.notice)comparisons.push({source:chart.source,detail:chart.notice,url:chart.samples[0].url});
 for(const {crossCheck,receipt,balance,credit,session,published,source,url,date} of chart?.samples??[]){
  if(session&&published&&['dow','nasdaq'].includes(id))comparisons.push({source,url,
   detail:date+' 마감 보고 · '+session+' · 참고 전용'});
  if(credit)comparisons.push(credit);
  if(balance?.week)comparisons.push({source:'Federal Reserve H.4.1',detail:balance.week.detail,url:balance.week.url});
  if(crossCheck)comparisons.push(crossCheck);
  if(receipt&&!comparisons.some(c=>c.url===receipt.url&&c.detail.includes(receipt.note)))
   comparisons.push({source:'뉴욕연준 별도 수집 기록',detail:receipt.note,url:receipt.url});
 }
 if(hosted)comparisons.push({source:hosted.source,detail:hosted.detail+' · 외부 그래프',url:hosted.image});
 if(!direct)comparisons.push(...chartCitations(id,chart,asOf));
 if(timing)comparisons.push({source:'기준 구분',detail:timing,url:ref.url});
 const summary=!direct&&(hosted?hostedCloseFacts(id,asOf,ref,hosted):reportFacts(id,asOf));
 const useNote=!direct&&referenceUseNote(chart,hosted,summary,asOf);
 if(summary){
  const text=[summary.basis,summary.kind,...(summary.perSource?[]:summary.facts.map(pair=>pair.join(' ')))].join(' · ');
  for(const [i,{label,url}] of summary.citations.entries())
   comparisons.push({source:i?'근거':'핵심 수치',detail:i?label:text+' · '+label,url});
 }
 return {comparisons,hosted,evidence,useNote};
}

// Export public evidence only. Keep columns explicit so later internal
// metadata or raw observations cannot accidentally appear in a download.
export function routeCsv(rows,symbol,asOf,model,market,chartFor){
 const review=disposition();
 const withCases=rows.some(({input,caseCounts})=>input?.windows||caseCounts);
 const data=[['지수','기준일','모델','지표 ID','지표','공개 모델 활용','실제 입력 출처','입력 기준·발표일','보고·추정','발표일 대응','적용 또는 제외 사유','1.5 경로','1.5 출처','범위·제약','참고 링크','1.5 B192·B285 값·출처 대조 (2026-12-29)','대조 사유','참고 기록','직접 입력값','입력 단위','1.5 공개 참고값 (계산 제외 · '+reviewEdition+' 및 게시 보조 환율)','참고 기준일','참고 보고·추정','참고 출처','참고 원문','참고 제약',...(withCases?caseColumns:[])]];
 for(const row of rows){
  const {role,route:r,input:v,window,sessions,reason,reference:ref}=row;
  const pair=inputPairSource(v,asOf);
  const basis=reason??v?.description??'과거 지표 변화 비교';
  const chart=v&&r.id!=='usdkrw'?null:chartFor?chartFor(row):
   v?directPlot(v,market?.items?.get(r.id),asOf,market?.fx):ref?.chart??referencePlot(r.id,asOf);
  const context=observationContext(row,asOf,chart);
  const {comparisons,hosted,evidence,useNote}=routeEvidence(r.id,ref,asOf,!!v,chart);
  const links=trackerSourceRoute(r.id)?.routes.map(l=>l.url)??[];
  const receipts=row.reviewLinks??[];
  const urls=[...new Set([v?.url,v?.secondUrl,pair?.url,hosted?.url,window?.url,ref?.comparisonUrl,...comparisons.flatMap(c=>[c.url,c.comparisonUrl]),...links,...receipts.map(c=>c.url)].filter(Boolean))];
  const check=[...checks[r.id]],gap=sourceGap(r.id);
  const state=review?.items.find(v=>v.id===r.id);
  if(state)check[2]=[check[2],review.checkedOn+' '+state.label,state.required&&'1.5 B690 대조 대상 '+state.required,state.reason,...state.constraints.map(c=>c.label+' '+c.checkedOn+' '+c.kind+' '+c.url)].filter(Boolean).join(' · ');
  if(gap)check[2]=[check[2],'1.5 B320 (2026-12-30) '+gap.label].filter(Boolean).join(' · ');
  for(const {url,label,timing} of receipts){
   check[2]=[check[2],label,timing,'참고 링크 '+(urls.indexOf(url)+1)+'번'].filter(Boolean).join(' · ');
  }
  const observed=row.modelObservation;
  const value=v&&!v.currentOnly&&v.fields?.every(Number.isFinite)?v.fields.join(' / '):observed?.value??'';
  data.push([symbol,asOf,model,r.id,r.label,role,v?.source??observed?.source??window?.source,v?.date??observed?.date??window?.effective,
   v?(v.estimated?'추정':'보고'):window||observed?'보고':'',sessions.join(' / '),v||!ref?[comparisonText(row,basis),pair?.source,pair?.detail].filter(Boolean).join(' · '):[basis,useNote].filter(Boolean).join(' · '),
   r.modeLabel,r.source,r.scope,urls.join(' '),check[0],check[1],check[2],
   value,value?v?.unit??market?.items?.get(r.id)?.unit??'지수 포인트':'',ref?.display,ref?.date,ref?.kind,ref?.source,ref?.url,
   referenceText([ref&&!v?comparisonText(row,ref.note):ref?.note,referenceAvailability(r.id,ref,asOf).label,context,separateReference(r.id,evidence,asOf)].filter(Boolean).join(' · '),comparisons,urls),...(withCases?caseFields(row):[])]);
 }
 return publicCsv(data);
}
