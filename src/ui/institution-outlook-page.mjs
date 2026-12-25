import {mountOfficialSep} from './phase2-institution-official-sep-panel.mjs';
import {mountPublicResearchReturn} from './public-research-return.mjs';
import {buildInstitutionPublicReturn} from '../analysis/institution-public-return.mjs';
import {showAuditRows} from './directional-audit-list.mjs';
import {watchFormat,readWatchlist,watchFields} from '../analysis/institution-watchlist.mjs';
import {storedRevisionDetails} from '../analysis/phase2-stored-institution-revisions.mjs';
import {drawStoredRevisions} from './stored-revision-chart.mjs';
import {mountPacketDiff} from './institution-packet-diff-panel.mjs';
import {registryScopeCoverage,visibleInstitutionComparisons,institutionCoverage,institutionScopeOptions,classifyInstitutionScope} from '../analysis/phase2-institution-group-summary.mjs';
import {reviewCollectionPacket} from '../analysis/phase2-institution-collection.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
import {institutionPublicationSince} from '../analysis/shared-compose-context.mjs';
import {setResearchComposeSelection} from './shared-compose-selection.mjs';
import {reviewInstitutionContribution,reviewInstitutionContributionHorizons,segmentInstitutionContributionByRegime,segmentInstitutionContributionByAge} from '../analysis/phase2-institution-model-comparison.mjs';
import {setPremiseStatements,setPremiseMarket,mountRevisionReason} from './phase2-institution-premises-panel.mjs';
import {chartDateAxis,mountEventRange} from './phase2-event-range-chart.mjs';
import {drawHistoricalEventMarkers} from './historical-event-overlay.mjs';
import {publicationEventDaySpan} from '../analysis/phase2-institution-publication-event-axis.mjs';
import {showExpandedCandidatePopup} from './expanded-candidate-history-overlay.mjs';
import {renderInstitutionTimeline,clearInstitutionTimeline,configureInstitutionPublicationEvents,clearInstitutionExpandedReferences,renderInstitutionRevisionSelection} from './phase2-institution-target-timeline-panel.mjs';
import {PRIORITY_GROUPS} from '../analysis/phase2-institution-registry.mjs';
import {summarizeInstitutionGroups,latestInstitutionSources} from '../analysis/phase2-institution-group-summary.mjs';
import {boundedSessions} from '../analysis/phase2-bounded-sessions.mjs';
import {summarizeInstitutionCoverage,buildInstitutionHistory,buildInstitutionPerformanceSummary,buildInstitutionEventResearch,readExternalAnalystPacket,compareExternalAnalystForecasts,appendExternalAnalystStatement,listExternalAnalystStatements,reviewForecastEvidenceReadiness} from '../analysis/phase2-institution-history.mjs';
import {parseManualEventCsv} from '../analysis/phase2-manual-event-csv.mjs';
import {readTargetDisplayPacket,inspectTargetDisplay,reviewInstitutionUnitConversion} from '../analysis/phase2-institution-outlook.mjs';
// Initial navigation surface; real institution collection/comparison remains D6.
const messages={
 comparison:'확보된 검증 주가지수 기관 전망 없음 · 목표일 및 수치 비교 준비 중. 미확보는 미발표를 의미하지 않습니다.',
 monetary:'연준 공식 발표·위원 발언·선물시장 기대 자료 미연결. 서로 다른 자료 유형을 구분할 예정입니다.',
 flows:'기관 공시 로컬 검토 · 자동수집 미연결. 공시 접수일과 보유 기준일을 구분합니다.',
 performance:'독립 검증된 기관 전망 및 실제 결과 비교자료 없음. 기존 공식 자료의 제한적 사후 대조와 로컬 입력자료 비교는 아래에 별도 표시합니다.',
 collection:'수집대상 목록 원문 대조 및 이용조건 확인 필요. 자동 수집 미연결 · 수동 연구자료 등록 가능.'
};
const select=document.getElementById('institutionTab'),panel=document.getElementById('institutionPanel');
mountOfficialSep(select,panel);
const render=()=>{panel.textContent=messages[select.value]??'조회 영역 미확인';const local=!['flows','collection'].includes(select.value);document.getElementById('institutionLocalReview').hidden=!local;panel.hidden=!local;document.getElementById('storedPolicyConsensusCoverage').hidden=!['monetary','collection'].includes(select.value);};
select.addEventListener('change',render);render();
select.addEventListener('change',()=>{if(!activeReview())resetReview();else show();});

const $=id=>document.getElementById(id);
const reviewSection=$('institutionLocalReview'),activeReview=()=>!reviewSection.hidden&&!['flows','collection'].includes(select.value);
const readText=async f=>new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
let scopeEpoch=0,invalidateInstitutionReturn=()=>{};
let displayRecords=[],records=[],loaded=false,epoch=0,actualRows=[],actualSource='',actualEpoch=0,externalRaw=null,externalEpoch=0;
function line(root,tag,t){const x=document.createElement(tag);x.textContent=t;root.append(x);return x;}
// Page only the rendered evidence. Calculations continue to use the entire selected cohort.
function pageRecords(root,records,title,render){
 const size=20;
 if(records.length<=size){
  for(const record of records)render(root,record);
  return;
 }
 const box=line(root,'div','');box.dataset.evidencePages=title;
 const controls=line(box,'div','');controls.className='buttons';
 const prev=line(controls,'button','이전 20건'),status=line(controls,'span',''),next=line(controls,'button','다음 20건');
 status.setAttribute('role','status');status.tabIndex=-1;
 for(const b of [prev,next]){
  b.type='button';b.style.minHeight='48px';b.setAttribute('aria-label',title+' '+b.textContent);
 }
 const list=line(box,'div','');
 let offset=0;
 function show(start){
  offset=start;
  const stop=Math.min(records.length,start+size);
  prev.disabled=start===0;next.disabled=stop===records.length;
  status.textContent=title+' '+(start+1)+'~'+stop+' / '+records.length+'건';
  list.replaceChildren();
  for(let i=start;i<stop;i++)render(list,records[i]);
 }
 prev.onclick=()=>{show(offset-size);status.focus();};
 next.onclick=()=>{show(offset+size);status.focus();};
 show(0);
}
function showScenarioCondition(root,r){const p=line(root,'p','원발표 시나리오 조건: '+(r.scenarioCondition??'미제공 · 추정하지 않음'));p.className='institution-scenario-condition';p.dataset.scenarioConditionId=r.id;return p;}
function syncReviewShell(){
 const local=activeReview(),ready=local&&loaded;
 panel.hidden=!local||ready;
 $('institutionTargetControl').hidden=!ready;$('institutionPublicationControl').hidden=!ready;
 $('institutionGraphModeControl').hidden=!ready||select.value!=='comparison'||$('institutionUnit').value!=='index_points';
 $('institutionOriginalDetails').hidden=!ready;if(!ready)$('institutionOriginalDetails').open=false;
}
function show(resetTarget=false){
 invalidateInstitutionReturn();++scopeEpoch;$('storedRevisionRows')?.remove();
 syncReviewShell();setResearchComposeSelection('14',null);
 const root=$('institutionReviewRows');root.replaceChildren();$('institutionHistoryRows').replaceChildren();
 $('contributionReview').hidden=select.value!=='performance'||!loaded;$('contributionResult').replaceChildren();if(loaded&&select.value==='performance')renderContribution();
 $('externalAnalystResult').replaceChildren();renderExternalEditor();$('externalAnalystReview').hidden=select.value!=='performance'||!loaded||$('institutionUnit').value!=='index_points';
 $('institutionScopeCounts')?.remove();
 $('institutionPacketDiff')?.remove();
 $('institutionHeldScopes')?.remove();
 $('institutionGroupRows').replaceChildren();$('institutionGroupSummary').hidden=true;$('institutionGroupStatus').textContent='';
 if(!loaded){renderUnitConversion();clearInstitutionTimeline();$('institutionReviewStatus').textContent='자료 미연결';$('institutionTarget').replaceChildren(new Option('전체',''));return;}
 const opts={asOf:new Date().toISOString(),ticker:$('institutionTicker').value,unit:$('institutionUnit').value};
 const all=inspectTargetDisplay(displayRecords,opts),prior=resetTarget?'':$('institutionTarget').value;
 $('institutionTarget').replaceChildren(new Option('전체',''),...all.targets.map(t=>new Option(t,t)));
 if(all.targets.includes(prior))$('institutionTarget').value=prior;
 renderUnitConversion();
 const r=inspectTargetDisplay(displayRecords,{...opts,target:$('institutionTarget').value}),since=publicationSince(opts.asOf);
 // Filter after computing revisions so the earlier comparison statement is not lost.
 const latest=r.latest.filter(x=>since===null||Date.parse(x.record.publishedAt)>=Date.parse(since));
 const displayedGroups=new Set(latest.map(x=>x.record.groupId)).size;
 $('institutionReviewStatus').textContent='사용자 입력 자료 · 입력 금융그룹 '+r.receivedGroupCount+'개 · 조회기간 내 최신 발표 '+latest.length+'건 / '+displayedGroups+'개 금융그룹 · 기간 밖 '+(r.latest.length-latest.length)+'건 · 독립 원문 검증 0개 · 모델 반영 없음';
 if(displayRecords.some(x=>x.value===null&&x.ticker===opts.ticker))line(root,'p','범위만 발표한 자료는 목표일 그래프에서 확인하세요. 해당 그룹·지수·목표기간·시나리오의 지수 전망은 단일값 통계와 성과 검토에서 함께 보류합니다.');
 if(!latest.length)line(root,'p','선택한 발표 조회기간의 확보자료 없음 · 미발표를 의미하지 않음');
 const allGroups=summarizeInstitutionGroups(records,{...opts,target:$('institutionTarget').value,since});
 const groups=visibleInstitutionComparisons(latest,allGroups);
 if(latest.length)showLatestSources(root,latestInstitutionSources(latest,displayRecords,groups));
 if(opts.unit!=='qualitative'){
  $('institutionGroupSummary').hidden=false;
  const comparable=groups.filter(g=>g.comparableGroups>0);
  const heldCount=showHeldScopes(latest,groups);
  for(const g of comparable){const tr=line($('institutionGroupRows'),'tr','');const unit=g.unit==='return_pct'?'%':' 포인트',p=v=>v===null?'—':fmt(v)+unit;for(const value of [g.target+' ('+g.precision+') · '+g.scenario+(g.unit==='return_pct'?' · 기준 '+(g.baseDate??'미확인')+' / '+fmt(g.baseValue):''),g.receivedGroups+' / '+g.comparableGroups,p(g.median),p(g.mean),g.populationStdDev===null?'—':fmt(g.populationStdDev)+(g.unit==='return_pct'?'%p':' 포인트'),g.min===null?'—':p(g.min)+' ~ '+p(g.max),g.revisionCount?g.up+' / '+g.down+' / '+g.unchanged+' ('+g.revisionCount+'건)':'—',g.revisionCount?[g.upPct,g.downPct,g.unchangedPct].map(v=>fmt(v)+'%').join(' / '):'—',g.excludedGroups.length?g.excludedGroups.join(', '):'없음'])line(tr,'td',String(value));
   const cell=tr.lastElementChild,details=line(cell,'details','');line(details,'summary','비교 근거 '+g.comparableGroups+' / '+g.receivedGroups+'개');

   const revisionLabels={'first-supplied':'이전 입력 없음','previous-conflict':'직전 동시 발표 충돌','baseline-not-prior':'직전 발표일 이전 기준 미확인','nonfinite-change':'수치 범위 초과','comparable-local':'로컬 수정 비교 가능'};
   line(details,'p','수정 비교 '+g.revisionCount+' / '+g.comparableGroups+'개 · 비교 불가 '+g.revisionUnavailableCount+'개');
   for(const x of g.comparedStatements){const p=line(details,'p','포함: '+x.groupId+' · '+x.institution+' · '+x.statementId+' · '+fmt(x.value)+unit);p.dataset.groupIncluded=x.statementId;const rev=line(details,'p',revisionLabels[x.revisionStatus]+(x.previousStatementIds.length?' · 직전 ID '+x.previousStatementIds.join(', '):'')+(x.change===null?'':' · 변화 '+fmt(x.change)+(g.unit==='return_pct'?'%p':' 포인트')));rev.dataset.groupRevision=x.statementId;const source=records.find(r=>r.id===x.statementId);if(source)showScenarioCondition(details,source);}
   for(const x of g.exclusionDetails){const p=line(details,'p','제외: '+x.groupId+' · '+exclusionLabels[x.reason]+' · '+x.statementIds.join(', '));p.dataset.groupExcluded=x.groupId;}
  }
  showScopeCounts(latest,groups,opts.asOf);
  if(select.value==='comparison')mountPacketDiff($('institutionGroupSummary'),displayRecords,{...opts,target:$('institutionTarget').value,since},readText,()=>activeReview()&&$('institutionConsent').checked);
  $('institutionGroupStatus').textContent=comparable.length?'발표자료 조회기간 적용 · 비교 가능한 금융그룹 2개 이상에서만 중앙값·평균·표준편차·범위 표시 · 수정 비율 분모는 비교 가능한 수정 건수 · 원본 검증 0개':heldCount?'입력 발표 전체 수치 비교 보류':'선택 조건의 수치 전망 미확보';
  if(allGroups.length>groups.length)$('institutionGroupStatus').textContent+=' · 조회기간 안에 발표가 없는 비교 조건 '+(allGroups.length-groups.length)+'개 제외';
 }
 const targetMode=opts.unit==='index_points'&&select.value==='comparison'&&$('institutionGraphMode').value==='target',publicContext={ticker:opts.ticker,base:opts.asOf.slice(0,10),cutoff:opts.asOf,since:since??'',months:Number($('institutionPublicationMonths').value),unit:opts.unit,mode:targetMode?'target':'history',target:$('institutionTarget').value,selectedTarget:'',published:''};
 const setPublicPoint=p=>setResearchComposeSelection('14',p?{...publicContext,selectedTarget:p.target,published:p.publishedAt}:publicContext);
 if(targetMode)renderInstitutionTimeline(displayRecords,{asOf:opts.asOf,ticker:opts.ticker,target:$('institutionTarget').value,since,observations:actualRows},{reset:resetTarget,onDetail:setPublicPoint});else clearInstitutionTimeline({preserveSelection:true});
 $('institutionHistoryRows').hidden=opts.unit==='index_points'&&select.value==='comparison'&&$('institutionGraphMode').value==='target';
 renderHistory(opts);setPublicPoint(null);
}
$('institutionConsent').onchange=()=>{++epoch;displayRecords=[];records=[];loaded=false;setPremiseStatements(null);$('institutionFile').value='';$('institutionFile').disabled=!activeReview()||!$('institutionConsent').checked;show();};
$('institutionFile').insertAdjacentElement('afterend',document.createElement('p')).textContent='S&P500 목표지수 비교에서는 보관한 기관 공개 요약 JSON도 열 수 있습니다. 공개 날짜 기준으로 따로 표시합니다.';
$('institutionFile').onchange=async()=>{clearInstitutionExpandedReferences();const token=++epoch;displayRecords=[];records=[];loaded=false;setPremiseStatements(null);show();const scope=scopeEpoch;try{const f=$('institutionFile').files[0];if(!activeReview()||!f||!f.size||f.size>1000000||!$('institutionConsent').checked)throw Error('자료 확인 필요');const raw=JSON.parse(await readText(f));if(token!==epoch||!activeReview()||!$('institutionConsent').checked)return;
 if(raw?.format==='INVESTLAB_INSTITUTION_EVIDENCE_SAMPLES_V1'){
  if(scope!==scopeEpoch)return;
  if(select.value!=='comparison'||$('institutionTicker').value!=='SPX'||$('institutionUnit').value!=='index_points'){
   $('institutionReviewStatus').textContent='보관 요약은 기관 전망 비교에서 S&P500 목표지수를 선택한 후 열어 주세요.';return;
  }
  const now=new Date().toISOString();
  const rows=await storedRevisionDetails(raw,{consent:true,asOf:now.slice(0,10)});
  if(scope!==scopeEpoch||token!==epoch||!activeReview()||!$('institutionConsent').checked)return;
  const stored=document.createElement('div');stored.id='storedRevisionRows';
  $('institutionFile').after(stored);
  panel.hidden=true;
  showStoredScope(stored,rows,now);
  return;
 }
 ({display:displayRecords,scorable:records}=readTargetDisplayPacket(raw,{consent:true,asOf:new Date().toISOString()}));loaded=true;setPremiseStatements(records);show(true);}catch(e){if(token===epoch)$('institutionReviewStatus').textContent='자료 읽기 실패 · 형식 및 출처 확인 필요';}finally{if(token===epoch)$('institutionFile').value='';}};
