import {reviewPrivatePolicyTiming} from '../analysis/phase2-private-policy-timing.mjs';
import {openRegisteredSchedule} from './common-alert-review-panel.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
import {reviewPolicyRateSourceComparison} from '../analysis/phase2-policy-rate-source-comparison.mjs';
import {reviewPolicyTransitionTiming} from '../analysis/phase2-policy-transition-timing.mjs';
import {reviewPolicyTransitionRevisions} from '../analysis/phase2-policy-transition-revision.mjs';
import {parseResearchInstant} from '../analysis/phase2-common-contracts.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const e=document.createElement(t);e.textContent=s;p.append(e);return e;};
const root=$('pfOutput'),status=$('pfStatus'),file=$('pfFile'),consent=$('pfConsent'),mode=$('pfMode'),cutoff=$('pfAsOf'),section=$('policyForecastStudy'),tab=$('institutionTab');
const names={'sep':'연준 SEP','institution':'투자기관','market':'시장 내재 전망','all-sources-comparable':'전체 비교 가능','partial-comparison':'일부 비교 가능','no-comparison':'비교 불가','pending':'기간 미완료','included':'포함','no-declared-record':'선언 기록 없음','availability-missing-or-late':'가용시각 누락/지연','ambiguous-latest-record':'최신판 중복','stale-record':'유효기간 경과','comparable-declared':'선언 비교 가능','unavailable':'미확인','first-hold-after-hike':'인상 후 첫 동결','first-cut':'첫 인하','first-hold':'첫 동결','declared-transition-observed':'선언 전환 관측','no-declared-decision':'선언 결정 없음','decision-unavailable':'결정 가용시각 미확인','prior-decision-unavailable':'직전 결정 미확인','inconsistent-declared-decision-chain':'결정 연결 불일치','no-declared-qualifying-transition':'조건 충족 결정 없음','declared':'선언 전망','ambiguous-latest':'최신 전망 중복','ambiguous-initial':'최초 전망 중복','no-declared-forecast':'선언 전망 없음','not-evaluated':'미평가','actual-earlier':'실측 더 이른 날짜','actual-later':'실측 더 늦은 날짜','within-declared-interval':'선언 범위 내','paired':'동일 표본 비교','no-distinct-revision':'별도 수정본 없음'};
const label=x=>names[x]??'미확인',fmt=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:3}):'미확인',val=x=>x??'미확인';
const details=section.querySelector(':scope > details');
let epoch=0;const valid=()=>{const t=parseResearchInstant(cutoff.value.trim());return t!==null&&t<=Date.now();};
let scheduleDialog=null;
function clear(){++epoch;scheduleDialog?.close();scheduleDialog=null;file.value='';root.replaceChildren();status.textContent='자료 미연결';}
function controls(){file.disabled=section.hidden||!details.open||!consent.checked||!valid();}
function reset(){clear();consent.checked=false;controls();}
function table(parent,headers){const wrap=add(parent,'div');wrap.className='institution-summary-scroll';const t=add(wrap,'table'),tr=add(add(t,'thead'),'tr');for(const s of headers)add(tr,'th',s).scope='col';return add(t,'tbody');}
function row(t,values){const tr=add(t,'tr');for(const v of values)add(tr,'td',String(v));}
function drawRate(r){add(root,'p','동일 연말 목표범위 중간값 · bp · 비교 차이는 더 낮은 선언 정밀도로 반올림합니다. 회의 확률, 선물가격 환산 및 통합 컨센서스 산출 없음.');for(const [k,n] of Object.entries(r.coverage))add(root,'p',label(k)+' '+n+'건');
 for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.targetYear+'년 · '+w.anchorAt+' · '+label(w.status));const t=table(d,['출처','종류','상태','금리 (bp)','정밀도 (bp)','발표시각','가용시각','경과일']);for(const x of w.sources)row(t,[x.sourceId,label(x.kind),label(x.status),fmt(x.valueBp),fmt(x.precisionBp),val(x.publishedAt),val(x.availableAt),fmt(x.ageDays)]);if(w.marketGapChanges)drawMarketGaps(d,w.marketGapChanges);if(w.institutionChanges)drawInstitutionChanges(d,w.institutionChanges);const q=table(d,['출처','비교 상태','SEP 대비 (bp)','비교 정밀도 (bp)','동시 발표']);for(const x of w.comparisons)row(q,[x.sourceId,label(x.status),fmt(x.differenceBp),fmt(x.comparisonPrecisionBp),x.exactSamePublicationInstant===true?'예':x.exactSamePublicationInstant===false?'아니오':'미확인']);}}
