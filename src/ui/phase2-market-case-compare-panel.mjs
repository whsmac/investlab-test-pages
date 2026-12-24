import {researchIndexLabel} from './phase2-research-display.mjs';
import {renderCaseCauses} from './phase2-case-causes-panel.mjs';
import {compareCauseNotes} from '../analysis/phase2-case-causes.mjs';
import {notebookEventResearchState,notebookEventSummaries,onNotebookSummaryChange} from './phase2-event-notebook-panel.mjs';
import {compareCaseConditions,compareMarketCases,cohortMembers,replayCasePoint} from '../analysis/phase2-market-case-compare.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={event:'하락 기준 충족',control:'하락 기준 미충족 (대조)',unknown:'미확인',same:'동일 방향',match:'일치',different:'불일치',common:'선택 사건 공통', 'single-case':'선택 사건 중 1건',some:'일부 사건',none:'일치 없음',insufficient:'분류 보류',increasing:'증가',decreasing:'감소',unchanged:'유지'};
const outcomeStatus={'missing-anchor':'기준일 미확보','cutoff-limited':'비교 기준일 제한','insufficient-followup':'후속 관측 부족','numeric-limit':'수치 범위 초과',complete:'완결'};
const cohortStatus={'eligible':'비교 가능','outcome-unknown':'결과 미확인','outside-evaluation':'검증기간 밖','overlap-excluded':'중첩 제외','overlap-unresolved':'중첩 미확인 제외'};
const overlapLabel=c=>c.overlap?'관측 중첩':c.overlapUnresolved?'중첩 미확인':'제공 관측창 중첩 없음';
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확인';
let data=null,epoch=0,refreshCaseNotes=null;
function clear(){closeCaseNotes();refreshCaseNotes=null;++epoch;$('mcFile').value='';$('mcOutput').replaceChildren();$('mcStatus').textContent=data?'지수 자료 연결 · 비교 JSON 선택':'지수 자료 미연결';}
export function setMarketCaseData(next){data=next;clear();$('mcConsent').checked=false;$('mcConsent').disabled=!data;$('mcFile').disabled=true;}
function table(root,headers){const w=add(root,'div');w.className='wave-scroll';const t=add(w,'table'),h=add(add(t,'thead'),'tr');for(const s of headers)add(h,'th',s);return add(t,'tbody');}
function row(body,vals){const tr=add(body,'tr');for(const s of vals)add(tr,'td',String(s));}
function render(r,packet,causes){
 const root=$('mcOutput'),counts=Object.fromEntries(['event','control','unknown'].map(k=>[k,r.cases.filter(c=>c.outcome===k).length]));
 add(root,'p',researchIndexLabel(r.ticker)+' · 비교 기준 '+r.comparisonDate+' · 이후 '+r.horizon+' 입력 관측일 · 기준 종가 대비 -'+r.thresholdPct+'%');
 add(root,'p','하락 기준 충족 '+counts.event+'건 · 하락 기준 미충족 (대조) '+counts.control+'건 · 미확인 '+counts.unknown+'건');
 add(root,'p','비교 기준일 종가 '+(r.current.anchorPresent?'입력자료 있음':'미확보')+' · 실시간/실제 현재 시장 미검증');
 const priority=add(root,'section');priority.id='mcMobileSummary';add(priority,'h3','사례별 주요 결과');
 const detailButtons=new Map();
 for(const c of r.cases){const card=add(priority,'article');card.dataset.mcPriorityCase=c.id;add(card,'h4',c.id+' · '+c.date);add(card,'p',labels[c.outcome]+' ('+outcomeStatus[c.outcomeStatus]+') · 최저 종가 기준 변화 '+(c.minReturnPct===null?'미확인':fmt(c.minReturnPct)+'%'));add(card,'p','관측 '+c.observed+'/'+r.horizon+'개 · '+overlapLabel(c)+' · 방향 일치율 '+(c.pathComparison.descriptiveAgreementPct===null?'미확인':fmt(c.pathComparison.descriptiveAgreementPct)+'%'));const btn=add(card,'button','세부 연구 펼쳐보기');btn.type='button';detailButtons.set(c.id,btn);}
 renderCaseConditions(root,r);
 renderCaseCauses(root,r,packet,causes);
 const s=table(root,['지표','원수치 조건','하락군 일치/불일치/미확인','대조군 일치/불일치/미확인','선택 사건 분류','비교 기준일 D-1']);
 for(const x of r.summary)row(s,[x.label,labels[x.direction],...['event','control'].map(k=>['match','different','unknown'].map(v=>x[k][v]).join('/')),labels[x.pattern],labels[x.current]]);
 renderSensitivity(root,r);
 const dc=r.directionCohort;const cr=add(root,'section');cr.id='mcDirectionCohort';add(cr,'h3','선행징후 탐지성과 · 선택 사례 연구');
 if(!dc)add(cr,'p','고정 방향 가설 및 검증 계획 미제공 · 판단 보류');
 else{add(cr,'p','개발 종료 '+dc.developmentThrough+' · 검증 '+dc.evaluationFrom+' ~ '+dc.evaluationTo+' · 비교 가능 '+dc.eligibleCount+'/'+dc.plannedCount+'건');add(cr,'p',Object.entries(dc.statusCounts).map(([k,v])=>cohortStatus[k]+' '+v+'건').join(' · '));add(cr,'p','D-1 활성 조건 기준 · 미확인 별도 · 선택 표본/자료/거래일 독립 검증 전 · 실제 성과 아님');add(cr,'p','오경보율 = 대조군 중 오경보 / 확인된 대조군 · 경보 중 오경보 비율 = 오경보 / 확인된 활성 경보 · 활성 0건은 미확인');const rate=v=>v===null?'미확인':fmt(100*v)+'%',bounds=v=>v?v.map(rate).join(' ~ '):'미확인';const mt=table(cr,['지표','적중/미탐','오경보/정상 대조','미확인 사건/대조','탐지율','미탐률','오경보율','확인된 활성 경보','경보 중 하락군 비율','경보 중 오경보 비율','자료 확보율','미확인 포함 탐지율 범위','미확인 포함 오경보율 범위']);for(const m of dc.metrics)row(mt,[m.label,m.tp+'/'+m.fn,m.fp+'/'+m.tn,m.unknownEvent+'/'+m.unknownControl,rate(m.recall),rate(m.missRate),rate(m.falsePositiveRate),m.knownAlertCount,rate(m.precision),rate(m.falseDiscoveryRate),rate(m.coverage),bounds(m.recallBounds),bounds(m.falsePositiveBounds)]);const at=table(cr,['사례','지표','검증 상태','D-1 조건','최초 활성 체크포인트','마지막 활성 구간 시작 체크포인트','최초 하락 기준 충족일','선행 달력일']);for(const a of dc.audit)for(const s of a.signals)row(at,[a.id,s.label,cohortStatus[a.status],({'present':'활성','absent':'비활성','unknown':'미확인'})[s.state],s.firstActiveAt??'미확인',s.activeRunStartAt??'미확인',a.firstBreachDate??'미확인',fmt(s.leadCalendarDays)]);}
 if(dc)renderAudit(cr,r);
 const cp=add(cr,'details');cp.id='mcCompoundCohort';add(cp,'summary','단일 지표와 복합 선행징후 비교');
 if(!dc?.compound)add(cp,'p','사전 선언된 복합 가설 미제공 · 비교 보류');
 else{
  const x=dc.compound,rate=v=>v===null?'미확인':fmt(100*v)+'%',pp=v=>v===null?'미확인':fmt(100*v)+'%p',states={present:'활성',absent:'비활성',unknown:'미확인'};
  add(cp,'p','기준 지표 '+x.baselineId+' · 복합 '+x.indicatorIds.join(', ')+' (모두 활성) · 동일 비교 표본 '+x.pairedCount+'/'+x.eligibleCount+'건 · 미확인 제외 사건 '+x.unknownEvent+' / 대조 '+x.unknownControl+'건');
  const t=table(cp,['조건','적중/미탐','오경보/정상 대조','탐지율','미탐률','오경보율','확인된 활성 경보','경보 중 하락군 비율','경보 중 오경보 비율']);
  for(const [label,m] of [['단일 기준',x.baseline],['복합 조건',x.compound]])row(t,[label,m.tp+'/'+m.fn,m.fp+'/'+m.tn,rate(m.recall),rate(m.missRate),rate(m.falsePositiveRate),m.knownAlertCount,rate(m.precision),rate(m.falseDiscoveryRate)]);
  add(cp,'p','복합−단일 탐지율 차이 '+pp(x.recallDelta)+' · 오경보율 차이 '+pp(x.falsePositiveRateDelta)+' · 선택 표본의 기술 비교, 실제 예측 개선 증명 아님');
  const d=table(cp,['사례','결과','포함 여부','단일/복합 조건','단일/복합 선행 달력일','미확인 사유']);
  for(const r of x.rows)row(d,[r.id,labels[r.outcome],r.status==='eligible'?'검토 대상':'제외',states[r.baseline]+' / '+states[r.compound],fmt(r.baselineLeadDays)+' / '+fmt(r.compoundLeadDays),r.reason==='common-or-missing-lineage'?'공통/누락 원본':r.reason==='unavailable'?'자료 미확보':'—']);
  add(cp,'p','서로 다른 선언 분야·출처 및 근거 ID를 요구합니다. 독립성 인증은 아니며 실제 경보, 수익률, 확률 또는 자동 모델 반영은 하지 않습니다.');
 }
 const dg=add(cr,'details');dg.id='mcFailureDiagnostics';add(dg,'summary','미탐·오경보 및 자료 부족 원인 검토');
 if(!dc?.diagnostics)add(dg,'p','검증 계획 미제공 · 진단 보류');
 else{
  const x=dc.diagnostics,cl={hit:'적중',miss:'미탐','false-alarm':'오경보','correct-control':'정상 대조',unavailable:'판단 불가',excluded:'검증 제외'},cond={'persistence-not-met':'지속 조건 미충족','exit-condition-met':'해제 조건 충족','entry-condition-not-met':'진입 조건 미충족','active-at-cutoff':'기준시점 활성','unavailable-or-incomparable':'자료 미확보/비교 불가','revised-or-nonadvancing':'수정/비진행 관측','same-observation-not-counted':'반복 관측',unknown:'미확인'},changes={unchanged:'동일','false-alarm-filtered':'오경보 제거','hit-lost':'기존 적중 상실',unavailable:'공동 비교 불가',excluded:'검증 제외','unexpected-transition':'추가 점검 필요'};
  add(dg,'p','지표별 평가 횟수 (사례 수 아님): '+Object.entries(x.indicatorEvaluationCounts).map(([k,v])=>cl[k]+' '+v).join(' · '));
  if(x.pairCounts)add(dg,'p','단일→복합 사례별 변화: '+Object.entries(x.pairCounts).map(([k,v])=>changes[k]+' '+v).join(' · '));
  const t=table(dg,['사례','결과','지표','판정','기준시점 조건','방향 백분위 / 진입·해제 기준','지속 관측 / 최소','이전 활성 / 미확인 표본','관측일']);
  for(const r of x.rows)for(const i of r.indicators)row(t,[r.id,labels[r.outcome],i.indicatorId,cl[i.classification],cond[i.condition]??i.condition,fmt(i.orientedPercentile)+' / '+fmt(i.enterPercentile)+'·'+fmt(i.exitPercentile),i.distinctObservationCount+' / '+i.minObservations,i.earlierActiveChecks+' / '+i.unknownChecks,i.observationDate??'미확인']);
  if(x.pairCounts){const p=table(dg,['사례','단일 / 복합','변화','미활성·미확인 구성지표','자료 제한','이전 복합 활성 / 미확인']);for(const r of x.rows){const z=r.paired;row(p,[r.id,cl[z.baseline]+' / '+cl[z.compound],changes[z.change],z.blockingIndicators.join(', ')||'—',z.reason==='common-or-missing-lineage'?'공통/누락 원본':z.reason==='unavailable'?'자료 미확보':'—',z.earlierActiveChecks+' / '+z.unknownChecks]);}}
  add(dg,'p','조건 미충족은 기록상 판단 경로일 뿐 실제 금융충격의 원인이 아닙니다. 사후 결과는 진단용이며 당시 모델의 입력이나 수정에 사용하지 않습니다.');
 }
 const relation=table(root,['사례',...r.summary.map(x=>x.label+' D-1 방향 비교')]);for(const c of r.cases)row(relation,[c.id,...c.currentRelations.map(x=>labels[x.relation])]);
 const price=add(root,'details');price.id='mcPricePaths';add(price,'summary','기준일 이전 주가·이동평균 경로 비교');
 add(price,'p','동일 지수의 기준일 직전 20·60개 입력 관측만 비교합니다. 기준일과 이후 종가 제외. 첫 종가=100, 같은 관측 순서로 비교하며 거래일·원본 인증은 하지 않습니다. 중첩 구간은 독립 표본이 아닙니다.');
 const state={complete:'비교 가능',insufficient:'관측 부족','missing-anchor':'기준일 미확보','numeric-limit':'수치 범위 초과'},side={above:'상회',below:'하회',equal:'동일'};
 const describe=p=>p.observed+'/'+p.window+' ('+(p.startDate??'—')+'~'+(p.endDate??'—')+') · '+state[p.status];
 const pair=(h,c,k)=>fmt(h[k])+' / '+fmt(c[k]);
 for(const c of r.cases){const d=add(price,'section');d.dataset.priceCase=c.id;add(d,'h4',c.id+' · '+c.date);
 const t=table(d,['관측 창','과거 구간','현재 구간','방향 일치','정규화 경로 평균 절대 차이 (%p)','수익률 % (과거/현재)','최대 낙폭 % (과거/현재)','마지막 종가의 이동평균 대비 % (과거/현재)','이평 위치 비교','중첩']);
 for(const q of c.pricePathComparison){const h=q.historical,n=q.current;row(t,[q.window+'개',describe(h),describe(n),q.sameSteps===null?'미확인':q.sameSteps+'/'+q.totalSteps,fmt(q.meanAbsoluteGapPct),pair(h,n,'returnPct'),pair(h,n,'maxDrawdownPct'),pair(h,n,'maGapPct'),q.maSideRelation===null?'미확인':side[h.maSide]+' / '+side[n.maSide]+' · '+labels[q.maSideRelation],q.overlap?'있음':'없음']);t.lastElementChild.dataset.priceWindow=String(q.window);}
 }
 add(price,'p','경로 차이는 기술 통계입니다. 위험지표·발생 원인과의 합성 점수, 예측확률 또는 검증된 유사사례 순위가 아닙니다.');
 const pathSection=add(root,'details');pathSection.id='mcEvidencePaths';add(pathSection,'summary','현재와 과거 금융충격의 위험지표 경로 비교');
 const ps=r.pathComparisonSummary;add(pathSection,'p','선택한 지표의 D-90·60·30·14·7·1 원수치 방향 비교입니다. 하락 기준 충족 '+ps.event+'건 / 대조 '+ps.control+'건 완전 비교 가능 (중첩 제외). 자료 부족 '+ps.incomplete+'건 · 결과 미확인 '+ps.unknownOutcome+'건 · 기간 중첩 '+ps.overlapExcluded+'건 · 미완결 창 중첩 미확인 '+ps.overlapUnresolved+'건. 항목은 중복될 수 있습니다.');
 add(pathSection,'p','동일 출처·근거는 그룹으로 묶습니다. 모든 비교점이 확보되고 최소 두 분야·두 그룹이 있어야 기술적 방향 일치율을 표시합니다. 일치율은 금융위기 발생확률·인과·검증된 순위가 아닙니다. 관측 반복과 표본 사이 연속 상태는 독립 사건으로 간주하지 않습니다.');
 const pt=table(pathSection,['사례','하락 결과','분야/원본 그룹','동일/상이/미확인 그룹 관측점','방향 일치율 %','기간 중첩']);
 for(const c of r.cases){const q=c.pathComparison;row(pt,[c.id,labels[c.outcome],q.domainCount+'/'+q.sourceGroupCount,q.sameChecks+'/'+q.differentChecks+'/'+q.unknownChecks+' (전체 '+q.expectedChecks+')',fmt(q.descriptiveAgreementPct),overlapLabel(c)]);}
 add(pathSection,'p','변화 속도를 계산한 두 관측일 사이가 겹치거나 끝점을 공유하면 별도 집계에서 제외합니다. 지표별로 겹치지 않는 비교점을 최대한 남기며, 개수가 같으면 D-1에 가까운 시점을 우선합니다. 위의 전체 일치율과 별도이며 독립 표본 검증은 하지 않습니다.');
 const selection={unknown:'자료 부족','shared-window':'과거와 현재 구간 중첩',reused:'다른 비교점과 중첩',kept:'비중복 채택'};
 const span=(a,b)=>a&&b?a+' ~ '+b:'미확인';
 for(const c of r.cases){
  const d=add(pathSection,'details');add(d,'summary',c.id+' · 지표별 관측 경로');
  for(const i of c.pathComparison.indicators){
   const q=i.distinctRates;
   add(d,'p',i.label+' · 비중복 '+q.kept+'개 (동일 방향 '+q.same+' · 불일치 '+q.different+') · 과거와 현재 중첩 '+q.shared+' · 다른 비교점과 중첩 '+q.reused+' · 미확인 '+q.unknown).dataset.distinctRates=i.indicatorId;
  }
  const t=table(d,['지표','체크포인트','방향 비교','비중복 집계','과거/현재 변화·일','변화 차이 (현재-과거)','과거/현재 같은 방향 관측일수','과거 변화 구간','현재 변화 구간']);
  for(const i of c.pathComparison.indicators)for(const [j,p] of i.points.entries())row(t,[i.label,'D-'+p.days,labels[p.relation],selection[i.distinctRates.decisions[j]],fmt(p.historicalRate)+' / '+fmt(p.currentRate)+(p.unit?' '+p.unit:''),fmt(p.rateDifference),fmt(p.historicalStreakDays)+' / '+fmt(p.currentStreakDays),span(p.historicalPriorDate,p.historicalObservationDate),span(p.currentPriorDate,p.currentObservationDate)]);
 }
 const b=table(root,['사례','기준일','결과','자료 상태','확보 관측점','최저 기준 대비 %','종료일','기간 중첩']);
 for(const c of r.cases)row(b,[c.id,c.date,labels[c.outcome],outcomeStatus[c.outcomeStatus],c.observed,fmt(c.minReturnPct),c.endDate??'미확인',overlapLabel(c)]);
 for(const c of [...r.cases,r.current]){const d=add(root,'details');d.dataset.mcCaseDetail=c.id??'current';const summary=add(d,'summary',(c.id??'비교 기준일')+' · '+c.date);const btn=detailButtons.get(c.id);if(btn)btn.onclick=()=>{d.open=true;summary.focus();d.scrollIntoView({block:'start'});};const t=table(d,['지표','조건','가장 이른 일치 체크포인트','D-90','D-60','D-30','D-14','D-7','D-1']);
 for(const x of c.rules)row(t,[x.label,labels[x.direction],x.earliestMatchingOffset===null?'미확인':'D-'+x.earliestMatchingOffset,...x.points.map(p=>p.scope==='outside-research-period'?'범위 밖':labels[p.state])]);
 const h=table(d,['체크포인트','일치','불일치','미확인','모든 조건']);for(const p of c.simultaneous)row(h,['D-'+p.days,p.matched,p.different,p.unknown,labels[p.all]]);
 const e=table(d,['지표','체크포인트','관측일','가용시각','출처 ID','단위','근거 참조']);for(const x of c.rules)for(const p of x.points)row(e,[x.label,'D-'+p.days,p.observationDate??'미확인',p.availableAt??'미확인',p.sourceId??'미확인',p.unit??'미확인',p.evidenceRef??'미확인']);}
 $('mcStatus').textContent='선택 사례 및 대조군 연구 · 실제 자료/거래일/표본 독립성 미검증 · 확률/경보 없음';
}
$('mcConsent').onchange=()=>{clear();$('mcFile').disabled=!data||!$('mcConsent').checked;};$('mcClear').onclick=()=>{clear();$('mcConsent').checked=false;$('mcFile').disabled=true;};$('mcFile').onchange=async()=>{const f=$('mcFile').files[0];clear();const n=epoch;try{if(!f||f.size>4000000||!data||!$('mcConsent').checked)throw Error('자료 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!data||!$('mcConsent').checked)return;const {causeNotes=[],...packet}=p;
 const opts={consent:true,asOf:new Date().toISOString()};
 const result=compareMarketCases(packet,data,opts);
 render(result,packet,compareCauseNotes(result,causeNotes,opts));}catch(e){if(n===epoch)$('mcStatus').textContent='비교 보류: '+e.message;}};setMarketCaseData(null);

function renderSensitivity(root,r){
 const box=add(root,'details');box.id='mcSensitivity';box.style.overflowWrap='anywhere';
 add(box,'summary','중첩·결과 미확인 제외 전후 비교 · 제외 '+r.excluded.length+'건');
 add(box,'p','제공된 관측 구간 기준입니다. 하락 사례가 두 건 미만이거나 방향을 모르는 하락 사례가 있으면 분류를 보류합니다. 독립성이나 예측력은 확인되지 않았습니다.');
 for(const item of r.excluded)add(box,'p',item.id+' · '+cohortStatus[item.reason]);
 const contrast={'also-control':'대조군에도 일치 사례 있음','no-control-match':'선택 대조군 일치 없음',unknown:'대조군 일치 여부 미확인'};
 for(const x of r.summary){
  const v=x.sensitivity;
  add(box,'h4',x.label+' '+labels[x.direction]+' · '+labels[x.pattern]+' → '+labels[v.pattern]);
  add(box,'p',contrast[v.contrast]);
  for(const [name,group] of [['하락군',v.drops],['대조군',v.controls]]){
   add(box,'p',name+' · '+['match','different','unknown'].map(k=>labels[k]+' '+group[k].length+'건'+(group[k].length?' ('+group[k].join(', ')+')':'')).join(' · '));
  }
 }
}

function renderAudit(root,r){
 const dc=r.directionCohort,box=add(root,'details');box.id='mcAudit';box.style.overflowWrap='anywhere';
 add(box,'summary','오경보·미탐 사례와 분모 확인');
 function choose(parent,name,entries){
  const label=add(parent,'label',name+' '),select=add(label,'select');
  select.style.maxWidth='100%';
  for(const [id,title] of entries)add(select,'option',title).value=id;
  return select;
 }
 const choices=dc.metrics.map(m=>[m.indicatorId,m.indicatorId+' '+m.label]);
 if(dc.compound)choices.push(['baseline','공통 표본 단일 '+dc.compound.baselineId],['compound','공통 표본 복합']);
 const condition=choose(box,'검증 조건',choices);
 const ratios=[
  ['fpr','대조군 중 오경보','fp','tn'],['fdr','활성 경보 중 오경보','fp','tp'],
  ['miss','하락군 중 미탐','fn','tp'],['recall','하락군 중 적중','tp','fn'],['precision','활성 경보 중 적중','tp','fp']
 ];
 const metric=choose(box,'비율',ratios),out=add(box,'div');
 const names={tp:'적중',fn:'미탐',fp:'오경보',tn:'정상 대조',unknown:'방향 미확인',unpaired:'공통 표본 미확인',...cohortStatus};
 function draw(){
  out.replaceChildren();
  const rows=cohortMembers(r,condition.value);
  const [,,a,b]=ratios[metric.selectedIndex],n=rows.filter(x=>x.bucket===a).length,d=n+rows.filter(x=>x.bucket===b).length;
  add(out,'h4',n+' / '+d+'건 · '+(d?fmt(100*n/d)+'%':'분모 없음 · 산출 보류'));
  add(out,'p','비급락 사례의 기준까지 거리는 후속 최저 수익률과 급락 기준의 차이입니다.');
  for(const k of [a,b,...Object.keys(names).filter(k=>k!==a&&k!==b)]){
   const members=rows.filter(x=>x.bucket===k);if(!members.length)continue;
   add(out,'h4',(k===a?'분자 및 분모':k===b?'분모에만 포함':'분모 제외')+' · '+names[k]+' '+members.length+'건');
   for(const x of members)add(out,'p',[x.id,x.date,x.end?'관측 종료 '+x.end:null,x.min===null?null:'최저 '+fmt(x.min)+'%',x.first?'첫 하락 기준 도달 '+x.first:null,x.margin===null?null:'기준까지 '+(x.margin<0.005?'0.005%p 미만':fmt(x.margin)+'%p')].filter(Boolean).join(' · '));
  }
 }
 condition.onchange=metric.onchange=draw;draw();
 const replay=add(root,'details');replay.id='mcReplay';replay.style.overflowWrap='anywhere';
 add(replay,'summary','과거 시점별 사전 신호 다시 보기');
 add(replay,'p','선택한 UTC 시점의 선언 자료를 사용합니다. 결과는 D-1 기준으로만 평가합니다.');
 const selected=choose(replay,'사례',r.cases.map((c,i)=>[i,c.id+' '+c.date]));
 const when=choose(replay,'사전 시점',r.cases[0].checkpointScope.map((v,i)=>[i,v.label]));
 const body=add(replay,'div');
 const state={active:'활성',candidate:'후보',released:'해제','not-met':'미충족',unknown:'미확인',present:'활성',absent:'비활성'};
 function show(){
  body.replaceChildren();
  const c=r.cases[selected.selectedIndex],i=when.selectedIndex;
  if(!c.checkpointScope[i].inScope){add(body,'p','연구 범위 밖');return;}
  const point=replayCasePoint(c,i);
  add(body,'h4',point.label+' · '+point.asOf);
  for(const s of point.signals){
   add(body,'p',s.id+' · '+state[s.state]+' · 방향 보정 백분위 '+fmt(s.percentile)+' · 연속 관측 '+s.count+'건');
   add(body,'p','관측 '+(s.observed??'미확인')+' · 가용 '+(s.available??'미확인')+' · 판본 '+(s.version??'미확인'));
  }
  if(point.compound)add(body,'p','복합 조건 · '+state[point.compound]);
 }
 selected.onchange=when.onchange=show;show();
}

function closeCaseNotes(){
 const d=$('mcNoteDialog');if(d){d.close();d.remove();}
}
onNotebookSummaryChange(()=>{closeCaseNotes();refreshCaseNotes?.();});
function renderCaseConditions(root,r){
 const box=add(root,'details');box.id='mcConditions';box.style.overflowWrap='anywhere';
 add(box,'summary','과거와 비교 기준일의 조건 대조 · 연결 연구노트');
 const choose=label=>{
  const s=add(add(box,'label',label+' '),'select');s.style.cssText='max-width:100%;min-height:44px';return s;
 };
 const cases=choose('과거 사례'),offset=choose('사전 시점');
 r.cases.forEach((c,i)=>{add(cases,'option',c.date+' '+c.id).value=i;});
 for(const p of r.current.rules[0].points)add(offset,'option','D-'+p.days).value=p.days;
 offset.value='1';
 const notes=add(box,'section'),out=add(box,'div');
 const selected=()=>({...r.cases[cases.selectedIndex],ticker:r.ticker});
 refreshCaseNotes=()=>{
  notes.replaceChildren();
  const e=selected(),state=notebookEventResearchState(e);
  const count=state.active+state.completed;
  if(!count){add(notes,'p',state.connected?'지수·사건 ID·날짜가 모두 일치하는 노트 없음':'로컬 연구노트 미연결');return;}
  const open=add(notes,'button','연결 연구노트 '+count+'건 보기');open.type='button';open.style.minHeight='44px';
  open.onclick=()=>{
   const records=notebookEventSummaries(selected());
   if(!records.length||!$('mcConsent').checked)return;
   closeCaseNotes();
   const dialog=add(document.body,'dialog');dialog.id='mcNoteDialog';
   dialog.style.cssText='box-sizing:border-box;width:min(92vw,640px);max-height:80vh;overflow:auto;overflow-wrap:anywhere';
   dialog.setAttribute('aria-label','연결 연구노트');
   const close=add(dialog,'button','닫기');close.type='button';close.onclick=closeCaseNotes;
   add(dialog,'h3',researchIndexLabel(e.ticker)+' · '+e.date+' · '+e.id);
   add(dialog,'p','현재 연결된 로컬 기록입니다. 당시 신호와 성과 계산에는 사용하지 않습니다.');
   for(const v of records){
    add(dialog,'h4',v.title);
    add(dialog,'p',v.id+' · '+v.status+' · v'+v.version+' · 근거 '+v.evidenceCount+'건');
   }
   dialog.onclose=()=>dialog.remove();dialog.showModal();
  };
 };
 function show(){
  closeCaseNotes();refreshCaseNotes();out.replaceChildren();
  const i=cases.selectedIndex,j=offset.selectedIndex,c=r.cases[i];
  const rows=compareCaseConditions(r,i,Number(offset.value));
  const stamp=s=>s.inScope?s.asOf.slice(0,10):'연구 범위 밖';
  add(out,'p','과거 '+stamp(c.checkpointScope[j])+' / 비교 '+stamp(r.current.checkpointScope[j])+' · UTC 일말 기준');
  const categories={both:'양쪽 충족',past:'과거만 충족',current:'비교 기준일만 충족',neither:'양쪽 미충족',unknown:'비교 보류'};
  for(const [key,label] of Object.entries(categories)){
   const members=rows.filter(x=>x.category===key);if(!members.length)continue;
   add(out,'h4',label+' · '+members.length+'개');
   for(const v of members){
    const rule=r.summary.find(x=>x.indicatorId===v.indicatorId);
    const desc=p=>p.state==='unknown'?'미확인':labels[p.direction]+' ('+p.observationDate+')';
    add(out,'p',rule.label+' · 조건 '+labels[rule.direction]+' · '+desc(v.past)+' / '+desc(v.current));
    if(v.sharedObservation||v.sharedReference)add(out,'p',[v.sharedObservation?'동일 관측일':'',v.sharedReference?'동일 근거 ID':'','독립 사례로 해석 주의'].filter(Boolean).join(' · '));
   }
  }
 }
 cases.onchange=offset.onchange=show;show();
}