for(const id of ['institutionTicker','institutionUnit','institutionTarget'])$(id).onchange=()=>show(id!=='institutionTarget');

const outcomeLabels={'closed-target':'목표일 휴장 · 평가 보류','closed-date-conflict':'휴장일과 입력 종가 상충 · 평가 보류','target-precision-unresolved':'목표일 정밀도 확인 필요','qualitative':'정성 전망','target-not-completed':'목표일 미도래 또는 당일','not-prior-day-publication':'목표일 당일·이후 발표','ambiguous-publication':'동시 발표 확인 필요','target-close-missing':'해당일 종가 미확보','baseline-unconfirmed':'수익률 기준값 미확인','local-comparison-only':'로컬 비교 · 검증 전'};
const roles={'first-supplied':'확보 자료 중 최초','revision':'수정 이력','latest-supplied':'확보 자료 중 최신'};
const fmt=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확인';
const svg=(tag,attrs={},value)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(value!==undefined)n.textContent=value;return n;};
function publicationSince(asOf){return institutionPublicationSince(asOf,Number($('institutionPublicationMonths').value))||null;}
function renderHistory(opts,page=0){
 const root=$('institutionHistoryRows');root.replaceChildren();
 const since=publicationSince(opts.asOf);
 const r=buildInstitutionHistory(records,{...opts,calendar:boundedSessions,target:$('institutionTarget').value,since,observations:actualRows});
 // Publication dates are not market event times. Keep a separate date-only strip.
 const selectionEnabled=select.value==='comparison'&&!root.hidden;
 let selectedHistories=r.histories;
 if(selectionEnabled){
  const priority=g=>{const i=PRIORITY_GROUPS.indexOf(g);return i<0?PRIORITY_GROUPS.length:i;};
  const groups=[...new Set(r.histories.map(h=>h.groupId))].sort((a,b)=>priority(a)-priority(b)||a.localeCompare(b));
  const names=new Map(groups.map(g=>{const names=[...new Set(r.histories.filter(h=>h.groupId===g).map(h=>h.institution))];return [g,names.length===1?names[0]:g];}));
  const chosen=renderInstitutionRevisionSelection(root,{ticker:opts.ticker,groups,names,onChange:()=>renderHistory(opts)});
  selectedHistories=r.histories.filter(h=>chosen.includes(h.groupId));
 }
 const pages=Math.max(1,Math.ceil(selectedHistories.length/20)),currentPage=Math.max(0,Math.min(page,pages-1));
 const visibleHistories=selectedHistories.slice(currentPage*20,currentPage*20+20),publicationDays=visibleHistories.flatMap(h=>h.entries.filter(e=>e.visible&&typeof e.record.value==='number').map(e=>new Date(Date.parse(e.record.publishedAt)).toISOString().slice(0,10))).sort();
 const publicationEventEnabled=!root.hidden&&['comparison','performance'].includes(select.value)&&publicationDays.length>0;
 let publicationEvents=[],selectPublicationEvent=null,publicationExpandedProject=null;const revisionMarkerRefreshers=new Map();
 if(publicationEventEnabled){const today=new Date(opts.asOf).toISOString().slice(0,10),cutoff=new Date(Date.parse(today)-86400000).toISOString().slice(0,10);const rows=actualRows.filter(o=>o.date>=publicationDays[0]&&o.date<=publicationDays.at(-1)&&o.date<=cutoff).slice().sort((a,b)=>a.date.localeCompare(b.date));configureInstitutionPublicationEvents({ticker:opts.ticker,rows,cutoff,expandedRows:actualRows,onChange:(events,selectEvent)=>{publicationEvents=events;selectPublicationEvent=selectEvent;for(const refresh of revisionMarkerRefreshers.values())refresh();},onExpandedChange:project=>{publicationExpandedProject=project;for(const refresh of revisionMarkerRefreshers.values())refresh();}});}
 if(selectionEnabled&&!publicationEventEnabled)clearInstitutionTimeline({preserveSelection:true});
 line(root,'p','조회 대상 '+r.histories.length+'개 전망 이력 · 확보 금융그룹 '+r.suppliedGroupCount+'개 · 독립 검증 0개. 발표기간 이전 최초 기록도 보존합니다.');
 if(!root.hidden&&opts.unit!=='qualitative'&&['comparison','performance'].includes(select.value)){
  const coverage=summarizeInstitutionCoverage(selectedHistories);
  const {total,precision,comparable,pending}=coverage;
  const section=document.createElement('section');
  section.id='institutionOutcomeCoverage';
  line(section,'h3','기관 전망의 목표시점과 비교 가능 여부');
  line(section,'p','조회 범위 전체 발표 '+total+'건 · 날짜 지정 '+precision.day+'건 · 월만 지정 '+precision.month+'건 · 연도만 지정 '+precision.year+'건');
  line(section,'p','로컬 비교 가능 '+comparable+'건 · 보류 '+(total-comparable)+'건');
  for(const [reason,n] of Object.entries(pending))line(section,'p',(outcomeLabels[reason]??'결과값 확인 필요')+' '+n+'건');
  if(precision.month+precision.year)line(section,'p','월·연도만 지정된 전망에는 임의로 월말이나 연말 종가를 적용하지 않습니다.');
  line(section,'p','수정 발표를 각각 세므로 목표일별 성과 표본 수와 다를 수 있습니다. 원문과 결과는 독립 검증 전입니다.');
  root.append(section);
 }
 if(select.value==='performance'&&opts.unit==='index_points'){
  const summary=buildInstitutionPerformanceSummary(r,actualRows,{asOf:opts.asOf});
  renderPerformanceSummary(root,summary);
  const section=document.createElement('section');section.id='institutionHorizonErrors';line(section,'h3','목표일까지 남은 기간별 전망 오차 (로컬 연구)');
  line(section,'p','달력일 기준 · 동일 기관/부문·시나리오·목표일·기간 구간별 최신 확보 전망 1건 · 오차율 = (전망−입력 종가)/입력 종가. 구간 간 대상일이 다를 수 있어 우열·유효기간 확정 불가. 독립 검증 0건.');
  const result=summary.horizon;
  pageRecords(section,result.groups,'기관·시나리오',(section,g)=>{const article=document.createElement('article');article.className='claim';line(article,'h4',g.institution+' · '+g.groupId+' · '+g.scenario);for(const b of g.bands){const p=line(article,'p',b.id+'일: 비교 '+b.n+' / 후보 '+b.candidates+'건 · 평균 절대오차 '+(b.n?fmt(b.meanAbsoluteErrorPct)+'%':'미확인')+' · 평균 부호오차 '+(b.n?fmt(b.meanSignedErrorPct)+'%':'미확인'));p.dataset.horizonBand=b.id;}line(article,'p','동일 목표일 기간쌍 비교 · 서로 다른 구간의 전체 표본 평균과 구분 · 동일 목표일 중복 포함 가능 · 독립 표본 아님');for(const c of g.commonBandPairs){const p=line(article,'p',c.leftBand+' / '+c.rightBand+'일 · 공통 비교 '+c.n+' / 대상 '+c.candidates+'개 · 평균 절대오차 '+(c.n?fmt(c.leftMaePct)+'% / '+fmt(c.rightMaePct)+'%':'미확인'));if(c.n)p.append(' · 조건 문구 일치 '+c.rows.filter(x=>x.wording==='same').length+'개 · 다름 '+c.rows.filter(x=>x.wording==='different').length+'개 · 미입력 포함 '+c.rows.filter(x=>x.wording==='missing').length+'개');p.dataset.horizonCommonPair=c.leftBand+'|'+c.rightBand;}section.append(article);});
  if(!result.groups.length)line(section,'p','정확한 목표일의 지수 전망 자료 없음');root.append(section);
  renderRevisionPairs(root,summary.revision);
  renderRevisionDirections(root,summary.direction);
  renderDropTiming(root,summary.drops);
  renderInstitutionEventResearch(root,buildInstitutionEventResearch(r,actualRows,{asOf:opts.asOf}),{ticker:opts.ticker,target:$('institutionTarget').value,since,source:actualSource});
  renderExternalComparison(opts,since);
  renderEvidenceReadiness(root,opts,since);
 }
 if(!r.histories.length){line(root,'p','조회 조건에 해당하는 확보자료 없음');return;}
 if(selectionEnabled&&!selectedHistories.length){line(root,'p','선택한 기관 전망 없음 · 등록 자료와 전체 비교 통계 유지');return;}
 if(!root.hidden&&pages>1){
  const controls=line(root,'div','');controls.className='buttons';
  function turn(page){
   renderHistory(opts,page);
   $('irPageStatus')?.focus();
  }
  const prev=line(controls,'button','이전 이력');prev.type='button';prev.id='irPrevPage';
  prev.disabled=currentPage===0;prev.onclick=()=>turn(currentPage-1);
  const label=line(controls,'span',(currentPage+1)+'/'+pages+' 페이지 · 선택 이력 '+selectedHistories.length+'개');
  label.id='irPageStatus';label.tabIndex=-1;label.setAttribute('role','status');
  const next=line(controls,'button','다음 이력');next.type='button';next.id='irNextPage';
  next.disabled=currentPage===pages-1;next.onclick=()=>turn(currentPage+1);
 }
 let defaultCharts=0;
 for(const h of visibleHistories){
  const a=document.createElement('article');a.className='claim';a.dataset.revisionGroup=h.groupId;line(a,'h3',h.institution+' · '+h.target+' ('+h.precision+') · '+h.scenario);
  const visible=h.entries.filter(e=>e.visible),numeric=visible.filter(e=>typeof e.record.value==='number');
  if(numeric.length){
   // One point per supplied numeric publication; x is publication time, never future price path.
   const utcDay=e=>new Date(Date.parse(e.record.publishedAt)).toISOString().slice(0,10);
   let selectedRevisionId=null; // only the current chart and supplied record scope
   function renderRevisionWindow(surface,numeric,from=null,to=null){
   if(!numeric.some(e=>e.record.id===selectedRevisionId))selectedRevisionId=null;
   revisionMarkerRefreshers.delete(surface);surface.replaceChildren();const scope=line(surface,'p','그래프 발표 범위 '+(from?from+' ~ '+to+' (UTC) · ':'')+'표시 '+numeric.length+'건 · 전체 이력 및 비교 변경폭 유지');scope.dataset.revisionVisibleCount=String(numeric.length);if(from){scope.dataset.revisionDisplayFrom=from;scope.dataset.revisionDisplayTo=to;}if(!numeric.length){line(surface,'p','표시기간 내 수치 발표 없음');return;}
   const times=numeric.map(e=>Date.parse(e.record.publishedAt)),values=numeric.map(e=>e.record.value),minT=from?Date.parse(from+'T00:00:00Z'):Math.min(...times),maxT=to?Date.parse(to+'T23:59:59.999Z'):Math.max(...times),minV=Math.min(...values),maxV=Math.max(...values);
   const xFor=e=>minT===maxT?240:48+384*(Date.parse(e.record.publishedAt)-minT)/(maxT-minT);
   // Labels are display-only; retain chronological x coordinates and engine-computed deltas.
   const lanes=[],labels=[];
   for(const e of numeric){
    const value=String(e.record.value)+(e.record.unit==='return_pct'?'%':' 포인트');
    const unit=e.changeUnit==='percentage-points'?'%p':e.changeUnit==='points'?' 포인트':null;
    const label=!e.ambiguous&&Number.isFinite(e.change)&&unit?(e.change>0?'+':'')+fmt(e.change)+unit:null;
    const w=Math.min(460,Math.max(56,Math.max(value.length,label?.length??0)*12+10)),x=Math.max(w/2+4,Math.min(476-w/2,xFor(e)));
    let lane=lanes.findIndex(items=>items.every(p=>x-w/2>=p.right+6||x+w/2<=p.left-6));if(lane<0){lane=lanes.length;lanes.push([]);}
    lanes[lane].push({left:x-w/2,right:x+w/2});labels.push({e,label,value,x,lane});
   }
   const extra=lanes.length*42,yFor=e=>extra+(minV===maxV?83:115-80*(e.record.value-minV)/(maxV-minV));
   const g=svg('svg',{viewBox:'0 0 480 '+(extra+(publicationEventEnabled?218:160)),role:'group','aria-label':'동일 목표의 발표시점별 전망값 및 직전 비교 가능 변경폭'+(publicationEventEnabled?' · 별도 날짜 기준 시장 사건 영역':'')},undefined);
   g.append(svg('line',{x1:48,x2:432,y1:extra+125,y2:extra+125,stroke:'#8497b3'}));
   for(const p of labels){const yy=18+p.lane*42;g.append(svg('line',{x1:p.x,y1:yy+(p.label?17:3),x2:xFor(p.e),y2:yFor(p.e),stroke:'#8497b3','stroke-dasharray':'2 3','pointer-events':'none'}),svg('text',{x:p.x,y:yy,'text-anchor':'middle',fill:p.e.ambiguous?'#f38b9e':'#edf3ff','font-size':13,'data-revision-value':p.e.record.id},p.value));if(p.label)g.append(svg('text',{x:p.x,y:yy+15,'text-anchor':'middle',fill:'#bac8df','font-size':12,'data-revision-change':p.e.record.id},p.label));}
   for(const e of numeric){const d=e.record,dot=svg('circle',{cx:xFor(e),cy:yFor(e),r:4.5,fill:e.ambiguous?'#f38b9e':'#80b6ff','data-revision-point':d.id,'data-revision-published-at':d.publishedAt,'data-revision-utc-day':utcDay(e)});dot.append(svg('title',{},d.publishedAt+' · '+fmt(d.value)));g.append(dot);}
   g.append(svg('text',{x:48,y:extra+144,fill:'#bac8df','font-size':11},new Date(minT).toISOString().slice(0,10)),svg('text',{x:432,y:extra+144,'text-anchor':'end',fill:'#bac8df','font-size':11},new Date(maxT).toISOString().slice(0,10)),svg('text',{x:48,y:extra+15,fill:'#bac8df','font-size':11},'최저 '+fmt(minV)+' / 최고 '+fmt(maxV)));
   if(publicationEventEnabled){const strip=svg('g',{'data-revision-event-strip':'true','aria-label':'시장 사건 날짜만 · 시각과 선후 미확인'});g.append(strip);const top=extra+173,bottom=extra+204;strip.append(svg('text',{x:48,y:extra+164,fill:'#bac8df','font-size':12},'시장 사건 날짜만 · 시각/선후 미확인'),svg('line',{x1:48,x2:432,y1:bottom,y2:bottom,stroke:'#8497b3'}));const layers=svg('g',{'data-revision-event-markers':'true'});strip.append(layers);const expandedStrip=svg('g',{'data-revision-expanded-strip':'true','aria-label':'확장 이벤트 후보 날짜만'});g.append(expandedStrip);const refresh=()=>{layers.replaceChildren();expandedStrip.replaceChildren();const spans=new Map();for(const e of publicationEvents){const span=publicationEventDaySpan(e.date,minT,maxT);if(span)spans.set(e.date,span);}for(const [date,span] of spans){const x=48+384*span.startFraction,w=384*(span.endFraction-span.startFraction);layers.append(svg('rect',{x,y:top,width:Math.max(w,0.5),height:bottom-top,fill:'#80b6ff','fill-opacity':.12,'data-revision-event-day':date,'pointer-events':'none'}));}drawHistoricalEventMarkers(layers,publicationEvents.filter(e=>spans.has(e.date)),d=>48+384*spans.get(d).midFraction,top,bottom,(e,group)=>selectPublicationEvent?.(e,group));
    const scoped=actualRows.filter(o=>publicationEventDaySpan(o.date,minT,maxT)).slice().sort((a,b)=>a.date.localeCompare(b.date)),markers=publicationExpandedProject?.(scoped).markers??[];
    g.setAttribute('viewBox','0 0 480 '+(extra+(markers.length?275:218)));if(markers.length){const upper=extra+230,lower=extra+262,expandedSpans=new Map();expandedStrip.append(svg('text',{x:48,y:extra+222,fill:'#bac8df','font-size':12},'확장 후보 날짜만 · 시각/선후 미확인'),svg('line',{x1:48,x2:432,y1:lower,y2:lower,stroke:'#8497b3'}));for(const e of markers){const span=publicationEventDaySpan(e.date,minT,maxT);if(span)expandedSpans.set(e.date,span);}for(const [date,span] of expandedSpans){const x=48+384*span.startFraction,w=384*(span.endFraction-span.startFraction);expandedStrip.append(svg('rect',{x,y:upper,width:Math.max(w,.5),height:lower-upper,fill:'#80b6ff','fill-opacity':.12,'data-revision-expanded-day':date,'pointer-events':'none'}));}drawHistoricalEventMarkers(expandedStrip,markers.filter(e=>expandedSpans.has(e.date)),d=>48+384*expandedSpans.get(d).midFraction,upper,lower,showExpandedCandidatePopup);}
   };revisionMarkerRefreshers.set(surface,refresh);refresh();}
   const chart=document.createElement('div');chart.className='institution-history-chart institution-revision-chart';chart.setAttribute('role','region');chart.setAttribute('aria-label','발표시점별 전망 변경폭 그래프');chart.tabIndex=0;chart.append(g);surface.append(chart);
   const pointInfo=line(surface,'section','');pointInfo.setAttribute('aria-live','polite');
   pointInfo.style.overflowWrap='anywhere';
   const pick=entry=>{
    pointInfo.replaceChildren();
    const d=entry.record;
    selectedRevisionId=d.id;pointInfo.dataset.selectedRevision=d.id;
    for(const dot of g.querySelectorAll('[data-revision-point]')){
     const selected=dot.dataset.revisionPoint===d.id;
     dot.setAttribute('aria-pressed',String(selected));dot.setAttribute('stroke',selected?'white':'none');
    }
    const unit=d.unit==='return_pct'?'%':' 포인트';
    line(pointInfo,'h4',d.institution+' · '+d.scenario+' · '+d.value+unit);
    line(pointInfo,'p','발표 '+d.publishedAt+' · 기준일 '+(d.baseDate??'미제공')+' · 기준값 '+(d.baseValue??'미제공'));
    line(pointInfo,'p','목표 '+d.target+' · '+({day:'일',month:'월',year:'연'}[d.precision])+' 단위'+(d.precision==='day'?'':' · 정확한 목표일 미제공'));
    if(d.targetLow!==undefined)line(pointInfo,'p','원발표 범위 '+d.targetLow+' ~ '+d.targetHigh);
    line(pointInfo,'p','직전 변경 '+(entry.change===null?'미확인':fmt(entry.change)+(d.unit==='return_pct'?'%p':unit))+(entry.ambiguous?' · 동시 발표 충돌':''));
    line(pointInfo,'p','원발표 조건 '+(d.scenarioCondition??'미제공'));
    mountRevisionReason(pointInfo,d);
    const link=line(pointInfo,'a',d.sourceTitle+' 원문 확인');link.href=d.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';
    const prior=h.entries.filter(x=>Date.parse(x.record.publishedAt)<=Date.parse(d.publishedAt));
    const history=line(pointInfo,'details','');line(history,'summary','선택 시점까지 같은 조건의 발표 '+prior.length+'건');
    for(const {record:r,ambiguous} of prior)line(history,'p',r.publishedAt+' · '+r.id+' · '+r.value+unit+(ambiguous?' · 동시 발표 확인 필요':''));
   };
   const choices=line(surface,'label','발표별 원문과 변경 근거 ');
   const menu=line(choices,'select','');menu.style.maxWidth='100%';menu.style.minHeight='48px';
   menu.add(new Option('발표 선택',''));
   const dots=g.querySelectorAll('[data-revision-point]');
   for(const [i,e] of numeric.entries()){
    const d=e.record,dot=dots[i];
    menu.add(new Option(d.publishedAt+' · '+d.value+' · '+d.id,d.id));
    dot.setAttribute('role','button');dot.setAttribute('tabindex','0');dot.setAttribute('aria-pressed','false');
    dot.setAttribute('aria-label',d.publishedAt+' · '+d.id+' · '+d.value+' 상세');
    dot.setAttribute('stroke-width','2');dot.style.cursor='pointer';
    const selectPoint=()=>{menu.value=d.id;pick(e);};
    const touch=svg('circle',{cx:xFor(e),cy:yFor(e),r:23,fill:'transparent','aria-hidden':'true','data-revision-hit':d.id});
    touch.style.cursor='pointer';touch.onclick=selectPoint;
    g.insertBefore(touch,dots[0]);dot.onclick=selectPoint;
    dot.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();selectPoint();}};
   }
   menu.onchange=()=>{const entry=numeric.find(e=>e.record.id===menu.value);if(entry)pick(entry);else{
    selectedRevisionId=null;pointInfo.replaceChildren();delete pointInfo.dataset.selectedRevision;
    for(const dot of g.querySelectorAll('[data-revision-point]')){dot.setAttribute('aria-pressed','false');dot.setAttribute('stroke','none');}
   }};
   surface.append(pointInfo);
   const retained=numeric.find(e=>e.record.id===selectedRevisionId);
   if(retained){menu.value=retained.record.id;pick(retained);}
   }
   const chartDetails=document.createElement('details');chartDetails.dataset.institutionRevisionChart=h.groupId;chartDetails.open=defaultCharts++<2;line(chartDetails,'summary','발표 변경 그래프 · '+h.institution+' · '+h.target);a.append(chartDetails);
   const chartRoot=document.createElement('div');chartDetails.append(chartRoot);const days=numeric.map(utcDay).sort(),aDay=days[0],zDay=days.at(-1);
   if($('institutionHistoryRows').hidden||aDay===zDay){renderRevisionWindow(chartRoot,numeric);}
   else {
    const {rows:axisRows,coordinateLabel}=chartDateAxis(days,'UTC 달력일 좌표 (발표기록 아님)');
    mountEventRange(chartRoot,axisRows,[],{},{coordinateLabel,description:'그래프 표시용 기간만 변경합니다. 실제 발표 시각·직전 비교 가능 변경폭·전체 발표 이력·발표 조회조건은 유지합니다.',renderChart:(surface,shown)=>{const from=shown[0].date,to=shown.at(-1).date;renderRevisionWindow(surface,numeric.filter(e=>utcDay(e)>=from&&utcDay(e)<=to),from,to);}});
   }
  }
  line(a,'p','발표일 기준 점과 원발표 수치 표시 · 미래 주가지수 경로 아님');
  if(h.unit==='return_pct'){const d=h.entries[0].record;line(a,'p','원발표 수익률 기준: '+(d.baseDate===null?'미제공 · 환산 보류':d.baseDate+' · '+fmt(d.baseValue)+' 포인트 · 독립 검증 전'));}
  for(const e of visible){const d=e.record;line(a,'p',roles[e.role]+' · '+d.publishedAt+' · '+(typeof d.value==='number'?fmt(d.value):d.value)+(d.unit==='return_pct'?'%':d.unit==='index_points'?' 포인트':'')+' · 직전 변경 '+(e.change===null?'미확인':fmt(e.change)+(e.changeUnit==='percentage-points'?'%p':' 포인트'))+(e.ambiguous?' · 동시 발표 확인 필요':''));line(a,'p',outcomeLabels[e.outcomeStatus]+(e.actualValue!==null?' · 실제 입력값 '+fmt(e.actualValue)+' · 오차(전망-관측) '+fmt(e.error)+(d.unit==='return_pct'?'%p':' 포인트'):''));showScenarioCondition(a,d);line(a,'p','원본: '+d.sourceTitle+' · '+d.sourceUrl);}
  root.append(a);
 }

}
function clearActual(){clearInstitutionExpandedReferences();++actualEpoch;actualRows=[];actualSource='';setPremiseMarket(null);$('institutionActualFile').value='';$('institutionActualStatus').textContent='비교용 종가 미연결';show();}
$('institutionActualConsent').onchange=()=>{if(!$('institutionActualConsent').checked)clearActual();};
$('institutionActualSource').oninput=clearActual;
$('institutionActualFile').onchange=async()=>{clearInstitutionExpandedReferences();const token=++actualEpoch;actualRows=[];actualSource='';setPremiseMarket(null);show();try{const f=$('institutionActualFile').files[0],ticker=$('institutionTicker').value,source=$('institutionActualSource').value;if(!activeReview()||!f||!f.size||f.size>4000000||!$('institutionActualConsent').checked)throw Error('자료 이용조건 확인 필요');const raw=await readText(f);if(token!==actualEpoch||!activeReview()||ticker!==$('institutionTicker').value||!$('institutionActualConsent').checked)return;const p=parseManualEventCsv(raw,{ticker,source,consent:true});actualRows=raw.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/).slice(1).map(l=>{const [date,value]=l.split(',').map(s=>s.trim());return {date,close:['','.'].includes(value)?null:Number(value)};});actualSource=p.source;setPremiseMarket({ticker,rows:actualRows,source:actualSource,consent:true});$('institutionActualStatus').textContent='로컬 종가 '+p.series[ticker].count+'건 · '+actualSource+' · 독립 검증 전';show();}catch(e){if(token===actualEpoch)$('institutionActualStatus').textContent='종가 자료 등록 보류: '+e.message;}};
$('institutionPublicationMonths').onchange=()=>show();
$('institutionGraphMode').onchange=()=>show();
$('institutionTicker').addEventListener('change',clearActual);
$('institutionConsent').addEventListener('change',()=>{$('institutionActualConsent').checked=false;$('institutionActualSource').value='';clearActual();});