function drawTiming(r,v){add(root,'p','인상 후 동결은 인상 종료 확정이 아닙니다. 입력된 결정 전수와 최초 가용성은 미검증입니다. 수정 전망의 범위 확대와 적중 변화를 함께 표시합니다. 기관 순위 없음.');
 for(const [k,n] of Object.entries(r.coverage))add(root,'p',label(k)+' '+n+'건');
 for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.windowId+' · '+label(w.kind)+' · '+label(w.status));add(d,'p','선언 결정일 '+val(w.firstDeclaredDate)+' · 기준 '+w.anchorAt+' · 종료 '+w.endAt);drawMovement(d,w.movement);const t=table(d,['기관','상태','최초 ID','최신 ID','최신 예상 시작','최신 예상 종료','결과','범위 밖 일수']);for(const x of w.forecasts)row(t,[x.sourceId,label(x.status),val(x.firstForecastId),val(x.latestForecastId),val(x.expectedFrom),val(x.expectedTo),label(x.comparison),fmt(x.distanceOutsideIntervalDays)]);}
 for(const s of v.sources){const m=s.summary;add(root,'h4',s.sourceId+' · 동일 표본 '+m.pairedCount+'건');add(root,'p','개선 '+m.improved+'건 · 악화 '+m.worsened+'건 · 동일 '+m.unchanged+'건 · 범위 확대 '+m.widened+'건 · 축소 '+m.narrowed+'건');if(m.pairedCount){
  add(root,'p','새 적중 '+m.gained+'건 · 적중 상실 '+m.lost+'건 · 모두 적중 '+m.bothHit+'건 · 모두 빗나감 '+m.bothMiss+'건');
  add(root,'p','새 적중 중 범위 확대 '+m.gainedWider+'건 · 이 중 중앙이 결정일에 가까워지지 않은 경우 '+m.gainedWiderWithoutCloserMidpoint+'건');
  add(root,'p','중앙은 예상 시작일과 종료일의 중간입니다. 날짜 범위를 넓히면 중앙이 그대로여도 적중할 수 있습니다.');
 }
 const t=table(root,['전망','적중률 (%)','평균 범위 밖 절대일수','평균 범위 폭 (일)']);for(const [k,x] of [['최초',m.initial],['최신',m.latest]])row(t,[k,fmt(x.hitRate===null?null:x.hitRate*100),fmt(x.meanAbsoluteOutsideDays),fmt(x.meanIntervalWidthDays)]);const d=add(root,'details');add(d,'summary','수정 비교 및 제외 근거');const q=table(d,['창','상태','최초 ID','최신 ID','선언 결정일','수정 간격 (일)','최초 → 최신 범위 폭 (일)','최초 → 최신 중앙과 결정일 거리 (일)']);for(const x of s.audit)row(q,[x.windowId,label(x.status),val(x.initialForecastId),val(x.latestForecastId),val(x.declaredDecisionDate),fmt(x.revisionLagDays),
 x.initial?fmt(x.initial.intervalWidthDays)+' → '+fmt(x.latest.intervalWidthDays):'—',
 x.initial?fmt(x.initial.midpointDistanceDays)+' → '+fmt(x.latest.midpointDistanceDays):'—']);}}
