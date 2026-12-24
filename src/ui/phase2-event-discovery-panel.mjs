import {mountRollingMoveRegistry} from './phase2-rolling-move-registry-panel.mjs';
import {eventCandidateSet,historicalEventCandidates} from '../analysis/phase2-event-candidate-set.mjs';
import {attachExactKnowledgeLookup} from './knowledge-exact-lookup.mjs';
import {statementTracker} from './phase2-statement-dates.mjs';
import {mountFollowupBoard} from './phase2-event-followup-board.mjs';
import {researchTradingPeriod,researchObservationPeriod} from './phase2-research-display.mjs';
import {mountMoveReview} from './phase2-move-review-groups.mjs';
import {pairedBreaks,monthlyReentry,monthlyOutcomeReview,horizons} from '../analysis/phase2-monthly-reentry.mjs';
import {reviewMAFollowup} from '../analysis/phase2-ma-followup-review.mjs';
import {mountPeakLeverage} from './phase2-peak-leverage-panel.mjs';
import {mountInstitutionLocalContext} from './phase2-institution-local-context-panel.mjs';
import {oppositeObservedCases} from '../analysis/phase2-opposite-observed-cases.mjs';
import {initialEventReport,initialEventReportText} from '../analysis/phase2-initial-event-report.mjs';
import {createEventCheckpoint,compareEventCheckpoint} from '../analysis/phase2-event-checkpoint.mjs';
import {createCandidateReferences,compareCandidateReferences,MAX_CANDIDATE_REFERENCES_BYTES} from '../analysis/phase2-event-candidate-references.mjs';
import {eventMarkerStyle,EVENT_MARKER_STYLES,combineMarkerParts,markerParts} from '../analysis/phase2-display-range.mjs';
import {eventComposeLink,eventCandidateComposeLink,parseEventReopen,manualEventComposePeriod} from '../analysis/shared-compose-context.mjs';
import {activateEventTab,setEventDetailSelected} from './phase2-event-tabs.mjs';
import {setTransitionData} from './phase2-policy-transition-panel.mjs';
import {setHikeStudyData} from './phase2-rate-hike-study-panel.mjs';
import {setSequentialData} from './phase2-sequential-validation-panel.mjs';
import {setMarketCaseData} from './phase2-market-case-compare-panel.mjs';
import {setNotebookEvent,notebookEventSummaries,notebookEventResearchState,onNotebookSummaryChange,setNotebookArchiveAnchors,eventCloseRecoveryText} from './phase2-event-notebook-panel.mjs';
import {classifyEventFollowup} from '../analysis/phase2-event-notebook.mjs';
import {setProcessEvent} from './phase2-event-process-panel.mjs';
import {setRiskStudyEvent} from './phase2-event-risk-study-panel.mjs';
import {reviewPriorDeclines,manualEventLevels,FOLLOW_WINDOWS,reviewIndexThresholds,discoverSessionMoves,eventCountMatrix,displayEventMovingAverages,eventPeriodStart,recentEventListRange,describeEventResearchCoverage,splitEventRows,resolveEventResearchRange,resolveEventThresholds,initialIndexWindowThreshold,describeMoveCounts,replayRollingMoveUpdate,createManualEventCandidate,EVENT_MAS,MA_CONFIRMATION_WINDOWS,summarizeMAConfirmation} from '../analysis/phase2-event-discovery.mjs';
import {reviewMAOutcomes,MA_STRUCTURE_KINDS,resolveMAStructureSelection} from '../analysis/phase2-ma-structure-events.mjs';
import {retestFollowup,compareFailurePeriods,reviewRetestDelay,reviewPeakRetests,reviewFailureDelay,reviewApproachOutcomes,reviewFirstLargeGain,recoveryCaseReview,PEAK_REBOUND_DEFAULTS,readPeakBreadth,reviewPeakBreadth} from '../analysis/phase2-peak-rebound.mjs';
import {describeManualVolume} from '../analysis/phase2-manual-event-csv.mjs';
import {reviewCompoundIntersection,linkCompoundIndices} from '../analysis/phase2-compound-events.mjs';
import {RISK_DOMAINS,describeLegacyMarketEvidence} from '../analysis/phase2-core-indicators.mjs';
import {eventEnvironment} from '../analysis/local-research-bundle.mjs';
import {eventImportanceEvidence} from '../analysis/phase2-display-range.mjs';
import {mountEventRange} from './phase2-event-range-chart.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
import {setStructuralRiskData} from './phase2-structural-risk-panel.mjs';
import {structuralResearchIdentity} from '../analysis/phase2-structural-research-identity.mjs';
const $=id=>document.getElementById(id),fmt=n=>Number.isFinite(n)?n.toFixed(2):'미확인';const rollingRegistry=mountRollingMoveRegistry($('edScope'));const institutionLocalContext=mountInstitutionLocalContext($('institutionLocalContext'));
let data=null,bundle=null,visible=[],offset=0,compoundLinks=[],historical=[],historicalOffset=0,overview=[],overviewBounds=[],checkpointContexts=[],checkpointNew=new Map(),checkpointEpoch=0,researchOrderKey='',replayNewByTicker=new Map();
let candidateRefLoad=0,matchedCandidateRefs=[];
let historicalSearchContexts=[],historicalMissing=[],historicalDetails=new WeakMap();
const chartSummaryRefreshers=[],chartPeriodControllers=[];
let reportFactories=new Map(),initialReports=new Map(),initialReportEvent=null;
let oppositePools=new Map(),oppositeSelection=null,oppositeCache=new Map();
function prepareReportFactory(ticker,s,items){
 const positions=new Map(),legacyCache=new Map();for(const g of groups(s))for(let i=0;i<g.length;i++)positions.set(g[i].date,{g,i});
 const families=new Map();for(const e of items){const key=e.kind+'|'+e.direction;if(!families.has(key))families.set(key,[]);families.get(key).push(e);}
 return e=>{const pos=positions.get(e.date);if(!pos)throw Error('사건 보고서 관측일 미확보');if(!legacyCache.has(e.date)){const candidates=bundle?.packet?.ticker===ticker?eventEnvironment(bundle,e.date):[];legacyCache.set(e.date,describeLegacyMarketEvidence(candidates.at(-1)));}return initialEventReport(e,pos.g,pos.i,{typeLabel:e.kind==='structural-risk-candidate'?'구조적 위험 관측 후보':typeLabel(e),legacy:legacyCache.get(e.date),volume:data?.manual?describeManualVolume(s,[e.date]):null,priorCandidates:families.get(e.kind+'|'+e.direction)??[]});};
}
function cachedInitialReport(e){if(!initialReports.has(e)){try{const s=data?.series[e.ticker],factory=historicalDetails.get(e)?.factory??reportFactories.get(e.ticker)??prepareReportFactory(e.ticker,s,[]);initialReports.set(e,{report:factory(e)});}catch(err){initialReports.set(e,{error:String(err.message)});}}return initialReports.get(e);}
function showInitialReport(e){initialReportEvent=e;const status=$('edInitialReportStatus'),output=$('edInitialReportText'),button=$('edInitialReportExport');output.textContent='';button.disabled=true;if(!e){status.textContent='선택 사건 없음';return;}const item=cachedInitialReport(e);if(!item.report){status.textContent='초안 생성 보류: '+item.error;return;}const state=notebookEventResearchState(e),r={...item.report,notebook:state.connected?{active:state.active,completed:state.completed}:null};status.textContent='로컬 초기 연구보고서 생성 · 독립 검증 및 운영 반영 전';output.textContent=initialEventReportText(r);button.disabled=false;}
function renderInitialDraftStatus(items){let ready=0,failed=0;for(const e of items){const x=cachedInitialReport(e);if(x.report)ready++;else failed++;}$('edInitialDraftStatus').textContent='초기 연구보고서 자동 준비 '+ready+'건 · 생성 보류 '+failed+'건 (최근 1개월 및 비교 신규 후보 · 로컬 입력만)';Object.assign($('edInitialDraftStatus').dataset,{ready:String(ready),failed:String(failed)});}
$('edInitialReportExport').onclick=()=>{if(!initialReportEvent||$('edInitialReportExport').disabled)return;const url=URL.createObjectURL(new Blob([$('edInitialReportText').textContent],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='investlab-initial-event-report.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
function renderRecoveryCases(area,peak,rows){
 const {cases,excluded}=recoveryCaseReview(peak,rows);
 const panel=append(area,'details','');
 panel.dataset.recoveryCases=peak.ticker;
 const recovered=cases.filter(c=>c.recoveryDate);
 append(panel,'summary',indexLabel(peak.ticker)+' · 하락 시작 '+cases.length+'건 · 전고점 회복 '+recovered.length+'건');
 append(panel,'p','선택 기간 안에 처음 하락 기준을 충족한 모든 방향의 사례입니다. 기간 전 시작 '+excluded+'건 제외. 반등부터 전고점 회복까지의 관측일 차이는 사후 집계이며 예측력은 미확인입니다. 저점 재이탈 시 해당 구간 추적을 끝냅니다.');
 const timing=append(panel,'details','');timing.dataset.approaches=peak.ticker;
 append(timing,'summary','조정 시작 전 고점 접근 · 상승 탄력 둔화와 그 외 비교');
 const cfg=peak.settings;
 append(timing,'p','진행 중인 조정이 없고 직전 '+cfg.lookback+'개 종가 고점보다 낮으면서 '+cfg.nearPeakPct+'% 이내인 상승일 중 최근 '+cfg.momentumDays+'관측일 수익률이 양수인 날입니다. 직전 같은 길이보다 수익률이 작으면 둔화로 구분합니다.');
 append(timing,'p','각 기간에서 먼저 관측한 접근일을 고정합니다. 이후 이동 고점 대비 '+cfg.correctionPct+'% 첫 조정 건수 / 비교 가능 구간을 표시합니다. 반등 중 둔화와 구별하며 실제 경보나 하락 확률로 사용하지 않습니다.');
 const ratio=x=>x.n?x.hits+'/'+x.n+'건':'비교 보류';
 for(const x of reviewApproachOutcomes(peak,rows).periods){
  append(timing,'p',researchObservationPeriod(x.horizon)+' · 둔화 '+ratio(x.slowing)+' · 그 외 '+ratio(x.other)+' · 기간 중복 '+(x.slowing.overlap+x.other.overlap)+'건 · 후속 부족 '+(x.slowing.missing+x.other.missing)+'건');
 }
 const samples=append(timing,'details','');
 append(samples,'summary','최근 고점 접근일과 근거 · 최대 20건');
 for(const p of peak.approaches.slice(-20).reverse()){
  append(samples,'p',p.date+' · '+(p.slowing?'둔화':'그 외')+' · 고점 '+p.peakDate+' 대비 '+fmt(p.peakDistancePct)+'% · 직전 '+fmt(p.previous)+'% → 최근 '+fmt(p.current)+'%');
 }
 if(!cases.length)return;
 const labels={recovered:'전고점 회복','lower-low':'저점 재이탈',expired:'관측 기한 종료','gap-interrupted':'자료 공백',open:'진행 중'};
 const retest=reviewPeakRetests(peak,rows),n=retest.counts;
 const ret=append(panel,'details','');
 ret.dataset.peakRetest=peak.ticker;
 append(ret,'summary','조정 후 전고점 재접근 '+retest.cases.length+'건 · 초과 '+n.above+'건 · 동률 '+n.equal+'건 · 저점 재이탈 '+n['lower-low']+'건');
 append(ret,'p','조정 시작 당시 전고점보다 낮고 '+cfg.nearPeakPct+'% 이내인 첫 종가부터 추적합니다. 탄력 둔화 여부와 무관하며 전고점에 닿으면 추적을 끝냅니다. 동률 이후 돌파는 집계하지 않습니다.');
 append(ret,'p','기한 종료 '+n.expired+'건 · 진행 중 '+n.open+'건 · 자료 공백 '+n['gap-interrupted']+'건 · 접근 구간을 건너뛴 회복 '+retest.direct+'건 · 재접근과 회복 모두 미관측 '+retest.unreached+'건');
 const outcomes={...labels,above:'전고점 초과',equal:'전고점 동률'};
 for(const x of retest.cases.slice().reverse())append(ret,'p','전고점 '+x.peak+' · 조정 '+x.start+' · 재접근 '+x.date+' ('+fmt(x.distancePct)+'%) · '+x.through+' '+outcomes[x.outcome]);
 renderRetestFollowup(panel,peak,rows);
 renderRetestDelay(panel,peak,rows);
 renderFailurePeriods(panel,peak,rows);
 const delayReview=reviewFailureDelay(peak,rows),review=delayReview.timing;
 const leadPanel=append(panel,'details','');
 leadPanel.dataset.failureTiming=peak.ticker;
 append(leadPanel,'summary','반등 실패 후보 이후 · 저점 재이탈과 전고점 회복');
 append(leadPanel,'p','저점 재이탈 '+review.lowerLows+'건 중 사전 후보 없음 '+review.withoutCandidate+'건 · 반등 실패 후보 총 '+review.candidates.length+'건 · 조회 전 시작 제외 '+review.excluded+'건');
 append(leadPanel,'p','후보일 다음부터 같은 조정 구간의 첫 결과만 셉니다. 기간 안에 결과가 확인되면 추적을 끝냅니다. 공백이나 기한 종료로 기간을 채우지 못한 경우는 별도입니다. 종가 관측 기준이며 실제 알림 가능 시각은 미확인입니다.');
 for(const x of review.periods)append(leadPanel,'p',researchObservationPeriod(x.horizon)+' 이내 · 재이탈 '+x.broken+' · 회복 '+x.recovered+' · 둘 다 없음 '+x.neither+' · 관측 부족 '+x.short);
 const flow=append(leadPanel,'details','');
 flow.dataset.failureIntervals=peak.ticker;
 append(flow,'summary','구간별 첫 재이탈·회복과 관측 중단');
 append(flow,'p','직전 구간까지 두 결과가 모두 없었던 후보만 다음 구간에 포함합니다. 공백·기한 종료·조회 종료는 해당 구간을 채우지 못한 첫 시점에 한 번만 셉니다.');
 for(const x of review.intervals){
  const title=x.start===x.end?'제'+x.end+'관측일':x.start+'~'+x.end+'관측일';
  append(flow,'p',title+' · 시작 '+x.entering+'건 · 첫 재이탈 '+x.broken+'건 · 첫 회복 '+x.recovered+'건 · 결과 없이 구간 완료 '+x.continuing+'건');
  if(x.stop.gap+x.stop.expired+x.stop.open)append(flow,'p','관측 부족 · 공백 '+x.stop.gap+'건 · 기한 종료 '+x.stop.expired+'건 · 조회 종료 '+x.stop.open+'건');
 }
 for(const c of review.candidates.slice(-20).reverse())append(leadPanel,'p',c.date+' → '+c.through+' · '+labels[c.status]+' · '+c.elapsed+'관측일 경과');
 const lag=append(leadPanel,'details','');
 lag.dataset.failureDelay=peak.ticker;
 append(lag,'summary','대응이 늦어졌을 때 남은 시간과 등락률');
 append(lag,'p','후보일 이후의 종가가 결과일보다 빨라야 여유가 있다고 봅니다. 당일 또는 이미 결과가 나온 경우는 늦음으로 셉니다. 사전 후보가 없는 재이탈은 별도입니다.');
 const lagOutcomes=[['broken','저점 재이탈'],['recovered','전고점 회복']];
 for(const x of delayReview.periods){
  append(lag,'h5',x.delay+'관측일 뒤 종가');
  append(lag,'p','재이탈 전 '+x.broken.length+'건 · 늦음 '+x.lateBreak+'건 / 회복 전 '+x.recovered.length+'건 · 늦음 '+x.lateRecovery+'건 · 미확정 '+x.unresolved+'건');
  if(!x.broken.length&&!x.recovered.length)continue;
  const cases=append(lag,'details','');
  append(cases,'summary','후보일 → 지연일 → 결과일');
  for(const [key,label] of lagOutcomes)for(const c of x[key]){
   append(cases,'p',label+' · '+c.candidate+' → '+c.delayed+' → '+c.terminal+' · 남은 '+c.remaining+'관측일 · 지연 종가부터 '+fmt(c.movePct)+'%');
  }
 }
 append(lag,'h5','세 시점 모두 여유가 있던 사례');
 append(lag,'p','1·3·5관측일 뒤 종가부터 같은 결과일까지의 평균 등락률입니다. 빨리 끝난 사례가 빠진 사후 비교로 실제 매매 성과와 다릅니다.');
 for(const [key,label] of lagOutcomes){
  const group=delayReview.common[key];
  append(lag,'p',label+' 공통 '+group.count+'건 · '+(group.count?group.means.map(v=>fmt(v)+'%').join(' / '):'비교 보류'));
 }
 const study=reviewFirstLargeGain(peak,rows);
 const desc={'no-gain':'기준 상승 미관측',unresolved:'결과 미확정','lower-low':'직전 저점 재이탈',recovered:'전고점 회복'};
 append(panel,'h4','하락 시작 후 첫 하루 +'+study.threshold+'% 이상 상승');
 append(panel,'p','각 구간에서 첫 기준 상승 직전까지의 최저 종가를 고정합니다. 상승 당일부터 전고점 이상 또는 고정 저점 미만 중 먼저 관측된 결과를 표시합니다. 저점과 같으면 재이탈로 세지 않습니다. 구간 상태는 기존 반등 기준으로 추적하므로 첫 저점 재이탈 후에도 회복이 관측될 수 있습니다. 원인과 추세 전환은 미확정입니다.');
 const box=append(panel,'div','');box.style.overflowX='auto';
 const grid=append(box,'table',''),h=append(append(grid,'thead',''),'tr',''),b=append(grid,'tbody','');
 grid.dataset.largeGain=peak.ticker;
 for(const title of ['하락 시작','고정 저점일','기준 상승일','상승률 %','첫 결과','확인일','마지막 관측일','구간 상태'])append(h,'th',title);
 for(const c of study.cases)tr(b,[c.start,c.gain?.troughDate??'—',c.gain?.date??'—',c.gain?fmt(c.gain.change):'—',desc[c.outcome],c.gain?.resolvedOn??'—',c.through,labels[c.status]]);
 append(panel,'h4','하락폭 대비 반등과 구간 종료 상태');
 const wrap=append(panel,'div','');wrap.style.overflowX='auto';
 const table=append(wrap,'table',''),head=append(append(table,'thead',''),'tr',''),body=append(table,'tbody','');
 for(const title of ['전고점','하락 시작','첫 반등','반등 실패 후보','마지막 관측','구간 상태','반등 후 회복까지'])append(head,'th',title);
 for(const c of cases){
  const row=append(body,'tr','');
  for(const x of [c.peak,c.start,c.rebound??'미관측',c.failure??'미관측',c.through,labels[c.status],c.lead===null?'—':c.lead+'일'])append(row,'td',x);
 }
}
function renderThresholdStudy(area,rows,options){
 const panel=append(area,'details','');
 panel.dataset.thresholdStudy=options.ticker;
 append(panel,'summary',indexLabel(options.ticker)+' · 변동성과 지수별 선정 건수 비교');
 append(panel,'p','선택한 종료일 범위에서 상승·하락을 모두 셉니다. 변동성은 기간별 누적 수익률의 표본 표준편차입니다. 구간이 겹치므로 독립 사건 수로 해석할 수 없습니다. 공통 기준 두 열은 각각 따로 셉니다.');
 const wrap=append(panel,'div','');wrap.className='scroll';wrap.style.overflowX='auto';
 const table=append(wrap,'table',''),head=append(append(table,'thead',''),'tr',''),body=append(table,'tbody','');
 for(const label of ['관측일','표본','변동성 %','초기 기준','상승','하락','충족률 %','공통 ±3%','공통 ±5%'])append(head,'th',label);
 for(const v of reviewIndexThresholds(rows,options)){
  const row=append(body,'tr','');
  for(const value of [v.window,v.n,v.sdPct?.toFixed(2)??'—','±'+v.threshold+'%',v.up,v.down,v.hitRatePct?.toFixed(2)??'—',v.common3,v.common5])append(row,'td',value);
 }
}
const append=(root,tag,value)=>{const e=document.createElement(tag);e.textContent=String(value);root.append(e);return e;};
const tr=(root,values)=>{const r=document.createElement('tr');for(const v of values)append(r,'td',v);root.append(r);};
const indexLabel=t=>t==='NDX'?'나스닥100':'S&P500';
const importanceText=v=>v.magnitude===null?v.label:v.label+' · '+v.date+' · 절대 '+fmt(v.magnitude)+'%';
const from=(through,months)=>[eventPeriodStart(through,months),'2000-01-01'].sort().at(-1);
const peakLabels={'first-decline':'초기 조정 관측','rebound-observed':'반등 관측','near-peak-deceleration':'전고점 접근 탄력 둔화','rebound-failure-candidate':'반등 실패 가능성','prior-low-broken':'직전 저점 이탈 확인','peak-recovered':'전고점 회복 (대조 사례)','rolling-breakout':'전고점 돌파 (대조 사례)','observation-expired':'관찰기간 종료'};
const peakEvent=e=>Object.hasOwn(peakLabels,e.kind);
const peakLeverage=mountPeakLeverage($('edPeakLeverage'));
let peakBreadth=null,peakSelection=null,peakBreadthEpoch=0;
function renderPeakContext(e){
 peakSelection=e&&peakEvent(e)?e:null;peakLeverage.select(peakSelection);
 const root=$('edPeakContextRows'),breadth=$('edPeakBreadthRows');root.replaceChildren();breadth.replaceChildren();$('edPeakContext').hidden=!peakSelection;
 if(!peakSelection)return;
 const m=e.priceEvidence;if(!m){tr(root,['가격 연구 근거','미확보','—']);return;}
 const directions={supports:'둔화 가설 후보',counter:'반대 근거 후보',neutral:'보합',unassessed:'판단 보류'};
 const pair=(a,b,unit)=>fmt(a)+' → '+fmt(b)+unit;
 tr(root,['5관측일 정규화 회귀 기울기',pair(m.priorSlopePctPerObservation,m.slopePctPerObservation,'%p/관측일'),'변화 '+fmt(m.slopeChange)]);
 tr(root,['14관측일 단순 RSI',pair(m.priorRsi14,m.rsi14,'점'),'5관측일 전 비교']);
 tr(root,['반등 평균 속도',fmt(m.reboundPctPerObservation)+'%/관측일',m.reboundSessions===null?'미확보':m.reboundSessions+'관측일']);
 tr(root,['최근 창 고점 갱신 간격',m.rollingHighGap===null?'미확보':m.rollingHighGap+'관측일',(m.rollingHighPriorDate??'—')+' → '+(m.rollingHighLastDate??'—')]);
 for(const x of m.evidence)tr(root,[x.id==='slope'?'가격 상승·기울기':'가격 상승·RSI',directions[x.direction],'관측 후보, 독립 실증 전']);
 if(Array.isArray(e.observedStageTrace)){const transitions={'new-observation':'신규 하락 관측','rebound-observation':'반등 관측 (완화 확정 아님)','watch-observation':'탄력 둔화 관찰','worsening-observation':'반등 실패 가능성','lower-low-observation':'저점 이탈 관측','recovery-observation':'고점 회복 관측 (실제 경보 해제 아님)','control-observation':'돌파 대조','expired-observation':'관찰 종료 (미확정)'};for(const z of e.observedStageTrace)tr(root,['단계 이력 · '+z.date,peakLabels[z.kind]??z.kind,transitions[z.transition]+' · 제공 종가 시점, 실제 가용시각 미검증']);tr(root,['향후 1·3·5·10·20 관측일 위험 전망','미산정','실제 경보·확률·재경보/해제 없음. 이후 성과는 사후 관측 표 별도']);}
 if(e.precedingDecline){const p=e.precedingDecline;tr(root,['초기 하락 직전 관측 (사후 선택)',p.date+' · 고점 거리 '+fmt(p.peakDistancePct)+'%','기울기 변화 '+fmt(p.context.slopeChange)+' · RSI '+fmt(p.context.rsi14)+' · 사전 경보 아님']);}
 const structure=e.structureEvidence;
 if(structure){const direction={lower:'낮아짐',higher:'높아짐',equal:'동일',unassessed:'미확보'},position={above:'위',below:'아래',equal:'같음',unassessed:'미확보'};
 for(const [label,p] of [['확인된 종가 고점 (저항 후보)',structure.high],['확인된 종가 저점 (지지 후보)',structure.low]])tr(root,[label,(p.prior?.date??'—')+' '+fmt(p.prior?.close)+' → '+(p.latest?.date??'—')+' '+fmt(p.latest?.close),direction[p.direction]+' · 마지막 확인 '+(p.latest?.confirmedAt??'—')+' · 거리 '+fmt(p.distancePct)+'%']);
 for(const a of structure.moving)tr(root,[a.period+'관측일 이평선 복귀 관측',position[a.position]+' · '+fmt(a.distancePct)+'%',(a.failedReentry?'상향 복귀 후 재이탈 · ':'')+'상향 '+(a.lastUp??'—')+' / 하향 '+(a.lastDown??'—')]);
 }
 const series=data?.series[e.ticker],dates=[...new Set([e.troughDate,e.reboundHighDate,e.date].filter(d=>d&&d<=e.date))],v=series?describeManualVolume(series,dates):null;
 if(v){for(const z of v.rows)tr(root,['입력 거래량 (20개 직전 관측 평균 대비) · '+[z.date===e.troughDate?'저점':'',z.date===e.reboundHighDate?'반등 고점':'',z.date===e.date?'사건일':''].filter(Boolean).join('/'),z.date+' · '+fmt(z.ratio)+'배',v.source+' · '+v.definition+' · '+v.unit+' · 최초 가용성 미검증']);}else tr(root,['입력 거래량','미확보','지수 거래량 대체/추정 안 함']);
 try{if(!peakBreadth){$('edPeakBreadthStatus').textContent='시장 폭 자료 미연결';return;}
 const results=reviewPeakBreadth(peakBreadth,e,{consent:$('edPeakBreadthConsent').checked});
 $('edPeakBreadthStatus').textContent=results.length?'동일 지수·출처·유니버스, 사건 UTC 날짜 시작 전 가용 선언 자료만 · 원문 독립 검증 전':'기준시각 이전 동일 지수 가용 자료 없음';
 for(const a of results)tr(breadth,[a.source+' · '+a.universe,(a.previous?.date??'—')+' → '+a.latest.date,pair(a.previousSharePct,a.sharePct,'%'),fmt(a.changePctPoints)+'%p',directions[a.direction],a.latest.publishedAt+' / '+a.latest.availableAt+' · '+a.latest.evidenceRef]);
 }catch(err){$('edPeakBreadthStatus').textContent='시장 폭 비교 보류: '+err.message;}
}
function resetPeakBreadth(){++peakBreadthEpoch;peakBreadth=null;$('edPeakBreadthConsent').checked=false;$('edPeakBreadthFile').disabled=true;$('edPeakBreadthFile').value='';renderPeakContext(peakSelection);}
$('edPeakBreadthConsent').onchange=()=>{if(!$('edPeakBreadthConsent').checked)resetPeakBreadth();else $('edPeakBreadthFile').disabled=false;};
$('edPeakBreadthFile').onchange=async()=>{const token=++peakBreadthEpoch;peakBreadth=null;renderPeakContext(peakSelection);try{const file=$('edPeakBreadthFile').files[0];if(!file||file.size>4000000||!$('edPeakBreadthConsent').checked)throw Error('파일 및 이용조건 확인');const raw=JSON.parse(await file.text());if(token!==peakBreadthEpoch||!$('edPeakBreadthConsent').checked)return;readPeakBreadth(raw,{consent:true});peakBreadth=raw;renderPeakContext(peakSelection);}catch(e){if(token===peakBreadthEpoch)$('edPeakBreadthStatus').textContent='자료 등록 보류: '+e.message;}};
$('edPeakBreadthClear').onclick=resetPeakBreadth;
const peakNote=e=>peakLabels[e.kind]+' · 이전 관측 고점 '+e.peakDate+' ('+fmt(e.peakClose)+') · 고점 대비 '+fmt(e.peakDistancePct)+'% · 반등 회복률 '+fmt(e.recoveryPct)+'% · 관측일 종가 '+fmt(e.close)+' · 가격 기반 연구 후보, 미래 하락이나 실제 경보 확정 아님';
const structural=e=>MA_STRUCTURE_KINDS.includes(e.kind);
const orderLabel=o=>({bullish:'정배열',bearish:'역배열',mixed:'혼조'})[o]??'미확인';
const directionLabel=d=>({up:'상승·상향',down:'하락·하향',flat:'횡보·혼조'})[d]??'미확인';
const typeLabel=e=>e.kind==='manual-event'?'사용자 지정 사건':e.kind==='compound'?'복합 이벤트 후보':peakEvent(e)?peakLabels[e.kind]:e.kind==='move'?'변동폭':e.kind==='daily-ma'?e.period+'일선':e.kind==='monthly-ma'?'5개월선':({'ma-pair':e.period+'·'+e.longPeriod+'일선 교차','ma-sequence':'복수 이평선 연속 돌파','ma-failure':e.period+'일선 돌파 실패','ma-slope':e.period+'일선 기울기 전환','ma-order':'이평선 배열 전환','ma-gap':e.period+'일선 이격 확대'})[e.kind]??'미확인';
const valueLabel=e=>e.kind==='manual-event'?fmt(e.periodReturnPct)+'% 기간 관측':e.kind==='compound'?e.distinctKindCount+'유형 · '+e.memberCount+'조건':peakEvent(e)?fmt(e.peakDistancePct)+'% 고점 대비':e.kind==='move'?fmt(e.strongestReturnPct)+'%':e.kind==='monthly-ma'?'월말 관측 교차':e.kind==='ma-slope'?fmt(e.slopePct)+'% 기울기':e.kind==='ma-order'?orderLabel(e.order):e.kind==='ma-sequence'?e.periods.join('·')+'일선':fmt(e.gapPct)+'% 이격';
const structureNote=e=>({ 'ma-pair':e.direction==='up'?'단기선의 장기선 상향 교차 (골든크로스 후보)':'단기선의 장기선 하향 교차 (데드크로스 후보)','ma-sequence':'최초 돌파 '+e.firstCrossDate+' · '+e.sequenceSessions+' 관측점 이내 (최초 포함), 실제 '+e.spanObservations+'관측점 · '+(e.periods??[]).join('·')+'일선 돌파 후보','ma-failure':'최초 '+e.firstCrossDate+' · '+e.elapsedSessions+' 관측일 뒤 반대편 진입 확인','ma-slope':directionLabel(e.previousDirection)+' → '+directionLabel(e.direction)+' · '+e.slopeSessions+' 관측일 변화 '+fmt(e.slopePct)+'%','ma-order':orderLabel(e.previousOrder)+' → '+orderLabel(e.order),'ma-gap':'이격률 '+fmt(e.gapPct)+'% · 탐색 후보 기준 '+e.threshold+'%'})[e.kind]+' · 연구 후보, 실제 추세/원인/예측능력 미검증';
const groups=s=>(s?.segments??(s?.rows?[s.rows]:[])).flatMap(splitEventRows);
// Insert a null separator between known disjoint segments; do not bridge a declared missing session.
function joined(s){const a=[];for(const g of groups(s)){if(a.length){const prior=a.at(-1).date,next=g[0].date,d=new Date(Date.parse(prior)+86400000).toISOString().slice(0,10);if(d<next)a.push({date:d,close:null});else{throw Error('분리된 거래일 자료의 경계 오류');}}a.push(...g);}return a;}
// Only public coordinates; do not select a candidate or reconstruct a period from a date.
let selectedManualEvent=false;
function readOpinionReturn(){const x=parseEventReopen(location.hash);return x&&(!x.number||manualEventComposePeriod(x))?x:null;}
let opinionReturn=readOpinionReturn();
const originalReturnLabel=$('edOpinionReturnApply').textContent;
const returnFields=['edManualEventFrom','edManualEventDate','edManualEventTo'];
function refreshOpinionReturn(){
 const x=opinionReturn; $('edOpinionReturn').hidden=!x;if(!x)return;
 const p=manualEventComposePeriod(x),dates=p?[p.from,p.date,p.to]:[x.date];
 const available=data?.series[x.ticker]?.status==='ok'&&groups(data.series[x.ticker]).some(g=>dates.every(d=>g.some(r=>r.date===d)));
 $('edOpinionReturnApply').textContent=p?'선언된 사용자 지정 구간 입력':originalReturnLabel;
 $('edOpinionReturnApply').disabled=!available;
 $('edOpinionReturnStatus').textContent='선언된 조회 조건 '+indexLabel(x.ticker)+' · '+(p?p.from+' ~ '+p.to+' (사건일 '+p.date+')':x.date)+' · '+(available?'입력 관측일 확인 · 동일 사건 및 원자료 확인 별도':'해당 입력 관측일 미확보 · 자료를 직접 불러오세요')+' · 자동 선택 없음';
}
$('edOpinionReturnApply').onclick=()=>{
 const x=opinionReturn;if(!x||$('edOpinionReturnApply').disabled)return;
 if(returnFields.some(id=>$(id).value)){ $('edOpinionReturnStatus').textContent='기존 지정 기간 입력 유지 · 비운 뒤 다시 선택하세요.';return;}
 if(![...$('edManualEventTicker').options].some(o=>o.value===x.ticker))return;
 $('edManualEvent').open=true;$('edManualEventTicker').value=x.ticker;$('edManualEventDate').value=x.date;invalidateManualEvent();
 const p=manualEventComposePeriod(x);
 if(p){$('edManualEventFrom').value=p.from;$('edManualEventTo').value=p.to;
  $('edOpinionReturnStatus').textContent='세 관측일 입력 · 지정 후보 열기를 직접 누르세요. 원자료·실제 사건 미검증, 자동 선택 및 저장 없음.';
  $('edManualEventOpen').focus();
 }else{
  $('edOpinionReturnStatus').textContent='관측일만 입력 · 시작/종료일을 직접 지정하세요. 동일 사건 자동 선택 및 저장 없음.';
  $('edManualEventFrom').focus();
 }
};
$('edOpinionReturnClear').onclick=()=>{opinionReturn=null;refreshOpinionReturn();};
refreshOpinionReturn();
window.addEventListener('hashchange',()=>{opinionReturn=readOpinionReturn();refreshOpinionReturn();});
attachExactKnowledgeLookup($('edOpinionLink'),{dynamic:true});
function closeMarkerPicker(){const d=$('edMarkerPicker');if(d){if(d.open)d.close();d.remove();}}
function openMarkerPicker(date,items){closeMarkerPicker();if(!items.length)return;const dialog=document.createElement('dialog');dialog.id='edMarkerPicker';dialog.setAttribute('aria-labelledby','edMarkerTitle');dialog.style.cssText='max-width:min(92vw,560px);overflow:auto;background:#101b30;color:#edf3ff;border:1px solid #50617d;border-radius:10px;padding:16px;box-sizing:border-box';const title=append(dialog,'h3',date+' 이벤트 후보');title.id='edMarkerTitle';append(dialog,'p','표시된 관측일의 후보를 선택하면 사건별 상세 연구를 확인합니다. 표시 묶음은 연구 사건 통합이 아닙니다.');for(const e of items){const button=append(dialog,'button',e.date+' · '+indexLabel(e.ticker)+' · '+typeLabel(e)+' · '+directionLabel(e.direction));button.type='button';button.style.cssText='display:block;min-height:44px;width:100%;text-align:left;margin:6px 0;white-space:normal';button.onclick=()=>{closeMarkerPicker();show(e);};const records=notebookEventSummaries(e),preview=append(dialog,'div','');preview.dataset.markerNotebook=e.id;append(preview,'p',records.length?'연결된 로컬 연구노트 '+records.length+'건 · 독립 검증 전':'연결된 로컬 연구노트 미확인');for(const record of records){const p=append(preview,'p',record.title+' · '+record.status+' · v'+record.version+' · 근거 '+record.evidenceCount+'건');p.dataset.notebookPreview=record.id;}button.dataset.markerEvent=e.id;const importance=eventImportanceEvidence(e);button.dataset.eventImportance=importance.label;append(preview,'p','일일 연구 중요도: '+importanceText(importance));}const footer=append(dialog,'div','');footer.className='event-marker-picker-footer';const close=append(footer,'button','닫기');close.type='button';close.onclick=closeMarkerPicker;dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal();}
function clearDetail(){$("edManualLevels")?.remove();$("edDetailNote").replaceChildren();renderPeakContext(null);institutionLocalContext.setContexts([]);clearObservedContrast();showInitialReport(null);selectedManualEvent=false;if($('edManualEventStatus').textContent.startsWith('지정 후보 열기'))$('edManualEventStatus').textContent='선택 해제 · 다시 열기 가능';$('edOpinionLink').hidden=true;$('edOpinionLink').removeAttribute('href');setNotebookEvent(null);setProcessEvent(null);setEventDetailSelected(false);setRiskStudyEvent(null);closeMarkerPicker();$('edDetail').hidden=true;$('edDetailImportance').textContent='';delete $('edDetailImportance').dataset.eventImportance;$('edHits').replaceChildren();$('edFollow').replaceChildren();$('edRiskRows').replaceChildren();$('edRiskIndicators').replaceChildren();$('edDetailChart').replaceChildren();$('edRiskStatus').textContent='';$('edVolumeRows').replaceChildren();$('edVolumeStatus').textContent='미연결';}
function clear(){historicalSearchContexts=[];historicalMissing=[];historicalDetails=new WeakMap();$('edHistoricalFullRun').disabled=true;$('edHistoricalCoverage').textContent='현재 연구 조건 연결 필요';oppositePools.clear();oppositeCache.clear();initialReports.clear();reportFactories.clear();$('edInitialDraftStatus').textContent='자료 미연결 · 초기 보고서 없음';delete $('edInitialDraftStatus').dataset.ready;delete $('edInitialDraftStatus').dataset.failed;chartSummaryRefreshers.length=0;chartPeriodControllers.length=0;clearDetail();visible=[];offset=0;compoundLinks=[];historical=[];historicalOffset=0;overview=[];overviewBounds=[];checkpointContexts=[];checkpointNew.clear();++checkpointEpoch;clearCandidateReferenceImport();$('edCheckpointSave').disabled=$('edCheckpointFile').disabled=$('edCandidateRefsSave').disabled=true;$('edCandidateRefsStatus').textContent='자료·3년 집중연구 조건 연결 필요';$('edCheckpointFile').value='';$('edCheckpointStatus').textContent='자료·3년 집중연구 조건 연결 필요';$('edOverviewRows').replaceChildren();$('edOverviewStatus').textContent='자료 미연결 · 연구자료를 선택하세요.';researchOrderKey='';replayNewByTicker.clear();$('edHistoricalRows').replaceChildren();$('edHistoricalStatus').textContent='자료 미연결';$('edHistoricalPrev').disabled=$('edHistoricalNext').disabled=true;$('edHistorical').open=false;$('edCompoundStatus').textContent='';$('edRows').replaceChildren();$('edCountRows').replaceChildren();$('edFocusCoverage').replaceChildren();$('edChart').replaceChildren();$('edMonthlyStatus').textContent='';$('edSummary').textContent='';$('edScope').textContent='';$('edListStatus').textContent='';$('edResearchStatus').textContent='자료 미연결 · 연구 진행상태 미확인';$('edPrev').disabled=$('edNext').disabled=true;}
export function setEventDiscoveryData(next,localBundle=null,{published=false}={}){const registrySources=published&&next?Object.fromEntries(['NDX','SPX'].flatMap(ticker=>{const s=next.series[ticker];return s?.status==='ok'?[ [ticker,{rows:joined(s),through:s.last}] ]:[];})):null;rollingRegistry.setPublished(registrySources);renderPeakContext(null);resetPeakBreadth();peakLeverage.reset();setSequentialData(next);setMarketCaseData(next);setHikeStudyData(next);setTransitionData(next);setRiskStudyEvent(null,{clearPacket:true});data=next;bundle=localBundle;setNotebookArchiveAnchors(['NDX','SPX'].flatMap(ticker=>{const v=next?.series?.[ticker];return v?.status==='ok'&&v.last>='2000-01-01'?[{ticker,through:v.last}]:[];}),()=>['NDX','SPX'].flatMap(ticker=>{
 const s=next?.series?.[ticker];
 if(s?.status!=='ok'||!(s.last>='2000-01-01'))return [];
 return [{ticker,through:s.last,segments:s.segments??[s.rows],source:String(s.source??next.source??'입력 연구자료 (출처 상세 미확인)').trim().slice(0,1000)}];
}));resetManualEvent();refreshOpinionReturn();setStructuralRiskData(next,joined,openStructuralResearch);clear();$('edStatus').textContent=next?'자료 연결 · 탐색 조건 선택':'자료 미연결';$('edRun').disabled=!data;$('edShowMarkers').disabled=!data;$('edShowMarkers').checked=true;syncMarkerVisibility();for(const id of ['edIndex','edScopeMonths','edChartMonths','edListMonths','edDirection','edThreshold','edKind','edWindow','edMA'])$(id).disabled=!data;$('edCompoundControls').hidden=true;for(const el of $('edCompoundControls').querySelectorAll('input,select,button'))el.disabled=true;syncCustomRange();syncIndividualThresholds();syncStructureControls(false,false);if(data)render();}
function renderList({preserveFocusPage=false}={}){
 const connected=notebookEventResearchState(null).connected,states=new Map([...new Set([...visible,...historical,...overview])].map(e=>[e,notebookEventResearchState(e)]));
 const active=visible.reduce((n,e)=>n+states.get(e).active,0),completed=visible.reduce((n,e)=>n+states.get(e).completed,0),unmatched=visible.filter(e=>!states.get(e).active&&!states.get(e).completed).length;
 // Both priorities are local. Replay membership is bound to the exact current move object, not date or unmatched notebook state.
 const replayNew=e=>replayNewByTicker.get(e.ticker)?.has(e)===true;
 const savedNew=e=>checkpointNew.get(e.ticker)?.has(e)===true;
 const rank=e=>states.get(e).active>0?3:savedNew(e)?2:replayNew(e)?1:0;
 renderInitialDraftStatus(new Set([...overview,...[...checkpointNew.values(),...replayNewByTicker.values()].flatMap(x=>[...x])]));
 const orderKey=JSON.stringify([connected,visible.filter(e=>rank(e)>0).map(e=>[e.ticker,e.id,e.date,rank(e)]),historical.filter(e=>rank(e)>0).map(e=>[e.ticker,e.id,e.date,rank(e)])]);
 if(orderKey!==researchOrderKey){researchOrderKey=orderKey;if(!preserveFocusPage)offset=0;historicalOffset=0;}
 const priority=items=>items.slice().sort((a,b)=>rank(b)-rank(a)||b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
 const preview=$('edOverviewRows');preview.replaceChildren();
 const boundText=overviewBounds.map(x=>indexLabel(x.ticker)+' '+x.from+' ~ '+x.to).join(' / ');
 $('edOverviewStatus').textContent=overviewBounds.length?boundText+' · 후보 '+overview.length+'건'+(overview.length>5?' 중 우선 5건':'')+' · 확보 관측 기준, 실제 최신 여부 미확인':'선택 지수·연구기간 내 자료 미확보';
 for(const e of priority(overview).slice(0,5)){
  const state=states.get(e),btn=append(preview,'button',e.date+' · '+indexLabel(e.ticker)+' · '+typeLabel(e)+' · '+directionLabel(e.direction)+' · '+valueLabel(e)+(state.active?' · 연구 중':savedNew(e)?' · 저장본 대비 신규 후보':replayNew(e)?' · 재계산 신규 후보':''));btn.type='button';btn.dataset.overviewEvent=e.id;btn.dataset.initialDraft=initialReports.get(e)?.report?'ready':'pending';btn.onclick=()=>show(e);
 }
 const replayCount=visible.filter(replayNew).length;
 $('edResearchStatus').textContent=(connected?'현재 목록 '+visible.length+'개 후보 · 일치 로컬 연구 중 '+active+'건 · 완료 선언 '+completed+'건 · 일치 노트 없음 '+unmatched+'개 후보 (신규 사건 판정 아님) · 연구 중 우선'+(replayNewByTicker.size?'':', 나머지 최근 관측 순'):'로컬 연구노트 미연결 · 연구 진행상태 미확인'+(replayNewByTicker.size?'':' · 최근 관측 순'))+(replayNewByTicker.size?' · 동일 입력 재계산 신규 후보 '+replayCount+'개 (최근 목록 내, 실제 이전 저장본 미검증) · 연구 중 > 재계산 신규 > 최근 관측 순':'');
 function fill(items,start,rowsId,statusId,prevId,nextId){
 const root=$(rowsId);root.replaceChildren();for(const e of items.slice(start,start+50)){
  const r=document.createElement('tr'),td=document.createElement('td'),b=append(td,'button',e.date);b.type='button';b.onclick=()=>show(e);if(savedNew(e)){const label=append(td,'span',' · 저장본 대비 신규 후보');label.dataset.savedCheckpointNew='';}else if(replayNew(e)){const label=append(td,'span',' · 재계산 신규 후보');label.dataset.rollingReplayNew='';}r.append(td);
  const importance=eventImportanceEvidence(e);r.dataset.eventId=e.id;r.dataset.eventImportance=importance.label;for(const v of [indexLabel(e.ticker),typeLabel(e),directionLabel(e.direction),valueLabel(e),importance.label])append(r,'td',v);const state=states.get(e),cell=append(r,'td',!state.connected?'미연결':state.active||state.completed?'연구 중 '+state.active+' · 완료 선언 '+state.completed:'일치 노트 없음');cell.dataset.localResearchState='';root.append(r);}
 $(statusId).textContent=items.length?'조회 '+(start+1)+'~'+Math.min(start+50,items.length)+' / '+items.length+'건':'선택한 범위 내 후보 없음 (자료범위 확인 필요)';
 $(prevId).disabled=start===0;$(nextId).disabled=start+50>=items.length;
 }
 fill(priority(visible),offset,'edRows','edListStatus','edPrev','edNext');
 fill(priority(historical),historicalOffset,'edHistoricalRows','edHistoricalStatus','edHistoricalPrev','edHistoricalNext');
}
async function openStructuralResearch(c,source,current){
 if(source!==data||!c||c.kind!=='structural-risk-candidate'||c.modelEligible!==false||c.operationalAlert!==false||!['NDX','SPX'].includes(c.ticker)||c.firstObservationDate>c.qualificationDate)return false;
 const s=data?.series[c.ticker],g=groups(s).find(x=>x.some(r=>r.date===c.qualificationDate));
 if(s?.status!=='ok'||!g||!g.some(r=>r.date===c.firstObservationDate)||g.find(r=>r.date===c.qualificationDate)?.close!==c.qualificationClose)return false;
 // The snapshot was generated by the local discovery engine. No imported candidate packet or automatic record.
 const declaration={sourceMode:source.manual?'manual-csv':source.local?'local-input':'public-history',source:String(s.source??source.source??'출처 상세 미확인').trim().slice(0,1000),calendar:String(source.calendar??'달력 미확인').trim().slice(0,1000),priceBasis:s.priceBasis??'declared-index-close'};
 const identity=await structuralResearchIdentity(joined(s),c,declaration);
 if(source!==data||!current())return false;
 show({...c,id:identity.id,candidateId:identity.candidateId,sourceIdentity:identity,date:c.qualificationDate,close:c.qualificationClose,direction:'down'});return true;
}
function show(e){const s=data?.series[e.ticker],g=groups(s).find(x=>x.some(r=>r.date===e.date));if(!g)return;institutionLocalContext.setContexts([{ticker:e.ticker,date:e.date}]);selectedManualEvent=e.kind==='manual-event';const i=g.findIndex(r=>r.date===e.date),a=Math.max(0,i-60),z=Math.min(g.length,i+61);
 $('edDetail').hidden=false;setEventDetailSelected(true);activateEventTab(2);$('edDetailTitle').textContent=e.id+' · '+indexLabel(e.ticker)+' · '+e.date;const opinion=eventCandidateComposeLink(e.ticker,e)??eventComposeLink({ticker:e.ticker,date:e.date});$('edOpinionLink').hidden=!opinion;if(opinion)$('edOpinionLink').href=opinion;else $('edOpinionLink').removeAttribute('href');
 $('edDetailNote').textContent=e.kind==='manual-event'?'사용자 지정 사건 · 시작 '+e.from+' · 사건일 '+e.date+' · 종료 '+e.to+' · '+e.observedCount+'개 입력 관측 · 기간 종가 변화 '+(e.observedCount>1?fmt(e.periodReturnPct)+'%':'비교 보류')+' · 임의 지정 연구이며 사건 원인·출처·실제 경보 미검증. 후속 관측은 사건일 기준으로 별도 표시합니다.':e.kind==='structural-risk-candidate'?'구조적 위험 관측 후보 · 최초 관측 '+e.firstObservationDate+' · 복합 조건 충족 '+e.qualificationDate+' · '+e.families.length+'개 유형군 / '+e.memberCount+'개 조건 · 충족일 기준 연구 · 로컬 입력 SHA-256 '+e.sourceIdentity.sha256+' · 후보 ID '+e.candidateId+' · 독립성·출처·최초 가용시점 및 예측 성과 미검증 · 실제 경보 아님':e.kind==='compound'?'최초 관측 '+e.date+' · 마지막 관측 '+e.lastDate+' · '+e.spanSessions+' 관측일 범위 · '+e.distinctKindCount+'유형 / '+e.memberCount+'조건 · 시간상 묶음 후보이며 동일 원인·독립성·영구 연구번호 미검증':e.kind==='move'?'동일 방향의 겹치는 수익률 구간을 묶은 후보입니다. 최초 충족일 '+e.date+' · 최종 충족일 '+e.lastDate+' · 최대 변동 '+fmt(e.strongestReturnPct)+'% ('+e.strongestDate+') · 원인·독립성 미검증':e.kind==='daily-ma'?'최초 관측 '+e.date+' · '+e.period+'일선 '+fmt(e.ma)+' · 종가 '+fmt(e.close)+' · 유지 확인은 사건 이후 입력 관측에 따른 사후 정보 (최초 포함)':peakEvent(e)?peakNote(e):structural(e)?structureNote(e):'월말 종가 후보 '+e.date+' · 다음 달 관측 확인 '+e.confirmationDate+' · 달력 검증 전';
 if(e.kind==='manual-event'&&e.spans){
  const note=$('edDetailNote');
  for(const [key,label] of [['before','시작 → 사건일'],['after','사건일 → 종료'],['whole','지정기간 전체']]){
   const x=e.spans[key];
   const value=x.intervals?x.intervals+'개 관측 간격 · 종가 변화 '+fmt(x.returnPct)+'% · 최대낙폭 '+fmt(x.maxDrawdownPct)+'%'+(x.peakDate?' ('+x.peakDate+' → '+x.troughDate+')':''):'동일 날짜 · 비교 보류';
   const item=append(note,'span',label+' · '+value);
   item.dataset.manualSpan=key;item.style.display='block';
  }
  append(note,'span','각 구간은 첫 종가에서 고점을 새로 계산합니다. 사건일 이후 값은 사후 관측입니다.');
 }
 const importance=eventImportanceEvidence(e);$('edDetailImportance').textContent='일일 연구 중요도: '+importanceText(importance)+' · '+(importance.magnitude===null?'선택된 1관측일 충족 근거 없음':'선택된 1관측일 충족값 중 최대 절대 변동폭')+' · 위험 수준·경보 아님';$('edDetailImportance').dataset.eventImportance=importance.label;
 const hits=$('edHits');hits.replaceChildren();if(e.kind==='manual-event'){tr(hits,[e.from,'지정 시작','입력 종가',fmt(g.find(r=>r.date===e.from).close)]);tr(hits,[e.date,'지정 사건일','입력 종가',fmt(e.close)]);tr(hits,[e.to,'지정 종료','입력 종가',fmt(g.find(r=>r.date===e.to).close)]);}if(e.kind==='structural-risk-candidate'){tr(hits,[e.firstObservationDate,'최초 관측','가격 기반 후보','연구 후보']);tr(hits,[e.qualificationDate,'복합 충족','충족일 종가',fmt(e.close)]);const names={'price-shock':'가격 급락','trend-structure':'이평 추세 약화','peak-rebound':'고점·반등'};for(const f of e.families)tr(hits,[e.qualificationDate,'충족 시점 유형군',names[f]??f,'독립성 미검증']);}if(e.kind==='monthly-ma')tr(hits,[e.confirmationDate,'월봉 확인','월말 관측 '+e.date,'달력 독립 검증 전']);if(e.kind==='compound'){for(const m of e.members)tr(hits,[m.availableDate,typeLabel(m),'관측 '+m.observationDate+(m.window?' · '+m.window+'일 ±'+m.threshold+'%':m.period?' · '+m.period+'일선':''),Number.isFinite(m.value)?fmt(m.value)+'%':'조건 관측']);for(const l of (historicalDetails.get(e)?.links??compoundLinks).filter(l=>l.ndxId===e.id||l.spxId===e.id))tr(hits,[l.sharedSignalDates.join(', '),'다른 지수 동시 관측','상대 후보',e.ticker==='NDX'?l.spxId:l.ndxId]);}if(peakEvent(e)){tr(hits,[e.peakDate,'기준 고점','종가',fmt(e.peakClose)]);if(e.troughDate)tr(hits,[e.troughDate,'관측 저점','종가',fmt(e.troughClose)]);if(e.reboundHighDate)tr(hits,[e.reboundHighDate,'반등 고점','종가',fmt(e.reboundHigh)]);if(e.momentum){tr(hits,[e.date,researchObservationPeriod(e.momentum.sessions)+' 수익률','직전 동일기간',fmt(e.momentum.previousPct)+'%']);tr(hits,[e.date,researchObservationPeriod(e.momentum.sessions)+' 수익률','현재',fmt(e.momentum.currentPct)+'%']);}for(const [n,v] of Object.entries(e.returns))tr(hits,[e.date,n+'일 수익률','관측',fmt(v)+'%']);for(const [n,v] of Object.entries(e.averages))tr(hits,[e.date,n+'일 이동평균','종가',fmt(v)]);}if(structural(e)){tr(hits,[e.date,typeLabel(e),'관측 기준',valueLabel(e)]);for(const x of e.crosses??[])tr(hits,[x.date,x.period+'일선','선행 돌파','관측']);if(e.kind==='ma-failure')tr(hits,[e.firstCrossDate,e.period+'일선','최초 돌파',directionLabel(e.failedDirection)]);}for(const h of e.hits??[])tr(hits,[h.date,h.window+'일',fmt(h.threshold)+'%',fmt(h.returnPct)+'%']);if(e.kind==='daily-ma'&&e.persistence){const p=e.persistence;tr(hits,[e.date,'최초 돌파 강도','이평 대비',fmt(e.gapPct)+'%']);tr(hits,[p.lastMaintainedDate,'연속 유지 (최초 포함)',p.observedSessions+'관측점'+(p.status==='right-censored'?' 이상':''),p.status==='ended'?'종료 확인':'종료 미확인']);hits.lastElementChild.dataset.maDuration=p.status;hits.lastElementChild.dataset.observedSessions=String(p.observedSessions);if(p.breakDate)tr(hits,[p.breakDate,'최초 유지 종료',p.breakReason==='equal'?'이평과 동일':'반대편 진입','관측상 종료']);}for(const c of e.confirm??[])tr(hits,[c.date??'미확인',c.sessions+'일 유지','—',{confirmed:'유지',failed:'실패','not-observed':'미확보'}[c.status]]);
 $('edFollow').replaceChildren();const pathNames={'lower-low-after-rebound':'반등 후 저점 재이탈','rebound-retreat':'반등 후 재하락','rebound-observed':'반등 관측','up-side-only':'사건일 이상 상승 경로','down-side-only':'사건일 이하 하락 경로','within-band':'±3% 내 등락','mixed':'혼조 경로'},endNames={up:'상승',down:'하락','within-band':'±3% 범위'};
 for(const f of e.follow??[]){const p=classifyEventFollowup(g,i,f);tr($('edFollow'),[f.months?f.months+'개월':f.sessions+'일',f.date?(f.date+(f.confirmationDate?' / 확인 '+f.confirmationDate:'')):'미확인',fmt(f.returnPct),fmt(f.maxDrawdownPct),f.status==='observed'?(e.kind==='manual-event'?(f.date>e.to?'지정 종료일 이후 관측':'지정기간 내 사후 관측'):'사후 입력 관측'):'미확보',p?endNames[p.direction]:'—',p?pathNames[p.pathType]+' · '+eventCloseRecoveryText(p):f.status==='observed'?'일치 근거 미확인':'미확보']);const row=$('edFollow').lastElementChild;row.dataset.followPath=p?p.pathType:'unclassified';row.dataset.followDirection=p?p.direction:'unclassified';row.dataset.eventCloseRecovery=p?.eventCloseRecovery.status??'unclassified';}
 
 mountEventRange($('edDetailChart'),g.map(r=>({date:r.date,close:r.close})),[{key:'close',label:'지수 종가'}],{title:'사건 전후 관측 종가 (사후 포함)',researchDates:true,markers:(e.kind==='manual-event'?[...new Set([e.from,e.date,e.to])].map(date=>({date,label:[date===e.from?'시작':null,date===e.date?'지정 사건일':null,date===e.to?'종료':null].filter(Boolean).join('·')})):e.kind==='structural-risk-candidate'?(e.firstObservationDate===e.date?[{date:e.date,label:'최초 관측·충족'}]:[{date:e.firstObservationDate,label:'최초 관측'},{date:e.date,label:'복합 조건 충족'}]):e.kind==='compound'?e.signalDates.map(d=>({date:d,label:d===e.date?'최초 관측':'후속 관측'})):[{date:e.date,label:'최초 관측'}]).map(m=>({...eventMarkerStyle([e]),...m}))},{initialStart:e.kind==='manual-event'?e.from:g[a].date,initialEnd:e.kind==='manual-event'?e.to:g[z-1].date,description:e.kind==='manual-event'?'사용자 지정 시작일~종료일을 초기 표시합니다. 조회기간을 조정해도 지정 사건 식별자·후속 관측 기준은 변경하지 않습니다.':'선택 사건 전후 60관측일을 초기 표시합니다. 연결된 연속 입력구간 안에서 조회기간만 조정하며 연구기록·후속 관측 기준은 변경하지 않습니다.',renderChart:(surface,shown,series,options)=>{const at=shown.findIndex(r=>r.date===e.date);drawTrackerChart(surface,shown,series,{...options,onPlot:statementTracker(shown,{ticker:e.ticker}),selectedIndex:at>=0?at:null});}});
 // Display separate, retrospective descriptive evidence; it does not count as a compound trigger.
 $('edVolumeRows').replaceChildren();
 const volume=data?.manual?describeManualVolume(s,e.kind==='compound'?e.signalDates:[e.date]):null;
 const volumeStatus={'missing-price-date':'관측일 미확보','missing-event-volume':'당일 거래량 미확보','insufficient-history':'직전 20 관측점 부족','missing-baseline':'평균 구간 결측','zero-baseline':'평균 0 · 비율 보류','unusable-ratio':'비율 계산 불가','available':'입력 관측 비교'};
 $('edVolumeStatus').textContent=volume?'출처 '+volume.source+' · 정의 '+volume.definition+' · 단위 '+volume.unit+' · 직전 동일 입력구간 20 관측점 (당일 제외) · 결측 대체 없음 · 출처·달력·가용시점 미검증 · 가격 후보와 별도, 위험점수·경보 아님':'거래량 자료 미연결 · 종가로 대체하지 않음 · 복합 원인·위험 판단 보류';
 for(const v of volume?.rows??[]){tr($('edVolumeRows'),[v.date,fmt(v.volume),fmt(v.baselineMean),fmt(v.changePct),volumeStatus[v.status]+' ('+v.baselineCount+'/20)']);$('edVolumeRows').lastElementChild.dataset.volumeStatus=v.status;}
 $('edManualLevels')?.remove();
 if(e.kind==='manual-event')renderManualLevels(g,e,s,volumeStatus);
 const candidates=bundle?.packet?.ticker===e.ticker?eventEnvironment(bundle,e.date):[],legacy=describeLegacyMarketEvidence(candidates.at(-1));const state={ 'descriptive-unverified':'원자료 후보 · 최초 가용성 미검증','related-metric-only':'관련 지표만 확보 (정의 다름)','not-connected':'미연결'};
 $('edRiskStatus').textContent='사건 이전 16개 위험분야 / 40개 핵심지표 · 독립 검증 0개 · 미연결을 정상으로 판단하지 않음 · 위험점수 없음';
 $('edRiskRows').replaceChildren();for(const d of RISK_DOMAINS){const items=legacy.indicators.filter(x=>x.domainId===d.id);tr($('edRiskRows'),[d.label,items.filter(x=>x.status==='descriptive-unverified').length+' / '+items.length,items.some(x=>x.status==='related-metric-only')?'관련 지표 별도':'—','판단 보류']);}
 $('edRiskIndicators').replaceChildren();for(const x of legacy.indicators)tr($('edRiskIndicators'),[x.label,x.observationDate??'—',state[x.status],x.source]);
 setRiskStudyEvent(e,{clearPacket:e.kind==='structural-risk-candidate',segment:g.slice(0,i+1),
  volumeAt:date=>describeManualVolume(s,[date])?.rows[0]});const followRows=g.slice(i,z).filter(r=>r.date<=s.last).map(r=>({date:r.date,close:r.close}));setProcessEvent(e,followRows);setNotebookEvent(e,{through:s.last,source:String(s.source??data.source??'입력 연구자료 (출처 상세 미확인)').trim().slice(0,1000),rows:followRows,timeline:{event:{id:e.id,ticker:e.ticker,date:e.date},through:s.last,source:String(s.source??data.source??'입력 연구자료 (출처 상세 미확인)').trim().slice(0,1000),rows:g.slice(a,z).filter(r=>r.date<=s.last&&r.date>='2000-01-01').map(r=>({date:r.date,close:r.close}))}});
 showInitialReport(e);renderPeakContext(e);oppositeSelection=e;renderObservedContrast();
 $('edDetail').scrollIntoView({block:'start'});
}
const outcomeNames={up:'상승',down:'하락','within-band':'±3% 범위'};
function closeObservedContrast(){const d=$('edContrastDialog');if(d){if(d.open)d.close();d.remove();}}
function clearObservedContrast(){oppositeSelection=null;closeObservedContrast();$('edContrastWindow').disabled=true;for(const k of ['contrastObserved','contrastOpposite','contrastOverlap','contrastScope'])delete $('edContrastStatus').dataset[k];$('edContrastStatus').textContent='선택 사건 없음';$('edContrastRows').replaceChildren();}
function openObservedContrast(item){
 closeObservedContrast();const e=item.event,f=item.outcome,root=document.createElement('dialog');root.id='edContrastDialog';root.setAttribute('aria-labelledby','edContrastDialogTitle');root.style.cssText='max-width:min(92vw,560px);overflow:auto;background:#101b30;color:#edf3ff;border:1px solid #50617d;border-radius:10px;padding:16px;box-sizing:border-box';
 append(root,'h3',e.date+' · '+indexLabel(e.ticker)+' · '+typeLabel(e)).id='edContrastDialogTitle';
 append(root,'p','관측 결과 '+outcomeNames[f.direction]+' · '+f.sessions+'점 후 '+f.date+' · '+fmt(f.returnPct)+'% · MDD '+fmt(f.maxDrawdownPct)+'% · 가격 기반 대조 후보, 원인 또는 위험분야 유사성은 미검증.');
 const records=notebookEventSummaries(e),state=notebookEventResearchState(e);append(root,'h4','연결 로컬 연구기록');append(root,'p',state.connected?(records.length?'동일 후보·지수·사건일 '+records.length+'건 · 현재 선언 기록':'일치 기록 없음'):'연구노트 미연결');
 for(const x of records)append(root,'p',x.title+' · '+x.status+' · v'+x.version+' · 근거 '+x.evidenceCount+'건');
 const b=append(root,'button','이전 사건 심층연구 열기');b.type='button';b.onclick=()=>{closeObservedContrast();show(e);};const close=append(root,'button','닫기');close.type='button';close.onclick=closeObservedContrast;root.addEventListener('close',()=>root.remove());document.body.append(root);root.showModal();
}
function renderObservedContrast(){
 const e=oppositeSelection,status=$('edContrastStatus'),root=$('edContrastRows');root.replaceChildren();for(const k of ['contrastObserved','contrastOpposite','contrastOverlap','contrastScope'])delete status.dataset[k];if(!e)return;
 const sessions=Number($('edContrastWindow').value);$('edContrastWindow').disabled=false;
 try{
  if(!oppositeCache.has(e))oppositeCache.set(e,new Map());const cache=oppositeCache.get(e);if(!cache.has(sessions)){const s=data?.series[e.ticker];cache.set(sessions,oppositeObservedCases(joined(s),e,historicalDetails.get(e)?.pool??oppositePools.get(e.ticker)??[],{sessions}));}
  const r=cache.get(sessions),c=r.counts;
  if(!r.supported){status.textContent='동일 가격 조건을 안전하게 정의하지 못한 사건 유형 · 자동 대조 보류';return;}
  const scope=r.scope==='all-supplied-move-history'?'2000년 이후 연결된 전체 변동폭 시세':'현재 탐색조건의 연구 후보';
  status.textContent=scope+' ('+r.firstSupplied+' ~ '+r.lastSupplied+') · 이전 후보 '+c.compatible+'건 · 결과 관측 '+c.observed+'건 (상승 '+c.up+' / 하락 '+c.down+' / ±3% 범위 '+c['within-band']+') · 중첩 제외 '+c.overlap+' / 자료부족 '+c.unavailable+'건 · 선택 사건 '+(r.current?outcomeNames[r.current.direction]+' '+fmt(r.current.returnPct)+'%':'후속 미관측')+' · '+(r.oppositeDirection?'반대 결과 '+r.oppositeCount+'건 (최근 최대 5건)':'선택 사건 방향 미확정 또는 ±3% 범위 · 앞선 관측결과 후보만 표시')+' · 원인/유사도/거래일 독립 검증 전';
  Object.assign(status.dataset,{contrastObserved:String(c.observed),contrastOpposite:r.oppositeCount===null?'':String(r.oppositeCount),contrastOverlap:String(c.overlap),contrastScope:r.scope});
  for(const item of (r.oppositeDirection?r.oppositeExamples:r.alternatives)){const f=item.outcome,b=append(root,'button',item.event.date+' · '+outcomeNames[f.direction]+' '+fmt(f.returnPct)+'% · '+f.sessions+'점 후 '+f.date);b.type='button';b.dataset.contrastEvent=item.event.id;b.onclick=()=>openObservedContrast(item);b.style.cssText='display:block;width:100%;min-height:44px;text-align:left;white-space:normal;margin:4px 0';}
 }catch(err){status.textContent='가격 대조 보류: '+err.message;}
}
$('edContrastWindow').onchange=()=>{closeObservedContrast();renderObservedContrast();};
function resetManualEvent(){
 const select=$('edManualEventTicker');select.replaceChildren();
 for(const ticker of ['NDX','SPX'])if(data?.series[ticker]?.status==='ok')select.append(new Option(indexLabel(ticker),ticker));
 $('edManualEventFields').disabled=!select.options.length;
 for(const id of ['edManualEventFrom','edManualEventDate','edManualEventTo'])$(id).value='';
 $('edManualEventStatus').textContent=select.options.length?'세 관측일을 지정하세요.':'지수 관측자료 미연결';
}
function invalidateManualEvent(){if(selectedManualEvent)clearDetail();$('edManualEventStatus').textContent='입력 변경 · 다시 열기 필요';}
for(const id of ['edManualEventTicker','edManualEventFrom','edManualEventDate','edManualEventTo'])$(id).onchange=invalidateManualEvent;
$('edManualEventOpen').onclick=()=>{
 clearDetail();
 try{
  const ticker=$('edManualEventTicker').value,s=data?.series[ticker];
  if(s?.status!=='ok')throw Error('지수 관측자료 미확보');
  const e=createManualEventCandidate(joined(s),{ticker,from:$('edManualEventFrom').value,date:$('edManualEventDate').value,to:$('edManualEventTo').value});
  $('edManualEventStatus').textContent='지정 후보 열기 · 연구노트에서 직접 등록 가능 · 자동 저장 없음';show(e);
 }catch(e){$('edManualEventStatus').textContent='열기 보류: '+e.message;}
};
function syncCustomRange(){const active=Boolean(data)&&$('edScopeMonths').value==='custom';$('edCustomRange').hidden=!active;for(const id of ['edCustomFrom','edCustomTo'])$(id).disabled=!active;}
function syncIndividualThresholds(){const active=Boolean(data)&&$('edThreshold').value==='individual';$('edIndividualThresholds').hidden=!active;for(const ticker of ['NDX','SPX'])$('edThreshold'+ticker).disabled=!active||$('edIndex').value!=='both'&&$('edIndex').value!==ticker;}
function syncStructureControls(active,sequence,failure=false){
 const controls=$('edStructureControls'),choice=$('edStructureProfile'),periods=$('edStructurePeriods'),window=$('edSequenceWindow');
 controls.hidden=!active;choice.disabled=!active;
 const custom=active&&choice.value==='custom';periods.hidden=!custom;
 for(const el of periods.querySelectorAll('input'))el.disabled=!custom;
 $('edSequenceControl').hidden=!sequence;window.disabled=!sequence;$('edFailureControl').hidden=!failure;$('edFailureWindow').disabled=!failure;
}
function renderMAOutcomes(area,structure,ticker){
 const names={'ma-slope':'기울기 전환','ma-order':'배열 전환','ma-gap':'이격률 진입','price-cross':'주가 돌파'};
 if(!structure.settings.kinds.some(k=>Object.hasOwn(names,k)))return;
 const box=append(area,'details','');
 box.dataset.maOutcomes=ticker;
 append(box,'summary',indexLabel(ticker)+' · 이동평균선 조건별 이후 흐름');
 const {slopeSessions,slopeFlatPct}=structure.settings;
 append(box,'p','전체 방향 기준입니다. 기울기는 최근 '+slopeSessions+'관측일 동안의 이평 변화율이며 ±'+slopeFlatPct+'% 이내는 횡보입니다. 사건일 기울기와 이격률은 전체 사례의 중앙값입니다.');
 append(box,'p','후속 기간이 끝난 사례만 수익률과 최대 낙폭에 포함합니다. 5% 이상 낙폭은 사건 종가부터 후속 기간 고점 대비로 계산합니다. 한 날 여러 기준을 충족할 수 있어 행을 합산할 수 없습니다. 소표본은 참고용입니다.');
 if(structure.gapCoverage.length){
  const info=append(box,'details','');
  append(info,'summary','이격률 기준별 관측 가능 일수와 진입 횟수');
  for(const g of structure.gapCoverage)append(info,'p',g.period+'일선 ±'+g.threshold+'% · '+(g.eligible?g.eligible+'일 중 위로 '+g.up+'건, 아래로 '+g.down+'건':'자료 부족'));
 }else if(structure.settings.kinds.includes('ma-gap'))append(box,'p','선택한 이평에 이격률 기준이 없습니다. 20·50·120·200일선을 선택하세요.');
 const label=append(box,'label','후속 관측일 ');
 const select=append(label,'select','');
 for(const n of FOLLOW_WINDOWS)append(select,'option',n+'일').value=String(n);
 select.value='20';
 const wrap=append(box,'div','');wrap.style.cssText='overflow:auto;max-width:100%;max-height:28rem';
 const table=append(wrap,'table',''),header=append(append(table,'thead',''),'tr',''),body=append(table,'tbody','');
 for(const h of ['유형','이평','조건','기울기 %','이격률 %','전체','완료','미완료','상승','하락','수익률 중앙값 %','최대 낙폭 중앙값 %','5% 이상 낙폭'])append(header,'th',h);
 const direction=d=>({up:'상승',down:'하락',flat:'횡보'})[d]??'미확인';
 function draw(){
  body.replaceChildren();
  const groups=reviewMAOutcomes(structure,Number(select.value));
  if(!groups.length){const cell=append(append(body,'tr',''),'td','선택 범위에서 비교 가능한 사건이 없습니다.');cell.colSpan=13;}
  for(const g of groups){
   const condition=g.kind==='ma-order'?orderLabel(g.before)+' → '+orderLabel(g.order):
    g.kind==='ma-slope'?direction(g.before)+' → '+direction(g.direction):
    g.kind==='ma-gap'?(g.direction==='up'?'+':'−')+g.threshold+'%':
    (g.direction==='up'?'상향':'하향')+' 돌파 · 이평 '+direction(g.slopeDirection)+' · '+orderLabel(g.order);
   tr(body,[names[g.kind],g.period,condition,fmt(g.medianSlopePct),fmt(g.medianGapPct),g.total,g.observed,g.censored,
    g.observed?g.positive:'—',g.observed?g.negative:'—',fmt(g.medianReturnPct),fmt(g.medianDrawdownPct),g.observed?g.drawdown5:'—']);
   body.lastElementChild.dataset.maKind=g.kind;
  }
  body.dataset.sessions=select.value;
 }
 select.onchange=draw;
 box.ontoggle=()=>{if(box.open&&!body.childElementCount)draw();};
}

function renderStructureCoverage(area,structure){
 if(!structure.pairCoverage.length&&!structure.sequenceCoverage&&!structure.failureCoverage.length)return;
 const details=append(area,'details','');append(details,'summary','이동평균선 조건별 계산 가능 관측');
 if(structure.pairCoverage.length){
  append(details,'p','각 조합의 두 이동평균선을 연속 두 관측점에서 계산할 수 있을 때만 포함합니다. 교차 0건과 자료 부족을 구분합니다. 방향 필터와 관계없는 전체 탐색기간 통계입니다.');
  const scroll=append(details,'div','');scroll.style.cssText='overflow:auto;max-width:100%';
  const table=append(scroll,'table',''),head=append(table,'thead',''),row=append(head,'tr','');for(const name of ['단기/장기','가능 관측','상향','하향'])append(row,'th',name);
  const body=append(table,'tbody','');for(const hit of structure.pairCoverage){tr(body,[hit.short+'/'+hit.long,hit.eligible||'자료 부족',hit.eligible?hit.up:'—',hit.eligible?hit.down:'—']);body.lastElementChild.dataset.maPair=hit.short+'/'+hit.long;body.lastElementChild.dataset.eligible=String(hit.eligible);}
 }
 if(structure.failureCoverage.length){
  append(details,'p','돌파 실패 관측: 탐색기간 내 최초 돌파를 기준으로 이후 '+structure.settings.failureSessions+'관측점 동안 반대편 진입 여부를 검토합니다. 같은 방향 재돌파로 대체된 후보 및 결측/종료로 미확인된 후보는 분모 제외. 사건일 기준 목록 건수와 다를 수 있으며 관측 비율은 예측 확률이 아닙니다.');
  const scroll=append(details,'div','');scroll.style.cssText='overflow:auto;max-width:100%';
  const table=append(scroll,'table',''),head=append(table,'thead',''),row=append(head,'tr','');for(const name of ['기간/최초 방향','돌파','실패','반대편 미진입','미확인','대체','확인 분모','실패 관측 비율'])append(row,'th',name);
  const body=append(table,'tbody','');for(const x of structure.failureCoverage){const n=x.failed+x.completedWithoutOpposite;tr(body,[x.period+'일 '+directionLabel(x.direction),x.attempts,x.failed,x.completedWithoutOpposite,x.incomplete,x.superseded,n,n?fmt(100*x.failed/n)+'%':'미확인']);const r=body.lastElementChild;r.dataset.failureCohort=x.period+'/'+x.direction;r.dataset.attempts=String(x.attempts);r.dataset.resolved=String(n);}
 }
 const v=structure.sequenceCoverage;if(v){const p=append(details,'p','연속 돌파: 2개 이상 이평 계산 가능 '+v.atLeastTwoReady+'관측점 · 전체 선택 이평 계산 가능 '+v.allSelectedReady+'관측점 · 2개 미만 '+v.insufficient+'관측점 · 상향 '+v.up+' / 하향 '+v.down+' 후보. 각 구간 첫 관측점 제외, 같은 날 복수 돌파 포함, 중복·독립성과 예측 성과 미검증.');p.dataset.sequenceCoverage=String(v.atLeastTwoReady);}
}
function renderCompoundIntersection(area,rows,compound,chosen,to,direction){
 const panel=append(area,'details','');
 panel.dataset.compoundIntersection=compound.ticker;
 append(panel,'summary',indexLabel(compound.ticker)+' · 선택한 조건을 모두 충족한 사례');
 const required=[...chosen];
 if(required.length<2){append(panel,'p','복합 연구 조건을 두 가지 이상 선택하세요.');return;}
 const names=new Map([...$('edCompoundControls').querySelectorAll('input')].map(x=>[x.value,x.closest('label').textContent.trim()]));
 append(panel,'p','위에서 선택한 '+required.length+'개 조건을 같은 방향으로 모두 충족해야 합니다. 기존 시간 묶음마다 각 조건의 첫 확인일을 사용합니다. 월봉은 다음 달 관측으로 확인한 날을 사용합니다.');
 const select=append(append(panel,'label','다른 조건보다 먼저 나타날 조건 '),'select','');
 append(select,'option','순서 무관').value='';
 for(const k of required)append(select,'option',names.get(k)).value=k;
 const horizon=append(append(panel,'label','전체 충족 후 관측 '),'select','');
 for(const n of FOLLOW_WINDOWS)append(horizon,'option',n+'일').value=n;
 horizon.value='20';
 const status=append(panel,'p','');status.setAttribute('role','status');
 const wrap=append(panel,'div','');wrap.style.cssText='overflow:auto;max-width:100%;max-height:28rem';
 const table=append(wrap,'table',''),head=append(append(table,'thead',''),'tr',''),body=append(table,'tbody','');
 for(const title of ['방향',...required.map(k=>names.get(k)),'전체 충족일','후속 종료일','수익률 %','최대 낙폭 %'])append(head,'th',title);
 function draw(){
  body.replaceChildren();
  const result=reviewCompoundIntersection(rows,compound,{required,prior:select.value||null,to,direction});
  let missing=0;
  for(const c of result.cases){
   const f=c.follow.find(x=>x.sessions===Number(horizon.value));
   if(f.status!=='observed')missing++;
   tr(body,[directionLabel(c.direction),...required.map(k=>c.first[k]),c.confirmed,f.date??'관측 부족',fmt(f.returnPct),fmt(f.maxDrawdownPct)]);
  }
  status.textContent='전체 충족 '+result.cases.length+'건 · 후속 관측 부족 '+missing+'건 · 조건 미충족 '+result.incomplete+'건 · 선행 순서 불일치 '+result.wrongOrder+'건';
 }
 select.onchange=horizon.onchange=draw;
 panel.ontoggle=()=>{if(panel.open)draw();};
 append(panel,'p','순서를 지정하면 같은 날 시작한 조건은 선행으로 보지 않습니다. 일반 후보 목록과 별도로 전체 충족일 종가부터 계산합니다. 원인과 예측력은 미확정입니다.');
}

function renderMADirectionReview(area,rows,ma,opts){
 const panel=append(area,'details','');
 panel.dataset.maFollowup=opts.ticker;
 append(panel,'summary',indexLabel(opts.ticker)+' · 돌파 후 실제 흐름과 직전 5일 방향 비교');
 append(panel,'p','돌파일을 첫날로 셉니다. 유지 확인일 종가부터 이후 변화를 계산하며 확인 전의 상승과 하락은 성과에 넣지 않습니다.');
 const select=(title,values,initial)=>{
  const label=append(panel,'label',title),el=append(label,'select','');
  for(const n of values)append(el,'option',n+'일').value=String(n);
  el.value=String(initial);return el;
 };
 const confirm=select('유지 확인 ',[1,3,5],1),after=select('확인 후 관측 ',FOLLOW_WINDOWS,20);
 append(panel,'p','같은 날의 돌파 방향과 직전 5관측일 종가 변화 방향을 각각 실제 결과와 비교합니다. 보합은 보합만 일치합니다. 차이는 돌파 방향 일치율에서 직전 방향 일치율을 뺀 값입니다.');
 const wrap=append(panel,'div','');wrap.style.cssText='overflow:auto;max-width:100%';
 const table=append(wrap,'table',''),head=append(append(table,'thead',''),'tr',''),body=append(table,'tbody','');
 for(const name of ['이평','후보','확인 대기','유지 실패','관측 부족','중복 제외','비교 수','상승/보합/하락','수익률 중앙값 %','최대 낙폭 중앙값 %','돌파 일치','직전 일치','차이 %p'])append(head,'th',name);
 const draw=()=>{
  body.replaceChildren();
  const settings={...opts,confirmation:Number(confirm.value),horizon:Number(after.value)};
  for(const g of reviewMAFollowup(rows,ma.events,settings)){
   tr(body,[g.period+'일',g.candidates,g.unconfirmed,g.failed,g.missing,g.overlap,g.observed,
    g.observed?[g.up,g.flat,g.down].join('/'):'—',fmt(g.returnPct),fmt(g.drawdownPct),
    g.observed?g.both+g.maOnly:'—',g.observed?g.both+g.priceOnly:'—',fmt(g.differencePP)]);
   body.lastElementChild.dataset.maReviewPeriod=g.period;
  }
 };
 confirm.onchange=after.onchange=draw;
 panel.ontoggle=()=>{if(panel.open&&!body.childElementCount)draw();};
 append(panel,'p','같은 이평 기간 안에서 후속 수익률 구간이 겹치면 먼저 확인된 사례만 셉니다. 기간 간 중복이 가능하며 표본이 작으면 해석에 주의하세요. 예측력과 인과관계는 미확정입니다.');
}

function renderMAConfirmation(area,ma,{from,to,periods,direction}){
 const details=append(area,'details','');append(details,'summary','일봉 이동평균선 돌파 강도·유지 관측');
 append(details,'p','최초 돌파일의 절대 이격률 중앙값과 1·3·5·10·20·60관측점 유지 통계 (최초 포함). 각 기간 전체 관측이 있는 후보만 유지/실패로 판정합니다. 결측/종료로 전체 관측이 없으면 미확인입니다. 사건 탐색기간 및 방향 조건 기준이며 최적 강도·확률·경보 검증이 아닙니다. 계산 가능 관측은 방향에 관계없이 연속 두 관측점의 이평 계산이 가능한 수이며, 자료 부족과 교차 0건을 구분합니다. 연속 유지 종료는 최초 동일/반대편 관측으로 확인하며, 결측·입력 종료 시에는 유지한 최소 관측점만 알려 줍니다. 종료 확인 사례의 중앙값은 전체 지속기간 추정치가 아닙니다.');
 const scroll=append(details,'div','');scroll.style.cssText='overflow:auto;max-width:100%';const table=append(scroll,'table',''),head=append(table,'thead',''),header=append(head,'tr','');for(const name of ['기간/방향','후보 수','절대 이격률 중앙값',...MA_CONFIRMATION_WINDOWS.map(n=>n+'점 유지/실패/미확인'),'계산 가능 관측','유지 종료 확인/미확인/자료 없음','종료 확인 중앙값 (관측점)','미확인 최장 하한 (관측점)'])append(header,'th',name);
 const body=append(table,'tbody','');for(const g of summarizeMAConfirmation(ma.events,{from,to,periods,direction,confirmationWindows:MA_CONFIRMATION_WINDOWS})){tr(body,[g.period+'일 '+directionLabel(g.direction),g.candidates,g.medianAbsoluteGapPct===null?'미확인':fmt(g.medianAbsoluteGapPct)+'%',...g.windows.map(w=>[w.confirmed,w.failed,w.notObserved].join('/')),ma.eligibleByPeriod[g.period]||'자료 부족',[g.durationEnded,g.durationCensored,g.durationUnknown].join('/'),g.medianEndedDuration??'—',g.longestCensoredLowerBound===null?'—':g.longestCensoredLowerBound+' 이상']);body.lastElementChild.dataset.durationEnded=String(g.durationEnded);body.lastElementChild.dataset.durationCensored=String(g.durationCensored);body.lastElementChild.dataset.medianEndedDuration=g.medianEndedDuration===null?'':String(g.medianEndedDuration);body.lastElementChild.dataset.maConfirmGroup=g.period+'/'+g.direction;body.lastElementChild.dataset.candidates=String(g.candidates);body.lastElementChild.dataset.eligible=String(ma.eligibleByPeriod[g.period]);}
}
function render(){
 syncCustomRange();syncIndividualThresholds();clear();if(!data)return;
 try{
 const list=$('edIndex').value==='both'?['NDX','SPX']:[$('edIndex').value],scope=$('edScopeMonths').value==='custom'?'custom':Number($('edScopeMonths').value),chartMonths=$('edChartMonths').value==='all'?'all':Number($('edChartMonths').value),listMonths=$('edListMonths').value,shortList=['day','week'].includes(listMonths),listLabel=listMonths==='day'?'최근 관측 거래일':listMonths==='week'?'최근 1주 (7일)':listMonths+'개월',kind=$('edKind').value,dir=$('edDirection').value;
 const compoundSelected=kind==='compound',structureSelected=kind==='structure'||MA_STRUCTURE_KINDS.includes(kind),peakSelected=kind==='peak-rebound';const controls=$('edCompoundControls');controls.hidden=!compoundSelected;for(const el of controls.querySelectorAll('input,select,button'))el.disabled=!compoundSelected;const chosen=new Set([...controls.querySelectorAll('input:checked')].map(el=>el.value)),chosenStructure=MA_STRUCTURE_KINDS.filter(k=>chosen.has(k));const compoundWindow=Number($('edCompoundWindow').value),structureActive=structureSelected||compoundSelected&&chosenStructure.length>0,sequenceActive=kind==='structure'||kind==='ma-sequence'||compoundSelected&&chosen.has('ma-sequence');const failureActive=kind==='structure'||kind==='ma-failure'||compoundSelected&&chosen.has('ma-failure');syncStructureControls(structureActive,sequenceActive,failureActive);$('edMA').disabled=structureSelected||peakSelected||compoundSelected;
 const selection=structureActive?resolveMAStructureSelection($('edStructureProfile').value,[...$('edStructurePeriods').querySelectorAll('input:checked')].map(el=>Number(el.value))):null;const sequenceSessions=sequenceActive?Number($('edSequenceWindow').value):5;if(!Number.isInteger(sequenceSessions)||sequenceSessions<1||sequenceSessions>60)throw Error('연속 돌파 관측점은 1~60의 정수여야 합니다.');const failureSessions=failureActive?Number($('edFailureWindow').value):5;if(!Number.isInteger(failureSessions)||failureSessions<1||failureSessions>60)throw Error('돌파 실패 관측점은 1~60의 정수여야 합니다.');
 const custom=scope==='custom',requestedFrom=$('edCustomFrom').value,requestedTo=$('edCustomTo').value;if(custom)resolveEventResearchRange(requestedFrom,requestedTo,requestedFrom,requestedTo);
 const moveInputs=[],reversalInputs={};let all=[],preview=[],bounds=[],contexts=[],statuses=[],summaries=[],compoundResults={};const chartRoot=$('edChart');const legend=append(chartRoot,'p','이벤트 유형: ');legend.id='edMarkerLegend';for(const [family,style] of Object.entries(EVENT_MARKER_STYLES)){const item=append(legend,'span',style.symbol+' '+style.label+'　');item.dataset.markerFamily=family;item.style.color=style.color;}
 for(const ticker of list){
  const s=data.series[ticker];if(s?.status!=='ok'){historicalMissing.push(ticker);statuses.push(indexLabel(ticker)+' 자료 미확보');continue;}
  const rows=joined(s);
  const windows=$('edWindow').value==='all'?[1,3,5,10,20]:[Number($('edWindow').value)],thresholdProfile=$('edThreshold').value==='initial-index-window'?'initial-index-window':null,thresholds=thresholdProfile?[3,5]:resolveEventThresholds(ticker,$('edThreshold').value,{NDX:$('edThresholdNDX').value,SPX:$('edThresholdSPX').value}),periods=selection?selection.periods:compoundSelected?[20,50,120,200]:peakSelected?[5,20,60,120]:$('edMA').value==='core'?[20,60,120,240]:$('edMA').value==='all'?[...EVENT_MAS]:[Number($('edMA').value)];
  const conditions={ticker,kind,dir,windows,thresholds,thresholdProfile,periods,pairs:selection?.pairs,chosen:[...chosen],sequenceSessions,failureSessions,compoundWindow};
  historicalSearchContexts.push({s,rows,conditions});
  const range=custom?resolveEventResearchRange(requestedFrom,requestedTo,s.first,s.last):{from:from(s.last,scope),to:s.last,asOf:s.last,clipped:false};if(!range){statuses.push(indexLabel(ticker)+' 지정기간 내 확보자료 없음 · 입력 '+s.first+' ~ '+s.last);continue;}
  const to=range.to,start=range.from,asOf=range.asOf,chartFrom=chartMonths==='all'?[s.first,'2000-01-01'].sort().at(-1):from(to,chartMonths),shortRange=shortList?recentEventListRange(rows,{from:start,to,period:listMonths}):null,listFrom=shortList?shortRange?.from??null:from(to,Number(listMonths)),listTo=shortList?shortRange?.to??null:to;
  const coverage=describeEventResearchCoverage(rows,{from:start,to}),coverageLine=append($('edFocusCoverage'),'p',indexLabel(ticker)+' 연구 '+start+' ~ '+to+' · 실제 입력 수치 관측 '+(coverage.firstObservation?coverage.firstObservation+' ~ '+coverage.lastObservation+' · '+coverage.observations+'개':'없음')+' · 결측/분리 경계 표시 '+coverage.missingOrBoundaryMarkers+'개 (실제 휴장·누락 거래일 수 아님)'+(coverage.fromBeforeFirst?' · 지정 시작일 이후 첫 관측':'')+(coverage.toAfterLast?' · 지정 종료일 이전 마지막 관측':'')+' · 달력 및 실제 최신 여부 미검증');
  coverageLine.dataset.focusIndex=ticker;coverageLine.dataset.focusFrom=start;coverageLine.dataset.focusTo=to;coverageLine.dataset.focusFirst=coverage.firstObservation??'';coverageLine.dataset.focusLast=coverage.lastObservation??'';coverageLine.dataset.focusCount=String(coverage.observations);
  const {move,ma,monthly,structure,peak,compound,items}=eventCandidateSet(rows,{...conditions,from:start,to,asOf});
  if(move){
   if(!compoundSelected)moveInputs.push({ticker,move,windows,thresholds,thresholdProfile,direction:dir});
   renderWindowCoverage($('edFocusCoverage'),ticker,move);
   renderSessionMoves($('edFocusCoverage'),ticker,discoverSessionMoves(rows,{ticker,from:start,to,asOf,windows,thresholds,thresholdProfile,direction:dir}));
  }
  if(move)renderPriorDeclines($("edFocusCoverage"),rows,{ticker,from:start,to});
  if(compound){compoundResults[ticker]=compound;moveInputs.push({ticker,move,windows,thresholds,thresholdProfile,direction:dir,compound});}
  reportFactories.set(ticker,prepareReportFactory(ticker,s,items));oppositePools.set(ticker,items);
  // A continuing multi-observation candidate belongs to the list if its last observation reaches the cutoff.
  const listItems=items.filter(e=>listFrom&&listTo&&(e.lastDate??e.date)>=listFrom&&(e.lastDate??e.date)<=listTo);all.push(...listItems);
  mountFollowupBoard($("edFocusCoverage"),listItems.slice().sort((a,b)=>b.date.localeCompare(a.date)),rows,{ticker,through:asOf,scopeEnd:to},{indexLabel,typeLabel,show,fmt});
  if(scope===36&&!custom){const checkpointRows=rows.filter(r=>r.date>='2000-01-01');if(checkpointRows.at(-1)?.date===to&&Number.isFinite(checkpointRows.at(-1).close)){const profile=JSON.stringify({engine:'event-checkpoint-1',ticker,kind,dir,windows,thresholds,...(thresholdProfile?{thresholdProfile}:{}),periods,selection:selection?.pairs??null,compoundWindow:compoundSelected?compoundWindow:null,chosen:compoundSelected?[...chosen].sort():[],sequenceSessions:sequenceActive?sequenceSessions:null,failureSessions:failureActive?failureSessions:null,source:String(s.source??s.source_symbol??data.source??''),basis:String(s.priceBasis??''),manual:!!data.manual});contexts.push({ticker,through:to,profile,rows:checkpointRows,candidates:items});}}
  const previewFrom=[start,from(to,1)].sort().at(-1);bounds.push({ticker,from:previewFrom,to});preview.push(...items.filter(e=>(e.lastDate??e.date)>=previewFrom&&(e.lastDate??e.date)<=to));
  statuses.push(indexLabel(ticker)+' 입력 관측 '+s.first+' ~ '+s.last+(data.manual?' · 선언 출처 '+s.source:'')+' · 탐색 '+start+' ~ '+to+(range.clipped?' (확보 범위로 제한)':'')+' (관측 기준일 '+asOf+' · 실제/가상 및 원자료 독립 검증 전)');
  if(compound)summaries.push(indexLabel(ticker)+' · 복합 후보 '+items.length+'건 / 전체 시간 묶음 '+compound.clusters.length+'건 · '+compound.coverage.uniqueMembers+'개 조건 관측 (중복 조건과 사건 수 구분) · 월봉 확인 대기 '+compound.coverage.pending+'건'+(compound.coverage.excluded?' · 기간 전 제외 '+compound.coverage.excluded+'건':'')+(compound.coverage.duplicateInputs?' · 중복 입력 제외 '+compound.coverage.duplicateInputs+'건':''));else summaries.push(indexLabel(ticker)+' 변동 기준 충족 '+(move?.hits.length??'미선택')+'건 / 시간구간 묶음 '+(move?.events.length??'미선택')+'건 · 일봉 교차 '+(ma?ma.events.filter(e=>e.date>=start&&(dir==='both'||e.direction===dir)).length:'미선택')+'건 · 월봉 교차 '+(monthly?monthly.events.filter(e=>dir==='both'||e.direction===dir).length:'미선택')+'건'+(structure?' · 이평 구조 후보 '+items.length+'건 (복수 조건 중복 포함) · 관측 조합 '+Object.values(structure.coverage).reduce((a,b)=>a+b,0)+'건':'')+(peak?' · 고점·반등 관측 후보 '+items.length+'건 · 관측 가능 '+peak.coverage.eligible+'일 · 에피소드 '+peak.episodes.length+'개 (중복/의존성 및 실증 검증 전)':''));
  const area=document.createElement('section');const chartTitle=append(area,'h3',indexLabel(ticker)+' · '+(chartMonths==='all'?'전체 확보기간 조회':'초기 '+chartMonths+'개월 조회'));if(peakSelected)renderRecoveryCases(area,peak,rows);if(move){if(!compoundSelected){
   const review=reviewMoveReversals(rows,move,{ticker,asOf});
   reversalInputs[ticker]={review,rows};renderReversals(area,review,ticker,dir);
   renderRecentHistory(area,rows,ticker,to);
  }const profile=append(area,'p',indexLabel(ticker)+' 탐색 기준 '+(thresholdProfile?windows.map(n=>n+' 관측일 ±'+initialIndexWindowThreshold(ticker,n)+'%').join(' / ')+' · 초기 제안값':thresholds.map(n=>'±'+n+'%').join(' / '))+' · 충족 '+move.hits.length+'건 · 연구용 선택 기준, 최적화·예측 검증 전');profile.dataset.eventThresholdProfile=ticker;profile.dataset.thresholdMode=thresholdProfile??$('edThreshold').value;profile.dataset.hitCount=String(move.hits.length);if(thresholdProfile)renderThresholdStudy(area,rows,{ticker,from:start,to,windows});const counts=describeMoveCounts(move),context=append(area,'p','선택 조건 집계: 충족 '+counts.conditionHits+'건 · 고유 변동구간 '+counts.uniqueIntervals+'개 · 고유 관측일 '+counts.uniqueDates+'일 · 시간 통합 후보 '+counts.temporalClusters+'건 (상승 '+counts.upClusters+' / 하락 '+counts.downClusters+') · 실제 독립 사건 수 미확인');context.dataset.moveCountContext=ticker;for(const k of ['conditionHits','uniqueIntervals','uniqueDates','temporalClusters','upClusters','downClusters'])context.dataset[k]=String(counts[k]);context.dataset.independentEvents='unknown';
   if(scope===36){const dates=rows.filter(r=>Number.isFinite(r.close)&&r.date<=asOf).map(r=>r.date),previousThrough=dates.at(-2);const btn=append(area,'button','직전 관측일 대비 신규 후보 확인');btn.type='button';btn.disabled=!previousThrough||dates.at(-1)!==asOf;btn.dataset.rollingReplayButton=ticker;const result=append(area,'p','동일 입력자료의 두 기준일을 비교합니다. 실제 이전 저장본이나 자동 등록은 아닙니다.');result.dataset.rollingReplay=ticker;result.setAttribute('role','status');btn.onclick=()=>{
     try{
      const v=replayRollingMoveUpdate(rows,{ticker,previousThrough,through:asOf,windows,thresholds,thresholdProfile,direction:dir}),ids=new Set(v.newOnlyCandidates);
      // Individual move IDs include ticker, direction and first observation. Compound clusters do not have one-to-one identity.
      const matches=new Set(compoundSelected?[]:listItems.filter(e=>e.kind==='move'&&e.ticker===ticker&&ids.has(e.id)));
      if(!compoundSelected)replayNewByTicker.set(ticker,matches);
      result.textContent='이전 '+v.previousFrom+' ~ '+v.previousThrough+' / 현재 '+v.currentFrom+' ~ '+v.through+' · 신규 조건 '+v.newHitCount+'건 · 기간 이탈 조건 '+v.expiredHitCount+'건 · 신규만 포함한 후보 '+v.newOnlyCandidates.length+'건 · 기존 조건을 포함한 후보 '+v.continuedCandidates.length+'건 · 이전에만 있던 후보 '+v.priorOnlyCandidates.length+'건 · '+(compoundSelected?'복합 후보와 일대일 연결하지 않음':'현재 목록 일치 '+matches.size+'개 우선 표시 (목록 밖 추가 없음)')+' · 동일 입력자료 재계산, 실제 이전 저장본 미검증 · 기존 기록 삭제·자동 등록 없음';
      result.dataset.newHits=String(v.newHitCount);result.dataset.priorOnly=String(v.priorOnlyCandidates.length);result.dataset.listMatches=String(matches.size);renderList();
     }catch(e){replayNewByTicker.delete(ticker);delete result.dataset.newHits;delete result.dataset.priorOnly;delete result.dataset.listMatches;result.textContent='비교 보류: '+e.message;renderList();}
    };}
  }if(compound)renderCompoundIntersection(area,rows,compound,chosen,to,dir);if(structure)renderStructureCoverage(area,structure);if(structureSelected)renderMAOutcomes(area,structure,ticker);if(ma&&!compoundSelected){const opts={ticker,from:start,to,periods,direction:dir};renderMAConfirmation(area,ma,opts);renderMADirectionReview(area,rows,ma,opts);}const root=document.createElement('div');area.append(root);chartRoot.append(area);
  // Display-only full available date series, computed once per research condition. Preserve gap separators.
  const priceRows=displayEventMovingAverages(rows,periods);
  const byDay=new Map();for(const e of items)for(const d of e.kind==='compound'?e.signalDates:[e.date]){if(!byDay.has(d))byDay.set(d,[]);byDay.get(d).push(e);}
  const displaySummary=append(area,'p','');displaySummary.dataset.eventDisplayScope=ticker;displaySummary.setAttribute('aria-live','polite');displaySummary.dataset.eventListFrom=listFrom??'';displaySummary.dataset.eventListTo=listTo??'';
  let requestedChartFrom=chartFrom;displaySummary.dataset.requestedChartFrom=requestedChartFrom;displaySummary.dataset.requestedChartTo=to;
  const linked=append(area,'details','');linked.dataset.graphLinkedTicker=ticker;const linkedTitle=append(linked,'summary','현재 그래프 내 사건·연구기록');const linkedTypes=append(linked,'p','');linkedTypes.dataset.graphLinkedTypes=ticker;const linkedRows=append(linked,'div','');linkedRows.dataset.graphLinkedRows=ticker;const linkedNav=append(linked,'div','');linkedNav.className='buttons';const linkedPrev=append(linkedNav,'button','이전 20건'),linkedNext=append(linkedNav,'button','다음 20건'),linkedStatus=append(linkedNav,'span','');for(const b of [linkedPrev,linkedNext])b.type='button';
  const controls=document.createElement('div');linkedRows.before(controls);
  const selectFilter=(title,key)=>{
   const input=append(append(controls,'label',title+' '),'select','');
   input.dataset.graphFilter=key;
   input.style.cssText='min-height:44px;max-width:100%';
   return input;
  };
  const kindFilter=selectFilter('사건 유형','kind');
  const notesFilter=selectFilter('연구노트 상태','notes');
  for(const [key,text] of [['all','전체'],['active','진행 기록 있음'],['completed','완료 기록 있음'],['none','진행·완료 기록 없음']])
   notesFilter.add(new Option(text,key));
  append(controls,'p','이 목록만 좁힙니다. 한 사건에 진행 기록과 완료 기록이 함께 있을 수 있습니다.');
  let shownRows=[],visibleEvents=[],linkedEvents=[],linkedOffset=0;
  const noteByEvent=new Map();
  function filterLinked(){
   linkedOffset=0;
   linkedEvents=visibleEvents.filter(e=>{
    if(kindFilter.value&&typeLabel(e)!==kindFilter.value)return false;
    const note=noteByEvent.get(e),key=notesFilter.value;
    if(key==='all')return true;
    if(!note)return false;
    return key==='none'?!note.active&&!note.completed:note[key]>0;
   });
   linkedTitle.textContent='현재 그래프 내 사건·연구기록 ('+(linkedEvents.length===visibleEvents.length?linkedEvents.length:linkedEvents.length+' / '+visibleEvents.length)+'건)';
   renderLinkedList();
  }
  kindFilter.onchange=notesFilter.onchange=filterLinked;
  function renderLinkedList(){
   linkedRows.replaceChildren();linkedPrev.disabled=linkedOffset===0;linkedNext.disabled=linkedOffset+20>=linkedEvents.length;linkedStatus.textContent=linkedEvents.length?(linkedOffset+1)+'~'+Math.min(linkedOffset+20,linkedEvents.length)+' / '+linkedEvents.length+'건':'표시 후보 없음';
   if(!linked.open)return;const connected=notebookEventResearchState(null).connected;
   for(const e of linkedEvents.slice(linkedOffset,linkedOffset+20)){
    const row=append(linkedRows,'div','');row.dataset.graphLinkedEvent=e.id;row.dataset.eventDate=e.date;row.dataset.eventKind=e.kind;
    const button=append(row,'button',e.date+' · '+typeLabel(e)+' · '+directionLabel(e.direction)+' · '+valueLabel(e));button.type='button';button.onclick=()=>show(e);button.style.cssText='min-height:44px;text-align:left;white-space:normal';
    const records=notebookEventSummaries(e);append(row,'p',connected?(records.length?'연결 연구노트 '+records.length+'건 (로컬 선언)':'연결 연구노트 없음'):'연구노트 미연결/미확인');
    for(const record of records){const note=append(row,'p',record.title+' · '+record.status+' · v'+record.version+' · 근거 '+record.evidenceCount+'건');note.dataset.graphLinkedRecord=record.id;}
   }
  }
  linked.ontoggle=renderLinkedList;linkedPrev.onclick=()=>{linkedOffset=Math.max(0,linkedOffset-20);renderLinkedList();};linkedNext.onclick=()=>{if(linkedOffset+20<linkedEvents.length){linkedOffset+=20;renderLinkedList();}};
  function refreshDisplaySummary(){
   const events=new Set();for(const r of shownRows)for(const e of byDay.get(r.date)??[])events.add(e);
   const inList=listItems.filter(e=>events.has(e)).length,actual=shownRows.filter(r=>Number.isFinite(r.close)),connected=notebookEventResearchState(null).connected;
   noteByEvent.clear();
   notesFilter.disabled=!connected;
   if(!connected)notesFilter.value='all';
   let active=0,completed=0;if(connected)for(const e of events){const state=notebookEventResearchState(e);noteByEvent.set(e,state);active+=state.active;completed+=state.completed;}
   const actualFrom=actual[0]?.date??'',actualTo=actual.at(-1)?.date??'',outsideResearch=actual.filter(r=>r.date<start||r.date>to).length;
   visibleEvents=[...events].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
   const types=new Map();
   for(const e of visibleEvents){const label=typeLabel(e);types.set(label,(types.get(label)??0)+1);}
   const previous=kindFilter.value;
   kindFilter.replaceChildren(new Option('전체 유형',''));
   for(const [label,n] of types)kindFilter.add(new Option(label+' '+n+'건',label));
   if(types.has(previous))kindFilter.value=previous;
   linkedTypes.textContent=types.size?[...types].map(([label,n])=>label+' '+n+'건').join(' · ')+' · 후보별 1회 집계':'표시 기간 내 이벤트 후보 없음';
   linkedTypes.dataset.candidateCount=String(visibleEvents.length);
   linkedTypes.dataset.typeCounts=JSON.stringify([...types]);
   filterLinked();
   Object.assign(displaySummary.dataset,{chartFrom:shownRows[0]?.date??'',chartTo:shownRows.at(-1)?.date??'',chartActualFrom:actualFrom,chartActualTo:actualTo,chartObservationCount:String(actual.length),chartCandidateCount:String(events.size),chartResearchFrom:start,chartResearchTo:to,chartOutsideResearchCount:String(outsideResearch),chartListOverlap:String(inList),chartNotebookConnected:String(connected),chartActiveRecords:connected?String(active):'',chartCompletedRecords:connected?String(completed):''});
   displaySummary.textContent='집중연구 후보 '+items.length+'건 · 목록 기간 후보 '+listItems.length+'건 ('+(listFrom?listFrom+' ~ '+listTo:'기간 내 유효 관측 없음')+') · 구간 후보는 마지막 관측일 기준 포함'+(shortList?' · 거래일 달력 미검증':'')+' · 기본/선택 그래프 요청 '+requestedChartFrom+' ~ '+to+' · 현재 그래프 '+(shownRows.length?shownRows[0].date+' ~ '+shownRows.at(-1).date:'표시자료 없음')+' 후보 '+events.size+'건 (목록에도 포함 '+inList+'건) · 실제 입력 관측 '+actual.length+'건'+(actual.length?' ('+actualFrom+' ~ '+actualTo+')':'')+' · 연결 연구기록 '+(connected?'진행 '+active+' / 완료 '+completed+'건 (로컬 선언)':'미연결/미확인')+' · 사건 탐색 '+start+' ~ '+to+(outsideResearch?' · 탐색범위 밖 제공 관측 '+outsideResearch+'개는 종가만 표시 (이벤트 미탐색, 사건 없음 의미 아님)':'')+' · 표시 범위만 변경, 연구기록 및 전체 통계 유지';
  }
  chartSummaryRefreshers.push(refreshDisplaySummary);
  let monthlyRoot=null;if(monthly){append(area,'h3',indexLabel(ticker)+' · 월봉 5개월 이동평균선');monthlyRoot=document.createElement('div');monthlyRoot.dataset.monthlyDisplayTicker=ticker;area.append(monthlyRoot);}
  function refreshMonthly(){if(!monthlyRoot)return;if(!shownRows.length){monthlyRoot.textContent='현재 그래프 기간의 월봉 관측 없음';return;}const a=shownRows[0].date,z=shownRows.at(-1).date;
   const monthlySlice=monthly.series.filter(r=>r.date>=a&&r.date<=z);
   drawTrackerChart(monthlyRoot,monthlySlice,[{key:'close',label:'월말 관측 종가'},{key:'ma',label:'5개월선'}],{onPlot:statementTracker(monthlySlice,{ticker}),researchDates:true,title:'완료 관측 월봉 · 달력 독립 검증 전',markers:monthly.events.filter(e=>e.date>=a&&e.date<=z&&(dir==='both'||e.direction===dir)).map(e=>({...eventMarkerStyle([e]),date:e.date,label:e.direction==='up'?'상향 교차':'하향 교차'})),onMarkerSelect:m=>openMarkerPicker(m.date,monthly.events.filter(e=>e.date===m.date&&(dir==='both'||e.direction===dir)))});
  }
  const chartController=mountEventRange(root,priceRows,[{key:'close',label:'종가'},...periods.map(n=>({key:'ma'+n,label:n+'일선'}))],{researchDates:true,title:indexLabel(ticker)+' 장기 관측 종가',markers:[...byDay].map(([date,events])=>combineMarkerParts(date,markerParts(events,e=>typeLabel(e)))),groupDenseMarkers:true,onMarkerSelect:m=>{const dates=(m.groupedMarkers??[m]).map(x=>x.date),ids=new Set((m.groupedMarkers??[m]).flatMap(x=>x.eventKeys??[])),events=[...new Set(dates.flatMap(d=>byDay.get(d)??[]))].filter(e=>ids.has(e.key??e.id));openMarkerPicker(dates.length>1?dates[0]+' ~ '+dates.at(-1):m.date,events);}},{initialStart:chartFrom,initialEnd:to,onEmpty:()=>{shownRows=[];linkedOffset=0;refreshDisplaySummary();refreshMonthly();},renderChart:(surface,shown,series,options)=>{shownRows=shown;linkedOffset=0;refreshDisplaySummary();drawTrackerChart(surface,shown,series,{...options,onPlot:statementTracker(shown,{ticker})});refreshMonthly();}});
  if(chartController)chartPeriodControllers.push(value=>{requestedChartFrom=value==='all'?[s.first,'2000-01-01'].sort().at(-1):from(to,Number(value));displaySummary.dataset.requestedChartFrom=requestedChartFrom;chartTitle.textContent=indexLabel(ticker)+' · '+(value==='all'?'전체 확보기간 조회':'초기 '+value+'개월 조회');chartController.setInitialPeriod(requestedChartFrom,to);});
  if(monthly){
   if(monthly.pending.length){const p=monthly.pending.at(-1);append($('edMonthlyStatus'),'p',indexLabel(ticker)+' 마지막 월 '+p.date+' · 월말 미확인 (확정 교차 제외) · 잠정 5개월선 '+fmt(p.ma)+' · '+({above:'상회',below:'하회',equal:'동일'}[p.direction]??'자료 부족'));}
   const downMonths=monthly.intramonth.filter(x=>x.downDates.length>0),completed=downMonths.filter(x=>x.confirmationDate),recovered=completed.filter(x=>x.recoveredAtLast),pendingDown=downMonths.filter(x=>!x.confirmationDate);
   const review=append($('edMonthlyStatus'),'section','');review.dataset.monthlyIntramonth=ticker;
   append(review,'p',indexLabel(ticker)+' · 월중 잠정 하향 교차 관측 월 '+downMonths.length+' / 계산 가능 월 '+monthly.intramonth.length+' · 다음 달 관측 후 마지막 종가 회복 '+recovered.length+'개월 · 월말 미확인 '+pendingDown.length+'개월 · 월봉 하향 교차 후보 '+monthly.events.filter(x=>x.direction==='down').length+'건 (별도 집계)');
   append(review,'p','직전 4개 월 마지막 관측 종가와 해당 일 종가의 잠정 5개월선 비교. 월의 마지막 관측일 기준 연구기간 적용. 휴장일·월말 종가 완전성 미검증, 예측·경보 아님.');
   if(downMonths.length){const detail=append(review,'details','');append(detail,'summary','월중 하향 이탈 날짜 '+downMonths.length+'개월');for(const m of downMonths.slice().reverse()){
    const item=append(detail,'p',m.month+' · 하향 '+m.downDates.join(', ')+' · 상향 '+(m.upDates.join(', ')||'없음')+' · 마지막 '+m.date+' '+({above:'상회',below:'하회',equal:'동일'}[m.lastSide])+' · '+(m.confirmationDate?'다음 달 관측 '+m.confirmationDate+(m.recoveredAtLast?' · 마지막 종가 회복':''):'월말 미확인 (확정 제외)'));item.dataset.intramonthMonth=m.month;item.dataset.intramonthStatus=m.status;
   }}
   renderReentry($('edMonthlyStatus'),rows,{ticker,from:start,to,asOf});
  }
  for(const r of eventCountMatrix(rows,{ticker,through:s.last}))tr($('edCountRows'),[indexLabel(ticker),r.months/12+'년',r.window+'일 ±'+r.threshold+'%',r.observedWindows,r.up,r.down,r.clusters]);
 }
 mountMoveReview($('edFocusCoverage'),moveInputs,typeLabel);
 if(reversalInputs.NDX&&reversalInputs.SPX)renderIndexReversals($('edFocusCoverage'),reversalInputs);
 if(compoundSelected){if(compoundResults.NDX&&compoundResults.SPX){compoundLinks=linkCompoundIndices(compoundResults.NDX,compoundResults.SPX);const ids=new Set(all.map(e=>e.id));compoundLinks=compoundLinks.filter(l=>ids.has(l.ndxId)&&ids.has(l.spxId));}$('edCompoundStatus').textContent=chosen.size===0?'연구 유형을 선택하세요.':(list.length===2&&compoundResults.NDX&&compoundResults.SPX?'두 지수 동시 관측 연결 '+compoundLinks.length+'건 (목록 내 같은 날·방향, 원인 미검증). ':'')+'2개 이상 유형이 충족된 묶음만 복합 후보로 표시합니다. 최초 관측 이후 '+compoundWindow+' 관측일 이내의 후보를 묶으며, 반대 방향은 별도입니다. 식별자는 현재 조건용입니다.';}
 $('edStatus').textContent=statuses.join(' / ');$('edSummary').textContent=summaries.join(' / ')||'분석할 지수 자료 미확보';$('edScope').textContent='집중연구 '+(custom?requestedFrom+' ~ '+requestedTo+' (사건 날짜 제한; 변동폭·일봉·월봉 후속 확인은 입력 마지막 날짜까지, 이평 구조·고점·복합 연구는 지정 종료일까지; 목록·그래프 초기기간은 탐색 종료일 기준, 장기 건수표는 입력 마지막 날짜 기준)':scope+'개월')+' · 그래프 '+(chartMonths==='all'?'전체 확보기간':chartMonths+'개월')+' · 목록 '+listLabel+' · 기준 충족 건수는 시간구간 묶음과 다르며, 동일 원인 사건 수로 단정하지 않습니다.'+(structureActive?' 구조 연구: '+selection.periods.join('·')+'일선, '+selection.pairs.length+'개 단·장기 조합'+(sequenceActive?' · 연속 돌파 '+sequenceSessions+'관측점 (최초 포함)':'')+(failureActive?' · 돌파 실패 '+failureSessions+'관측점 (최초 이후)':'')+' · 기울기 5관측점 비교. 이격률은 기존 20·50·120·200일선 설정만 적용. 검증된 경보 기준 아님.':'')+(peakSelected?' 고점·반등 연구: '+PEAK_REBOUND_DEFAULTS.lookback+'관측일 고점, 조정 '+PEAK_REBOUND_DEFAULTS.correctionPct+'%, 근접 '+PEAK_REBOUND_DEFAULTS.nearPeakPct+'%, 회복 '+PEAK_REBOUND_DEFAULTS.reboundPct+'%, 반등 고점 대비 후퇴 '+PEAK_REBOUND_DEFAULTS.retreatPct+'%의 미검증 후보 설정. 가격만 이용하며 실제 경보 없음.':'');
 all.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));visible=all.filter(e=>e.date>=from(data.series[e.ticker].last,36));historical=all.filter(e=>e.date<from(data.series[e.ticker].last,36));overview=preview;overviewBounds=bounds;checkpointContexts=contexts;$('edHistoricalFullRun').disabled=!historicalSearchContexts.length;$('edHistoricalCoverage').textContent=historicalSearchContexts.length?'현재 조건의 역사 목록 · 전체 역사 범위 별도 조회 가능':'역사 연구자료 미확보';$('edCheckpointSave').disabled=$('edCheckpointFile').disabled=$('edCandidateRefsSave').disabled=$('edCandidateRefsFile').disabled=!contexts.length;$('edCandidateRefsStatus').textContent=contexts.length?'현재 탐색 조건의 후보 참조 파일을 저장할 수 있습니다.':'3년 집중연구 및 정확한 마지막 유효 관측일 필요';$('edCheckpointStatus').textContent=contexts.length?'현재 후보 체크포인트 저장 또는 이전 본인 파일 비교 가능 · 실제 최신 거래일 미검증':'3년 집중연구 및 정확한 마지막 유효 관측일 필요';renderList();
 }catch(e){clear();$('edStatus').textContent='탐색 중단: '+e.message;}
}
$('edCheckpointSave').onclick=async()=>{
 const epoch=checkpointEpoch,contexts=checkpointContexts;try{
  const packet=await createEventCheckpoint(contexts);if(epoch!==checkpointEpoch)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(packet,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='investlab-event-checkpoint.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('edCheckpointStatus').textContent='개인 기기 저장 요청 · '+packet.records.length+'개 지수 · 원시 종가 제외 · 서버 전송 없음';
 }catch(e){if(epoch===checkpointEpoch)$('edCheckpointStatus').textContent='저장 보류: '+e.message;}
};
$('edCandidateRefsSave').onclick=async()=>{
 const epoch=checkpointEpoch,contexts=checkpointContexts;try{
  const packet=await createCandidateReferences(contexts);if(epoch!==checkpointEpoch)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(packet)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='investlab-event-candidate-references.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('edCandidateRefsStatus').textContent='개인 기기 저장 요청 · '+packet.records.reduce((n,r)=>n+r.events.length,0)+'개 후보 · 원시 종가/개인 연구노트 제외 · 서버 전송 없음';
 }catch(e){if(epoch===checkpointEpoch)$('edCandidateRefsStatus').textContent='저장 보류: '+e.message;}
};
function clearCandidateReferenceImport(){
 ++candidateRefLoad;matchedCandidateRefs=[];$('edCandidateRefsFile').value='';$('edCandidateRefsFile').disabled=true;
 $('edCandidateRefsQuery').value='';$('edCandidateRefsQuery').disabled=true;$('edCandidateRefsMatches').replaceChildren();
 $('edCandidateRefsImportStatus').textContent='동일 조건·동일 입력·동일 후보 집합의 참조 파일을 선택하세요.';
}
function renderCandidateReferenceMatches(){
 const root=$('edCandidateRefsMatches');root.replaceChildren();if(!matchedCandidateRefs.length)return;
 const q=$('edCandidateRefsQuery').value.trim().toLowerCase(),hits=matchedCandidateRefs.filter(e=>[e.id,e.date,e.ticker,indexLabel(e.ticker),typeLabel(e),directionLabel(e.direction)].some(v=>String(v).toLowerCase().includes(q)));
 append(root,'p','일치 후보 '+hits.length+'건 · 최대 20건 표시'+(hits.length>20?' · 날짜/유형/식별자로 검색하세요.':''));
 for(const e of hits.slice(0,20)){const b=append(root,'button',e.date+' · '+indexLabel(e.ticker)+' · '+typeLabel(e)+' · '+directionLabel(e.direction)+' · 상세연구');b.type='button';b.style.cssText='min-height:44px;white-space:normal;text-align:left';b.dataset.candidateRefId=e.id;b.onclick=()=>{if(matchedCandidateRefs.includes(e))show(e);};}
}
$('edCandidateRefsQuery').oninput=renderCandidateReferenceMatches;
$('edCandidateRefsFile').onchange=async()=>{
 const epoch=++candidateRefLoad,contexts=checkpointContexts,file=$('edCandidateRefsFile').files[0];matchedCandidateRefs=[];$('edCandidateRefsQuery').disabled=true;$('edCandidateRefsQuery').value='';$('edCandidateRefsMatches').replaceChildren();
 const status=$('edCandidateRefsImportStatus');status.textContent='로컬 입력 및 후보 집합 비교 중…';
 try{
  if(!file||file.size>MAX_CANDIDATE_REFERENCES_BYTES)throw Error('5MB 이하 후보 참조 JSON 필요');
  const result=await compareCandidateReferences(JSON.parse(await file.text()),contexts);if(epoch!==candidateRefLoad||contexts!==checkpointContexts)return;
  const labels={'index-unavailable':'현재 지수 없음','cutoff-mismatch':'관측 종료일 불일치','profile-mismatch':'탐색 조건 불일치','prefix-mismatch':'입력 자료 지문 불일치','candidate-mismatch':'후보 집합 불일치','exact-local-match':'현재 로컬 후보 일치'};
  const accepted=new Set(result.records.filter(r=>r.status==='exact-local-match').map(r=>r.ticker));
  matchedCandidateRefs=contexts.filter(c=>accepted.has(c.ticker)).flatMap(c=>c.candidates).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
  status.textContent=result.records.map(r=>indexLabel(r.ticker)+' · '+labels[r.status]).join(' / ')+' · 일치 후보 '+matchedCandidateRefs.length+'건 · 출처·영구 사건번호 인증 아님';
  $('edCandidateRefsQuery').disabled=!matchedCandidateRefs.length;renderCandidateReferenceMatches();
 }catch(e){if(epoch===candidateRefLoad&&contexts===checkpointContexts)status.textContent='열기 보류: '+e.message;}
};
$('edCheckpointFile').onchange=async()=>{
 const epoch=++checkpointEpoch,contexts=checkpointContexts,file=$('edCheckpointFile').files[0];checkpointNew.clear();renderList();
 try{
  if(!file||file.size>5000000)throw Error('5MB 이하 본인 체크포인트 필요');
  const result=await compareEventCheckpoint(JSON.parse(await file.text()),contexts);if(epoch!==checkpointEpoch)return;
  const labels={'no-checkpoint':'해당 지수 이전 기록 없음','profile-mismatch':'조건 불일치','earlier-current':'현재 종료일이 이전보다 앞섬','prefix-mismatch':'이전 관측값·범위 불일치','checkpoint-date-unobserved':'저장 후보 사건일 관측값 미확보','candidate-date-conflict':'동일 후보 ID의 사건일 불일치','same-through':'종료일 동일','compared':'비교 가능'};
  for(const r of result.records){const ctx=contexts.find(x=>x.ticker===r.ticker),ids=new Set(r.newIds);checkpointNew.set(r.ticker,new Set(ctx.candidates.filter(e=>ids.has(e.id))));}
  $('edCheckpointStatus').textContent=result.records.map(r=>indexLabel(r.ticker)+' '+labels[r.status]+' · '+(r.previousThrough??'없음')+' → '+r.currentThrough+' · 저장본 대비 신규 '+r.newIds.length+'건 · 이전 기간 재구성 '+r.earlierUnrecordedCount+'건'+(r.dateConflictCount?' · 날짜 충돌 '+r.dateConflictCount+'건 ('+r.dateConflictExamples.map(e=>e.id+' '+e.previousDate+' → '+e.currentDate).join(', ')+') · 해당 지수 신규 판정 보류':'')+(r.unobservedStoredCount?' · 저장 사건일 미확보 '+r.unobservedStoredCount+'건 · 해당 지수 신규 판정 보류':'')).join(' / ')+' · 개인 저장본 선언, 출처·실제 당시 정보 미검증';
  renderList();
 }catch(e){if(epoch===checkpointEpoch)$('edCheckpointStatus').textContent='비교 보류: '+e.message;}
};
onNotebookSummaryChange(()=>{if(initialReportEvent)showInitialReport(initialReportEvent);if(data&&document.querySelector('[data-event-display-scope]')){for(const refresh of chartSummaryRefreshers)refresh();renderList();}});
$('edHistoricalFullRun').onclick=()=>{
 if(!data||!historicalSearchContexts.length)return;
 try{
  const next=[],lines=historicalMissing.map(t=>indexLabel(t)+' 자료 미확보'),details=new WeakMap(),byTicker={},contexts=[];
  for(const {s,rows,conditions} of historicalSearchContexts){
   const r=historicalEventCandidates(rows,{...conditions,through:s.last}),c=r.coverage,ticker=conditions.ticker;
   const factory=prepareReportFactory(ticker,s,r.items),context={factory,pool:r.items,links:[]};contexts.push(context);if(conditions.kind==='compound')byTicker[ticker]={ticker,clusters:r.items};
   r.items.forEach(e=>details.set(e,context));next.push(...r.items);
   lines.push(indexLabel(ticker)+' · 역사 요청 '+r.from+'~'+(r.to??'해당 없음')+' · 최근 기준 '+r.boundary+'부터 · 확보 '+(c?.firstObservation?c.firstObservation+'~'+c.lastObservation+' '+c.observations+'개':'없음')+(c?.fromBeforeFirst?' · 시작 구간 미확보':'')+' · 후보 '+r.items.length+'건 · 경계 이후 관측/확인 '+r.crossingCount+'건');
  }
  if(byTicker.NDX&&byTicker.SPX){const links=linkCompoundIndices(byTicker.NDX,byTicker.SPX);for(const c of contexts)c.links=links;}
  // Keep the current recent list, its page, chart, and study criteria unchanged.
  historical=next;historicalDetails=details;historicalOffset=0;
  $('edHistoricalCoverage').textContent='독립 역사 조회 · '+lines.join(' / ')+' · 관측 입력 기준, 실제 원인/달력 및 영구 저장 미검증';
  renderList({preserveFocusPage:true});$('edHistoricalFullRun').disabled=true;
 }catch(e){$('edHistoricalCoverage').textContent='독립 역사 조회 보류: '+e.message;}
};
$('edHistoricalPrev').onclick=()=>{historicalOffset=Math.max(0,historicalOffset-50);renderList();};$('edHistoricalNext').onclick=()=>{historicalOffset+=50;renderList();};$('edRun').onclick=render;for(const id of ['edCustomFrom','edCustomTo'])$(id).onchange=render;$('edPrev').onclick=()=>{offset=Math.max(0,offset-50);renderList();};$('edNext').onclick=()=>{offset+=50;renderList();};
for(const id of ['edIndex','edScopeMonths','edListMonths','edDirection','edThreshold','edKind','edWindow','edMA','edCompoundWindow','edStructureProfile','edSequenceWindow','edFailureWindow','edThresholdNDX','edThresholdSPX'])$(id).onchange=render;
$('edChartMonths').onchange=()=>{if(!chartPeriodControllers.length){render();return;}const val=$('edChartMonths').value;for(const update of chartPeriodControllers)update(val);const scope=$('edScope');scope.textContent=scope.textContent.replace(/ · 그래프 (?:전체 확보기간|\d+개월) · 목록 /,' · 그래프 '+(val==='all'?'전체 확보기간':val+'개월')+' · 목록 ');};
for(const el of $('edCompoundControls').querySelectorAll('input'))el.onchange=render;for(const el of $('edStructurePeriods').querySelectorAll('input'))el.onchange=render;
for(const [id,on] of [['edCompoundAll',true],['edCompoundNone',false]])$(id).onclick=()=>{for(const el of $('edCompoundControls').querySelectorAll('input'))el.checked=on;render();};

function syncMarkerVisibility(){ $('edChart').classList.toggle('ed-markers-hidden',!$('edShowMarkers').checked); }
$('edShowMarkers').onchange=()=>{closeMarkerPicker();syncMarkerVisibility();};

$('edDetailShowMarkers').onchange=()=>{$('edDetailChart').classList.toggle('event-detail-markers-hidden',!$('edDetailShowMarkers').checked);};



function renderReentry(parent,rows,options){
 const cases=monthlyReentry(rows,options);
 let comparison;
 const panel=append(parent,'details','');
 panel.dataset.reentry=options.ticker;
 append(panel,'summary',indexLabel(options.ticker)+' 월봉 이탈·재진입 '+cases.length+'건 비교');
 append(panel,'p','다음 달 첫 관측 종가부터 계산합니다. 재진입은 월말 기준 5개월선 재상회이며 원금 회복과 다릅니다. 같은 기간이 겹치면 먼저 확인된 사례만 집계합니다. 보합은 적중에서 제외합니다. 과거 비교용이며 거래일과 예측력은 미검증입니다.');
 const label=append(panel,'label','관찰 기간 ');
 const select=append(label,'select','');
 for(const n of horizons)append(select,'option',n+'개월').value=String(n);
 const output=append(panel,'div','');
 function draw(){
  output.replaceChildren();
  const n=Number(select.value),{scores:s,down,breaks,audit}=monthlyOutcomeReview(cases,n);
  append(output,'p','방향 일치 '+s.hits+'/'+s.eligible+'건 · 같은 표본 상승 '+s.rising+'건 · 보합 '+s.flat+'건 · 이탈 후 기간 내 재진입 '+s.reentered+'/'+s.down+'건 · 중복 제외 '+s.overlap+'건 · 관측 부족 '+s.pending+'건');
  const summary=append(output,'section','');summary.dataset.monthlyRecovery=String(n);
  append(summary,'h4','이탈 확인일 종가와 '+n+'개월 뒤 종가 비교');
  if(!s.down)append(summary,'p','완료된 하향 이탈 표본 없음');
  else{
   for(const [label,g] of [['기간 내 재진입',down.reentered],['재진입 미확인',down.notReentered]]){
    append(summary,'p',label+' · 기준가 상회 '+g.above+'건 · 동일 '+g.equal+'건 · 하회 '+g.below+'건');
   }
   append(summary,'p','기준가를 밑돈 사례 '+down.fell+'건 중 다시 기준가 이상에 도달 '+down.returned+'건 · 그중 종료 시 하회 '+down.relapsed+'건');
  }
  const descriptions={candidate:'거짓 이탈 검토 후보',recrossed:'재진입 뒤 다시 이탈',noRecovery:'재진입 미확인',unconfirmed:'재진입 후 종료 조건 미충족',unknown:'판단 자료 부족'};
  const review=append(output,'section','');review.dataset.falseBreakReview=String(n);
  append(review,'h4','거짓 이탈 후보 · 사후 검토');
  append(review,'p','선택 기간에 5개월선을 다시 상회하고 이후 월말에 한 번도 밑돌지 않았으며, 마지막 월말도 선 위이고 종료 확인일 종가가 최초 이탈 확인일 종가보다 높을 때만 후보입니다. 실제 거짓 경보로 확정하지 않습니다.');
  if(s.down)append(review,'p',Object.entries(breaks).map(([key,count])=>descriptions[key]+' '+count+'건').join(' · '));
  else append(review,'p','완료된 하향 이탈 표본 없음 · 판단 보류');
  const section=append(output,'section','');
  section.dataset.pairedBreaks=String(n);
  append(section,'h4','이탈한 달에 200일선도 하향 돌파했다면');
  append(section,'p','월봉 하향 이탈만 따로 집계합니다. 복합조건은 같은 달에 하루라도 200일선을 하향 돌파하면 하락, 그 외에는 보합·상승으로 분류합니다.');
  function showComparison(){
   comparison??=pairedBreaks(rows,options);
   const b=comparison.results.find(x=>x.months===n);
   append(section,'p','200일선 관측 부족 '+comparison.warmupExcluded+'건 · 후속 관측 부족 '+b.pending+'건 · 중복 제외 '+b.overlap+'건');
   if(!b.n)append(section,'p','비교 가능한 공통 사례 없음');
   else{
    append(section,'p','공통 '+b.n+'건 중 월봉 단독 정답 '+b.monthlyCorrect+'건 · 복합조건 정답 '+b.combinedCorrect+'건 · 정답 증감 '+(b.netCorrect>0?'+':'')+b.netCorrect+'건');
    append(section,'p','제외한 오경보 '+b.onlyOther+'건 · 놓친 하락 '+b.onlyDeclined+'건 · 함께 포착한 하락 '+b.bothDeclined+'건 · 남은 오경보 '+b.bothOther+'건');
   }
  }
  if(panel.open)showComparison();
  else panel.ontoggle=()=>{if(panel.open){panel.ontoggle=null;showComparison();}};
  for(const c of audit.slice().reverse()){
   const o=c.outcome;
   const label=c.status==='pending'?'관측 부족':c.status==='overlap'?c.overlaps+'와 중복 제외':'집계 포함';
   const row=append(output,'p',c.date+(c.direction==='down'?' 이탈':' 상향 교차')+' · 확인 '+c.known+' · '+label);
   row.dataset.monthlyCase=c.date;
   if(!o)continue;
   if(c.direction==='down'){
    row.textContent+=o.reentryKnown?' · 재진입 확인 '+o.reentryKnown:' · 기간 내 재진입 미확인';
    if(c.breakReview)row.textContent+=' · '+descriptions[c.breakReview]+(o.secondBreak?' (재이탈 확인 '+o.secondBreak+')':'');
    if(o.firstBelow)row.textContent+=' · 기준가 하회 '+o.firstBelow+(o.firstReturn?' · 회복 '+o.firstReturn:' · 회복 미확인');
   }
   row.textContent+=' · '+o.end+' 수익률 '+fmt(o.change)+'% · 최대낙폭 '+fmt(o.mdd)+'%';
  }
 }
 select.addEventListener('change',draw);
 draw();
}

import {reviewMoveReversals,reviewReversalOverlap,compareIndexReversals,compareRecentMoveHistory} from '../analysis/phase2-move-reversals.mjs';
function renderReversals(area,review,ticker,dir){
 const box=append(area,'details','');
 box.dataset.moveReversals=ticker;
 append(box,'summary','일시 반등·되돌림과 반대 사례 · 20관측일 추적');
 append(box,'p','방향별 첫 충족일을 선택하고 이후 20관측일 안의 같은 방향 후보는 건너뜁니다. 같은 날은 가장 짧은 충족 기간을 씁니다. 상승·하락 표본은 서로 겹칠 수 있습니다.');
 append(box,'p','하락 뒤 하루 +'+review.threshold+'% 이상 반등하면 직전까지의 저점을 고정합니다. 변동 전 종가를 회복하기 전에 이 저점을 깨면 일시 반등입니다. 상승 뒤에는 같은 폭의 하락과 고점 재돌파를 비교합니다. 실제 원인과 예측력은 미확정입니다.');
 renderReversalOverlap(box,review,dir);
 for(const s of review.sides){
  if(dir!=='both'&&dir!==s.direction)continue;
  const down=s.direction==='down',name=down?'하락':'상승',c=s.counts;
  const labels={temporary:down?'일시 반등 후 저점 이탈':'일시 하락 후 고점 돌파',restored:'반전 후 기준 복귀',gradual:'기준폭 반전 없이 복귀',noTurn:'반전·복귀 없음',pending:'반전 후 미결',short:'관측 부족'};
  append(box,'h4',name+' · 충족 '+s.hits+'건 → '+s.dates+'일 · 중복 제외 '+s.overlap+'일 · 추적 '+s.cases.length+'건');
  append(box,'p',Object.entries(labels).map(([k,v])=>v+' '+c[k]+'건').join(' · '));
  const stages={...labels,short:'기준일 현재 자료 부족',gap:'자료 공백'};
  append(box,'p','같은 사례를 5·10·20관측일에 다시 봅니다. 첫 결과가 나오면 그 결과를 유지합니다. 관측 부족은 중간 공백과 기준일까지의 자료 부족으로 구분합니다.');
  const summary=append(box,'div','');summary.dataset.movePeriods=s.direction;
  for(const p of s.periods)append(summary,'p',p.n+'관측일 · '+Object.entries(stages).map(([k,v])=>v+' '+p.counts[k]+'건').join(' · '));
  const timing=append(box,'section','');timing.dataset.turnTiming=s.direction;
  append(timing,'h5','첫 반전 후 경과 · '+s.timing.n+'건');
  append(timing,'p','반전일은 0일입니다. 결과별 중앙값은 해당 결과가 확인된 사례만 사용합니다. 최초 충족일 이후 20관측일을 넘겨 추적하지 않습니다.');
  for(const g of s.timing.groups)append(timing,'p',labels[g.outcome]+' '+g.n+'건 · 중앙값 '+(g.median===null?'미확인':fmt(g.median)+'관측일'));
  for(const {n,counts:t} of s.timing.follow){
   append(timing,'p','반전 후 '+n+'관측일 이내 · 기준 복귀 '+t.restored+'건 · '+(down?'저점 이탈 ':'고점 돌파 ')+t.temporary+'건 · 둘 다 없음 '+t.neither+'건 · 추적 기한 종료 '+t.limit+'건 · 공백 '+t.gap+'건 · 자료 부족 '+t.short+'건');
  }
  const wrap=append(box,'div','');wrap.style.overflowX='auto';
  const table=append(wrap,'table',''),head=append(append(table,'thead',''),'tr',''),body=append(table,'tbody','');
  table.dataset.moveSide=s.direction;
  for(const t of ['변동 전','충족일','변동률 %',down?'고정 저점일':'고정 고점일','첫 반전일','반전율 %','5관측일','10관측일','20관측일','확인·마지막 관측'])append(head,'th',t);
  for(const x of [...s.cases].reverse())tr(body,[x.baseDate,x.date,fmt(x.returnPct),x.turn?.extremeDate??'—',x.turn?.date??'—',x.turn?fmt(x.turn.change):'—',...x.checkpoints.map(p=>stages[p.outcome]),x.end]);
 }
}

function renderRetestDelay(panel,peak,rows){
 const box=append(panel,'details','');
 box.dataset.retestDelay=peak.ticker;
 append(box,'summary','재접근 뒤 하락 위험과 상승 기회비용');
 append(box,'p','재접근일을 0으로 두고 같은 종료일까지 비교합니다. 전고점 회복 뒤에도 추적하며 다음 시가 갭은 재접근 종가 대비입니다. 실제 경보·체결 성과가 아닙니다.');
 const horizon=append(append(box,'label','종료 관측점 '),'select','');
 for(const n of [5,10,20])append(horizon,'option',n).value=String(n);
 horizon.value='10';
 const enable=append(append(box,'label',' 가상 현금 전환 비교 '),'input','');
 enable.type='checkbox';
 const fields=append(box,'div','');
 const inputs=['전환 비중 (%)','매도 비용 (bp)','불리한 체결 (bp)'].map((name,i)=>{
  const label=append(fields,'label',name+' ');
  label.style.display='block';
  const x=append(label,'input','');
  Object.assign(x,{type:'number',min:'0',max:i?'1000':'100',step:'any'});
  x.style.width='6em';
  return x;
 });
 append(fields,'p','1bp는 0.01%입니다. 한 번 매도해 현금을 보유하며 이자·재진입은 제외합니다. 차이는 재접근일 기준 가상 수익률에서 계속 보유 수익률을 뺀 값입니다.');
 const out=append(box,'div','');
 const percent=n=>Number.isFinite(n)?fmt(n)+'%':'미확인';
 function refresh(){
  out.replaceChildren();
  fields.hidden=!enable.checked;
  if(enable.checked&&inputs.some(x=>x.value===''||!x.validity.valid)){
   append(out,'p','전환 비중 0~100%, 비용과 불리한 체결 각각 0~1000bp를 입력하세요.');return;
  }
  const [cashPct,feeBps,adverseFillBps]=inputs.map(x=>x.valueAsNumber);
  const r=reviewRetestDelay(peak,rows,{horizon:Number(horizon.value),scenario:enable.checked?{cashPct,feeBps,adverseFillBps}:null});
  append(out,'p','공통 표본 '+r.samples.length+'건 / 재접근 '+r.total+'건 · 기간 중복 '+r.overlap+'건 · 후속 부족 '+r.missing+'건');
  if(!r.samples.length)return;
  append(out,'p','다음 시가 갭 평균 '+percent(r.meanGapPct)+' · 시가 확보 '+r.gapCount+'건');
  const pair=r.openingComparison;
  append(out,'p','다음 관측일 시가·종가 비교 '+pair.count+'건 · 시가 누락 제외 '+pair.omitted+'건');
  if(pair.count)append(out,'p','시가에서 당일 종가까지 평균 '+percent(pair.intradayPct));
  if(pair.cash){
   const c=pair.cash;
   append(out,'p','같은 사례에서 계속 보유 대비 평균 차이 · 시가 전환 '+fmt(c.openDeltaPct)+'%p · 종가 전환 '+fmt(c.closeDeltaPct)+'%p');
   append(out,'p','시가 전환 − 종가 전환 '+fmt(c.differencePct)+'%p · 시가 전환이 높은 경우 '+c.higher+'건 · 낮은 경우 '+c.lower+'건 · 동률 '+c.tied+'건');
   append(out,'p','두 가격 모두 가상 전환 기준입니다. 실제 체결가와 다를 수 있으며 세금과 재진입은 반영하지 않습니다.');
  }
  append(out,'p','지연 종가부터 종료일까지의 등락과 지연 종가 대비 최저·최고 변화를 사례별로 구한 평균입니다.');
  for(const x of r.summary){
   append(out,'h5',x.delay+'관측점 뒤 종가 기준');
   append(out,'p','하락 '+x.fall+'건 · 상승 '+x.rise+'건 · 보합 '+x.flat+'건 · 종료 평균 '+percent(x.remainingPct));
   append(out,'p','최저 평균 '+percent(x.downsidePct)+' · 최고 평균 '+percent(x.upsidePct));
   if(x.deltaPct!==null)append(out,'p','계속 보유 대비 평균 차이 '+fmt(x.deltaPct)+'%p');
  }
  const detail=append(out,'details','');append(detail,'summary','사례별 날짜와 변화율');
  for(const x of r.samples){
   append(detail,'h5',x.date+' ~ '+x.end);
   append(detail,'p','시가 갭 '+percent(x.gapPct)+' · 계속 보유 '+percent(x.holdPct));
   if(x.opening)append(detail,'p',x.opening.date+' 시가 → 종가 '+percent(x.opening.intradayPct)+(x.opening.cash?' · 시가 전환 비용 영향 '+fmt(x.opening.cash.costPct)+'%p · 보유 대비 '+fmt(x.opening.cash.deltaVsHoldPct)+'%p · 종가 전환 대비 '+fmt(x.opening.openMinusClosePct)+'%p':''));
   for(const y of x.delays)append(detail,'p',y.date+'까지 '+percent(y.movePct)+' · 이후 '+percent(y.remainingPct)+(y.cash?' · 비용 영향 '+fmt(y.cash.costPct)+'%p · 보유 대비 '+fmt(y.cash.deltaVsHoldPct)+'%p':''));
  }
 }
 for(const x of [enable,horizon,...inputs])x.addEventListener('input',refresh);
 refresh();
}

function renderSessionMoves(root,ticker,result){
 const box=append(root,'details','');box.dataset.sessionMoves=ticker;
 append(box,'summary',indexLabel(ticker)+' · 거래일 기준 누적 변동');
 if(!result){append(box,'p','선택 기간에 적용할 거래일 달력이 없습니다.');return;}
 append(box,'p',result.first+' ~ '+result.last+(result.clipped?' · 달력 범위로 제한':'')+' · 거래일 종가 누락 '+result.missing+'일 · 휴장일 종가 제외 '+result.excluded+'일');
 append(box,'p','내장 달력 기준입니다. 조기 폐장일을 포함하고 누락된 거래일은 건너뛰지 않습니다. 관측일 기준 결과와 합산하지 않습니다.');
 for(const [n,count] of Object.entries(result.coverage.completeWindowCounts)){
  const hits=result.hits.filter(h=>h.window===Number(n)).reverse();
  const dates=new Set(hits.map(h=>h.date));
  const group=append(box,'details','');group.dataset.sessionWindow=n;
  append(group,'summary',researchTradingPeriod(n)+' · 계산 가능 '+count+'일 · '+(count?'조건 충족 '+dates.size+'일':'이력 부족'));
  let shown=0;
  const more=append(group,'button','다음 20건');more.type='button';
  function page(){
   const end=Math.min(shown+20,hits.length);
   for(;shown<end;shown++){
    const h=hits[shown];
    append(group,'p',h.baseDate+' → '+h.date+' · '+fmt(h.returnPct)+'% · 기준 ±'+h.threshold+'%');
   }
   group.append(more);more.hidden=shown===hits.length;
  }
  more.onclick=page;page();
 }
}

function renderWindowCoverage(root,ticker,{coverage,hits}){
 const d=append(root,'details','');d.dataset.moveCoverage=ticker;
 append(d,'summary',indexLabel(ticker)+' · 변동 기간별 계산 가능 범위와 제외 내역');
 append(d,'p','선택 범위의 종가 관측일을 기준으로 셉니다. 결측 표시와 7일 초과 공백을 건너뛰지 않습니다. 같은 날 여러 기준을 충족해도 기간별로 한 번만 셉니다.');
 for(const [n,x] of Object.entries(coverage.windows)){
  const available=coverage.completeWindowCounts[n];
  const dates=new Set(hits.filter(h=>h.window===Number(n)).map(h=>h.date));
  const row=append(d,'div','');row.dataset.moveWindow=n;
  append(row,'strong',n+'관측일 변동 · 계산 가능 '+available+'/'+coverage.observations+'일');
  append(row,'p',available?'첫 계산일 '+x.first+' · 마지막 계산일 '+x.last+' · 선택 범위 이전 종가 사용 '+x.priorBase+'일 · 조건 충족 '+dates.size+'일':'계산 가능한 기간 없음 · 충족 여부 미확인');
  append(row,'p','초기 이력 부족 '+x.initial+'일 · 공백 후 이력 부족 '+x.afterGap+'일');
 }
}

function renderManualLevels(group,event,series,volumeStatus){
 const levels=manualEventLevels(group,event);
 const volume=data.manual?describeManualVolume(series,levels.map(x=>x.date)):null;
 const box=document.createElement('details');box.id='edManualLevels';
 $('edDetailNote').after(box);
 append(box,'summary','지정 시작·사건일·종료의 이동평균과 거래량');
 append(box,'p','이동평균은 해당일 종가까지, 거래량 기준은 해당일을 제외한 직전 20개 관측입니다. 종료일 값은 사후 자료이며 이격률은 종가가 평균보다 높으면 양수입니다.');
 if(volume)append(box,'p',volume.source+' · '+volume.definition+' · '+volume.unit);
 const names={from:'시작',date:'사건일',to:'종료'};
 for(const x of levels){
  const part=append(box,'section','');part.dataset.manualLevel=x.date;
  append(part,'h4',x.roles.map(k=>names[k]).join('·')+' '+x.date+' · 종가 '+fmt(x.close));
  const v=volume?.rows.find(r=>r.date===x.date);
  const value=v?.volume==null?'미확인':v.volume.toLocaleString('ko-KR',{maximumSignificantDigits:16});
  append(part,'p',v?'거래량 '+value+' · '+(v.status==='available'?'직전 평균 '+fmt(v.baselineMean)+' · 변화 '+fmt(v.changePct)+'%':volumeStatus[v.status]):'거래량 자료 미연결');
  const missing=[];
  for(const a of x.averages){
   if(a.mean===null){missing.push(a.n);continue;}
   append(part,'p',a.n+'일선 '+fmt(a.mean)+' · 이격률 '+fmt(a.distancePct)+'%');
  }
  if(missing.length)append(part,'p','계산 보류 · '+missing.join('·')+'일선');
 }
}

function renderPriorDeclines(root,rows,options){
 const box=append(root,'details','');box.dataset.priorDeclines=options.ticker;box.style.overflowWrap='anywhere';
 append(box,'summary',indexLabel(options.ticker)+' · 선행 하락과 후속 급락 대조');
 let loaded=false;
 box.ontoggle=()=>{
  if(loaded||!box.open)return;
  const {threshold,blocks}=reviewPriorDeclines(rows,options);loaded=true;
  append(box,'p','탐색 필터와 별개인 고정 연구입니다. 기준일 직전까지 5관측 간격에 '+threshold+'% 이상 하락했는지, 기준 종가에서 다음 5개 종가 중 '+threshold+'% 이상 하락했는지 비교합니다.');
  append(box,'p','연속 구간마다 12개 종가씩 겹치지 않게 나눕니다. 시작 위치가 다른 표본끼리 합산하지 않습니다. 실제 경보나 예측 성과가 아닙니다.');
  const label=append(box,'label','구간 시작 위치 '),pick=append(label,'select','');
  for(const b of blocks)append(pick,'option',b.offset+'개 건너뛰기').value=b.offset;
  const out=append(box,'div',''),rate=(n,d)=>d?n+'/'+d+' ('+(100*n/d).toFixed(1)+'%)':'분모 없음';
  function draw(){
   out.replaceChildren();
   const {tp,fp,fn,tn,cases,pending}=blocks[pick.selectedIndex];
   append(out,'p','완결 '+cases.length+'건 · 후속 부족 또는 계산 보류 '+pending+'건 · 적중 '+tp+' · 오경보 '+fp+' · 미탐 '+fn+' · 정상 대조 '+tn);
   append(out,'p','대조군 중 오경보 '+rate(fp,fp+tn)+' · 선행 하락 중 오경보 '+rate(fp,tp+fp)+' · 급락 중 미탐 '+rate(fn,fn+tp));
   for(const [k,title] of [['fp','선행 하락 후 비급락'],['fn','선행 조건 없이 급락'],['tp','선행 하락 후 급락'],['tn','두 조건 모두 미충족']]){
    const matches=cases.filter(x=>x.bucket===k);if(!matches.length)continue;
    const list=append(out,'details','');append(list,'summary',title+' '+matches.length+'건');
    list.ontoggle=()=>{
     if(!list.open||list.childElementCount>1)return;
     for(const x of matches)append(list,'p',x.start+' ~ '+x.cutoff+' 변동 '+fmt(x.prior)+'% · 기준 '+x.date+' ~ '+x.end+' 후속 최저 '+fmt(x.min)+'%'+(x.breach?' · 첫 도달 '+x.breach:''));
    };
   }
  }
  pick.onchange=draw;draw();
 };
}

function renderReversalOverlap(box,review,dir){
 const panel=append(box,'details','');panel.dataset.reversalOverlap='true';
 append(panel,'summary','관측 구간 중복과 제외 전후 결과');
 append(panel,'p','선택 방향 안에서 같은 날짜를 하나라도 공유하면 연결합니다. 결과가 일찍 나와도 20관측일을 예약합니다. 연결된 사례는 전부 제외한 뒤 관측이 짧은 단독 사례를 뺍니다. 시간상 겹침만으로 원인이나 독립성을 판단할 수 없습니다.');
 const label=append(panel,'label','중복 범위 '),pick=append(label,'select','');
 append(pick,'option','변동 전 기준일부터').value='full';
 append(pick,'option','충족일부터').value='follow';
 const out=append(panel,'div','');out.style.overflowWrap='anywhere';
 const side=d=>d==='down'?'하락':'상승';
 function show(){
  out.replaceChildren();
  const x=reviewReversalOverlap(review,pick.value==='full');
  append(out,'p','전체 '+x.total+'건 · 중복 제외 '+x.excludedOverlap+'건 · 단독 관측 부족 '+x.excludedShort+'건 · 남은 사례 '+x.retained+'건');
  append(out,'p','중복 묶음 '+x.sharedGroups+'개 · 그중 상승·하락 혼합 '+x.mixedGroups+'개');
  append(out,'p','반등 자체가 반대 방향 사건이 되면 모두 제외될 수 있습니다. 첫 충족 우선은 겹친 후속 후보만 제외하며 같은 날에는 짧은 기간을 우선합니다.');
  append(out,'p','첫 충족 우선 · 후순위 제외 '+x.skipped.length+'건 · 관측 부족 '+(x.first.length-x.firstComplete)+'건 · 남은 사례 '+x.firstComplete+'건');
  for(const {direction,before,after,first} of x.sides){
   if(dir!=='both'&&dir!==direction)continue;
   append(out,'h5',side(direction)+' · 전체 / 중복 전부 제외 / 첫 충족 우선');
   for(const [k,title] of Object.entries({total:'추적',temporary:direction==='down'?'일시 반등 후 저점 이탈':'일시 하락 후 고점 돌파',restored:'반전 후 기준 복귀',gradual:'기준폭 반전 없이 복귀',noTurn:'반전 없음',pending:'반전 후 미결',incomplete:'미결 및 관측 부족'})){
    append(out,'p',title+' '+before[k]+' / '+after[k]+' / '+first[k]+'건');
   }
  }
  const list=append(out,'details','');append(list,'summary','기간과 충족일 확인');
  list.ontoggle=()=>{
   if(!list.open||list.childElementCount>1)return;
   append(list,'h5','첫 충족 우선');
   for(const m of x.first)append(list,'p',side(m.direction)+' '+m.date+' · '+m.start+' ~ '+m.end+' · '+(m.full?'유지':'관측 부족'));
   for(const m of x.skipped)append(list,'p',side(m.direction)+' '+m.date+' · '+m.blockedBy+' 충족 사례와 겹쳐 제외');
   append(list,'h5','중복 전부 제외');
   for(const g of x.groups){
    const status=g.members.length>1?'중복 제외':g.members[0].full?'유지':'관측 부족';
    append(list,'p',g.start+' ~ '+g.end+' · '+status+' · '+g.members.map(m=>side(m.direction)+' '+m.date).join(' / '));
   }
  };
 }
 pick.onchange=show;panel.ontoggle=()=>{if(panel.open&&!out.childElementCount)show();};
}

function renderIndexReversals(root,inputs){
 const box=append(root,'details','');box.id='edIndexReversals';box.style.overflowWrap='anywhere';
 append(box,'summary','두 지수의 반전 구간 대조');
 append(box,'p','지수별 첫 충족 우선 표본 중 20관측일이 채워진 사례만 대조합니다. 실제 종가일이 겹치는 모든 쌍을 표시합니다. 두 지수의 원인이 같거나 다르다는 판정은 하지 않습니다.');
 const select=append(append(box,'label','대조 범위 '),'select','');
 append(select,'option','변동 전 기준일부터').value='full';
 append(select,'option','충족일부터').value='follow';
 const out=append(box,'div','');
 function draw(){
  out.replaceChildren();
  const x=compareIndexReversals(inputs.NDX,inputs.SPX,select.value==='full');
  for(const [key,s] of [['NDX',x.ndx],['SPX',x.spx]]){
   append(out,'p',indexLabel(key)+' · 완결 '+s.complete+'건 · 관측 부족 제외 '+s.short+'건 · 상대 지수와 겹침 '+s.linked+'건 · 그중 여러 구간과 겹침 '+s.multiple+'건');
  }
  const same=x.pairs.filter(p=>p.same).length;
  append(out,'p','충족 방향 일치 '+same+'쌍 · 반대 '+(x.pairs.length-same)+'쌍 · 달력만 겹쳐 제외 '+x.calendarOnly+'쌍');
  append(out,'p','한 사례가 여러 쌍에 들어갈 수 있습니다. 겹치는 쌍이 없어도 반대 지수의 자료 공백이나 기간 차이가 있을 수 있습니다.');
  const side=d=>d==='up'?'상승':'하락';
  for(const p of [...x.pairs].reverse()){
   const order=p.lag===0?'같은 날 충족':indexLabel(p.lag>0?'NDX':'SPX')+' '+Math.abs(p.lag)+'일 먼저 충족';
   append(out,'p','나스닥100 '+p.ndx+' '+side(p.ndxDirection)+' / S&P500 '+p.spx+' '+side(p.spxDirection)+' · '+order+' · 공통 종가 '+p.count+'개 ('+p.first+' ~ '+p.last+')');
  }
 }
 select.onchange=draw;box.ontoggle=()=>{if(box.open&&!out.childElementCount)draw();};
}

function renderRecentHistory(area,rows,ticker,asOf){
 const box=append(area,'details','');
 box.dataset.recentHistory=ticker;
 box.style.overflowWrap='anywhere';
 append(box,'summary',indexLabel(ticker)+' · 최근 변동과 과거 이동평균선 위치 비교');
 box.ontoggle=()=>{
  if(!box.open||box.childElementCount>1)return;
  append(box,'p','종료일 '+asOf+' 기준 최근 36개월의 마지막 변동을 찾습니다. 목록 필터와 별도로 지수별 초기 기준과 양방향을 사용하며 같은 날은 짧은 기간부터 선택합니다.');
  const r=compareRecentMoveHistory(rows,{ticker,asOf});
  if(!r.recent){append(box,'p','기간 내 초기 기준을 충족한 변동이 없습니다.');return;}
  const h=r.recent;
  const signed=x=>(x>0?'+':'')+x.toFixed(2);
  const position=values=>values.map((v,i)=>r.periods[i]+'일선 '+(v===null?'미확인':v>0?'위':v<0?'아래':'동일')).join(' · ');
  append(box,'h4',h.baseDate+' ~ '+h.date+' · '+researchObservationPeriod(h.window)+' '+signed(h.returnPct)+'%');
  append(box,'p',position(h.position));
  append(box,'p','2000년 이후 입력에서 첫 충족부터 20개 후속 관측을 확보하고 같은 방향·기간만 비교합니다. 최근 기준 종가일을 공유하는 구간도 제외합니다.');
  append(box,'p','과거 '+r.cases.length+'건 · 세 위치 일치 '+r.samePosition+'건 · 이평선 자료 부족 '+r.incompletePosition+'건');
  append(box,'p','같은 방향·기간의 우선 사례 중 후속 관측 부족 '+r.excludedIncomplete+'건 · 최근 구간 중복 '+r.excludedOverlap+'건');
  append(box,'p','비교는 가격 위치에 한정됩니다. 발생 원인과 향후 수익률은 판단하지 않습니다.');
  if(!r.cases.length)return;
  const label=append(box,'label','표시할 과거 사례 ');
  const pick=append(label,'select','');
  for(const [key,text] of [['all','전체'],['same','세 위치 일치'],['different','확인된 위치 차이 있음'],['unknown','자료 부족 포함']])append(pick,'option',text).value=key;
  const result=append(box,'div','');
  result.setAttribute('aria-live','polite');
  function show(limit=10){
   result.replaceChildren();
   const items=r.cases.filter(c=>pick.value==='all'||(pick.value==='same'?c.equal.length===3:pick.value==='different'?c.different.length:c.unknown.length)).reverse();
   append(result,'p','조건에 맞는 과거 사례 '+items.length+'건 · 최근순');
   for(const c of items.slice(0,limit)){
    const card=append(result,'details','');
    card.dataset.historyCase=c.date;card.dataset.equal=c.equal.length;
    append(card,'summary',c.date+' · '+signed(c.returnPct)+'% · 일치 '+c.equal.length+'개 · 미확인 '+c.unknown.length+'개');
    append(card,'p',position(c.position));
    append(card,'p','최근 변동률 − 과거 변동률 '+signed(c.changeGapPctPoints)+'%p · 과거 기준일 '+c.start+' · 후속 관측 종료 '+c.end);
   }
   if(items.length>limit){
    const more=append(result,'button','과거 사례 더 보기');more.type='button';more.onclick=()=>show(limit+10);
   }
  }
  pick.onchange=()=>show();show();
 };
}

function renderFailurePeriods(panel,peak,rows){
 const box=append(panel,'details','');
 box.dataset.failurePeriods=peak.ticker;
 append(box,'summary','기간을 나눠 반등 실패 후보와 반대 사례 비교');
 append(box,'p','조정 시작일부터 마지막 관측까지 한 기간에 속한 사례만 셉니다. 이전 고점은 당시 관측된 값만 사용합니다. 실제 경보 실적이나 예측 확률이 아닙니다.');
 const split=append(append(box,'label','후반 시작일 '),'input','');
 split.type='date';split.min='2000-01-01';split.max=peak.through;
 const output=append(box,'div','');
 output.setAttribute('role','status');
 split.onchange=()=>{
  output.replaceChildren();
  if(!split.value)return;
  let review;
  try{review=compareFailurePeriods(peak,rows,split.value);}
  catch(e){append(output,'p',e.message);return;}
  append(output,'p','기준일에 걸친 사례 '+review.crossing.length+'건 · 연구 기간 전 시작 '+review.excluded+'건 제외');
  for(const [name,part] of [['전반',review.before],['후반',review.after]]){
   append(output,'h4',name+' · '+part.total+'건');
   if(!part.total){append(output,'p','비교할 사례 없음');continue;}
   const c=part.counts;
   append(output,'p','저점 재이탈 · 사전 후보 있음 '+c.breakWith+'건 / 없음 '+c.breakWithout+'건 · 선행 관측 수 중앙값 '+(part.medianLead??'산출 보류'));
   append(output,'p','전고점 회복 · 사전 후보 있음 '+c.recoveryWith+'건 / 없음 '+c.recoveryWithout+'건');
   append(output,'p','결과 미확정 · 진행 중 '+c.open+'건 · 기한 종료 '+c.expired+'건 · 자료 공백 '+c['gap-interrupted']+'건');
   const list=append(output,'details','');
   append(list,'summary',name+' 사례별 관측일 보기');
   const states={'lower-low':'저점 재이탈',recovered:'전고점 회복',expired:'기한 종료',open:'진행 중','gap-interrupted':'자료 공백'};
   for(const x of part.cases.slice().reverse())append(list,'p','조정 '+x.start+' · 후보 '+(x.failure??'없음')+' · '+x.through+' '+states[x.status]+(x.observationsToEnd===null?'':' · 후보 후 '+x.observationsToEnd+'관측'));
  }
 };
}

function renderRetestFollowup(panel,peak,rows){
 const box=append(panel,'details','');
 box.dataset.retestFollowup=peak.ticker;
 append(box,'summary','재접근 뒤 돌파·저점 이탈·횡보 비교');
 append(box,'p','재접근 당시 전고점과 조정 시작 이후 최저 종가를 고정합니다. 같은 가격은 돌파나 이탈로 세지 않습니다. 사건이 끝나도 선택한 기간까지 관찰합니다.');
 append(box,'p','횡보는 모든 후속 종가가 재접근 종가의 ±2% 안에 있는 경우입니다. 전고점과 가까우면 돌파와 횡보가 겹칠 수 있습니다.');
 const select=append(append(box,'label','재접근 후 관측 기간 '),'select','');
 for(const n of [1,3,5,10,20,60])select.add(new Option(n+'관측일',String(n)));
 select.value='20';
 const output=append(box,'div','');
 output.setAttribute('role','status');
 function draw(){
  output.replaceChildren();
  const r=retestFollowup(peak,rows,Number(select.value));
  append(output,'p','재접근 '+r.total+'건 · 앞선 표본과 기간 중복 '+r.overlap+'건 제외 · 비교 대상 '+r.eligible+'건');
  append(output,'p','관측 완료 '+r.cases.length+'건 · 자료 공백 '+r.gap+'건 · 후속 기간 부족 '+r.short+'건 · 후속 관측 누락률 '+(r.missingPct===null?'산출 보류':fmt(r.missingPct)+'%'));
  if(!r.cases.length)return;
  const count=key=>r.cases.filter(x=>x.first===key).length;
  append(output,'p','전고점 돌파 먼저 '+count('above')+'건 · 저점 이탈 먼저 '+count('below')+'건 · 둘 다 없음 '+count('neither')+'건 · 별도 횡보 '+r.cases.filter(x=>x.sideways).length+'건');
  for(const c of r.cases.slice(-20).reverse())append(output,'p',c.date+' ~ '+c.end+' · 첫 돌파 '+(c.above??'없음')+' · 첫 이탈 '+(c.below??'없음')+' · '+(c.sideways?'횡보':'±2% 범위 첫 이탈 '+c.exit));
  if(r.cases.length>20)append(output,'p','최근 20건만 표시합니다. 집계는 관측 완료 전체 기준입니다.');
 }
 select.onchange=draw;
 box.ontoggle=()=>{if(box.open)draw();};
}