function renderRevisionPairs(root,result){
 const section=document.createElement('section');section.id='institutionRevisionErrors';
 line(section,'h3','최초·수정 전망의 동일 목표일 오차 비교 (로컬 연구)');
 line(section,'p','최초 확보 전망과 목표일 전 최신 확보 수정 전망을 1쌍으로 비교합니다. 동일 목표일의 입력 종가 기준이며 실제 최초 발표 여부·급락 사전예측은 검증되지 않았습니다. 목표일 당일 및 이후 발표 제외. 독립 검증 0건.');
 const statuses={'no-prior-publication':'목표일 전 발표 없음','ambiguous-publication':'동시 발표 불명확','no-prior-revision':'목표일 전 수정 없음','revision-outside-range':'수정 발표 조회기간 밖','outcome-unconfirmed':'종가 불일치','nonfinite-error':'수치 범위 초과',...outcomeLabels};
 pageRecords(section,result.groups,'기관·시나리오',(section,g)=>{
  const a=document.createElement('article');a.className='claim';line(a,'h4',g.institution+' · '+g.groupId+' · '+g.scenario);
  const p=line(a,'p','비교 '+g.n+' / 후보 '+g.candidates+'건 · 최초 평균 절대오차 '+(g.n?fmt(g.firstMaePct)+'%':'미확인')+' · 수정 평균 절대오차 '+(g.n?fmt(g.revisionMaePct)+'%':'미확인'));p.dataset.revisionPairSummary='true';
  line(a,'p','오차 개선 / 악화 / 동일: '+(g.n?[g.improved,g.worsened,g.unchanged].join(' / ')+'건':'미확인')+' · 평균 오차 감소 '+(g.n?fmt(g.meanImprovementPctPoints)+'%p':'미확인'));
  const details=document.createElement('details');line(details,'summary','목표일별 비교 근거 및 제외 사유');
  pageRecords(details,g.rows,'목표일',(details,x)=>{
   const t=x.status==='paired-local'?'최초 '+x.firstPublishedAt+' / '+fmt(x.firstValue)+' · 수정 '+x.revisionPublishedAt+' / '+fmt(x.revisionValue)+' · 입력 종가 '+fmt(x.observedClose)+' · 절대오차 감소 '+fmt(x.improvementPctPoints)+'%p':statuses[x.status]??'비교 보류';
   const q=line(details,'p',x.target+' · '+t+' · 목표일 당일/이후 발표 제외 '+x.postTargetCount+'건');q.dataset.revisionPairTarget=x.target;
   if(x.wording)line(details,'p','목표일 전 발표의 조건 문구 · '+({same:'모두 일치',different:'서로 다름',missing:'미입력 포함'})[x.wording]+' · 원래 비교 표본 유지').dataset.premiseWording=x.wording;
   if(x.steps?.length){
    const z=x.trailSummary;
    const summary=line(details,'p','조회 안의 연속 발표 · 절대오차 개선 '+z.improved+'회 · 악화 '+z.worsened+'회 · 동일 '+z.tied+'회 · 비교 보류 '+z.unpaired+'회');
    summary.dataset.revisionChanges=x.target;
    if(z.lastGapPP===null)line(details,'p','조회 안에 오차를 비교할 수 있는 발표가 두 건 미만입니다.');
    else{
     const gap=z.lastGapPP===0?'최종 발표도 최소 오차':('최종 오차가 '+(z.lastGapPP<0.005?'0.005%p 미만':fmt(z.lastGapPP)+'%p')+' 더 큼');
     line(details,'p','조회 안의 최소 절대오차 첫 발표 '+z.firstBestAt+' · 최소 오차 발표 '+z.bestCount+'건 · '+gap+' · 목표일 종가를 사용한 사후 비교입니다.');
    }
    const trail=document.createElement('details');trail.dataset.revisionTrail=x.target;
    line(trail,'summary',x.target+' · 발표 순서별 목표지수와 오차 변화');
    line(trail,'p','목표일 종가를 기준으로 사후 비교합니다. 중간 수정은 표본에 추가하지 않습니다. 조회기간 밖의 최초·직전 발표도 비교 기준으로 유지합니다.');
    const delta=d=>d===null?'비교 보류':Math.abs(d)<=1e-10?'동일':fmt(Math.abs(d))+'%p '+(d>0?'감소':'증가');
    for(const step of x.steps){
     const first=step.id===x.firstId;
     const change=step.direction?({up:'상향',down:'하향',flat:'유지'})[step.direction]+' · 직전 발표 후 '+fmt(step.hoursSincePrior)+'시간':'직전 비교 보류';
     const detail=step.absoluteErrorPct===null?(step.ambiguous?'동시 발표로 비교 보류':'오차 계산 보류'):
      '목표 '+fmt(step.value)+' · 절대오차 '+fmt(step.absoluteErrorPct)+'% · '+(first?'확보 최초':change+' · 최초 대비 '+delta(step.fromFirstPP)+' · 직전 대비 '+delta(step.fromPriorPP)+(step.priorVisible===false?' (직전 발표는 조회기간 밖)':''));
     line(trail,'p',step.publishedAt+' · '+detail).dataset.revisionStep=step.id;
    }
    details.append(trail);
   }
  });

  a.append(details);section.append(a);
 });
 if(!result.groups.length)line(section,'p','정확한 목표일 지수 전망 없음');root.append(section);
}

function renderRevisionDirections(root,result){
 const section=document.createElement('section');section.id='institutionRevisionDirections';
 line(section,'h3','최초·수정 전망 방향 적중 비교 (로컬 연구)');
 line(section,'p','최초 발표 UTC 날짜 이전의 최신 입력 관측 종가(최대 7달력일)를 두 전망의 공통 연구 기준으로 사용합니다. 기관이 실제 사용한 기준가격 또는 당시 입수 가능성·거래일 검증이 아닙니다. 상승·하락·보합(정확히 동일) 구분, 수정 시점부터의 예측이나 급락 사전 적중을 뜻하지 않습니다. 독립 검증 0건.');
 const labels={up:'상승',down:'하락',flat:'보합'},rate=(hits,n)=>n?hits+'/'+n+'건 ('+fmt(100*hits/n)+'%)':'미확인';
 const status={'direction-base-closed':'방향 기준일 휴장 · 방향 비교 보류','direction-base-missing':'최초 발표 전 기준 종가 없음','direction-base-gap':'최근 기준 관측 결측','direction-base-stale':'최근 기준 관측 7일 초과','no-prior-publication':'목표일 전 발표 없음','no-prior-revision':'목표일 전 수정 없음','revision-outside-range':'수정 발표 조회기간 밖','outcome-unconfirmed':'종가 불일치','nonfinite-error':'수치 범위 초과',...outcomeLabels};
 pageRecords(section,result.groups,'기관·시나리오',(section,g)=>{
  const a=document.createElement('article');a.className='claim';line(a,'h4',g.institution+' · '+g.groupId+' · '+g.scenario);
  const p=line(a,'p','방향 비교 '+g.n+' / 오차 비교 '+g.errorPairedCount+' / 전체 후보 '+g.candidates+'건 · 최초 '+rate(g.firstHits,g.n)+' · 수정 '+rate(g.revisionHits,g.n));p.dataset.directionPairSummary='true';
  for(const d of g.byActualDirection)line(a,'p','관측 '+labels[d.direction]+' '+d.n+'건 · 최초 '+rate(d.firstHits,d.n)+' · 수정 '+rate(d.revisionHits,d.n));
  const details=document.createElement('details');line(details,'summary','목표일별 공통 기준 종가 및 방향');
  pageRecords(details,g.rows,'목표일',(details,r)=>{
   const value=r.status==='paired-direction-local'?'기준 '+r.baseDate+' / '+fmt(r.baseClose)+' · 관측 '+labels[r.actualDirection]+' · 최초 '+labels[r.firstDirection]+' ('+(r.firstHit?'적중':'불일치')+') · 수정 '+labels[r.revisionDirection]+' ('+(r.revisionHit?'적중':'불일치')+')':(status[r.status]??'비교 보류')+(r.baseDate?' · 관측일 '+r.baseDate:'');
   const p=line(details,'p',r.target+' · '+value);p.dataset.directionPairTarget=r.target;
  });
  a.append(details);section.append(a);
 });
 if(!result.groups.length)line(section,'p','정확한 목표일 지수 전망 없음');root.append(section);
}