consent.addEventListener('change',()=>{clear();controls();});mode.addEventListener('change',reset);cutoff.addEventListener('input',()=>{clear();controls();});$('pfClear').addEventListener('click',reset);
file.addEventListener('change',async()=>{const f=file.files[0],cut=cutoff.value.trim(),selected=mode.value;clear();const n=epoch;try{if(!consent.checked||section.hidden||!details.open||!valid()||!f||!f.size||f.size>4000000)throw Error('invalid');const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));if(n!==epoch||!consent.checked||cut!==cutoff.value.trim()||selected!==mode.value||section.hidden||!details.open)return;if(selected==='private-timing'){
 drawPrivateTiming(reviewPrivatePolicyTiming(p,{consent:true,asOf:cut}));
 status.textContent='계산 검토 완료 · 개인 보존 원문 시기 기록 · 실제 결과 평가 없음';return;
}
if(selected==='release'){
 const {reviewPreregisteredRelease}=await import('../analysis/phase2-preregistered-release-review.mjs');
 if(n!==epoch||!consent.checked||section.hidden||!details.open)return;
 drawRelease(reviewPreregisteredRelease(p,{consent:true,asOf:cut}));
 status.textContent='계산 검토 완료 · 등록 원본과 발표 시각 미검증';
 return;
}
const r=selected==='rate'?reviewPolicyRateSourceComparison(p,{consent:true,asOf:cut}):reviewPolicyTransitionTiming(p,{consent:true,asOf:cut});add(root,'p',(r.classification==='synthetic'?'합성자료':'사용자 제공 미검증 자료')+' · 기준 '+r.asOf+' · 계획 '+r.plannedCount+'건');if(selected==='rate')drawRate(r);else drawTiming(r,reviewPolicyTransitionRevisions(p,{consent:true,asOf:cut}));status.textContent='계산 검토 완료 · 실제 실증 및 모델 반영 없음';}catch{if(n===epoch){root.replaceChildren();status.textContent='검토 보류: 이용조건·기준시각·파일 형식을 확인하세요.';}}});
function syncTab(){section.hidden=!['comparison','monetary','performance'].includes(tab.value);reset();}tab.addEventListener('change',syncTab);new MutationObserver(records=>{if(!details.open||records.some(r=>r.oldValue!==null))reset();else controls();}).observe(details,{attributes:true,attributeFilter:['open'],attributeOldValue:true});window.addEventListener('pagehide',reset);syncTab();

function drawMovement(parent,m){
 if(!m)return;
 const names={earlier:'앞당김',later:'늦춤',mixed:'혼재',unchanged:'시점 동일'};
 const section=add(parent,'section');section.dataset.forecastMovement='true';
 add(section,'h4','기준시점까지의 전망 변화 · 비교 '+m.pairs.length+'곳 · 제외 '+m.excluded+'곳');
 if(!m.pairs.length)return;
 add(section,'p','최초·최신 발표를 비교합니다. 음수는 예상일을 앞당긴 경우입니다. 속도는 발표 간 하루당 예상 구간 중앙의 이동 일수입니다.');
 const t=table(section,['기관','예상 시기','시작 이동 (일)','종료 이동 (일)','발표 간격 (일)','중앙 이동 속도','최신 발표 (UTC)']);
 for(const x of m.pairs)row(t,[x.sourceId,names[x.direction],x.from,x.to,fmt(x.elapsedDays),fmt(x.midpointDaysPerDay),x.latestAt]);
 add(section,'p','예상 범위가 달라진 기관 중 최신 발표 시각이 같은 묶음 '+m.simultaneous.length+'개 · 실제 수정이 일어난 시각과 다를 수 있습니다.');
 for(const g of m.simultaneous)add(section,'p',g.at+' · '+names[g.direction]+' · '+g.sources.join(', '));
}

function drawInstitutionChanges(parent,changes){
 const section=add(parent,'section');section.dataset.institutionChanges='true';
 const labels={up:'상향',down:'하향',mixed:'방향 혼재',unchanged:'신규 발표 · 수치 유지',
  reused:'기존 발표 재사용',gap:'관측 공백','precision-changed':'표시 정밀도 변경'};
 add(section,'h4','기관별 연말 전망 변화');
 add(section,'p','같은 대상 연도의 직전 기준시점 '+changes.fromAnchor+'과 비교합니다. 발표 간 하루당 변화는 두 발표 사이의 평균입니다.');
 const t=table(section,['기관','이전 ID','현재 ID','상태','변화 (bp)','발표 간격 (일)','하루당 변화 (bp)']);
 for(const x of changes.rows)row(t,[x.sourceId,val(x.fromId),val(x.toId),labels[x.status],
  ...[x.changeBp,x.elapsedDays,x.bpPerDay].map(n=>n===null?'—':fmt(n))]);
 for(const g of changes.simultaneous)add(section,'p','같은 시각에 발표한 변경 전망 · '+g.at+' · '+labels[g.direction]+' · '+g.sources.join(', '));
}