function renderDropTiming(root,results){
 const section=document.createElement('section');section.id='institutionDropTiming';
 line(section,'h3','하향 수정과 급락의 시간 관계 (로컬 연구)');
 line(section,'p','연속 입력 관측값 간 3%·5% 하락, 두 종가 모두 수정 전후 30달력일 이내인 구간을 비교합니다. 발표 후에는 목표일과 검토 기준일 전날까지만 셉니다. 7일 초과 관측 간격·명시적 결측을 연결하지 않습니다. 과거 하락이 있으면 사후 후보 우선, 하락 구간과 발표일이 겹치면 순서 미확인. 하락 미관측은 오경보가 아니며 두 기준은 합산하지 않습니다. 공식 거래일·자료 완전성·원문 및 실제 경고 검증 0건.');
 const labels={'after-observed-drop':'관측 하락 이후 수정','interval-order-unconfirmed':'하락 구간과 발표일 중첩 · 순서 미확인','before-observed-drop':'관측 하락 구간 이전 수정','no-linked-drop-in-input':'입력자료 내 연계 하락 미관측'};
 const evt=e=>e?e.baseDate+'~'+e.date+' ('+fmt(e.returnPct)+'%)':'미관측';
 for(const result of results){
  const threshold=result.threshold;
  const panel=document.createElement('section');panel.dataset.dropThreshold=String(threshold);
  line(panel,'h4',threshold+'% 하락 기준 · 입력 전체 관측 하락 '+result.observedDropCount+'건');
  pageRecords(panel,result.groups,'기관·시나리오',(panel,g)=>{
   const a=document.createElement('article');a.className='claim';line(a,'h4',g.institution+' · '+g.groupId+' · '+g.scenario);
   const p=line(a,'p','하향 수정 후보 '+g.candidates+'건 · 하락 이전 '+g.before+' / 이후 '+g.after+' / 순서 미확인 '+g.uncertain+' / 연계 미관측 '+g.unlinked+'건');p.dataset.dropTimingSummary='true';
   line(a,'p','수정 방향 미확인 '+g.unresolvedChanges+'건 별도 · 연결된 서로 다른 관측 하락일 '+g.uniqueLinkedDropDates.length+'개 · 적중률·오경보율 산정 보류');
   const d=document.createElement('details');line(d,'summary','수정별 관측 근거');
   pageRecords(d,g.rows,'수정 내역',(d,x)=>{
    const p=line(d,'p',x.publishedAt+' · 목표 '+x.target+' · '+fmt(x.changePoints)+' 포인트 · '+labels[x.status]+' · 이전 '+evt(x.prior)+' · 중첩 '+evt(x.overlap)+' · 이후 '+evt(x.next)+(x.leadCalendarDays!==null?' · 하락 관측일까지 '+x.leadCalendarDays+'일':x.lagCalendarDays!==null?' · 하락 관측 후 '+x.lagCalendarDays+'일':''));
    p.dataset.dropTimingRecord=x.recordId;
    const w=x.window;
    const detail=line(d,'p','발표일과 겹치지 않는 연속 종가 쌍 · 이전 '+w.priorIntervals+'개 / 이후 '+w.nextIntervals+'개 · 발표 후 '+w.elapsed+'일'+(w.end?' ('+w.end+'까지)':'')+
     (w.pending?' · 관찰 중':'')+(w.targetLimited?' · 목표일 제한':'')+
     (!w.nextIntervals?' · 이후 비교 자료 부족':'')+(x.bothSides?' · 수정 전후 모두 하락 관측':''));
    detail.dataset.dropWindow=x.recordId;
   });
   a.append(d);panel.append(a);
  });
  if(!result.groups.length)line(panel,'p','정확 목표일 지수 전망 미연결');section.append(panel);
 }
 root.append(section);
}

function renderPerformanceSummary(root,result){
 const section=document.createElement('section');section.id='institutionPerformanceSummary';
 line(section,'h3','기관별 예측성과 종합 요약 (로컬 연구)');
 line(section,'p','기관/부문·시나리오별 조회 조건 요약입니다. 서로 다른 표본·기간은 직접 순위 비교할 수 없습니다. 기간 구간별 표본은 중복될 수 있으며 하향 수정 후보는 예측 적중 건수가 아닙니다. 50쌍은 연구용 건수 참고선일 뿐 통계적 충분성·독립성을 보장하지 않습니다. 독립 검증 0건.');
 const sample={ 'no-pairs':'비교 표본 없음','limited-pairs':'표본 부족 (50건 미만)','count-reference-met-unverified':'건수 참고선 충족 · 독립성 미검증'};
 const percent=v=>v===null?'미확인':fmt(v)+'%',rate=v=>v===null?'미확인':fmt(100*v)+'%';
 pageRecords(section,result.groups,'기관·시나리오',(section,g)=>{
  const a=document.createElement('article');a.className='claim';line(a,'h4',g.institution+' · '+g.groupId+' · '+g.scenario);
  const p=line(a,'p','정확 목표일 '+g.exactTargetCount+'개 · 오차 비교 '+g.revision.n+'/'+g.revision.candidates+'쌍 · 방향 비교 '+g.direction.n+'/'+g.direction.errorPairedCount+'쌍');p.dataset.performanceSummary='true';
  line(a,'p','최초 → 수정 평균 절대오차 '+percent(g.revision.firstMaePct)+' → '+percent(g.revision.revisionMaePct)+' · '+sample[g.revision.sampleStatus]);
  line(a,'p','최초 → 수정 방향 적중률 '+rate(g.direction.firstHitRate)+' → '+rate(g.direction.revisionHitRate)+' · '+sample[g.direction.sampleStatus]);
  const joint=document.createElement('details');
  joint.dataset.jointRevision='true';
  line(joint,'summary','같은 목표일의 오차와 방향 변화 · '+g.joint.n+'쌍');
  line(joint,'p','절대오차를 비교한 쌍 중 방향 기준값 미확인 '+g.joint.missingDirection+'쌍 제외 · 최초 발표 전 종가를 공통 기준으로 사용합니다.');
  const size={smaller:'오차 감소',equal:'오차 동일',larger:'오차 증가'};
  const hit={gained:'수정만 적중',lost:'최초만 적중',bothHit:'모두 적중',bothMiss:'모두 빗나감'};
  if(g.joint.n){
   for(const c of g.joint.cells)line(joint,'p',size[c.error]+' · '+Object.entries(hit).map(([key,label])=>label+' '+c[key]+'건').join(' / '));
   for(const r of g.joint.rows)line(joint,'p',r.target+' · '+size[r.error]+' · '+hit[r.outcome]);
  }
  a.append(joint);
  const details=document.createElement('details');line(details,'summary','기간별 표본 및 하락 시간 관계');
  for(const b of g.horizonBands)line(details,'p',b.id+'일 · 비교 '+b.n+'/'+b.candidates+'건 · 평균 절대오차 '+percent(b.meanAbsoluteErrorPct)+' · '+sample[b.sampleStatus]);
  for(const d of g.dropTiming)line(details,'p',d.threshold+'% 하락 기준 · 수정 후보 '+d.candidates+'건 · 이전 '+d.before+' / 이후 '+d.after+' / 중첩 '+d.uncertain+' / 미관측 '+d.unlinked+' · 연결 하락일 '+d.uniqueLinkedDropCount+'개');
  line(details,'p','하락 적중률·오경보율·기관 신뢰도 등급: 검증 보류');a.append(details);section.append(a);
 });
 if(!result.groups.length)line(section,'p','정확한 목표일 지수 전망 자료 없음');
 root.append(section);
}