function drawMarketGaps(parent,changes){
 const box=add(parent,'section');
 box.dataset.marketGaps='true';
 add(box,'h4','시장 내재금리와 연준 전망의 격차 변화');
 add(box,'p','같은 연말 기준으로 시장에서 SEP를 뺀 값을 비교합니다. 격차의 크기는 각 시점에 표시한 반올림 값으로 계산합니다.');
 const reasons={gap:'직전 또는 현재 비교 자료 부족','precision-changed':'표시 정밀도 변경',reused:'양쪽 모두 이전 발표 재사용'};
 for(const c of changes){
  const prefix=c.sourceId+' · '+c.fromAnchor+' 대비 ';
  if(c.status!=='compared'){add(box,'p',prefix+reasons[c.status]);continue;}
  const update=c.marketUpdated?(c.sepUpdated?'양쪽 갱신':'시장만 갱신'):'SEP만 갱신';
  const size=c.absoluteChangeBp===0?'크기 동일':Math.abs(c.absoluteChangeBp)+'bp '+(c.absoluteChangeBp>0?'확대':'축소');
  add(box,'p',prefix+update+' · '+fmt(c.before)+' → '+fmt(c.after)+'bp · '+size+(c.crossed?' · 상하 관계 역전':''));
 }
}

mode.add(new Option('경제지표 사전 등록과 발표 결과','release'));
mode.add(new Option('개인 보존 기관 금리 전환 예상 시기','private-timing'));
function drawPrivateTiming(r){
 const box=add(root,'section');box.id='pfPrivatePolicyTiming';
 add(box,'h4','개인 보존 기관 금리 전환 예상 시기');
 add(box,'p','개인 연구 기록 '+r.reviewedAt+' · 원문 판본 '+r.documentCount+'개 · 예상 시기 기록 '+r.expectationCount+'건 · 실제 결과 평가 0건');
 add(box,'p','기관 전망 원래 정밀도만 표시합니다. 날짜 미명시는 미확인으로 유지하고, 연말 금리에서 회의일을 추론하지 않습니다. 예상 마지막 인상과 실제 인상 종료는 별개입니다. 실측 최초 공개시각·내용·권리 독립 인증 아님. 서버·공유·모델 전송 없음.');
 const labels={'expected-last-hike':'예상 마지막 인상','hold-span':'예상 동결 기간','expected-first-cut':'예상 첫 인하','further-tightening':'추가 긴축 전망','easing-period':'완화 전망 기간','conditional-pause':'조건부 동결 전망'};
 const scenarios={baseline:'기본 전망',conditional:'조건부 전망',unspecified:'시나리오 미명시'};
 const precision={month:'월 단위',quarter:'분기 단위',year:'연 단위',unspecified:'시기 미확인'};
 for(const doc of r.records){
  const a=add(box,'article');a.dataset.privatePolicyNumber=doc.number;
  add(a,'h4',doc.number+'번 '+doc.providerName+' · PDF '+doc.pages.join(', ')+'쪽');
  add(a,'p','발행 표기 '+(doc.publicationDate??'미확인')+' ('+({day:'일',month:'월',unknown:'미확인'}[doc.publicationPrecision]??doc.publicationPrecision)+')');
  const l=add(a,'a','공식 원문 출처');l.href=doc.sourceUrl;l.target='_blank';l.rel='noopener noreferrer';l.referrerPolicy='no-referrer';
  for(const e of doc.expectations){
   const item=add(a,'div');item.dataset.privatePolicyEvent=e.type;
   const t=e.timing,range=t.from===null?'미확인':t.from===t.to?t.from:t.from+' ~ '+t.to;
   add(item,'p',labels[e.type]+' · '+scenarios[e.scenario]+' · '+range+' ('+precision[t.precision]+') · 실제 결과 미평가');
   add(item,'p',e.summary);if(e.condition!==null)add(item,'p','명시 조건: '+e.condition);
  }
 }
}
function drawRelease(r){
 const a=r.originalPlan,g=r.registration;
 const text=s=>{const el=add(root,'p',s);el.style.overflowWrap='anywhere';};
 const condition=c=>c?'조건 충족':'조건 미충족';
 const states={'pending-release':'발표 대기','cancelled-before-release':'발표 전 취소','release-schedule-time-unknown':'직전 예정 시각 미확인','declared-release-linked':'발표 연결'};
 add(root,'h4',a.metric+' · '+a.period+' · '+a.unit);
 text((r.classification==='synthetic'?'모의 자료':'사용자 입력')+' · '+r.asOf+' · '+states[r.status]);
 const show=add(root,'button','이 사건의 일정만 공통 알림에서 검토');
 show.type='button';show.id='pfReviewSchedule';show.style.minHeight='44px';
 const revision=epoch;
 show.onclick=()=>{
  if(revision!==epoch||!consent.checked||!details.open||section.hidden||cutoff.value.trim()!==r.asOf)return;
  const dialog=openRegisteredSchedule(r.agenda);
  scheduleDialog=dialog;
  dialog?.addEventListener('close',()=>{if(scheduleDialog===dialog)scheduleDialog=null;},{once:true});
 };
 text('등록 '+a.registeredAt+' · 중요도 '+({high:'높음',medium:'보통',low:'낮음'})[g.importance]);
 text('최초 예정 '+a.scheduledAt+' · '+(r.scheduleChanged?'일정 변경':'최초 일정 유지')+' · 기준 시점의 일정 '+(r.scheduleBeforeRelease?.scheduledAt??'미확인'));
 text('가설 · '+a.hypothesis+' · '+(a.operator==='gte'?'≥ ':'≤ ')+a.threshold);
 text('전제 · '+g.assumptions);
 text('재검토 조건 · '+g.reconsideration);
 text('등록 예상치 '+val(a.expected)+' · 근거 '+val(g.expectedSourceUrl));
 const missing={pending:'발표 대기',unavailable:'가용 자료 없음','not-declared':'자료 미등록',ambiguous:'동시 자료 상충'};
 for(const [title,x] of [['등록 시점',r.registrationConsensus],['발표 직전',r.releaseConsensus]]){
  text(title+' 시장 예상치 · '+(x.record?x.record.value+' · 가용 '+x.record.availableAt:missing[x.status]??'미확인'));
 }
 const f=r.initial;
 if(!f){text('최초 발표값 검토 보류');return;}
 text('최초 발표 '+f.value+' · '+condition(f.condition)+' · 가용 '+f.availableAt);
 text('최초 발표와의 차이 (발표값 − 예상치) · 등록 예상 '+fmt(f.vsExpected)+' / 등록 시점 시장 '+fmt(f.vsRegistrationConsensus)+' / 발표 직전 시장 '+fmt(f.vsConsensus));
 text('최초 발표 근거 · '+f.sourceUrl);
 for(const v of r.revisions)text('수정 '+v.version+'판 · '+v.value+' · '+condition(v.condition)+' · 최초 대비 '+fmt(v.revisionFromInitial)+' · 가용 '+v.availableAt+' · 사후 비교만 적용');
 text('전후 '+g.reactionWindowMinutes+'분 이내 반응 '+r.reactions.length+'건 · 기관 전망 수정 연결 '+r.revisionLinks.filter(l=>l.status==='linked-declared-revision').length+'건 · 인과관계 미확인');
 text('일정 '+g.eventId+' · 최초 '+g.scheduleVersion+'판 · 직전 일정 대비 발표 시차 '+fmt(r.scheduleDeviationMinutes)+'분');
 if(r.reactions.length){
  const t=table(root,['지표','발표 전','발표 후','변화','관측 구간','가용시각']);
  for(const x of r.reactions)row(t,[({yield2y:'2년 금리 (%)',yield10y:'10년 금리 (%)'})[x.kind]??x.kind,fmt(x.before),fmt(x.after),fmt(x.delta)+(x.deltaUnit==='bp'?'bp':'%'),x.beforeAt+' ~ '+x.afterAt,x.availableAt]);
 }
 const reasons={scope:'비교 조건 불일치',ambiguous:'동시 발표 중복','late-before':'이전 전망 가용 지연','early-after':'발표값 가용 전 수정','after-target':'목표 기간 경과','base-unavailable':'수익률 기준일 미확보'};
 for(const x of r.revisionLinks){
  const item=add(root,'details');
  item.style.overflowWrap='anywhere';
  add(item,'summary',x.institution+' · '+researchIndexLabel(x.ticker)+' · '+x.target+' · '+(reasons[x.exclusion]??'수정 연결'));
  add(item,'p',x.beforeId+' → '+x.afterId+' · 가용 '+x.beforeAvailableAt+' → '+x.afterAvailableAt);
  if(!x.exclusion)add(item,'p',x.before+' → '+x.after+(x.unit==='qualitative'?'':' · 변화 '+fmt(x.change)+(x.unit==='return_pct'?'%p':'포인트')));
  add(item,'p','기록 '+x.recordedAt+' · 입력 사유 '+x.declaredReason+' · '+x.sourceUrl);
 }
 text('반응 시간 범위 밖 '+r.unmatchedReactionCount+'건 · 직접 연결되지 않은 수정 메모 '+r.unlinkedForecastNotes.length+'건');
}