function clearExternal(){
 ++externalEpoch;externalRaw=null;for(const id of externalInputIds)$(id).value='';$('externalPlatform').value='youtube';$('externalInstitutionChoice').value='';$('externalAnalystFile').value='';$('externalAnalystFile').disabled=!$('externalAnalystConsent').checked;$('externalAnalystStatus').textContent='외부 분석가 자료 미연결';show();
}
$('externalAnalystConsent').onchange=clearExternal;
$('institutionConsent').addEventListener('change',()=>{$('externalAnalystConsent').checked=false;clearExternal();});
$('externalAnalystFile').onchange=async()=>{
 const token=++externalEpoch;
 try{const f=$('externalAnalystFile').files[0];if(!activeReview()||!f||!f.size||f.size>1000000||!$('externalAnalystConsent').checked||externalRaw!==null)throw Error('빈 작업본 및 자료 이용 확인 필요');
 const raw=JSON.parse(await readText(f));if(token!==externalEpoch||!activeReview()||!$('externalAnalystConsent').checked)return;
 readExternalAnalystPacket(raw,{consent:true});externalRaw=raw;$('externalAnalystId').value=raw.selection.analystId;$('externalAnalystName').value=raw.selection.analyst;$('externalInstitutionChoice').value=externalInstitutionKey(raw.selection);$('externalAnalystStatus').textContent='외부 분석가 로컬 자료 연결 · 원문 미검증';show();
 }catch(e){if(token===externalEpoch)$('externalAnalystStatus').textContent='외부 자료 등록 보류 · 형식/출처 확인 필요';}
 finally{if(token===externalEpoch)$('externalAnalystFile').value='';}
};
function renderExternalComparison(opts,since){
 const root=$('externalAnalystResult');root.replaceChildren();
 if(!externalRaw||!$('externalAnalystConsent').checked)return;
 const x=compareExternalAnalystForecasts(records,externalRaw,actualRows,{consent:true,asOf:opts.asOf,ticker:opts.ticker,target:$('institutionTarget').value,since}),p=x.selection;
 const pct=v=>v===null?'미확인':fmt(v)+'%',rate=v=>v===null?'미확인':fmt(100*v)+'%';
 line(root,'h4',p.institution+' ('+p.institutionGroupId+') / 외부 분석가 '+p.analyst+' ('+p.analystId+') · '+p.scenario);
 const summary=line(root,'p','오차 비교 '+x.n+'/'+x.candidates+' 목표일 · 방향 비교 '+x.directionN+'/'+x.n+'건 · 독립 검증 0건');summary.dataset.externalPairSummary='true';
 line(root,'p','평균 절대오차 기관 '+pct(x.institutionMaePct)+' / 분석가 '+pct(x.analystMaePct)+' · 방향 적중률 기관 '+rate(x.institutionDirectionRate)+' / 분석가 '+rate(x.analystDirectionRate));
 const wins=x.errorWins,hits=x.directionHits;
 line(root,'p','절대오차가 작은 목표일 · 기관 '+wins.institution+'건 / 분석가 '+wins.analyst+'건 / 동률 '+wins.tie+'건');
 line(root,'p','방향 적중 · 기관만 '+hits.institutionOnly+'건 / 분석가만 '+hits.analystOnly+'건 / 양쪽 '+hits.both+'건 / 모두 미적중 '+hits.neither+'건');
 line(root,'p','같은 UTC 날짜에도 발표 시각이 달라 정보 조건이 다를 수 있습니다. 순위 판정에는 사용하지 않습니다.');
 const save=line(root,'button','현재 범위의 주장·근거·검증상태·결과 저장');
 save.type='button';save.id='externalPairSave';save.disabled=!x.localReview.records.length;
 save.onclick=()=>{
  if(!save.isConnected||!activeReview()||!externalRaw||!$('externalAnalystConsent').checked)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(x.localReview)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='investlab-external-pair-review.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 line(root,'p','정확한 목표일과 지수 포인트가 있는 외부 주장 '+x.localReview.records.length+'건을 로컬 검토용 JSON으로 저장합니다. 재입력은 기존 원본 백업을 사용하세요.');
 line(root,'p','정확한 일자/지수 포인트 외 제외: 기관 '+x.excluded.institution+'건 / 분석가 '+x.excluded.analyst+'건 · '+(x.n<50?'표본 부족 또는 없음':'건수 참고선 충족 · 독립성 미검증'));
 const labels={'closed-date-conflict':'휴장일과 입력 종가 상충 · 평가 보류','closed-target':'목표일 휴장 · 평가 보류','no-common-publication-day':'공통 발표일 없음','ambiguous-publication':'동시 발표 모호','target-not-completed':'목표일 미도래','target-close-missing':'목표일 종가 미확보','nonfinite-error':'수치 범위 초과','paired-local':'로컬 비교'};
 pageRecords(root,x.rows,'외부 전망 목표일',(root,r)=>{
  const d=document.createElement('article');d.className='claim';const h=line(d,'h4',r.target+' · '+labels[r.status]);h.dataset.externalPairTarget=r.target;
  if(r.publicationDay)line(d,'p','공통 UTC 발표일 '+r.publicationDay);
  if(r.institutionId!==null){line(d,'p','기관 '+r.institutionPublishedAt+' / '+fmt(r.institutionValue)+' · 외부 '+r.analystPublishedAt+' / '+fmt(r.analystValue)+' ('+r.platform+')');line(d,'p','기관 원본: '+r.institutionSource);line(d,'p','외부 원본: '+r.analystSource);}
  if(r.status==='paired-local')line(d,'p','입력 종가 '+fmt(r.observedClose)+' · 오차율 '+pct(r.institutionErrorPct)+' / '+pct(r.analystErrorPct)+' · 방향 기준 '+(r.directionStatus==='direction-base-closed'?'휴장일 · 방향 비교 보류':r.baseDate??'미확인'));
  root.append(d);
 });

}

const externalInputIds=['externalAnalystId','externalAnalystName','externalPublishedAt','externalTarget','externalValue','externalSourceTitle','externalSourceUrl'];
function externalInstitutionKey(s){return JSON.stringify([s.institutionGroupId,s.institution,s.scenario]);}
function renderExternalEditor(){
 const enabled=activeReview()&&loaded&&$('externalAnalystConsent').checked;
 $('externalEditorFields').disabled=!enabled;$('externalAnalystFile').disabled=!enabled||externalRaw!==null;$('externalExport').disabled=!enabled||!externalRaw;
 const select=$('externalInstitutionChoice'),previous=select.value,choices=new Map();
 for(const x of records.filter(x=>x.ticker===$('institutionTicker').value&&x.unit==='index_points')){
  const s={institutionGroupId:x.groupId,institution:x.institution,scenario:x.scenario};choices.set(externalInstitutionKey(s),s);
 }
 select.replaceChildren(new Option('비교 기관·시나리오 선택',''),...[...choices].map(([key,s])=>new Option(s.institution+' · '+s.institutionGroupId+' · '+s.scenario,key)));
 const saved=externalRaw?externalInstitutionKey(externalRaw.selection):'';
 select.value=choices.has(previous)?previous:choices.has(saved)?saved:'';
 const root=$('externalArchiveRows');root.replaceChildren();
 if(!enabled||!externalRaw)return;
 const list=listExternalAnalystStatements(externalRaw,{consent:true});
 line(root,'p','보존 기록 '+list.length+'건 · 최신순 · 브라우저 임시 자료, 자동 저장 없음');
 const roles={'first-supplied':'확보 최초','revision':'수정 이력','ambiguous':'동시 발표 확인 필요'};
 pageRecords(root,list,'외부 발표',(root,x)=>{
  const a=document.createElement('article');a.className='claim';const p=line(a,'p',x.institution+' · '+researchIndexLabel(x.ticker)+' · '+x.target+' · '+roles[x.role]+' · '+x.publishedAt+' · '+x.value);p.dataset.externalArchiveId=x.id;
  line(a,'p',x.sourceTitle+' · '+x.sourceUrl);root.append(a);
 });
}
$('externalAppend').onclick=()=>{
 try{
  if(!activeReview()||!loaded||!$('externalAnalystConsent').checked)throw Error('기관 및 외부 자료 이용 확인 필요');
  const [institutionGroupId,institution,scenario]=JSON.parse($('externalInstitutionChoice').value);
  const selection={institutionGroupId,institution,scenario,analystId:$('externalAnalystId').value.trim(),analyst:$('externalAnalystName').value.trim()};
  const rawValue=$('externalValue').value.trim();if(!rawValue)throw Error('전망 수치 입력 필요');
  const statement={platform:$('externalPlatform').value,ticker:$('institutionTicker').value,publishedAt:$('externalPublishedAt').value.trim(),target:$('externalTarget').value,value:Number(rawValue),sourceTitle:$('externalSourceTitle').value.trim(),sourceUrl:$('externalSourceUrl').value.trim()};
  const next=appendExternalAnalystStatement(externalRaw,selection,statement,{consent:true});
  if(new Blob([JSON.stringify(next)]).size>1000000)throw Error('작업본 1MB 초과');
  ++externalEpoch;externalRaw=next;$('externalAnalystStatus').textContent='등록 완료 · 원문 미검증 · 개인 PC 백업 필요';show();
 }catch(e){$('externalAnalystStatus').textContent='등록 보류 · '+(e instanceof Error?e.message:'입력값 확인 필요');}
};
$('externalExport').onclick=()=>{
 if(!activeReview()||!externalRaw||!$('externalAnalystConsent').checked)return;
 readExternalAnalystPacket(externalRaw,{consent:true});
 const url=URL.createObjectURL(new Blob([JSON.stringify(externalRaw)],{type:'application/json'})),a=document.createElement('a');
 a.href=url;a.download='investlab-external-analyst-local.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
};

function renderEvidenceReadiness(root,opts,since){
 const section=document.createElement('section');section.id='institutionEvidenceReadiness';
 line(section,'h3','전망자료 검증 상태 및 연구 활용 범위');
 line(section,'p','원문 주소와 발표시각 입력은 형식 확인일 뿐 원문·실제 공개시점·이용권한 검증이 아닙니다. 비교용 종가도 사용자 입력자료입니다. 독립 기여도 검증과 별도 승인 전 모델 반영 불가.');
 const result=reviewForecastEvidenceReadiness(records,$('externalAnalystConsent').checked?externalRaw:null,actualRows,{consent:true,...opts,target:$('institutionTarget').value,since});
 const types={institution:'기관','external-analyst':'외부 분석가'};
 for(const g of result.groups){
  const p=line(section,'p',types[g.sourceType]+' 기록 '+g.records+'건 · 로컬 결과 비교 가능 '+g.localOutcomeRecords+'건 · 발표 중복 확인 필요 '+g.ambiguousRecords+'건 · 독립 원문 검증 '+g.verifiedOriginals+'건 · 모델 반영 가능 '+g.modelEligibleRecords+'건');p.dataset.evidenceGroup=g.sourceType;
 }
 const details=document.createElement('details');line(details,'summary','기록별 검증 및 보류 사유');
 pageRecords(details,result.rows,'출처별 근거',(details,r)=>{
  const a=document.createElement('article');a.className='claim';const p=line(a,'p',types[r.sourceType]+' · '+r.name+' · '+r.target+' · '+r.publishedAt);p.dataset.evidenceRecord=r.sourceType+':'+r.id;
  line(a,'p','원문 주소 입력 · 발표시각 입력 · 원문/공개시점 독립 검증 전 · '+(r.localOutcomeAvailable?'로컬 결과 비교 가능':outcomeLabels[r.outcomeStatus]??'결과 비교 보류')+(r.ambiguous?' · 동시 발표 확인 필요':''));
  line(a,'p',r.sourceTitle+' · '+r.sourceUrl);line(a,'p','이용권한·결과 출처·독립 기여도 검증 필요 · 모델 반영 보류');details.append(a);
 });
 section.append(details);root.append(section);
}

let contributionRaw=null,contributionEpoch=0;
function clearContribution(){
 ++contributionEpoch;contributionRaw=null;$('contributionFile').value='';$('contributionFile').disabled=!$('contributionConsent').checked;$('contributionStatus').textContent='기여도 자료 미연결';$('contributionResult').replaceChildren();
}
$('contributionConsent').onchange=clearContribution;
$('institutionConsent').addEventListener('change',()=>{$('contributionConsent').checked=false;clearContribution();});
$('contributionFile').onchange=async()=>{
 const token=++contributionEpoch;contributionRaw=null;$('contributionResult').replaceChildren();
 try{const f=$('contributionFile').files[0];if(!activeReview()||!f||!f.size||f.size>4000000||!loaded||!$('contributionConsent').checked)throw Error('자료 이용 확인 필요');
 const p=JSON.parse(await readText(f));if(token!==contributionEpoch||!activeReview()||!$('contributionConsent').checked)return;
 if(!p||Object.keys(p).length!==3||!p.forecast||!p.plan||!p.options)throw Error('기여도 자료 형식 오류');
 contributionRaw=p;renderContribution();
 }catch(e){if(token===contributionEpoch)$('contributionStatus').textContent='검토 보류: '+e.message;}
 finally{if(token===contributionEpoch)$('contributionFile').value='';}
};
function renderContribution(){
 const root=$('contributionResult');root.replaceChildren();if(!contributionRaw||!$('contributionConsent').checked||!loaded)return;
 try{
  const p=contributionRaw,packet={format:'INVESTLAB_INSTITUTION_LOCAL_V1',records},opts={...p.options,consent:true,asOf:new Date().toISOString(),ticker:$('institutionTicker').value,mode:'declared-issued'};
  if(Object.hasOwn(opts,'horizonsDays')){const h=reviewInstitutionContributionHorizons(p.forecast,packet,p.plan,opts);renderContributionHorizons(root,h);for(const r of h.results){renderContributionRegimes(root,segmentInstitutionContributionByRegime(p.forecast,p.plan,r,opts),r.horizonDays);renderContributionAge(root,segmentInstitutionContributionByAge(r),r.horizonDays);}$('contributionStatus').textContent='기간별 로컬 기여도 검토 · 원문 및 학습 독립 검증 전';return;}
  const r=reviewInstitutionContribution(p.forecast,packet,p.plan,opts);
  const val=v=>v===null?'미확인':fmt(v)+'%p';
  const summary=line(root,'p','기여도 비교 '+r.n+'/'+r.candidates+' 구간 · 기존 동일 조건 '+r.cohortPairs+'구간 · 독립 검증 0건');summary.dataset.contributionSummary='true';
  line(root,'p','기존 오차 '+val(r.baselineMaePctPoints)+' · 기관 추가 오차 '+val(r.augmentedMaePctPoints)+' · 오차 감소 '+val(r.improvementPctPoints));
  renderContributionOutcomes(root,r);
  line(root,'p','학습·공통입력 동일성은 선언만 확인 · 실제 학습 재현 및 인과 검증 전 · 모델 반영 불가');
  const d=document.createElement('details');line(d,'summary','구간별 비교 및 제외 사유');
  const labels={'included':'비교 포함','configuration-mismatch':'모델 구성 불일치','training-after-cutoff':'학습 기준시점 초과','evidence-missing':'증거 누락','statement-link-mismatch':'발표자료 연결 불일치','evidence-after-cutoff':'증거 가용시점 초과','input-link-mismatch':'입력 연결 불일치','overlap':'기간 중첩','duplicate-model':'모델 중복','missing-model':'모델 누락','different-cutoff':'기준시점 불일치','late-recording':'기록 지연','unpaired':'동일 조건 비교 불가','different-statement':'발표자료 불일치'};
  pageRecords(d,r.audit,'표본 대조',(d,x)=>line(d,'p',x.baseDate+'~'+x.targetDate+' · '+(labels[x.status]??'비교 보류')+(x.status==='included'?' · 발표 ID '+x.recordId+' · 예측 '+x.baselineSeriesId+' v'+x.baselineForecastVersion+' / '+x.augmentedSeriesId+' v'+x.augmentedForecastVersion:'')+(x.delayedRoles?.length?' · 발행 후 기록 모델 '+x.delayedRoles.map(role=>role==='baseline'?'기존':'기관 추가').join(', '):'')+(x.cohortDetails?.some(d=>d.status==='nonfinite-error')?' · 오차 수치 범위 초과':'')));root.append(d);renderContributionRegimes(root,segmentInstitutionContributionByRegime(p.forecast,p.plan,r,opts),opts.horizonDays);renderContributionAge(root,segmentInstitutionContributionByAge(r),opts.horizonDays);$('contributionStatus').textContent='로컬 기여도 검토 · 원문 및 학습 독립 검증 전';
 }catch(e){$('contributionStatus').textContent='검토 보류: '+e.message;}
}

function renderContributionOutcomes(root,r){
 const timing=r.recordingTiming;
 const gain=timing.improvementPctPoints;
 const message='두 예측 모두 발행 시각에 기록 '+timing.included+'구간 · 당일 지연 기록 '+timing.delayed+'구간 · 동시 기록만 볼 때 오차 감소 '+
  (gain===null?'산출 불가':fmt(gain)+'%p')+(timing.reversed?' · 전체 표본과 개선 방향 반대':'');
 line(root,'p',message).dataset.contributionTiming='true';
 const x=r.outcomeCounts;
 const p=line(root,'p','동일 표본 '+r.n+'개 · 절대오차 개선 '+x.improved+' · 동일 '+x.tied+' · 악화 '+x.worsened);p.dataset.contributionOutcome='true';
 line(root,'p','방향 적중: 양쪽 '+x.bothHit+' · 기존만 '+x.baselineOnly+' · 기관 추가만 '+x.augmentedOnly+' · 양쪽 불일치 '+x.neitherHit);
}

function renderContributionHorizons(root,review){
 line(root,'h4','정확 달력일별 기여도 비교');
 line(root,'p','기간별 독립 표본이 검증되지 않았으므로 합산 및 최적기간 선정 금지. 거래일/개월로 임의 변환하지 않습니다. 모델 반영 불가.');
 const val=v=>v===null?'미확인':fmt(v)+'%p',rate=v=>v===null?'미확인':fmt(v*100)+'%';
 const status={'no-candidates':'후보 없음','no-comparable-windows':'비교 가능 구간 없음','limited-sample':'표본 50건 미만','incomplete-coverage':'일부 후보 제외','count-reference-met-unverified':'건수 참고선 충족 · 독립 검증 전'};
 for(const r of review.results){
  const a=document.createElement('article');a.className='claim';line(a,'h4',r.horizonDays+'달력일');
  const p=line(a,'p','기여도 비교 '+r.n+'/'+r.candidates+' 구간 · '+status[r.coverageStatus]);p.dataset.contributionHorizon=String(r.horizonDays);
  line(a,'p','기존 오차 '+val(r.baselineMaePctPoints)+' · 기관 추가 오차 '+val(r.augmentedMaePctPoints)+' · 오차 감소 '+val(r.improvementPctPoints));
  renderContributionOutcomes(a,r);
  line(a,'p','방향 적중률 '+rate(r.baselineDirectionRate)+' → '+rate(r.augmentedDirectionRate)+' · 독립 검증 0건');
  const d=document.createElement('details');line(d,'summary','구간별 비교 상태');
  const labels={'included':'비교 포함','configuration-mismatch':'모델 구성 불일치','training-after-cutoff':'학습 기준시점 초과','evidence-missing':'증거 누락','statement-link-mismatch':'발표자료 연결 불일치','evidence-after-cutoff':'증거 가용시점 초과','input-link-mismatch':'입력 연결 불일치','overlap':'기간 중첩','duplicate-model':'모델 중복','missing-model':'모델 누락','different-cutoff':'기준시점 불일치','late-recording':'기록 지연','unpaired':'동일 조건 비교 불가','different-statement':'발표자료 불일치'};
  pageRecords(d,r.audit,'기간별 대조',(d,x)=>line(d,'p',x.baseDate+'~'+x.targetDate+' · '+(labels[x.status]??'비교 보류')+(x.status==='included'?' · 발표 ID '+x.recordId+' · 예측 '+x.baselineSeriesId+' v'+x.baselineForecastVersion+' / '+x.augmentedSeriesId+' v'+x.augmentedForecastVersion:'')+(x.delayedRoles?.length?' · 발행 후 기록 모델 '+x.delayedRoles.map(role=>role==='baseline'?'기존':'기관 추가').join(', '):'')+(x.cohortDetails?.some(d=>d.status==='nonfinite-error')?' · 오차 수치 범위 초과':'')));a.append(d);root.append(a);
 }
 const overlap=document.createElement('details');line(overlap,'summary','기간 간 표본 중첩 확인');
 for(const x of review.overlappingPairs)line(overlap,'p',x.leftDays+'일 / '+x.rightDays+'일 · 동일 목표일 '+x.sharedTargets+'개 · 중첩된 앞 기간 구간 '+x.overlappingLeftWindows+'개');
 root.append(overlap);
 const common=document.createElement('details');line(common,'summary','동일 목표일 공통 기여도 비교');
 line(common,'p','각 기간의 자체 기준가 대비 오차율(%p) · 동일 목표일만 사용 · 기준일·발표·입력은 서로 다를 수 있음 · 독립 표본 또는 기간 우열을 뜻하지 않음.');
 for(const x of review.commonTargetComparisons){const p=line(common,'p',x.leftDays+'일 / '+x.rightDays+'일 · 공통 비교 '+x.n+' / 대상 '+x.candidates+'개 · 각 기간 오차 감소 '+val(x.left.improvementPctPoints)+' / '+val(x.right.improvementPctPoints));p.dataset.contributionCommonTarget=x.leftDays+'|'+x.rightDays;}
 root.append(common);
}

function renderContributionRegimes(root,review,horizon){
 const section=document.createElement('section');section.dataset.contributionRegime=String(horizon);
 line(section,'h4',horizon+'달력일 · 예측 당시 가격 국면별 기여도');
 line(section,'p','직전 60개 관측 간격 추세 ±5% 및 직전 20개 수익률 연환산 변동성 25% 기준. 공식 거래일 미검증, 7일 초과 간격·늦은 자료·부족 자료는 미분류. 경기 국면 확정 또는 실제 기여도 검증 아님.');
 line(section,'p','비교 '+review.pairedCount+'구간 · 국면 분류 '+review.classifiedCount+' / 미분류 '+review.unknownCount+'구간 · 독립 검증 0건 · 모델 반영 불가');
 const labels={UP_LOWER:'상승·낮은 변동성',UP_HIGH:'상승·높은 변동성',SIDEWAYS_LOWER:'횡보·낮은 변동성',SIDEWAYS_HIGH:'횡보·높은 변동성',DOWN_LOWER:'하락·낮은 변동성',DOWN_HIGH:'하락·높은 변동성',UNKNOWN:'국면 미분류'};
 const val=v=>v===null?'미확인':fmt(v)+'%p',rate=v=>v===null?'미확인':fmt(100*v)+'%';
 for(const x of review.segments){
  const p=line(section,'p',labels[x.bucket]+' · '+x.n+'건 · 오차 감소 '+val(x.improvementPctPoints)+' · 방향 적중률 '+rate(x.baselineDirectionRate)+' → '+rate(x.augmentedDirectionRate)+' · '+(x.bucket==='UNKNOWN'?'판단 보류':x.minimumSampleMet?'건수 참고선 충족 · 검증 전':'표본 부족/없음'));p.dataset.contributionRegimeBucket=x.bucket;
 }
 const details=document.createElement('details');line(details,'summary','국면 분류 근거');
 const reasons={'insufficient-history':'이력 부족','late-history':'기준시점 이후 자료','history-gap':'관측 간격 초과','nonfinite':'수치 오류','local-classified':'로컬 분류'};
 pageRecords(details,review.assignments,'국면 분류',(details,x)=>line(details,'p',x.baseDate+'~'+x.targetDate+' · '+labels[x.bucket]+' · '+(reasons[x.reason]??'미확인')+(x.historyFrom?' · 근거 '+x.historyFrom+'~'+x.historyThrough+' · 추세 '+fmt(x.trendReturnPct)+'% · 변동성 '+fmt(x.volPct)+'%':'')));
 section.append(details);root.append(section);
}

function renderContributionAge(root,review,horizon){
 const section=document.createElement('section');section.dataset.contributionAge=String(horizon);
 line(section,'h4',horizon+'달력일 · 발표 경과기간별 기여도');
 line(section,'p','발표 시각부터 모델 입력 기준시각까지 실제 경과시간으로 구분합니다. 선언된 확보시각까지의 지연도 별도 표시합니다. 기존 '+review.selectedMaxAgeDays+'달력일 발표일 필터를 통과한 비교쌍만 평가하므로 전체 자료의 유효기간 또는 최적 사용기간을 뜻하지 않습니다.');
 line(section,'p','비교 '+review.pairedCount+'/'+review.candidateCount+'구간 · 기존 오래된 전망 기준 제외 '+review.staleExcluded+'구간 · 독립 검증 0건 · 모델 반영 불가');
 const labels={'0-24h':'24시간 이하','24-168h':'24시간 초과~7일 이하','168-720h':'7일 초과~30일 이하','720h+':'30일 초과'};
 const val=v=>v===null?'미확인':fmt(v)+'%p',rate=v=>v===null?'미확인':fmt(100*v)+'%';
 for(const x of review.segments){
  const p=line(section,'p',labels[x.id]+' · '+x.n+'건 · 오차 감소 '+val(x.improvementPctPoints)+' · 방향 적중률 '+rate(x.baselineDirectionRate)+' → '+rate(x.augmentedDirectionRate)+' · '+(x.minimumSampleMet?'건수 참고선 충족 · 검증 전':'표본 부족/없음'));p.dataset.contributionAgeBand=x.id;
 }
 const details=document.createElement('details');line(details,'summary','발표·확보·입력 기준시각 및 경과시간');
 pageRecords(details,review.assignments,'발표 시차',(details,x)=>line(details,'p',x.baseDate+'~'+x.targetDate+' · 발표 '+x.statementPublishedAt+' · 확보 '+x.statementAvailableAt+' · 입력 기준 '+x.inputAvailableThrough+' · 경과 '+fmt(x.ageHours)+'시간 · 확보 지연 '+fmt(x.availabilityDelayHours)+'시간'));
 section.append(details);root.append(section);
}

function renderInstitutionEventTiming(root,results){
 const section=document.createElement('section');section.id='institutionEventTiming';
 line(section,'h3','최초·수정 전망과 시장 변동 이벤트 (로컬 연구)');
 line(section,'p','입력 종가의 연속 관측 간 ±3%·±5% 변동을 발표 전후 30달력일 범위에서 별도 연결합니다. 두 종가가 모두 같은 쪽 범위에 있어야 하며 종가 쌍이 없으면 판단을 보류합니다. 발표일 포함 구간의 순서 미확인, 결측 및 7일 초과 간격 제외, 목표일 이후 변동 제외. 최초는 확보 자료 중 최초이며 실제 최초 보장 없음. 독립 검증 0건 · 예측 적중이나 인과관계 아님.');
 const evt=e=>e?e.baseDate+'~'+e.date+' ('+fmt(e.returnPct)+'%)':'입력 내 미관측';
 for(const r of results){
  const p=document.createElement('section');p.dataset.statementEventThreshold=String(r.threshold);
  line(p,'h4','±'+r.threshold+'% · 입력 관측 이벤트 '+r.observedEventCount+'건');
  pageRecords(p,r.groups,'기관·시나리오',(p,g)=>{
   const a=document.createElement('article');a.className='claim';line(a,'h4',g.institution+' · '+g.groupId+' · '+g.scenario);
   const s=line(a,'p','최초 '+g.firstCount+'건 · 수정 '+g.revisionCount+'건 · 제외 '+g.excluded.length+'건 · 서로 다른 연결 이벤트 '+g.uniqueLinkedEventCount+'개');s.dataset.statementEventSummary='true';
   const d=document.createElement('details');line(d,'summary','발표별 상승·하락 연결 근거');
   pageRecords(d,g.rows,'포함 발표',(d,x)=>{
    const label=x.role==='first-supplied'?'확보 최초':({'up':'상향 수정','down':'하향 수정','unchanged':'유지 수정'}[x.revisionDirection]);
    const q=line(d,'p',x.publishedAt+' · 목표 '+x.target+' · '+label+' · '+fmt(x.value)+' 포인트'+(x.changePoints===null?'':' · 변경 '+fmt(x.changePoints)+' 포인트'));q.dataset.statementEventRecord=x.recordId;
    const w=x.window;
    const coverage=line(d,'p','비교 가능한 종가 쌍 · 발표 전 '+w.priorIntervals+'개 · 발표 후 '+w.nextIntervals+'개 · '+(w.end?'이후 관측 범위 '+w.end+'까지':'이후 범위 없음')+(w.targetLimited?' · 목표일 제한':'')+(w.pending?' · 관찰 중':' · 기간 경과'));
    coverage.dataset.statementWindow=x.recordId;
    for(const y of x.links)line(d,'p',(y.direction==='up'?'상승':'하락')+' · 이전 '+evt(y.prior)+(y.lagCalendarDays===null?'':' / '+y.lagCalendarDays+'일 경과')+' · 발표일 중첩 '+evt(y.overlap)+' · 이후 '+evt(y.next)+(y.leadCalendarDays===null?'':' / 관측일까지 '+y.leadCalendarDays+'일'));
   });
   const reasons={'not-prior-day-publication':'목표일 당일·이후','ambiguous-publication':'동시 발표 불명확','revision-change-unconfirmed':'직전 수정 비교 미확인'};
   pageRecords(d,g.excluded,'제외 발표',(d,x)=>line(d,'p',x.publishedAt+' · '+x.target+' · 제외: '+reasons[x.reason]));
   a.append(d);p.append(a);
  });
  if(!r.groups.length)line(p,'p','정확 목표일의 지수 전망 미연결');section.append(p);
 }
 root.append(section);
}

function renderInstitutionEventPaths(root,result){
 const section=document.createElement('section');section.id='institutionEventPaths';
 line(section,'h3','전망 발표·연계 이벤트 전후 시장 흐름 (로컬 연구)');
 line(section,'p','전후 각각 1·3·5·10·20개 입력 관측 간격(거래일 미검증), 같은 연속 구간의 양측 완성 표본만 비교합니다. 발표일 종가 및 이벤트 변동 구간 자체는 양쪽 수익률에서 제외합니다. 목표일·기준일 이후 자료, 결측 연결 금지. 최대낙폭의 직전 고점 회복 여부는 해당 구간 안에서만 판단. 독립 검증 0건 · 인과 및 모델 반영 불가.');
 const status={'anchor-missing':'기준 관측 부족','anchor-gap':'기준 관측 구간 단절','both-unavailable':'양측 자료 부족','before-unavailable':'이전 자료 부족','after-unavailable':'이후 자료 부족'};
 const metric=x=>x.from+'~'+x.to+' · 수익률 '+fmt(x.returnPct)+'% · 최대낙폭 '+fmt(x.maxDrawdownPct)+'% · '+(x.recoveryStatus==='no-drawdown'?'낙폭 없음':x.recoveryStatus==='recovered'?'고점 회복 '+x.recoveryDate:'구간 내 고점 미회복');
 const show=(parent,row)=>{for(const w of row.windows){const p=line(parent,'p',w.n+'개 관측 간격 · '+(w.status==='paired-local'?'이전 '+metric(w.before)+' / 이후 '+metric(w.after):status[w.status]));p.dataset.eventPathWindow=String(w.n);}};
 pageRecords(section,result.groups,'기관·시나리오',(section,g)=>{
  const a=document.createElement('article');a.className='claim';line(a,'h4',g.institution+' · '+g.groupId+' · '+g.scenario);
  const p=line(a,'p','발표 '+g.statements.length+'건 · 연계 이벤트/목표일 '+g.events.length+'쌍 · 제외 발표 '+g.excludedCount+'건');p.dataset.eventPathSummary='true';
  for(const c of g.counts)line(a,'p',c.n+'개 간격 · 발표 비교 '+c.statementPairs+'/'+g.statements.length+'건 · 이벤트 비교 '+c.eventPairs+'/'+g.events.length+'쌍');
  const d=document.createElement('details');line(d,'summary','발표별 전후 흐름');
  pageRecords(d,g.statements,'발표 경로',(d,x)=>{const b=document.createElement('div');b.dataset.eventPathStatement=x.recordId;line(b,'h5',x.publishedAt+' · 목표 '+x.target+' · '+(x.role==='first-supplied'?'확보 최초':{up:'상향 수정',down:'하향 수정',unchanged:'유지 수정'}[x.revisionDirection]));show(b,x);d.append(b);});a.append(d);
  const e=document.createElement('details');line(e,'summary','연계 이벤트별 전후 흐름');
  pageRecords(e,g.events,'사건 경로',(e,x)=>{const b=document.createElement('div');b.dataset.eventPathEvent=x.baseDate+'|'+x.date;line(b,'h5',x.baseDate+'~'+x.date+' · 변동 '+fmt(x.returnPct)+'% · 목표 '+x.target+' · 연결 발표 '+x.recordIds.length+'건 · '+x.thresholds.join('/')+'% 기준');show(b,x);e.append(b);});a.append(e);
  section.append(a);
 });
 if(!result.groups.length)line(section,'p','정확 목표일의 지수 전망 미연결');root.append(section);
}

function renderInstitutionEventPerformance(root,result){
 const section=document.createElement('section');section.id='institutionEventPerformance';
 line(section,'h3','시장 이벤트별 최초·수정 전망 성과 (로컬 연구)');
 line(section,'p','같은 기관/부문·시나리오·정확 목표일의 확보 최초 및 목표일 전 최신 수정 1쌍. 방향은 최초 발표 전 공통 기준 종가와 비교하며 오차 표본과 분모를 분리합니다. 최신 수정 발표 전후 30달력일의 관측 이벤트를 사후 연결합니다. 상승/하락 및 3/5% 기준 간 동일 표본 중복 가능, 합산 금지. 연계 미관측은 이벤트 부재가 아닙니다. 독립 검증 0건 · 실제 선행성/인과/모델 반영 불가.');
 const labels={'revision-before-event':'이벤트 이전 수정','revision-after-event':'이벤트 이후 수정','events-both-sides':'전후 모두 이벤트','overlapping-event':'발표일 중첩 · 순서 미확인','no-linked-event':'입력 내 연계 이벤트 미관측','timing-unavailable':'시간관계 비교 보류','outcome-unavailable':'성과 비교 보류'};
 const pct=v=>v===null?'미확인':fmt(v)+'%',rate=v=>v===null?'미확인':fmt(v*100)+'%',pp=v=>v===null?'미확인':fmt(v)+'%p';
 for(const r of result.results){
  const panel=document.createElement('section');panel.dataset.eventPerformance=r.threshold+'-'+r.eventDirection;
  line(panel,'h4',r.threshold+'% '+(r.eventDirection==='up'?'상승':'하락')+' 기준');
  pageRecords(panel,r.groups,'기관·시나리오',(panel,g)=>{
   const a=document.createElement('article');a.className='claim';line(a,'h4',g.institution+' · '+g.groupId+' · '+g.scenario);
   const p=line(a,'p','전체 목표일 '+g.candidates+'개 · 오차 비교 '+g.errorPairs+'쌍 · 방향 비교 '+g.directionPairs+'쌍');p.dataset.eventPerformanceSummary='true';
   for(const s of g.segments){
    const q=line(a,'p',labels[s.category]+' · 후보 '+s.candidates+' · 오차 '+s.errorPairs+'쌍 · 방향 '+s.directionPairs+'쌍 · 절대오차 '+pct(s.firstMaePct)+' → '+pct(s.revisionMaePct)+' · 개선 '+pp(s.meanImprovementPctPoints)+' · 방향 적중 '+rate(s.firstHitRate)+' → '+rate(s.revisionHitRate)+' · 연결 이벤트 '+s.uniqueLinkedEvents+'개'+(s.errorPairs<result.referenceSampleCount?' · 표본 부족':' · 건수 참고선 충족(독립성 미검증)'));q.dataset.eventPerformanceCategory=s.category;
   }
   const d=document.createElement('details');line(d,'summary','목표일별 분류 및 비교 근거');
   const event=e=>e?e.baseDate+'~'+e.date:'미관측';
   pageRecords(d,g.rows,'목표일',(d,x)=>{
    const q=line(d,'p',x.target+' · '+labels[x.category]+' · 수정 '+(x.revisionPublishedAt??'미확인')+' · 이전 '+event(x.link?.prior)+' · 중첩 '+event(x.link?.overlap)+' · 이후 '+event(x.link?.next)+' · 오차 '+pct(x.firstErrorPct)+' → '+pct(x.revisionErrorPct)+' · 방향 '+(x.firstHit===null?'미확인':(x.firstHit?'적중':'불일치')+' → '+(x.revisionHit?'적중':'불일치')));q.dataset.eventPerformanceTarget=x.target;
   });
   a.append(d);panel.append(a);
  });
  if(!r.groups.length)line(panel,'p','정확 목표일 지수 전망 미연결');section.append(panel);
 }
 root.append(section);
}

function renderInstitutionEventAudit(root,result){
 const section=document.createElement('section');section.id='institutionEventAudit';
 line(section,'h3','시장 이벤트 연구 표본·시점 검증 (로컬 연구)');
 line(section,'p','기관/부문·시나리오 간 동일 이벤트 재사용과 최초 발표~목표일 평가기간 중첩을 집계합니다. 날짜 순서 검사는 원본 공개·확보 시각 검증이 아닙니다. ±30달력일 연속 입력 범위도 공식 거래일 완전성을 뜻하지 않습니다. 기준 간 합산 금지 · 독립 검증 0건 · 모델 반영 불가.');
 const coverage={'continuous-supplied-range':'연속 입력 범위 충족','input-range-or-gap':'입력 범위 부족/결측','target-or-cutoff-truncated':'목표일/기준일 절단'};
 for(const p of result.panels){
  const a=document.createElement('article');a.className='claim';a.dataset.eventAudit=p.threshold+'-'+p.eventDirection;
  line(a,'h4',p.threshold+'% '+(p.eventDirection==='up'?'상승':'하락')+' 기준');
  const s=line(a,'p','전체 후보 '+p.candidateCount+' · 오차 비교 '+p.pairedCount+'쌍 · 평가기간 중첩 '+p.overlapPairCount+'쌍 · 이벤트 공유 '+p.sharedEventPairCount+'쌍');s.dataset.eventAuditSummary='true';
  line(a,'p','서로 다른 연결 이벤트 '+p.uniqueEventCount+'개 · 반복 사용 이벤트 '+p.repeatedEventCount+'개 · 날짜 순서/절단 오류 '+p.chronologyFailureCount+'쌍');
  line(a,'p',Object.entries(p.coverageCounts).map(([k,v])=>coverage[k]+' '+v+'쌍').join(' · '));
  const d=document.createElement('details');line(d,'summary','표본별 검증 및 제외 사유');
  pageRecords(d,p.pairs,'동일 목표일 비교',(d,x)=>{
   const q=line(d,'p',x.institution+' · '+x.groupId+' · '+x.scenario+' · '+x.target+' · '+coverage[x.coverage]+' · '+(x.overlappingWindow?'평가기간 중첩':'기간 중첩 미관측')+' · '+(x.sharedEvent?'이벤트 공유':'이벤트 공유 미관측')+' · '+(x.orderValid&&x.linksValid?'날짜 검사 통과':'날짜 검사 오류')+' · 공개/확보 시각 미검증');q.dataset.eventAuditTarget=x.target;
  });
  const reasons={'no-prior-publication':'목표일 전 발표 없음','ambiguous-publication':'동시 발표 불명확','no-prior-revision':'목표일 전 수정 없음','revision-outside-range':'수정 조회기간 밖','target-not-completed':'목표일 미완료','target-close-missing':'목표일 종가 미확보','outcome-unconfirmed':'종가 불일치','outcome-cutoff-or-input-mismatch':'기준일/입력 종가 불일치','nonfinite-error':'수치 오류','baseline-unconfirmed':'기준값 미확인','not-prior-day-publication':'목표일 당일·이후 발표'};
  for(const [k,v] of Object.entries(p.excludedReasons))line(d,'p','제외 '+(reasons[k]??'비교 보류')+' '+v+'건');
  a.append(d);section.append(a);
 }
 root.append(section);
}

function renderInstitutionEventResearch(root,result,scope){
 const section=document.createElement('section');section.id='institutionEventResearch';
 line(section,'h3','기관 전망·시장 이벤트 통합 연구');
 const x=result.overview;
 line(section,'p',(scope.ticker==='NDX'?'나스닥100 (NDX)':'S&P500 (SPX)')+' · 목표 '+(scope.target||'전체')+' · 발표 조회 '+(scope.since?scope.since.slice(0,10)+' 이후':'전체'));
 const source=line(section,'p',x.observedCloseCount?'사용자 입력 종가 '+x.observedCloseCount+'건 · '+scope.source+' · 원본 미검증':'비교용 종가 미연결 · 성과 비교 보류');source.dataset.eventResearchSource='true';
 if(x.closedCloseCount)source.textContent+=' · 휴장일 종가 '+x.closedCloseCount+'건 제외 · 해당 구간 연결 보류';
 const summary=line(section,'p','전망 이력 '+x.historyCount+'개 · 정확 목표일 비교 후보 '+x.exactTargetCandidates+'쌍 · 오차 비교 '+x.errorPairs+'쌍 · 방향 비교 '+x.directionPairs+'쌍');summary.dataset.eventResearchSummary='true';
 line(section,'p','기관/부문·시나리오별 후보 기준이며 3%/5%·상승/하락 패널을 합산하지 않습니다. 독립 검증 0건 · 연구용 · 모델 반영 불가.');
 const nav=document.createElement('nav');nav.setAttribute('aria-label','기관 전망 연구 상세 이동');nav.style.display='grid';nav.style.gridTemplateColumns='repeat(auto-fit,minmax(min(100%, 180px),1fr))';nav.style.gap='8px';
 for(const [id,label] of [['institutionEventTiming','1. 발표와 이벤트'],['institutionEventPaths','2. 전후 시장 흐름'],['institutionEventPerformance','3. 최초·수정 성과'],['institutionEventAudit','4. 표본·시점 검증']]){
  const b=line(nav,'button',label);b.type='button';b.style.minHeight='44px';b.dataset.eventResearchJump=id;b.setAttribute('aria-controls',id);
  b.addEventListener('click',()=>{const dest=document.getElementById(id);if(dest&&root.contains(dest)){dest.tabIndex=-1;dest.focus({preventScroll:true});dest.scrollIntoView({block:'start'});}});
 }
 section.append(nav);root.append(section);
 renderInstitutionEventTiming(root,result.timing);
 renderInstitutionEventPaths(root,result.paths);
 renderInstitutionEventPerformance(root,result.performance);
 renderInstitutionEventAudit(root,result.audit);
}

// The main review spans comparison/monetary/performance. Only leaving it invalidates its private work.
function resetReview(){ $('institutionConsent').checked=false;$('institutionConsent').dispatchEvent(new Event('change')); }
new MutationObserver(records=>{if(reviewSection.hidden||records.some(r=>r.oldValue===null))resetReview();}).observe(reviewSection,{attributes:true,attributeFilter:['hidden'],attributeOldValue:true});
window.addEventListener('pagehide',resetReview);

function renderUnitConversion(){
 const section=$('institutionUnitConversion'),root=$('institutionConversionOutput'),status=$('institutionConversionStatus'),date=$('institutionConversionDate');
 root.replaceChildren();section.hidden=!loaded||!activeReview()||!$('institutionActualConsent').checked||!actualRows.length;
 if(section.hidden){date.value='';status.textContent='비교용 종가 미연결';return;}
 if(!date.value){status.textContent='공통 기준일을 선택하세요.';return;}
 const mode=$('institutionConversionUnit').value;
 try{
 const r=reviewInstitutionUnitConversion(records,{asOf:new Date().toISOString(),ticker:$('institutionTicker').value,target:$('institutionTarget').value,since:publicationSince(new Date().toISOString()),observations:actualRows,calendar:boundedSessions,referenceDate:date.value,consent:true});
 status.textContent='공통 기준 '+r.referenceDate+' · '+(r.referenceClosed?'주말·휴장일 · 공통 수익률 환산 보류':r.referenceValue===null?'종가 미확보':fmt(r.referenceValue)+' 포인트')+' · 입력 자료 '+r.rows.length+'건 · 독립 검증 전';
 const reasons={'original-base-closed':'원발표 기준일이 주말·휴장일','reference-closed':'공통 기준일이 주말·휴장일','original-base-missing':'원발표 기준 미제공','original-base-not-prior':'발표일 당일·이후 원발표 기준','original-base-unmatched':'원발표 기준 종가 불일치 또는 미확보','reference-missing':'공통 기준 종가 미확보','reference-not-prior':'공통 기준일이 발표일 이전이 아님','post-target':'목표 종료 후 발표','nonfinite':'환산 범위 초과'};
 renderConversionChart(root,r,mode);
 for(const x of r.rows){const d=x.record,article=line(root,'article','');article.className='claim';article.dataset.conversionId=d.id;
 line(article,'h4',d.institution+' · '+d.target+' ('+d.precision+') · '+d.scenario);line(article,'p','발표 '+d.publishedAt+' · 원발표 '+String(d.value)+(d.unit==='return_pct'?'%':' 포인트'));
 line(article,'p','자료 최초 이용가능 시각 미확인 · 발표 시각과 동일하다고 가정하지 않음').dataset.statementAvailability='unknown';
 const basis=line(article,'p','공통 비교 기준일 (UTC) '+r.referenceDate+' · '+(r.referenceClosed?'주말·휴장일 · 공통 수익률 환산 보류':r.referenceValue===null?'종가 미확보':String(r.referenceValue)+' 포인트 · 입력 종가, 독립 검증 전'));basis.dataset.conversionCommonBasis=r.referenceDate;
 if(d.unit==='return_pct')line(article,'p','원발표 기준 '+(d.baseDate===null?'미제공':d.baseDate+' · '+fmt(d.baseValue)+' 포인트'));
 const v=mode==='return_pct'?x.commonReturn:x.impliedTarget,reason=mode==='return_pct'?x.returnStatus:x.targetStatus;
 const label=line(article,'p',v===null?'환산 보류 · '+(reasons[reason]??'조건 확인 필요'):(reason==='original-index'?'원발표 목표지수 ':'로컬 환산 ')+fmt(v)+(mode==='return_pct'?'%':' 포인트'));label.dataset.conversionValue='true';
 showScenarioCondition(article,d);line(article,'p','원본: '+d.sourceTitle+' · '+d.sourceUrl);
 }
 if(!r.rows.length)line(root,'p','선택 조건의 수치 전망 없음');
 }catch(e){status.textContent='환산 보류 · '+e.message;}
}
$('institutionConversionDate').onchange=renderUnitConversion;$('institutionConversionUnit').onchange=renderUnitConversion;

 // A dot plot of the same statement IDs, ordered by publication, not a future price path.
 // Preserve the full original cards below; paginate only the chart to keep labels legible.
function renderConversionChart(root,r,mode){
 const region=line(root,'section','');region.id='institutionConversionChart';
 line(region,'h4','동일 발표자료 환산값 비교 그래프');
 line(region,'p','발표일 순으로 비교 · 행 간 간격은 시간 간격이 아닙니다. 파란 점은 원발표 목표지수, 녹색 점은 로컬 환산값입니다. 각 행에 원발표 값·기준과 환산값을 함께 표시합니다. 변경폭은 동일 원발표 비교 기준의 직전 유일 발표에서 두 값 모두 환산 가능한 경우만 표시합니다 (수익률 %p, 지수 포인트). 보류 자료는 점을 그리지 않습니다. 모든 원발표 상세는 아래에 유지됩니다.');
 const rows=r.rows.slice().sort((a,b)=>Date.parse(a.record.publishedAt)-Date.parse(b.record.publishedAt)||a.record.id.localeCompare(b.record.id)),pageSize=12;
 const controls=line(region,'div','');controls.className='buttons';
 const prev=line(controls,'button','이전 발표');prev.type='button';const next=line(controls,'button','다음 발표');next.type='button';const status=line(region,'p','');status.setAttribute('aria-live','polite');
 const chart=line(region,'div','');chart.className='institution-history-chart institution-revision-chart';chart.tabIndex=0;chart.setAttribute('role','region');chart.setAttribute('aria-label','환산값 비교 그래프 가로 스크롤');
 const getValue=x=>mode==='return_pct'?x.commonReturn:x.impliedTarget,unit=mode==='return_pct'?'%':' 포인트',all=rows.map(getValue).filter(Number.isFinite);
 const lo=all.length?Math.min(...all):0,hi=all.length?Math.max(...all):0;let page=0;
 function draw(){
 chart.replaceChildren();const start=page*pageSize,items=rows.slice(start,start+pageSize),height=68+items.length*78;
 prev.disabled=page===0;next.disabled=start+pageSize>=rows.length;status.textContent='발표 '+(items.length?start+1:0)+'~'+(start+items.length)+' / '+rows.length+'건 · 전체 환산 가능 '+all.length+'건';
 const g=svg('svg',{viewBox:'0 0 680 '+height,role:'img','aria-label':'발표별 '+(mode==='return_pct'?'공통 기준 예상수익률':'목표지수')+' 점 비교'});
 const xFor=v=>lo===hi?405:270+270*((v-lo)/(hi-lo));
 if(all.length){for(const t of lo===hi?[0]:[0,.5,1]){const v=lo*(1-t)+hi*t,x=xFor(v);g.append(svg('line',{x1:x,x2:x,y1:34,y2:height-16,stroke:'#536785','stroke-dasharray':'2 4'}),svg('text',{x,y:22,'text-anchor':'middle',fill:'#bac8df','font-size':12},fmt(v)+unit));}}
 for(const [i,item] of items.entries()){
 const d=item.record,v=getValue(item),y=51+i*78,group=svg('g',{'data-conversion-chart-id':d.id});
 const short=s=>s.length>20?s.slice(0,19)+'…':s;
 group.append(svg('text',{x:10,y,fill:'#edf3ff','font-size':14},short(d.institution)+' · '+d.target),svg('text',{x:10,y:y+17,fill:'#bac8df','font-size':12},new Date(Date.parse(d.publishedAt)).toISOString().slice(0,10)+' (UTC) · '+short(d.scenario)),svg('title',{},d.institution+' · '+d.target+' · '+d.scenario+' · '+d.publishedAt+' · '+d.id));
 const originalText='원발표 '+String(d.value)+(d.unit==='return_pct'?'%':' 포인트');
 group.append(svg('text',{x:10,y:y+34,fill:'#edf3ff','font-size':12,'data-conversion-chart-original-value':d.id},originalText));
 if(d.unit==='return_pct')group.append(svg('text',{x:10,y:y+50,fill:'#bac8df','font-size':11,'data-conversion-chart-original-base':d.id},'원발표 기준 '+(d.baseDate===null?'미제공':d.baseDate+' · '+String(d.baseValue)+' 포인트')));
 if(Number.isFinite(v)){const x=xFor(v),original=mode==='index_points'&&item.targetStatus==='original-index';group.append(svg('circle',{cx:x,cy:y,r:5,fill:original?'#80b6ff':'#74d5b4','data-conversion-chart-point':d.id,'data-conversion-chart-origin':original?'original':'derived'}),svg('text',{x:670,y,'text-anchor':'end',fill:'#edf3ff','font-size':14,'data-conversion-chart-value':d.id},fmt(v)+unit),svg('text',{x:670,y:y+17,'text-anchor':'end',fill:'#bac8df','font-size':12},original?'원발표':'로컬 환산'));}
 else group.append(svg('text',{x:670,y,'text-anchor':'end',fill:'#bac8df','font-size':14,'data-conversion-chart-withheld':d.id},'환산 보류'));
 const delta=mode==='return_pct'?item.commonReturnChange:item.targetChange;
 if(Number.isFinite(delta))group.append(svg('text',{x:670,y:y+34,'text-anchor':'end',fill:'#edf3ff','font-size':13,'data-conversion-chart-change':d.id,'data-conversion-previous':item.previousRecordId},(delta>0?'+':'')+fmt(delta)+(mode==='return_pct'?'%p':' 포인트')));
 g.append(group);
 }
 chart.append(g);
 }
 prev.onclick=()=>{if(page>0){page--;draw();}};next.onclick=()=>{if((page+1)*pageSize<rows.length){page++;draw();}};draw();
}


// Transfer only the explicit, scoped gap list. The normal tab reset still clears
// the uploaded forecasts, permissions, charts, source files and comparison state.
function openMissingOutlooks(ids,asOf,condition,archiveLabel,personalField){
 const scope=['institutionTicker','institutionUnit','institutionTarget','institutionPublicationMonths']
  .map(id=>$(id).selectedOptions[0].textContent);
 const collection=$('institutionCollectionReview');
 select.value='collection';
 select.dispatchEvent(new Event('change',{bubbles:true}));
 if(collection.hidden||select.value!=='collection')return;
 $('icMissingOutlooks')?.remove();
 const box=document.createElement('section');box.id='icMissingOutlooks';
 box.style.overflowWrap='anywhere';
 const title=line(box,'h3','조회 조건 내 전망 입력 없음 · '+ids.length+'개 그룹');
 title.tabIndex=-1;
 if(archiveLabel)scope.splice(2,2,archiveLabel);
 else if(condition)scope[2]=condition;
 if(personalField)scope.push('개인 목록 · '+personalField);
 line(box,'p',scope.join(' · ')+' · 조회 시각 '+asOf);
 line(box,'p','비교 화면에 등록한 그룹 중 이 조건의 전망이 없는 명단입니다. 미발표 또는 수집 실패를 뜻하지 않습니다. 원문 확인 후 입력 자료를 갱신하세요.');
 const list=line(box,'ul','');
 for(const id of ids)line(list,'li',id);
 const dismiss=line(box,'button','조회 명단 지우기');dismiss.type='button';
 dismiss.onclick=()=>{box.remove();select.focus();};
 collection.querySelector('h2').after(box);title.focus();
}
function showStoredScope(root,rows,now){
 const date=line(line(root,'label','공개일 조회 기준 (당일 제외) '),'input','');
 date.type='date';date.max=now.slice(0,10);date.value=date.max;
 const result=line(root,'div','');
 function refresh(){
  result.replaceChildren();
  if(!date.value||!date.validity.valid||date.value.length!==10){
   $('institutionReviewStatus').textContent='오늘까지의 기준일을 선택하세요.';
   return;
  }
  const visible=rows.filter(r=>r.publicArticleDate<date.value);
  const last=visible.at(-1);
  const label='2026년 말 기본 전망 · '+date.value+' 이전 공개 요약';
  $('institutionReviewStatus').textContent='보관한 공개 요약 '+visible.length+'건 · 날짜 단위 별도 검토';
  line(result,'h3',label);
  const latest=[];
  if(last){
   line(result,'p',last.department+' ('+last.providerId+') · 최근 확보 '+last.publicArticleDate+' · '+last.value+' 포인트');
   // Count the provider once. Never manufacture an issuance instant or exact target day.
   latest.push({record:{id:last.id,groupId:last.providerId,ticker:last.ticker,unit:last.unit,
    target:'2026년 말',precision:last.targetPrecision,scenario:'기본'},currentStatementIds:[last.id]});
  }
  line(result,'p','확보 '+latest.length+'개 그룹 · 수치 비교 분모 0개 · 발행 시각과 정확한 목표일 미확인. 기준일 변경 시 등록 명단은 해제됩니다.');
  drawStoredRevisions(line(result,'div',''),visible);
  showScopeCounts(latest,[],now,result,label);
 }
 date.oninput=refresh;
 refresh();
}
const exclusionLabels={'multiple-divisions':'동일 금융그룹 복수 부문','same-time-conflict':'동시 발표 충돌','missing-baseline':'수익률 기준 미제공','outside-window':'조회기간 밖','baseline-not-prior':'발표일 이전 기준 미확인',
 'range-only':'범위만 발표 · 단일값 없음','range-family':'같은 목표·시나리오에 범위만 발표한 이력 포함',
 'archive-summary':'보관 요약 · 발행 시각과 정확한 목표일 미확인',unresolved:'비교 조건 확인 필요'
};
function scopeTitle(x){
 const basis=x.unit==='return_pct'?' · 기준 '+(x.baseDate??'미확인')+' / '+(x.baseValue??'미확인'):'';
 return x.target+' · '+x.scenario+basis;
}
function showHeldScopes(latest,groups){
 const scopes=institutionScopeOptions(latest,groups,{scorable:records}).filter(x=>!x.eligible.size);
 if(!scopes.length)return 0;
 const d=line($('institutionGroupSummary'),'details','');d.id='institutionHeldScopes';d.style.overflowWrap='anywhere';
 line(d,'summary','발표 입력은 있으나 수치 비교가 보류된 조건 '+scopes.length+'개');
 line(d,'p','조회기간에 들어오는 발표만 표시합니다. 미입력 등록 기관은 자료수집에서 확인하세요.');
 const body=line(d,'div','');
 showAuditRows(body,scopes,'수치 비교 보류 조건',(parent,s)=>{
  const row=line(parent,'details','');
  line(row,'summary',scopeTitle(s)+' · 입력 '+s.received.size+'개 그룹');
  for(const [id,reasons] of s.holds){
   line(row,'p',id+' · '+[...reasons].map(k=>exclusionLabels[k]).join(' / '));
  }
 },{field:'목표·시나리오',value:scopeTitle,search:true});
 return scopes.length;
}
function showRegistryHolds(panel,scopes,registry){
 const rows=[];
 for(const s of scopes)for(const [id,reasons] of s.holds){
  if(!registry.has(id)||s.eligible.has(id))continue;
  rows.push({id,scope:s,reasons:[...reasons].map(k=>exclusionLabels[k]).join(' / ')});
 }
 if(!rows.length)return;
 const d=line(panel,'details','');d.dataset.registryHolds='';
 line(d,'summary','등록 기관의 조건별 비교 보류 사유 · '+rows.length+'건');
 line(d,'p','같은 그룹도 목표나 시나리오, 수익률 기준이 다르면 따로 표시합니다. 다른 조건에서 비교 가능한 그룹도 포함합니다.');
 const body=line(d,'div','');
 let offset=0;
 function render(){
  body.replaceChildren();
  for(const x of rows.slice(offset,offset+15))line(body,'p',x.id+' · '+scopeTitle(x.scope)+' · '+x.reasons);
  if(rows.length<=15)return;
  line(body,'p',(offset+1)+'~'+Math.min(offset+15,rows.length)+' / '+rows.length+'건');
  for(const [step,title] of [[-15,'이전 사유'],[15,'다음 사유']]){
   const b=line(body,'button',title);b.type='button';b.disabled=offset+step<0||offset+step>=rows.length;
   b.onclick=()=>{offset+=step;render();};
  }
 }
 render();
}
function showRegistryCoverage(root,scopes,registry,selectScope){
 if(scopes.length<2||!registry.size)return;
 const r=registryScopeCoverage(scopes,registry);
 const box=line(root,'details','');box.id='institutionRegistryCoverage';
 box.style.overflowWrap='anywhere';
 line(box,'summary','조회 조건 '+scopes.length+'개 · 전부 입력 '+r.complete+'개 그룹 · 일부 입력 '+r.partial+'개 그룹 · 전체 미입력 '+r.absent+'개 그룹');
 line(box,'p','현재 파일에서 확인되는 목표·시나리오·기준별 입력 여부입니다. 수치 비교 보류도 입력으로 셉니다. 각 기관이 모든 조건의 전망을 발표했다고 가정하지 않습니다.');
 const choice=line(line(box,'label','조건 보기 '),'select','');
 for(const [value,text] of [['missing','미입력 있음'],['review','비교 보류 있음'],['all','전체']])choice.add(new Option(text,value));
 if(!r.counts.some(x=>x.missing))choice.value='all';
 const view=line(box,'div','');
 choice.onchange=()=>{
  view.replaceChildren();
  const rows=r.counts.filter(x=>choice.value==='all'||x[choice.value]>0);
  if(!rows.length){line(view,'p','해당 조건 없음');return;}
  showAuditRows(view,rows,'등록 그룹별 입력 현황',(parent,x)=>{
   const title=scopeTitle(scopes[x.index]);
   const b=line(parent,'button',title+' · 비교 가능 '+x.comparable+' · 보류 '+x.review+' · 미입력 '+x.missing);
   b.type='button';b.style.minHeight='48px';b.style.whiteSpace='normal';b.style.overflowWrap='anywhere';
   b.onclick=()=>selectScope(x.index);
  },{field:'목표·시나리오',value:x=>scopeTitle(scopes[x.index]),search:true});
 };
 choice.onchange();
}
function showScopeCounts(latest,groups,asOf,parent=$('institutionGroupSummary'),archiveLabel=null){
 const box=line(parent,'section','');box.id='institutionScopeCounts';
 line(box,'h4','모니터링 대상과 입력된 전망 비교');
 line(box,'p','현재 조회 기간의 금융그룹 수입니다. 수집상태 파일의 직접 등록 그룹이나 개인 목록의 사용 중인 무료 출처 그룹을 대조합니다. 기본 탐색 후보는 더하지 않습니다. 비교 조건을 바꾸면 명단을 해제합니다.');
 const label=line(box,'label','등록 명단 대조용 수집상태 JSON 또는 개인 목록'),input=line(label,'input','');
 input.type='file';input.accept='.json,application/json';
 const personal=line(box,'div','');
 const reset=line(box,'button','명단 해제');reset.type='button';
 const out=line(box,'div','');out.setAttribute('role','status');
 function draw(sources,personalField=null){
  const r=institutionCoverage(latest,groups,sources);
  out.replaceChildren();
  line(out,'p','등록 대상 '+(r.registered===null?'미연결':r.registered+'개')+' · 전망 입력 '+r.received+'개'+(r.matched===null?'':' · 등록 명단 일치 '+r.matched+'개 · 명단 밖 '+(r.received-r.matched)+'개'));
  if(r.registration){
   const scopes=institutionScopeOptions(latest,groups,{archive:!!archiveLabel,scorable:archiveLabel?null:records});
   const registry=new Set(sources.map(s=>s.groupId));
   showRegistryCoverage(out,scopes,registry,index=>{
    filter.value=String(index);updateScope();filter.focus();
   });
   const filter=line(line(out,'label','등록 명단 대조 범위 '),'select','');
   filter.id='institutionRegistryScope';filter.style.maxWidth='100%';
   filter.add(new Option('조회 조건 전체',''));
   for(const [index,x] of scopes.entries()){
    filter.add(new Option(scopeTitle(x),String(index)));
   }
   const panel=line(out,'div','');panel.style.overflowWrap='anywhere';
   function updateScope(){
    panel.replaceChildren();
    const scope=filter.value===''?null:scopes[Number(filter.value)];
    const condition=scope?filter.selectedOptions[0].textContent:null;
    const {missing,review,comparable}=scope?classifyInstitutionScope(scope,registry):r.registration;
    if(condition)line(panel,'p','선택 조건 · '+condition+' · 등록 명단만 대조합니다. 그래프와 통계는 전체 조회 조건을 유지합니다.');
    line(panel,'p','등록 그룹 중 수치 비교 조건 충족 '+comparable.length+'개 · 입력 후 비교 보류 '+review.length+'개 · 조회 조건 내 입력 없음 '+missing.length+'개');
    if(!condition)line(panel,'p','대상 기간 중 하나라도 조건을 충족한 그룹은 한 번만 셉니다. 입력이 없는 그룹은 자료수집에서 확인하세요. 미발표 여부는 판단하지 않습니다.');
    showRegistryHolds(panel,scope?[scope]:scopes,registry);
    if(missing.length){
     line(panel,'p','이동하면 전망 입력은 초기화되고 조회 조건과 미입력 그룹 ID만 자료수집 탭에 표시됩니다. 다른 탭으로 이동하면 명단도 지워집니다.');
     const go=line(panel,'button','자료수집에서 미입력 그룹 확인');go.type='button';
     go.onclick=()=>{
      if(go.isConnected&&activeReview()&&$('institutionConsent').checked)openMissingOutlooks(missing,asOf,condition,archiveLabel,personalField);
     };
    }
    for(const [name,ids] of [['수치 비교 조건 충족',comparable],['입력 후 비교 보류',review]]){
     if(!ids.length)continue;
     const d=line(panel,'details','');
     line(d,'summary',name+' 그룹 ID · '+ids.length+'개');
     line(d,'p',ids.join(' · ')).style.overflowWrap='anywhere';
    }
   }
   filter.onchange=updateScope;
   updateScope();
  }
  for(const x of r.buckets){
   if(!x.eligible)continue;
   const basis=x.unit==='return_pct'?' · 기준 '+(x.baseDate??'미확인')+' / '+(x.baseValue??'미확인'):'';
   line(out,'p',x.target+' · '+x.scenario+basis+' · 같은 목표 비교 조건 충족 '+x.eligible+'개'+(x.matched===null?'':' · 등록 명단 일치 '+x.matched+'개')+(x.eligible<2?' · 그룹 간 비교 보류':''));
  }
 }
 let revision=0;
 reset.onclick=()=>{revision++;input.value='';personal.replaceChildren();draw(null);};
 input.onchange=async()=>{
  const token=++revision,f=input.files[0];input.value='';personal.replaceChildren();draw(null);
  try{
   if(!f||f.size>2000000)throw Error();
   const raw=JSON.parse(await readText(f));
   if(token!==revision||!box.isConnected||!$('institutionConsent').checked)return;
   if(raw.format===watchFormat){
    const {items}=readWatchlist(raw);
    const active=items.filter(x=>x.enabled&&!x.paid);
    line(personal,'p','개인 목록 · 제외 '+items.filter(x=>!x.enabled).length+'개 · 유료 보류 '+items.filter(x=>x.enabled&&x.paid).length+'개 · 그룹 ID 기준 대조이며 그래프와 비교 분모는 변경하지 않습니다.');
    const area=line(line(personal,'label','개인 목록 분야 '),'select','');
    area.add(new Option('모든 분야',''));
    for(const field of watchFields)area.add(new Option(field,field));
    area.onchange=()=>{
     const scoped=active.filter(x=>!area.value||x.fields.includes(area.value));
     draw(scoped.map(x=>({groupId:x.groupId})),area.value||'모든 분야');
    };
    area.onchange();
    return;
   }
   reviewCollectionPacket(raw,{consent:true,asOf});
   draw(raw.sources);
  }catch{if(token===revision&&box.isConnected)line(out,'p','등록 명단 대조 보류 · 수집상태 JSON 또는 개인 목록 확인 필요');}
 };
 draw(null);
}


function showLatestSources(root,sources){
 const labels={included:'수치 비교 포함',held:'수치 비교 보류',conflict:'동시 발표 중복 후보',qualitative:'정성 전망'};
 const groupNames=new Map();
 for(const {record:r} of sources){
  if(!groupNames.has(r.groupId))groupNames.set(r.groupId,new Set());
  groupNames.get(r.groupId).add(r.institution);
 }
 line(root,'p','아래 선택은 원문 목록에만 적용됩니다. 그래프와 통계는 전체 조회 조건을 유지합니다. 동시 발표 후보는 각각 표시하고 비교에서 제외합니다.');
 const group=line(line(root,'label','금융그룹 '),'select','');
 group.id='latestInstitutionGroup';group.style.maxWidth='100%';
 group.add(new Option('전체 '+groupNames.size+'개',''));
 for(const [id,names] of groupNames)group.add(new Option([...names].join(' · ')+' ('+id+')',id));
 const state=line(line(root,'label','비교 상태 '),'select','');
 state.id='latestInstitutionState';state.add(new Option('전체',''));
 for(const key of new Set(sources.map(x=>x.state)))state.add(new Option(labels[key],key));
 const status=line(root,'p','');status.setAttribute('role','status');
 const nav=line(root,'div',''),prev=line(nav,'button','이전 원문'),next=line(nav,'button','다음 원문');
 prev.type=next.type='button';
 const cards=line(root,'div','');
 let page=0;
 function draw(){
  const filtered=sources.filter(x=>(!group.value||x.record.groupId===group.value)&&(!state.value||x.state===state.value));
  const pages=Math.ceil(filtered.length/15);
  cards.replaceChildren();
  status.textContent='원문 '+filtered.length+' / '+sources.length+'건'+(pages?' · '+(page+1)+' / '+pages+'쪽':' · 선택 조건에 맞는 원문 없음');
  nav.hidden=pages<2;prev.disabled=page===0;next.disabled=page+1>=pages;
 for(const x of filtered.slice(page*15,page*15+15)){const v=x.record,a=document.createElement('article');a.className='claim';a.dataset.institutionLatestId=v.id;line(a,'h3',v.institution+' · '+v.target+' ('+v.precision+')');line(a,'p','발표 '+v.publishedAt+' · '+v.scenario+' · '+(v.value===null?'단일 목표 미제공':v.value)+(v.targetLow===undefined?'':' (원발표 범위 '+v.targetLow+' ~ '+v.targetHigh+')')+(v.unit==='return_pct'?'%':v.unit==='index_points'?' 포인트':''));showScenarioCondition(a,v);line(a,'p','자료 최초 이용가능 시각 미확인 · 발표 시각과 동일하다고 가정하지 않음').dataset.statementAvailability='unknown';if(v.unit==='return_pct')line(a,'p','원발표 수익률 기준 '+(v.baseDate===null?'미제공':v.baseDate+' · '+String(v.baseValue)+' 포인트'));line(a,'p','직전 비교 '+(x.change===null?'미확인':String(x.change)+(x.changeUnit==='percentage-points'?'%p':' 포인트'))+' · 원문 확인 필요');if(x.comparisonStatus==='same-time-review')line(a,'p','동시 발표 중복 후보 · 비교 보류');line(a,'p','원본 제목: '+v.sourceTitle);line(a,'p','원본 주소: '+v.sourceUrl);line(a,'p',labels[x.state]+' · 원문 ID '+v.id);cards.append(a);}

 }
 prev.onclick=()=>{page--;draw();};
 next.onclick=()=>{page++;draw();};
 group.onchange=state.onchange=()=>{page=0;draw();};
 draw();
}

// The historic cutoff is a separate source review, never the current market
// comparison or scoring state. It deliberately does not set acute model inputs.
invalidateInstitutionReturn=mountPublicResearchReturn('14',$('institutionReviewStatus'),(x,root)=>{
 if(!activeReview()||!loaded||!$('institutionConsent').checked)throw Error('이용권한 확인 후 기존 기관 전망 원문 JSON을 먼저 선택하세요. 보관 공개 요약은 대체할 수 없습니다.');
 const r=buildInstitutionPublicReturn(displayRecords,x,new Date().toISOString()),selectedIds=new Set(r.selected.map(p=>p.id)),late=new Set(r.afterTargetIds);
 line(root,'h4','저장 마감시각의 별도 원문 조회');
 line(root,'p','마감 '+x.cutoff+' · '+(x.since||'전체 입력 발표')+' · 조회 가능한 '+r.eligible.length+'개 발표 · 현재 화면의 전망·성과·기관 선택은 변경하지 않습니다.');
 const draw=(box,v)=>{const row=line(box,'details','');row.dataset.publicInstitutionRecord=v.id;line(row,'summary',v.institution+' · '+v.target+' · '+v.scenario+' · '+v.publishedAt);const value=v.value===null?'단일 목표 미제공 · 원발표 범위 '+v.targetLow+' ~ '+v.targetHigh:String(v.value)+(v.unit==='index_points'?' 포인트':v.unit==='return_pct'?'%':'');line(row,'p',value+(late.has(v.id)?' · 목표기간 후 발표, 비교 보류':''));line(row,'p','원문 제목: '+v.sourceTitle+' · 시나리오 조건: '+(v.scenarioCondition??'미제공'));const a=line(row,'a','원문 링크');a.href=v.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';};
 if(r.requestedPoint){
  const box=line(root,'section','');box.id='publicInstitutionSelected';line(box,'h5','선택 발표 · '+({one:'정확 좌표 후보 1개',multiple:'동일 공개 좌표 복수 후보 · 특정 기관 자동 선택 안 함',missing:'일치하는 발표 없음 · 다른 발표로 대체하지 않음'}[r.selectedState]));
  pageRecords(box,r.selected,'선택 발표',draw);
 }
 const list=line(root,'section','');list.id='publicInstitutionOther';line(list,'h5',r.requestedPoint?'선택점과 별도인 조회 범위':'조회 범위에 포함된 발표');
 pageRecords(list,r.eligible.filter(v=>!selectedIds.has(v.id)),'조회 범위 발표',draw);
 if(r.excluded.length)line(root,'p','비교 보류 또는 발표기간 밖 '+r.excluded.length+'개 조건 · 자동 대체 없음');
 line(root,'p','원문 진위·최초 가용성·현재 파일과 과거 파일 동일 여부 미검증. 원래 기관 선택, 관측 지수 및 당시 전망 결과 복원 아님.');
 return '선언된 발표 마감과 공개 범위를 별도 조회했습니다. 현재 비교화면 및 모델은 변경하지 않았습니다.';
},{separate:true})??(()=>{});
