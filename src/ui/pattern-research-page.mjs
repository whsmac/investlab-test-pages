import {mountOfficialSepContext} from './phase2-official-sep-context-panel.mjs';
import {mountPublicResearchReturn} from './public-research-return.mjs';
import {showInputDifferences} from './pattern-input-differences.mjs';
import {showSelectionChanges} from './pattern-selection-changes.mjs';
import {readWarningWindow} from '../analysis/warning-window-reference.mjs';
import {mountExperiments} from './phase2-pattern-experiments.mjs';
import {replayPatternDates,comparePatternInputs,patternGapPlan} from '../analysis/phase2-pattern-replay.mjs';
import {statementTracker} from './phase2-statement-dates.mjs';
import {researchTradingPeriod,researchIndexLabel} from './phase2-research-display.mjs';
import {mountPatternModelChoices} from './phase2-pattern-model-choices.mjs';
import {episodeChangeLedger} from '../analysis/phase2-pattern-window.mjs';
import {mountPatternFlow} from './phase2-pattern-institution-flow.mjs';
import {freezeAdvancedReplay,revealAdvancedReplay,compareFrozenSelections,pairedReplaySteps} from '../analysis/phase2-advanced-replay.mjs';
import {macroChoices} from '../analysis/phase2-pattern-evidence-filter.mjs';
import {separatePatternEpisodes} from '../analysis/phase2-pattern-episode-review.mjs';
import {setFormationEvidenceContext} from './phase2-pattern-formation-evidence-panel.mjs';
import {mountEventRange} from './phase2-event-range-chart.mjs';
import {researchObservationPeriod} from './phase2-research-display.mjs';
import {researchPeriodLabel} from '../analysis/phase2-common-contracts.mjs';
import {setResearchComposeSelection} from './shared-compose-selection.mjs';
import {ADVANCED_PATTERN_FACTORS,compareAdvancedPatternFactors} from '../analysis/phase2-advanced-pattern-factors.mjs';
import {mountHistoricalEventOverlay} from './historical-event-overlay.mjs';
import {mountExpandedCandidateHistoryOverlay,renderExternalCandidateList,showExpandedCandidatePopup,closeExpandedCandidatePopup} from './expanded-candidate-history-overlay.mjs';
import {parsePatternReopen,preparePatternReopen,findReopenedPattern} from '../analysis/pattern-reopen-context.mjs';
import {makePatternCase,patternPeriodLines} from '../analysis/pattern-knowledge-case.mjs';
import {setOptionQuery} from './phase2-option-evidence-panel.mjs';
import {setDerivativeQueryEnd,derivativePatternInput} from './phase2-derivative-evidence-panel.mjs';
import {drawPatternRangeEditor,updatePatternRangeEvents} from './phase2-pattern-range-editor.mjs';
import {summarizePatternFollowup} from '../analysis/phase2-pattern-followup.mjs';
import {PATTERN_CHECKPOINT_LIMIT,patternSelectionChanges,compareGapPaths,fixedCohortInterval,fixedCaseTimeline,summarizeEpisodeResolution,summarizeFrozenEpisodes,freezePatternSnapshot,validatePatternSnapshot,comparePatternSnapshots,appendPatternCheckpoint,patternCheckpointRows,appendFixedPatternObservation,reviewFrozenPatternPath,makePatternArchive,validatePatternArchive,PATTERN_ARCHIVE_MAX_BYTES,frozenPathEpisodes,appendPatternEpisodeHistory,patternEpisodeHistoryRows} from '../analysis/phase2-pattern-tracking.mjs';
import {reviewPatternContext,reviewPatternEpisodeContext,reviewPatternCalendar,reviewOutcomeRepeat,patternWindow,patternWindowByDates,patternPeriod,patternSessionCoverage,patternDayLabel,patternSearchFrom,revealPatternOutcome,overlayBounds,PATTERN_COLORS,PATTERN_PERIODS} from '../analysis/phase2-pattern-window.mjs';
import {initIndexForwardPanel} from './index-forward-panel.mjs';
import {renderIndexConfluence,refreshIndexConfluenceEvents} from './index-confluence-panel.mjs';
import {isPredictionTicker} from '../analysis/prediction-scope.mjs';
import {loadPublicHistory,drawTechnicalChart} from './phase2-price-chart.mjs?v=20261207-workspace';
import {validateResearchDataset,prepareResearchView} from '../analysis/pattern-research-view.mjs';
import {buildTechnicalFeatures,partialPatternMatches,fixedPatternDistances,REQUESTED_MA_PERIODS,RESEARCH_MA_PERIODS,MA_PERIODS} from '../analysis/technical-patterns.mjs';
import {drawMappedHistory,updateMappedHistoryEvents,updateMappedExpandedEvents,projectMappedExpandedEvents,updateCaseEventMarkers,updateCaseExpandedMarkers,projectCaseExpandedMarkers,showCase,CASE_COLORS} from './pattern-correspondence.mjs';
import {drawTrackerChart,updateTrackerHistoricalEvents,updateTrackerExpandedHistoricalEvents} from './pilot-tracker-chart.mjs?v=20261207-workspace';
import {followupObservedScope} from '../analysis/phase2-followup-event-scope.mjs';
const $=id=>document.getElementById(id),fmt=(v,d=1)=>Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:d}):'—';
const officialSepContext=mountOfficialSepContext($('metrics'));
let episodeSample=null;
let batchId=0;
let trackingConfig=null,data=null,dataOrigin=null,generation=0,cases=[],features=[],full=null,range=null,selectedCases=new Set(),partialOptions=null,baseline=null,trackingEpoch=0,selectedDetailId=null,trackingHistory=[],fixedTrackingHistory=[],episodeHistory=[],pendingEpisodeReview=null;
let technicalController=null,linkedDisplayEvents=[];
// Only explicitly drawn, dated observations; never supply follow-up events to the analysis list or forecast.
const followupEventScopes=new Map();
const historicalEvents=mountHistoricalEventOverlay($('patternEventOverlay'),()=>{if(data&&range)refreshHistoricalEvents();});
const selectHistoricalEvent=(e,group)=>historicalEvents.select(e,group);
const localGraphEvents=(ticker,rows,cutoff)=>historicalEvents.readContext(ticker,rows,cutoff).markers;
const pairedMarkerOpts={readEvents:localGraphEvents,onSelect:(e,group)=>historicalEvents.openPopup(e,group)};
function refreshRangeEvents(){const s=series();if(!s||!range)return;const rows=s.rows.slice(Math.max(0,range.startIndex-40),range.endIndex+1);updatePatternRangeEvents($('rangeEditorChart'),localGraphEvents($('symbol').value,rows,range.end),selectHistoricalEvent);}
let expandedEpoch=0,expandedDisplayEvents=[],expandedProjector=null;
const selectExpandedDetail=(e,group)=>showExpandedCandidatePopup(e,group);
const expanded=mountExpandedCandidateHistoryOverlay($('patternExpandedInput'),()=>refreshExpandedPatternMaps(),{idPrefix:'pattern',externalOnly:true});
function closeLinkedFollowupPopup(){const d=$('linkedEventPopup');if(d){if(d.open)d.close();d.remove();}}
function clearFollowupChart(id){followupEventScopes.delete(id);$(id).replaceChildren();closeLinkedFollowupPopup();closeExpandedCandidatePopup();}
function isCurrentFollowup(ctx){return followupEventScopes.get(ctx.id)===ctx&&series()===ctx.source&&$('symbol').value===ctx.ticker&&$(ctx.id).contains(ctx.surface)&&ctx.surface.querySelector('svg');}
function refreshFollowupHistoricalEvents(){for(const ctx of followupEventScopes.values()){
 if(!isCurrentFollowup(ctx))continue;
 const r=historicalEvents.readContext(ctx.ticker,ctx.scope,ctx.cutoff);
 // Open exact reference directly, never insert after-cutoff records into the main research list.
 updateTrackerHistoricalEvents(ctx.surface,r.markers,(e,group)=>historicalEvents.openPopup(e,group));
}}
function clearFollowupExpandedEvents(){for(const ctx of followupEventScopes.values()){ctx.expandedSerial++;updateTrackerExpandedHistoricalEvents(ctx.surface,[],selectExpandedDetail);}}
function refreshFollowupExpandedEvents(){for(const ctx of followupEventScopes.values()){
 const token=++ctx.expandedSerial;updateTrackerExpandedHistoricalEvents(ctx.surface,[],selectExpandedDetail);
 if(!isCurrentFollowup(ctx))continue;
 expanded.externalReview(ctx.ticker,ctx.source.rows,ctx.cutoff,ctx.scope).then(r=>{
  if(token!==ctx.expandedSerial||!isCurrentFollowup(ctx))return;
  updateTrackerExpandedHistoricalEvents(ctx.surface,r.markers??[],selectExpandedDetail);
 }).catch(()=>{if(token===ctx.expandedSerial&&isCurrentFollowup(ctx))updateTrackerExpandedHistoricalEvents(ctx.surface,[],selectExpandedDetail);});
}}
function mountFollowupEventScope(id,plottedRows,baseDate,cutoff,surface){
 followupEventScopes.delete(id);const source=series(),ticker=$('symbol').value;
 if(!source||!['NDX','SPX'].includes(ticker))return;
 const scope=followupObservedScope(source.rows,plottedRows,{baseDate,cutoff});if(!scope.length)return;
 // Confirmation and expanded prefix may not extend past the last shown actual observation.
 followupEventScopes.set(id,{id,ticker,source,scope,surface,cutoff:scope.at(-1).date,expandedSerial:0});
 refreshFollowupHistoricalEvents();refreshFollowupExpandedEvents();
}
function mountFollowupRange(id,rows,lines,options,baseDate,cutoff){
 const sourceRows=series()?.rows??[];
 mountEventRange($(id),rows,lines,options,{description:'그래프 표시기간만 변경합니다. 원래 분석 기준일·공개한 관측범위·추적 결과와 표는 그대로 유지합니다.',renderChart:(surface,shown,series,opts)=>{
  closeLinkedFollowupPopup();closeExpandedCandidatePopup();
  const prices=['NDX','SPX'].includes($('symbol').value)?followupObservedScope(sourceRows,shown,{baseDate,cutoff}):[];
  const onPlot=statementTracker(shown,{ticker:$('symbol').value,prices,through:cutoff,returnChart:true});
  drawTrackerChart(surface,shown,series,{...opts,onPlot});mountFollowupEventScope(id,rows,baseDate,cutoff,surface);
 }});
}
function clearExpandedPatternMaps(){clearFollowupExpandedEvents();
 ++expandedEpoch;expandedDisplayEvents=[];expandedProjector=null;closeExpandedCandidatePopup();technicalController?.setExpandedEvents([],selectExpandedDetail);updateCaseExpandedMarkers([],selectExpandedDetail);for(const id of ['longChart','partialRecentMap','partialLongMap'])updateMappedExpandedEvents($(id),[],()=>{});
 const list=$('patternExpandedContext');list.replaceChildren();list.hidden=true;
}
async function refreshExpandedPatternMaps(){
 clearExpandedPatternMaps();refreshFollowupExpandedEvents();const token=expandedEpoch,s=series(),cut=range?.end,ticker=$('symbol').value,visible=currentEventRows(),list=$('patternExpandedContext');
 if(!s||!cut||!visible.length||!['NDX','SPX'].includes(ticker))return;
 try{
  const r=await expanded.externalReview(ticker,s.rows,cut,visible);
  if(token!==expandedEpoch||series()!==s||range?.end!==cut||$('symbol').value!==ticker)return;
  const select=renderExternalCandidateList(list,r);expandedDisplayEvents=r.markers;expandedProjector=r.project??null;
  const displayedNumbers=new Map(r.events.map(e=>[e.key,e.number]));const mapSelect=(e,group=[e])=>group.some(x=>displayedNumbers.get(x.key)!==x.number)?selectExpandedDetail(e,group):select(e,group);
  technicalController?.setExpandedProjector(expandedProjector,selectExpandedDetail);projectCaseExpandedMarkers(expandedProjector,selectExpandedDetail);
  for(const id of ['longChart','partialRecentMap','partialLongMap'])projectMappedExpandedEvents($(id),expandedProjector,mapSelect);
 }catch(e){if(token===expandedEpoch)renderExternalCandidateList(list,{status:'error',total:0,events:[]});}
}
function currentEventRows(){const s=series();return s&&range?s.rows.filter(r=>r.date>=cutoff()&&r.date<=range.end):[];}
function drawHistoryEvents(rows,cases,opts){const events=historicalEvents.review($('symbol').value,rows,range?.end);linkedDisplayEvents=events;drawMappedHistory($('longChart'),rows,cases,{...opts,events,onEventSelect:selectHistoricalEvent,getSelectedCaseId:()=>selectedDetailId});refreshExpandedPatternMaps();return events;}
function refreshHistoricalEvents(){refreshRangeEvents();refreshIndexConfluenceEvents();const events=historicalEvents.review($('symbol').value,currentEventRows(),range?.end);linkedDisplayEvents=events;updateCaseEventMarkers(events,selectHistoricalEvent);for(const id of ['longChart','partialRecentMap','partialLongMap'])updateMappedHistoryEvents($(id),events,selectHistoricalEvent);technicalController?.setEvents(events,selectHistoricalEvent);closeLinkedFollowupPopup();refreshFollowupHistoricalEvents();}
const warningRequest=location.hash.startsWith('#warningWindow=');
const warningPoint=readWarningWindow(location.hash);
if(warningRequest){
 const panel=document.createElement('section');panel.className='panel';$('question').before(panel);
 const note=document.createElement('p');panel.append(note);
 note.textContent='경보 연구 구간을 확인할 수 없습니다.';
 if(warningPoint){
  const {ticker,start,anchor,cutoff}=warningPoint;
  note.textContent='경보 연구 '+researchIndexLabel(ticker)+' · '+start+' ~ '+anchor+' · 입력 마감 '+cutoff+' · 기존 로컬 파일을 직접 선택하세요. 시세 원본 및 당시 가용 여부 미확인.';
  const button=document.createElement('button');button.type='button';button.id='warningWindowApply';button.textContent='경보 연구의 61개 관측 구간 적용';
  const status=document.createElement('p');status.id='warningWindowStatus';status.setAttribute('role','status');panel.append(button,status);
  button.onclick=()=>{
   try{
    const src=data?.series?.[ticker];
    if(dataOrigin!=='local'||src?.status!=='ok')throw Error('해당 지수의 로컬 시세 파일 필요');
    const next=patternWindowByDates(src.rows,start,anchor);
    if(next.length!==61)throw Error('경보 연구와 관측 수가 다릅니다.');
    clear();$('symbol').value=ticker;syncRange(next);sourceText();
    status.textContent='날짜와 관측 수 일치 · 현재 설정을 확인한 뒤 분석하세요.';
   }catch(e){status.textContent='적용 보류 · '+e.message;}
  };
 }
}
const patternRefRequested=location.hash.startsWith('#patternCase='),patternRef=parsePatternReopen(location.hash);
let reopenStatus=null,reopenButton=null,reopenMore=null;
if(patternRefRequested){
 const panel=document.createElement('section');panel.id='patternReopenPanel';panel.className='panel';const h=document.createElement('h2');h.textContent='선언된 유사사례 조회 조건';const p=document.createElement('p');p.textContent=patternRef?displayResearchTicker(patternRef.ticker)+' · 비교 '+patternRef.queryStart+' ~ '+patternRef.queryEnd+' · 검색 시작 '+patternRef.searchFrom+' · '+researchObservationPeriod(patternRef.horizon)+' · 과거 '+patternRef.start+' ~ '+patternRef.end+' · 결과 '+patternRef.outcomeEnd:'잘못된 조회 조건 · 자동 적용하지 않습니다.';
 const caution=document.createElement('p');caution.textContent='원래 비교 기준·이평선·거리 가중치·자료 버전은 전달되지 않습니다. 이용권을 확인한 로컬 시세를 직접 선택한 후 현재 기준으로 재검색합니다. 날짜가 일치해도 원본 동일성은 미검증입니다.';
 reopenButton=document.createElement('button');reopenButton.type='button';reopenButton.id='patternReopenApply';reopenButton.textContent='선언 날짜로 재검색하고 사례 대조';reopenButton.disabled=true;
 reopenMore=document.createElement('button');reopenMore.type='button';reopenMore.id='patternReopenMore';
 reopenMore.textContent='사례 수를 20건으로 늘려 다시 대조';reopenMore.hidden=true;
 reopenMore.onclick=()=>{
  if(reopenMore.hidden||reopenButton.disabled)return;
  $('caseCount').value='20';
  reopenButton.click();
 };
 reopenStatus=document.createElement('p');reopenStatus.id='patternReopenStatus';reopenStatus.setAttribute('role','status');reopenStatus.textContent=patternRef?'수동 시세 파일 선택 대기':'조회 조건 보류';panel.append(h,p,caution,reopenButton,reopenStatus,reopenMore);$('question').before(panel);
}
function refreshReopen(){if(!reopenButton)return;reopenMore.hidden=true;reopenButton.disabled=!patternRef||dataOrigin!=='local'||!data;reopenStatus.textContent=patternRef?(reopenButton.disabled?'수동 시세 파일 선택 대기':'현재 로컬 파일에서 명시적 재검색 가능'):'조회 조건 보류';}
const preset=new URLSearchParams(location.search).get('ticker');const excludedPreset=!!preset&&!isPredictionTicker(preset);if(isPredictionTicker(preset)&&!patternRefRequested)$('symbol').value=preset;if(patternRef)$('symbol').value=patternRef.ticker;
function cutoff(){return range?patternSearchFrom(range.end,Number($('lookback').value)):'2000-01-01';}
function series(){if(!isPredictionTicker($('symbol').value))return null;const s=data?.series[$('symbol').value];return s?.status==='ok'?s:null;}
function describe(){const label=$('symbol').selectedOptions[0].textContent;$('question').textContent=label+' · '+(range?range.start+' ~ '+range.end+' ('+range.length+' 관측 거래일)':$('window').selectedOptions[0].textContent)+' · 이후 '+$('horizon').selectedOptions[0].textContent+' · 최대 '+$('caseCount').value+'개 비중복 사례 · 기존 실험 거리 기준 8 이하 (작을수록 유사)';}
function describePatternSessions(selected){
 if(!['NDX','SPX'].includes($('symbol').value))return '';
 const input=series()?.rows;
 if(input?.[selected.startIndex]?.date!==selected.start||input?.[selected.endIndex]?.date!==selected.end)return "";
 const x=patternSessionCoverage(input,selected);
 if(!x)return ' · 내장 달력 범위 밖';
 const dates=(name,list)=>list.length?' · '+name+' '+list.length+'일 ('+list.slice(0,3).join(', ')+(list.length>3?' 외':'')+')':'';
 return ' · '+(x.partial?'달력 적용 구간 '+x.first+' ~ '+x.last+' · ':'')+'예정 거래일 '+x.expected+'일'+dates('관측 누락',x.missing)+dates('휴장일 입력',x.conflicts);
}
function describeCommittedRange(){
 return range.start+' ~ '+range.end+' · '+range.length+' 관측 거래일'+describePatternSessions(range)+' · 예정표 기준 시작 '+patternDayLabel(range.start)+' / 종료 '+patternDayLabel(range.end)+' · '+(range.latest?'최신 구간 (입력 자료 기준) · '+$('symbol').value+' 마지막 종가일 기준':'과거 기준일 연구 (당시 자료 가용성 미검증)');
}
function pendingDates(){
 return range&&($('windowStart').value!==range.start||$('windowEnd').value!==range.end);
}
const periodButtons=PATTERN_PERIODS.map(length=>{
 const button=document.createElement('button');
 button.type='button';button.disabled=true;button.value=String(length);
 const label=Array.from($('window').options).find(o=>o.value===button.value).textContent;
 button.textContent=label+' ('+length+'일)';
 button.onclick=()=>{
  if(!range||pendingDates())return;
  const next=patternPeriod(series().rows,range.endIndex,length);
  clear(true);syncRange(next,true);runRangeAnalysis();
 };
 $('patternPeriods').append(button);
 return button;
});
function refreshPeriods(){
 for(const button of periodButtons){
  button.disabled=!range||!!pendingDates()||range.endIndex+1<Number(button.value);
  button.setAttribute('aria-pressed',String(range?.length===Number(button.value)));
 }
}
function previewDates(){
 $('pkConsent').disabled=!!pendingDates();
 if(pendingDates()){
  invalidatePatternExport();
  $('pkStatus').textContent='날짜 편집 중 · 적용하거나 되돌린 뒤 다시 미리보기를 생성하세요.';
  if($('advancedReveal'))clearAdvancedFactors(true);
 }
 refreshPeriods();
 if(!range)return;
 $('latestWindow').disabled=range.latest&&!!full&&!pendingDates();
 let preview='';
 if(pendingDates()){
  try{
   const next=patternWindowByDates(series().rows,$('windowStart').value,$('windowEnd').value);
   preview=next.length+'개 관측'+describePatternSessions(next)+' · 직접 지정한 기간 분석을 눌러 적용하세요.';
  }catch(e){preview=e.message;}
 }
 $('windowStatus').textContent=(preview?'날짜 편집 중 · '+preview+' 적용 중인 기간 ':'')+describeCommittedRange();
}
function syncRange(next,preserveRange=false){clearAdvancedFactors(preserveRange);range=next;refreshPeriods();const s=series(),ready=!!s&&!!range;setDerivativeQueryEnd(ready?range.end:null,{clearPacket:!ready});setOptionQuery(ready?range.end:null,$('symbol').value,{clearPacket:!ready});drawPatternRangeEditor($('rangeEditorChart'),s?.rows??[],range,next=>{clear(true);syncRange(next,true);runRangeAnalysis();});refreshRangeEvents();for(const id of ['windowStart','windowEnd','applyWindow','windowSlider','latestWindow','prevWindow','nextWindow'])$(id).disabled=!ready;if(!ready){$('windowStatus').textContent='시세 자료 미연결';$('windowStart').value='';$('windowEnd').value='';return;}
 const rows=s.rows;$('windowStart').min=$('windowEnd').min=rows[0].date;$('windowStart').max=$('windowEnd').max=rows.at(-1).date;$('windowStart').value=range.start;$('windowEnd').value=range.end;$('windowSlider').min=String(range.length-1);$('windowSlider').max=String(rows.length-1);$('windowSlider').value=String(range.endIndex);$('prevWindow').disabled=range.endIndex===range.length-1;$('nextWindow').disabled=range.latest;$('latestWindow').disabled=range.latest;
 $('window').value=PATTERN_PERIODS.includes(range.length)?String(range.length):'custom';previewDates();describe();}
function resetRange(length=Number($('window').value)||20){const s=series();syncRange(s?patternWindow(s.rows,{length:Math.min(length,s.rows.length)}):null);}
function runRangeAnalysis(){rangeReanalysis=true;try{$('analyze').click();}finally{rangeReanalysis=false;}}
function moveRange(endIndex,commit){const s=series();if(!s||!range)return;clear(true);syncRange(patternWindow(s.rows,{endIndex,length:range.length}),true);if(commit)runRangeAnalysis();else{$('status').textContent='구간 이동 중 · 조작 종료 후 재탐색';$('technicalChart').replaceChildren();$('technicalControls').replaceChildren();renderIndexConfluence(null,$('symbol').value);drawHistoryEvents(s.rows.filter(r=>r.date>=cutoff()&&r.date<=range.end),[],{queryRange:range});}}
let overlayControls=null;
function renderOverlay(){
 if(!full)return;
 const r=full;
 const shown=r.historySeries.filter((s,i)=>i===0||selectedCases.has(String(i)));
 const fs=r.futureSeries.filter((s,i)=>i<3||selectedCases.has(String(i-2)));
 const joinedSeries=[r.historySeries[0],...fs];
 if(overlayControls?.result===r){
  overlayControls.history?.setVisibleSeries(shown);
  overlayControls.future?.setVisibleSeries(fs);
  overlayControls.joined?.setVisibleSeries(joinedSeries);
  return;
 }
 const start=features.findIndex(f=>f.date===r.queryStart);
 const h=r.history.map((row,i)=>({...row,date:features[start+i]?.date??row.date}));
 overlayControls={result:r};
 overlayControls.history=mountEventRange($('historyChart'),h,shown,{
  title:'현재와 과거 유사사례 중첩 비교',digits:1,researchDates:true,fixedBounds:overlayBounds(h,r.historySeries)
 },{description:'화면에 보이는 날짜만 바뀝니다. 유사사례 검색 구간과 종가 기준은 그대로입니다.'});
 if(r.future?.length){
  const cfg={digits:1,researchDates:true,band:{lower:'p10',upper:'p90',color:'#61d7a8'},emphasisKey:'median'};
  const view={coordinateMode:'ordered',coordinateLabel:'경로 관측점',
   description:'D+는 과거 사례의 후속 관측 순번입니다. 표시 구간과 사례 선택은 전체 표본의 중앙값·범위를 바꾸지 않습니다.'};
  $('futurePanel').hidden=false;
  overlayControls.future=mountEventRange($('futureChart'),r.future,fs,{
   ...cfg,title:'선택 사례 이후 입력 경로 · 전체 검색표본 중앙값/범위',fixedBounds:overlayBounds(r.future,r.futureSeries)
  },view);
  const joined=[...h.map((row,i)=>({...row,...(i===h.length-1?{median:0,p10:0,p90:0}:{})})),...r.future.slice(1)];
  overlayControls.joined=mountEventRange($('pathOverview'),joined,joinedSeries,{
   ...cfg,title:'현재 관측과 과거 사례 후속 경로',fixedBounds:overlayBounds(joined,[r.historySeries[0],...r.futureSeries])
  },view);
 }
}
function setSelection(on){selectedCases=new Set(on?cases.filter(c=>!c.id.startsWith('P')).map(c=>c.id):[]);for(const el of $('overlayChoices').querySelectorAll('input'))el.checked=on;renderOverlay();}
function renderChoices(){const root=$('overlayChoices');root.replaceChildren();for(const c of cases.filter(c=>!c.id.startsWith('P'))){const l=document.createElement('label'),el=document.createElement('input');el.type='checkbox';el.checked=true;el.value=c.id;l.style.color=c.color;l.append(el,document.createTextNode(c.id+'번'));el.onchange=()=>{if(el.checked)selectedCases.add(c.id);else selectedCases.delete(c.id);renderOverlay();};root.append(l);}setSelection(true);}
function renderParts(){if(!full||!partialOptions||$('partialCases').childElementCount)return;const opts=partialOptions,r=full;const parts=partialPatternMatches(features,opts,r,Number($('partLength').value));for(const p of parts){if(!p.matches.length){const d=document.createElement('p');d.textContent=p.id+' '+p.queryStart+' ~ '+p.queryEnd+' · 사례 부족';$('partialCases').append(d);continue;}p.matches.forEach((m,i)=>{const c={...m,id:p.id+(i?'-'+(i+1):''),primary:i===0,color:CASE_COLORS[(Number(p.id.slice(1))-1)%CASE_COLORS.length]};cases.push(c);caseButton($('partialCases'),c);});}
 const remainder=r.window%Number($('partLength').value);$('partialNote').textContent=parts.length?'끝에서 '+researchObservationPeriod(Number($('partLength').value))+'씩 분할 · 각 최대 3건 · 부분 결과는 전체 연구와 분리'+(remainder?' · 시작 부분 '+remainder+'관측일은 짧아 분할 검색 제외':' · 전체 구간 분할 완료'):'현재 선택 기간에는 더 짧은 부분 구간을 선택하세요.';charts();}

if(reopenButton)reopenButton.onclick=()=>{
 refreshReopen();if(reopenButton.disabled)return;
 try{
  const src=data.series[patternRef.ticker];if(src?.status!=='ok')throw Error('선언 지수 자료 미확보');
  const prep=preparePatternReopen(src.rows,patternRef);
  clear();$('symbol').value=patternRef.ticker;$('lookback').value=String(prep.lookback);$('horizon').value=String(prep.horizon);syncRange(prep.range);sourceText();$('analyze').click();
  const hit=findReopenedPattern(full,patternRef,{ticker:$('symbol').value,searchFrom:cutoff()});
  $('researchTab-compare').click();if(hit.coordinateMatch){$('researchCaseDetails').open=true;selectCase(String(hit.index+1),true);reopenStatus.textContent='동일 날짜 후보 '+(hit.index+1)+'번 선택 · 원본 및 모델 조건 동일성 미검증';}
  else{
   const limit=Number($('caseCount').value);
   reopenMore.hidden=limit>=20||full.matches.length<limit;
   reopenStatus.textContent='동일 날짜 후보 미선택 · 기본 표시 후보는 선언 사례가 아님 · 대조 '+full.matches.length+'건'+(reopenMore.hidden?'':' · 더 많은 후보를 검색할 수 있습니다.');
  }
 }catch(e){reopenStatus.textContent='조회 조건 재검색 보류: '+e.message;}
};
function selectCase(id,scroll=false){const c=cases.find(c=>c.id===id);if(!c)return;selectedDetailId=id;syncContextCase();$('openCasePopup').disabled=false;for(const b of document.querySelectorAll('[data-detail-case]'))b.setAttribute('aria-pressed',String(b.dataset.detailCase===id));for(const marker of document.querySelectorAll('[data-case]'))marker.setAttribute('aria-pressed',String(marker.getAttribute('data-case')===id));showCase(c,features,cases,$('symbol').value,{events:linkedDisplayEvents,onEventSelect:selectHistoricalEvent});projectCaseExpandedMarkers(expandedProjector,selectExpandedDetail);if(scroll)$('caseDetail').scrollIntoView({block:'start'});}
function charts(){renderIndexConfluence(range&&!range.latest?null:data,$('symbol').value,pairedMarkerOpts);const s=series(),rows=currentEventRows();$('longStatus').textContent=rows.length?rows[0].date+' ~ '+rows.at(-1).date+' · '+researchTradingPeriod(rows.length)+' · '+s.priceBasis+' · USD / 지수 포인트':'공개 시세 없음';const events=drawHistoryEvents(rows,cases.filter(c=>!c.id.startsWith('P')),{onSelect:id=>selectCase(id,true),queryRange:range});const parts=cases.filter(c=>c.id.startsWith('P')&&c.primary);if(parts.length){const parent=$('recentMap');parent.replaceChildren();const recent=document.createElement('div'),p=document.createElement('div');recent.id='partialRecentMap';p.id='partialLongMap';parent.append(recent,p);drawMappedHistory(recent,rows.filter(r=>r.date>=full.queryStart),parts,{recent:true,onSelect:id=>selectCase(id,true),events,onEventSelect:selectHistoricalEvent,getSelectedCaseId:()=>selectedDetailId});drawMappedHistory(p,rows,parts,{onSelect:id=>selectCase(id,true),events,onEventSelect:selectHistoricalEvent,getSelectedCaseId:()=>selectedDetailId});$('mapLegend').textContent='상단: 전체 선택 사례 및 현재 흰색 구간. 아래: 현재 부분 구간과 과거 대표 사례 P1… 대응. 번호를 누르면 상세 비교.';}else{$('recentMap').replaceChildren();$('mapLegend').textContent=cases.length?'전체 선택 사례 · 현재 흰색 구간 · 번호를 누르면 상세 비교':'';}technicalController=drawTechnicalChart($('technicalChart'),$('technicalControls'),s?.rows.filter(r=>!range||r.date<=range.end)??[],$('symbol').value,{initialCount:range?.length??20,researchDates:true,events,onEventSelect:selectHistoricalEvent,expandedEvents:expandedDisplayEvents,onExpandedSelect:selectExpandedDetail,expandedProjector});}
function sourceText(){
 const label=dataOrigin==='local'?'로컬 입력자료 (실제·가상 여부 미확인)':'1단계 게시 시세';
 const last=series()?.rows.at(-1)?.date;
 const gap=(Date.parse(data.asOf)-Date.parse(last))/86400000;
 const lag=gap>0?' · 파일 기준일보다 '+gap+'일 전 (달력일)':'';
 $('source').textContent=label+' · 파일 기준일 '+data.asOf+' · '+$('symbol').value+' 마지막 입력 관측일 '+(last??'미확보')+lag+' · 실시간 시세 아님 · 파일에 선언된 출처: Yahoo Finance · 최초 가용시점·거래일·권리 미검증';
}
async function autoLoad(){const token=++generation;try{const next=await loadPublicHistory({extended:true});if(token!==generation)return;const ny=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const age=(Date.parse(ny)-Date.parse(next.asOf))/86400000;if(!Number.isFinite(age)||age<0||age>7)throw Error('공개 시세 기준일 지연');data=next;dataOrigin='published';resetRange();sourceText();$('analyze').disabled=false;$('analyze').click();}catch(e){if(token===generation)$('source').textContent='자동 공개 시세 미게시 또는 조회 실패 · 수동 파일 선택 가능';}}
function renderFormation(s,sym){
 const root=$('pfResults');root.replaceChildren();
 try{const r=reviewPatternCalendar(s.rows,{ticker:sym,start:range.start,end:range.end,searchFrom:cutoff()});
 const add=(p,t,v='')=>{const e=document.createElement(t);e.textContent=v;p.append(e);return e;};
 $('pfStatus').textContent=displayResearchTicker(r.ticker)+' · 기준 '+r.end+' · 이전 비교자료 '+r.referenceCount+'개 / 경계·공백 제외 '+r.referenceExcluded+'개 · 선택 구간 '+r.currentCount+'개 / 제외 '+r.currentExcluded+'개';
 add(root,'p','비교 기간 '+r.searchFrom+' ~ '+(r.referenceEnd??'미확보')+' · 일반 구간 중앙값 '+fmt(r.ordinary.medianPct,3)+'% ('+r.ordinary.count+'개)');
 const t=add(root,'table'),h=add(add(t,'thead'),'tr'),b=add(t,'tbody');
 for(const x of ['구분','이전 관측 수','중앙값 %','평균 %','상승 수','일반 대비 %p','선택 구간 관측 수'])add(h,'th',x);
 for(const g of r.groups){const row=add(b,'tr');for(const x of [g.label,g.reference.count,fmt(g.reference.medianPct,3),fmt(g.reference.meanPct,3),g.reference.upCount,fmt(g.medianDifferencePctPoints,3),g.current.count])add(row,'td',String(x));}
 add(root,'h3','완료된 월·분기·연 수익률');
 add(root,'p','검색 시작일부터 선택 종료일까지 직전 기간의 마지막 종가와 비교합니다. 다음 기간 관측으로 끝이 확인된 구간만 포함하며 7일 초과 공백은 제외합니다.');
 for(const group of r.periods){
  const details=add(root,'details'),n=group.periods.length;
  add(details,'summary',group.label+' 단위 · '+n+'개 · 상승 '+group.upCount+'개'+(n?' · 중앙값 '+fmt(group.medianPct,2)+'%':''));
  if(!n)continue;
  const table=add(details,'table'),header=add(add(table,'thead'),'tr'),body=add(table,'tbody');
  for(const label of ['기간','기준 종가일','마지막 종가일','확인일','수익률 %'])add(header,'th',label);
  for(const p of [...group.periods].reverse()){
   const row=add(body,'tr');for(const value of [p.period,p.base,p.end,p.confirmed,fmt(p.returnPct,2)])add(row,'td',String(value));
  }
 }
 add(root,'p','선택 구간 경계 관측: '+(r.currentBoundaries.map(x=>x.date+' '+x.flags.map(k=>r.groups.find(g=>g.id===k).label).join('/')+' '+fmt(x.returnPct,2)+'%').join(' · ')||'없음/미확인'));
 add(root,'p','일반 대비 차이는 양쪽 관측 10개 이상일 때만 표시 · 인과·예측 성능 미검증');
 }catch(e){$('pfStatus').textContent='연구 보류: '+e.message;}
}
let pcPacket=null,pcEpoch=0,pcSourceData=null,pcValid=false,rangeReanalysis=false,advancedActive=false;
let pkDraft=null;
function invalidatePatternExport(){pkDraft=null;$('pkText').textContent='';$('pkSave').disabled=true;$('pkConsent').checked=false;$('pkPreview').disabled=true;$('pkStatus').textContent='분석 및 이용조건 확인 필요';}
function patternExportOptions(){const e=$('pkCase');e.replaceChildren();for(const [i,c] of (full?.matches??[]).entries())e.append(new Option((i+1)+'번 '+c.start+' ~ '+c.end,String(i)));e.disabled=!e.options.length;}
$('pkCase').onchange=invalidatePatternExport;
$('pkConsent').onchange=()=>{pkDraft=null;$('pkText').textContent='';$('pkSave').disabled=true;$('pkPreview').disabled=!$('pkConsent').checked||!full?.matches?.length||pendingDates();};
$('pkPreview').onclick=()=>{pkDraft=null;$('pkText').textContent='';$('pkSave').disabled=true;try{requireAnalyzedConditions();pkDraft=makePatternCase(full,series().rows,{ticker:$('symbol').value,searchFrom:cutoff(),caseIndex:Number($('pkCase').value),contextPacket:pcPacket,asOf:new Date().toISOString(),consent:$('pkConsent').checked}).packet;const c=pkDraft.case;const names=['월초','월말','분기말','연말'];$('pkText').textContent=[displayResearchTicker(c.ticker)+' · 선택 '+c.selected.rank+'/'+c.matchCount,...patternPeriodLines(c),'과거 후속 수익률 '+fmt(c.selected.forwardReturnPct,3)+'% · 최대낙폭 '+fmt(c.selected.maxDrawdownPct,3)+'%','경영주기: '+c.calendar.map((g,i)=>names[i]+' '+g.referenceCount+'개 / 일반 대비 '+fmt(g.medianDifferencePctPoints,3)+'%p').join(' · '),c.context?'기관·위험자료: '+c.context.map(x=>x.date+' 발표 '+x.statementCount+' / 지표 '+x.availableIndicators+'/40').join(' · '):'기관·위험자료 미연결','독립 검증 및 인과 미확인 · 비공개 연구노트용'].join('\n');$('pkStatus').textContent='미리보기 생성 · 원문 및 URL 제외';$('pkSave').disabled=false;}catch(e){$('pkStatus').textContent='내보내기 보류: '+e.message;}};
function requirePatternDraft(){
 try{
  requireAnalyzedConditions();
  if(!pkDraft||!$('pkConsent').checked||$('pkSave').disabled||pkDraft.case.selected.rank!==Number($('pkCase').value)+1)
   throw Error('사례 이용 동의와 미리보기가 필요합니다.');
 }catch(e){invalidatePatternExport();$('pkStatus').textContent=e.message;throw e;}
}
$('pkSave').onclick=()=>{try{requirePatternDraft();}catch{return;}const u=URL.createObjectURL(new Blob([JSON.stringify(pkDraft,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='INVESTLAB-pattern-case-'+pkDraft.case.queryEnd+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);invalidatePatternExport();$('pkStatus').textContent='연구 요약 파일 생성 · 서버 전송 없음';};

function clearContext(preserveRange=false){if(!preserveRange)invalidateFactor("macro");invalidatePatternExport();++pcEpoch;const keep=preserveRange===true&&pcValid&&pcPacket&&pcSourceData===data&&pcPacket.ticker===$('symbol').value&&$('pcConsent').checked&&$('pcReuse').checked;if(!keep){resetMacroChoices();pcPacket=null;pcSourceData=null;pcValid=false;$('pcReuse').checked=false;$('pcReuse').disabled=true;}$('pcFile').value='';$('pcFile').disabled=true;$('pcCase').replaceChildren();$('pcCase').disabled=true;$('pcResults').replaceChildren();$('pcStatus').textContent=keep?'변경 구간 재계산 대기 · 같은 자료만 재사용':'자료 미연결';}
function contextOptions(){const select=$('pcCase');select.replaceChildren();for(const [i,c] of (full?.matches??[]).entries()){const o=document.createElement('option');o.value=String(i);o.textContent=(i+1)+'번 '+c.start+' ~ '+c.end;select.append(o);}const ready=$('pcConsent').checked&&['NDX','SPX'].includes($('symbol').value)&&!!select.options.length;select.disabled=!ready;$('pcFile').disabled=!ready;
 if(ready&&selectedDetailId)syncContextCase();
}
function syncContextCase(){
 const select=$('pcCase');
 if(select.disabled||!full)return;
 const selected=cases.find(c=>c.id===selectedDetailId);
 const index=selected&&!selected.id.startsWith('P')?full.matches.findIndex(m=>
  m.start===selected.start&&m.end===selected.end&&m.outcomeEnd===selected.outcomeEnd):-1;
 if(select.selectedIndex===index)return;
 select.selectedIndex=index;
 invalidatePatternExport();
 $('pcResults').replaceChildren();
 if(index<0){
  $('pcStatus').textContent='부분 패턴 선택 중 · 전체 구간 사례를 선택하면 기관·경제환경 비교를 표시합니다.';
  return;
 }
 if(pcPacket)renderContext();
 else $('pcStatus').textContent='선택 사례 '+(index+1)+'번 · 비교 자료를 선택하세요.';
}
function renderIndicatorComparison(d,c,add,table,row,columns=['최초','비교']){
 const labels={'new-observation':'새 관측',revision:'같은 관측일의 수정본',reused:'같은 근거 재사용',missing:'비교 자료 부족',incompatible:'출처·단위 불일치','older-observation':'관측일 역전',conflict:'같은 버전의 근거 충돌'};
 add(d,'p','각 날짜 UTC 0시까지 가용하다고 입력된 자료를 비교합니다. 같은 근거의 재사용과 수정본은 새 관측으로 세지 않습니다. 이탈 원인은 미확정입니다.');
 const t=table(d,['지표',...columns,'비교 근거','새 관측 차이','수정 차이','단위']);
 for(const i of c.indicators){
  const tr=row(t,[i.label,fmt(i.from,3),fmt(i.to,3),labels[i.basis],fmt(i.change,3),fmt(i.revision,3),i.unit??'미확인']);
  tr.dataset.comparisonBasis=i.basis;
 }
}
function renderContext(){const root=$('pcResults');root.replaceChildren();if(!pcPacket)return;
 if($('pcCase').selectedIndex<0){
  $('pcStatus').textContent='전체 구간 사례를 선택하면 기관·경제환경 비교를 표시합니다.';
  return;
 }
 try{const r=reviewPatternContext(pcPacket,full,{ticker:$('symbol').value,caseIndex:Number($('pcCase').value),asOf:new Date().toISOString(),consent:$('pcConsent').checked});
 pcValid=true;pcSourceData=data;bindMacroChoices(pcPacket);$('pcReuse').disabled=false;
 const add=(p,t,v='')=>{const n=document.createElement(t);n.textContent=v;p.append(n);return n;};
 const table=(p,headers)=>{const w=add(p,'div');w.className='wave-scroll scroll';const t=add(w,'table'),h=add(add(t,'thead'),'tr');for(const x of headers)add(h,'th',x);return add(t,'tbody');};
 const row=(b,values)=>{const tr=add(b,'tr');for(const x of values)add(tr,'td',String(x));return tr;};
 const names={'historical-start':'과거 형성 시작 전','historical-end':'과거 형성 종료일 시작 전','historical-followup':'과거 후속 종료일 시작 전 (사후)','current-start':'현재 시작 전','current-end':'현재 종료일 시작 전'};
 $('pcStatus').textContent='선택 사례 '+(r.caseIndex+1)+'번 · '+full.matches[r.caseIndex].start+' ~ '+full.matches[r.caseIndex].end+' · '+full.queryEnd+' 기준 · 5개 시점 비교 · 원본·가용시점 미인증 · 실제 이탈 원인 미확인';
 const aligned=add(root,'section');
 aligned.id='pcAligned';
 add(aligned,'h3','과거 사례와 선택 구간의 경제환경');
 add(aligned,'p','과거 후속 결과를 제외하고 시작일끼리, 종료일끼리 비교합니다. 표의 차이는 선택 구간에서 과거 사례 값을 뺀 값입니다.');
 for(const pair of r.aligned){
  const past=r.snapshots.find(s=>s.role===pair.from),current=r.snapshots.find(s=>s.role===pair.to);
  const box=add(aligned,'details');
  const count=pair.indicators.filter(i=>i.change!==null).length;
  add(box,'summary',(pair.from==='historical-start'?'시작일':'종료일')+' · '+past.date+' ↔ '+current.date+' · 새 관측 비교 '+count+'개');
  add(box,'p','각 시점까지 가용한 기관 발표 누계 · 과거 '+past.statementCount+'건 / 선택 구간 '+current.statementCount+'건');
  renderIndicatorComparison(box,pair,add,table,row,['과거 사례','선택 구간']);
 }
 for(const s of r.snapshots){const d=add(root,'details');add(d,'summary',names[s.role]+' · '+s.date+' · 선언 가용 발표 '+s.statementCount+'건');
 const t=table(d,['기관','발표일','가용시점','목표','전망','직전 발표 차이','출처']);
 for(const x of s.latest.slice(0,100)){const a=x.record,tr=row(t,[a.institution,a.publishedAt,x.availability.availableAt,a.target+' ('+a.scenario+')',a.value+' '+a.unit,fmt(x.change,3)+' '+(x.changeUnit??''),'']);const l=add(tr.lastElementChild,'a','원문');l.href=a.sourceUrl;l.target='_blank';l.rel='noopener noreferrer';l.referrerPolicy='no-referrer';}
 if(s.linkedPlans.length){
  const plans=add(d,'details');
  add(plans,'summary','전망 보고서와 연결된 공개 투자계획 '+s.linkedPlans.length+'건');
  add(plans,'p','파일에 선언된 계획입니다. 실제 거래나 기관의 매매 의도는 확인되지 않았습니다.');
  for(const p of s.linkedPlans){
   const title={current:'최신 발표',historical:'이전 또는 목표일 경과 발표',conflict:'동시 발표 비교 보류'}[p.status];
   add(plans,'h5',p.institution+' · '+p.statementId+' · '+title);
   add(plans,'p',p.plan).style.overflowWrap='anywhere';
   for(const [label,url,pub,at] of [['투자계획',p.sourceUrl,p.publishedAt,p.availableAt],['전망 보고서',p.reportUrl,p.reportPublishedAt,p.reportAvailableAt]]){
    const line=add(plans,'p',label+' 공개 '+pub+' · 가용 '+at+' · ');
    const a=add(line,'a','원문');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
   }
  }
 }
 if(s.latest.length>100)add(d,'p','최초 100개 발표 표시');
 const q=table(d,['위험분야','자료 있음','오래됨','미확보']);for(const x of s.domains)row(q,[x.label,x.availableForReview,x.stale,x.unavailable]);}
 for(const c of r.comparisons){const d=add(root,'details');add(d,'summary',names[c.from]+' → '+names[c.to]+' · 지표 원값 차이');renderIndicatorComparison(d,c,add,table,row);}
 add(root,'p','원값 변화는 위험방향·기관 의도·인과관계 또는 예측성능이 아닙니다. 자동 모델 반영 없음.');
 }catch(e){resetMacroChoices();invalidateFactor('macro');pcValid=false;$('pcReuse').checked=false;$('pcReuse').disabled=true;$('pcStatus').textContent='검토 보류: '+e.message;}
}
$('pcConsent').onchange=()=>{clearContext();contextOptions();};
$('pcClear').onclick=()=>{$('pcConsent').checked=false;clearContext();};
$('pcCase').onchange=()=>{
 const index=$('pcCase').selectedIndex;
 if(index<0||!full?.matches[index])return;
 selectCase(String(index+1));
 invalidatePatternExport();
 if(pcPacket)renderContext();
 else $('pcStatus').textContent='선택 사례 '+(index+1)+'번 · 비교 자료를 선택하세요.';
};
$('pcFile').onchange=async()=>{resetMacroChoices();invalidateFactor('macro');invalidatePatternExport();const f=$('pcFile').files[0],g=++pcEpoch;pcPacket=null;pcValid=false;pcSourceData=null;$('pcReuse').checked=false;$('pcReuse').disabled=true;$('pcResults').replaceChildren();try{if(!f||f.size>4000000||!$('pcConsent').checked)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(g!==pcEpoch||!$('pcConsent').checked)return;invalidatePatternExport();pcPacket=p;renderContext();}catch(e){if(g===pcEpoch)$('pcStatus').textContent='검토 보류: '+e.message;}};
function invalidateFactor(id){
 $('sixRows').replaceChildren();
 if($('advancedFactorChoices').querySelector('input[value="'+id+'"]:checked'))clearAdvancedFactors();
}
document.addEventListener('derivative-evidence-cleared',()=>invalidateFactor('derivatives'));
function clearAdvancedFactors(preserveRange=false){
 if($('warningWindowStatus'))$('warningWindowStatus').textContent='';
  $('sixRows').replaceChildren(); if(preserveRange!==true)advancedActive=false;$('advancedFactorStatus').textContent='선택 조건 분석 전';$('advancedFactorResults').replaceChildren(); }
for(const f of ADVANCED_PATTERN_FACTORS){
 const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.value=f.id;i.checked=['price','moving-average'].includes(f.id);i.addEventListener('change',clearAdvancedFactors);l.append(i,document.createTextNode(f.label+(f.connected?'':' (자료 연결 미완료)')));$('advancedFactorChoices').append(l);
}
mountPatternModelChoices($('advancedControls'),$('advancedFactorChoices'),$('advancedFactorResearch'));
const flowPanel=mountPatternFlow($('advancedFactorChoices'),()=>invalidateFactor('institution-flow'));
const positionPanel=mountPatternFlow($('advancedFactorChoices'),()=>invalidateFactor('derivatives'),true);
const cycleCheck=$('advancedFactorChoices').querySelector('input[value="institution-cycle"]');
const cycleBox=document.createElement('label'),evaluation=document.createElement('select');
cycleBox.append('연간 성과평가 월말 가정 ',evaluation);cycleBox.hidden=true;evaluation.id='evaluationMonth';
evaluation.add(new Option('지정 안 함',''));
for(let m=1;m<=12;m++)evaluation.add(new Option(m+'월',String(m)));
$('advancedFactorChoices').after(cycleBox);
cycleCheck.addEventListener('change',()=>{cycleBox.hidden=!cycleCheck.checked;});
evaluation.onchange=()=>clearAdvancedFactors();
const macroBox=document.createElement('fieldset');
macroBox.id='advancedMacroChoices';
macroBox.hidden=true;
macroBox.style.minWidth='0';
macroBox.style.overflowWrap='anywhere';
$('advancedFactorChoices').after(macroBox);
const macroCheck=$('advancedFactorChoices').querySelector('input[value="macro"]');
let macroSource=null;
function resetMacroChoices(){
 macroSource=null;macroBox.replaceChildren();macroBox.hidden=true;
}
function bindMacroChoices(packet){
 if(macroSource===packet)return;
 resetMacroChoices();
 const items=macroChoices(packet.risk.bindings);
 if(!items.length)return;
 macroSource=packet;
 const legend=document.createElement('legend');legend.textContent='비교할 경제지표';macroBox.append(legend);
 const guide=document.createElement('p');
 guide.textContent='선택한 모든 지표의 변화 방향이 같은 구간만 찾습니다. 자료가 부족한 지표를 자동으로 제외하지 않습니다.';
 macroBox.append(guide);
 for(const x of items){
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='checkbox';input.checked=true;input.value=x.id;
  label.style.display='block';label.append(input,document.createTextNode(' '+x.label+' · '+x.source+' ('+x.unit+')'));
  macroBox.append(label);
 }
 macroBox.hidden=!macroCheck.checked;
}
macroBox.addEventListener('change',()=>clearAdvancedFactors());
macroCheck.addEventListener('change',()=>{macroBox.hidden=!macroCheck.checked||!macroSource;});
const clearExperiments=mountExperiments($('sixRun'),$('sixRows'),()=>{
 if(!series()||!range||pendingDates())throw Error('기존 시세와 적용된 날짜 구간 필요');
 const risk=macroCheck.checked&&pcValid&&pcSourceData===data&&pcPacket?.ticker===$('symbol').value&&$('pcConsent').checked&&$('pcReuse').checked?pcPacket.risk:null;
 const macroSelection=[...macroBox.querySelectorAll('input:checked')].map(x=>x.value);
 return {prices:series().rows.slice(0,range.endIndex+1),options:{
  ...currentTrackingConfig(),maPeriods:$('maProfile').value==='requested'?REQUESTED_MA_PERIODS:MA_PERIODS,
  evaluationMonth:cycleCheck.checked&&evaluation.value?Number(evaluation.value):null,
  evidence:{consent:true,risk,macroSelection,flow:flowPanel.input(true)}
 }};
});
for(const id of ['pcReuse','patternFlowReuse','windowStart','windowEnd','horizon','threshold','caseCount','lookback','maProfile']){
 $(id).addEventListener('input',clearExperiments);
 $(id).addEventListener('change',clearExperiments);
}
$('advancedFactorRun').onclick=()=>{
 if(pendingDates()){clearAdvancedFactors(true);$('advancedFactorStatus').textContent='날짜 편집 중 · 기간을 적용한 뒤 검색하세요.';return;}
 clearAdvancedFactors();try{
 const s=series();if(!s||!range)throw Error('기존 연구 시세 및 구간 선택 필요');
 const selections=[...$('advancedFactorChoices').querySelectorAll('input:checked')].map(x=>x.value);
 const maPeriods=$('maProfile').value==='requested'?REQUESTED_MA_PERIODS:MA_PERIODS;
 const f=buildTechnicalFeatures(s.rows.slice(0,range.endIndex+1),{includeVolume:s.priceBasis!=='index_close',maPeriods});
 const macroSelection=[...macroBox.querySelectorAll('input:checked')].map(x=>x.value);
 const evidence={consent:true,macroSelection,ratio:positionPanel.ratio(),position:positionPanel.input(rangeReanalysis),flow:flowPanel.input(rangeReanalysis),
  risk:pcValid&&pcSourceData===data&&pcPacket?.ticker===$('symbol').value&&$('pcConsent').checked?pcPacket.risk:null,
  derivatives:derivativePatternInput()};
 const searchOptions={evaluationMonth:cycleCheck.checked&&evaluation.value?Number(evaluation.value):null,ticker:$('symbol').value,maPeriods,asOf:range.end,queryEnd:range.end,priceBasis:s.priceBasis,window:range.length,horizon:Number($('horizon').value),crashThresholdPct:Number($('threshold').value),searchFrom:cutoff(),maxMatches:Number($('caseCount').value),minMatches:3};
 const r=compareAdvancedPatternFactors(f,selections,{...searchOptions,evidence});
 const root=$('advancedFactorResults');
 const reasons={missing:'가용 자료 부족·유효기간 초과',reused:'동일 관측 재사용 또는 수정본만 존재',asynchronous:'ES·NQ 기준일 불일치',different:'변화 방향 불일치'};
 if(r.status==='NO_POINT_IN_TIME_EVIDENCE'){
  advancedActive=true;
  const d=r.detail,issues={absent:'마감 전 확인 가능한 자료 없음',unverified:'최초 가용 시각 미확인',stale:'유효기간 경과',
   'invalid-identity':'버전 또는 근거 식별자 누락','missing-value':'최근 관측값 누락','invalid-value':'유효하지 않은 값',
   'ambiguous-latest':'동시각의 서로 다른 최신 버전','conflicting-version':'동일 버전 내용 충돌',
   same:'시작과 종료에 동일한 관측 재사용',revision:'같은 관측일의 수정본만 존재','pre-window':'구간 내 신규 포지션 관측 없음'};
  if(!d)throw Error(reasons[r.reason]);
  const at=d.endpoint==='start'?'시작 '+r.queryStart:d.endpoint==='end'?'종료 '+r.queryEnd:'양 끝 비교';
  const age=d.issue==='stale'?' (전일 기준 '+d.ageDays+'일, 허용 '+d.maxAgeDays+'일)':'';
  throw Error(d.label+' · '+at+' · '+(issues[d.issue]||reasons[r.reason])+age);
 }
 if(r.status==='NO_CONFIRMED_WAVE'){advancedActive=true;throw Error('구간 안에서 확인된 3% 파동 전환 없음 · 다른 조건으로 대체하지 않습니다.');}
 if(r.status==='UNCONNECTED_FACTORS'){
  const guide={'institution-flow':'기관 투자동향 파일과 지수, 구간 재비교 동의 확인',macro:'기관 전망·위험분야 비교에서 같은 지수의 자료 연결 필요',derivatives:positionPanel.ratio()?'선택한 파생상품 비율 파일과 구간 재비교 동의 확인':'선물 연구에서 CFTC 자산운용사 ES·NQ 선물 전용 자료 연결 필요'};
  throw Error('자료 연결 미완료: '+r.missing.map(id=>guide[id]??ADVANCED_PATTERN_FACTORS.find(x=>x.id===id).label).join(', '));
 }
 if(r.status==='MISSING_SELECTED_FEATURES'){
  advancedActive=true;throw Error('선택 요소 관측자료 부족 또는 지수 거래량 미제공 · 대체 없음');
 }
 if(!['RESEARCH_ONLY','INSUFFICIENT_MATCHES'].includes(r.status))throw Error('선택 구간 연구자료 부족: '+r.status);
 advancedActive=true;$('advancedFactorStatus').textContent='별도 연구 '+r.queryStart+' ~ '+r.queryEnd+' · 실제 '+r.matchCount+'개 사례 / 후보 '+r.candidateCount+' · 독립 검증 전';
 function showEvidence(items,title){
  const box=document.createElement('details');box.dataset.patternEvidence=title;box.style.overflowWrap='anywhere';
  const summary=document.createElement('summary');summary.textContent=title+' · 관측일과 자료 가용 시각';box.append(summary);
  for(const x of items){
   const p=document.createElement('p');
   p.textContent=x.label+' ('+x.source+' · '+x.unit+') · '+(x.direction>0?'증가':x.direction<0?'감소':'불변')+' · '+x.from+' (버전 '+x.fromVersion+' · 공표 '+x.fromPublished+' · 가용 '+x.fromAvailable+') → '+x.to+' (버전 '+x.toVersion+' · 공표 '+x.toPublished+' · 가용 '+x.toAvailable+')';
   if(x.fromRef)p.textContent+=' · '+x.fromValue+' → '+x.toValue+' · 근거 '+x.fromRef+' → '+x.toRef;
   box.append(p);
  }
  root.append(box);
 }
 if(r.evidence){
  if(selections.includes('macro')){
   const note=document.createElement('p');note.dataset.macroScope='selected';
   const all=macroChoices(pcPacket.risk.bindings),omitted=all.filter(x=>!macroSelection.includes(x.id));
   note.textContent='경제지표 '+macroSelection.length+'/'+all.length+'개 사용'+(omitted.length?' · 선택 제외 '+omitted.map(x=>x.label).join(', '):'');
   root.append(note);
  }
  const p=document.createElement('p');p.textContent='시작일과 종료일 각각 UTC 0시 전 가용한 서로 다른 관측의 증감 방향을 비교합니다. '+(selections.includes('derivatives')&&!positionPanel.ratio()?'ES·NQ 선물 순포지션이며 현물 매매가 아닙니다. ':'')+(r.filterOnly?'일치 사례 최근 순':'일치 사례 거리순');
  root.append(p);
  showEvidence(r.evidence,'기준 구간');
  const audit=document.createElement('p');audit.textContent='시점 비교 제외 · '+Object.entries(r.excludedEvidence).map(([k,n])=>reasons[k]+' '+n+'건').join(' · ');root.append(audit);
 }
 if(r.cycle){
  const p=document.createElement('p');p.dataset.advancedCycle=r.cycle.key;
  const labels={evaluation:'평가월 말 가정',year:'연말',quarter:'분기말',month:'월말'};
  const dates=r.cycle.dates.map((date,i)=>date+' '+labels[r.cycle.kinds[i]]);
  p.textContent=(r.cycle.evaluationMonth?'연간 평가월 '+r.cycle.evaluationMonth+'월 가정 · ':'')+'달력 경계 · '+(dates.join(' → ')||'기간 안에 없음')+' · 다른 경계 순서·개수 '+r.otherCycle+'개 제외 · '+(r.filterOnly?'일치 사례 최근 순':'일치 사례 거리순')+' · 휴일 포함, 연말·분기말은 한 번만 분류합니다. 마지막 거래일·기관 성과평가·실제 매매는 미확인입니다.';
  root.append(p);
 }
 if(r.wave){
  const w=r.wave,p=document.createElement('p');p.dataset.advancedWave=w.key;
  p.textContent='종가 '+w.thresholdPct+'% 전환 · '+(w.first==='HIGH'?'고점':'저점')+'부터 교대로 '+w.count+'개 · 마지막 확인 '+w.confirmedDate+' · 미확정 '+r.noPivot+'개 제외 · 다른 순서·개수 '+r.otherWave+'개 제외 · '+(r.filterOnly?'같은 구조 중 최근 순':'같은 구조 안에서 선택 요소의 거리순');
  root.append(p);
 }
 for(const [key,value] of Object.entries(r.weights)){if(!value)continue;const p=document.createElement('p');p.dataset.advancedWeight=key;p.textContent=({price:'주가',gap:'이평 이격',slope:'이평 기울기',order:'이평 배열',volume:'거래량'}[key])+': '+fmt(value*100)+'% (실험 가중치)';root.append(p);}
 for(const m of r.matches){const p=document.createElement('p');p.dataset.advancedCase=m.start+'|'+m.end;p.textContent=m.start+' ~ '+m.end+' · 결과 관측 종료 '+m.outcomeEnd+(r.filterOnly?'':' · 거리 '+fmt(m.distancePct,3))+' · 이후 '+fmt(m.forwardReturnPct)+'%';root.append(p);if(m.evidence)showEvidence(m.evidence,m.start+' ~ '+m.end);}
 const p=document.createElement('p');p.textContent=r.statistics?'과거 사례 중앙 수익률 '+fmt(r.statistics.medianReturnPct)+'% · 실제 미래 확률 아님':'최소 3개 표본 부족 · 집계 보류';root.append(p);
 mountAdvancedReplay(root,r,s,f,searchOptions);
 }catch(e){$('advancedFactorStatus').textContent='검색 보류: '+e.message;}};
function mountAdvancedReplay(root,result,source,history,options){
 if(!result.statistics||range.latest)return;
 const snapshot=freezeAdvancedReplay(result,source.rows[range.endIndex]);
 const button=document.createElement('button'),out=document.createElement('div');
 button.id='advancedReveal';button.type='button';
 button.textContent='고급 검색 이후 실제 '+snapshot.horizon+'관측점 비교';
 out.id='advancedActual';out.setAttribute('aria-live','polite');
 let priceSnapshot=null,compare=null;
 if(result.selected.some(x=>x!=='price')){
  compare=document.createElement('button');compare.type='button';
  compare.id='advancedPriceCompare';compare.textContent='같은 기간의 주가 단독 사례와 비교';
  const scope=document.createElement('p');scope.id='advancedSampleScope';
  root.append(compare,scope);
  compare.onclick=()=>{
   if(!compare.isConnected||button.disabled||pendingDates()||series()!==source||range.end!==snapshot.queryEnd)return;
   compare.disabled=true;
   try{
    const price=compareAdvancedPatternFactors(history,['price'],options);
    if(!price.statistics){scope.textContent='주가 단독 표본 부족 · 두 조건의 오차 비교 보류';return;}
    const frozen=freezeAdvancedReplay(price,history.at(-1));
    const x=compareFrozenSelections(snapshot,frozen);
    priceSnapshot=frozen;
    scope.textContent='공통 사례 '+x.common+'건 · 선택 조건에만 '+x.selectedOnly+'건 · 주가 단독에만 '+x.priceOnly+'건 · 주가 단독 중앙값 '+fmt(price.statistics.medianReturnPct)+'% · 각 조건의 전체 선정 표본 기준입니다.';
   }catch(err){scope.textContent='비교 보류 · '+err.message;}
  };
 }
 root.append(button,out);
 button.onclick=()=>{
  out.replaceChildren();
  if(!button.isConnected||pendingDates()||series()!==source||range.end!==snapshot.queryEnd){
   out.textContent='분석 기간을 적용한 뒤 다시 검색하세요.';return;
  }
  try{
   const r=revealAdvancedReplay(snapshot,source.rows);
   if(!r){out.textContent='후속 관측 부족 또는 공백 · 전체 기간 비교 보류';return;}
   const paired=priceSnapshot?pairedReplaySteps(r,revealAdvancedReplay(priceSnapshot,source.rows)):null;
   const note=document.createElement('p');
   note.textContent=snapshot.queryEnd+' 기준 · 고정 사례 '+r.count+'건 · 이후 실제 변화율에서 과거 중앙값을 뺀 차이입니다. 과거 최저·최고는 예측 구간이 아닙니다.';
   out.append(note);
   const positions={below:'과거 최저 미만',inside:'과거 범위 안',above:'과거 최고 초과'};
   if(paired){
    const guide=document.createElement('p');guide.textContent='절대오차 차이 = 선택 조건 − 주가 단독. 음수는 선택 조건의 오차가 더 작았다는 뜻입니다.';out.append(guide);
   }
   for(const [i,x] of r.steps.entries()){
    const p=document.createElement('p');p.dataset.actualOffset=x.offset;
    p.textContent=x.date+' (+'+x.offset+') · 실제 '+fmt(x.value)+'% · 과거 중앙값 '+fmt(x.medianPct)+'% · 차이 '+fmt(x.difference)+'%p · 같은 방향 '+x.same+'/'+r.count+'건 · '+positions[x.position]+' ('+fmt(x.low)+' ~ '+fmt(x.high)+'%) · 실제 최대 낙폭 '+fmt(x.drawdown)+'%';
    out.append(p);
    if(paired){
     const y=paired[i],q=document.createElement('p');q.dataset.pairedOffset=x.offset;
     q.textContent='주가 단독 중앙값 '+fmt(y.priceMedian)+'% · 절대오차 선택 '+fmt(y.selectedError)+'%p / 주가 단독 '+fmt(y.priceError)+'%p · 차이 '+fmt(y.delta)+'%p';
     out.append(q);
    }
   }
   if(compare)compare.disabled=true;
   button.disabled=true;
  }catch(err){out.textContent='비교 보류 · '+err.message;}
 };
}


const clear=(preserveRange=false)=>{officialSepContext.setContexts([]);cancelBatch();episodeSample=null;setResearchComposeSelection('09',null);clearAdvancedFactors(preserveRange);refreshReopen();clearExpandedPatternMaps();technicalController=null;linkedDisplayEvents=[];clearContext(preserveRange);setFormationEvidenceContext(null,null);$('pkCase').replaceChildren();$('pkCase').disabled=true;$('pfResults').replaceChildren();$('pfStatus').textContent='유사 패턴 분석 후 연구 결과 표시';closeCasePopup();selectedDetailId=null;$('openCasePopup').disabled=true;$('caseRawRows').replaceChildren();full=null;trackingConfig=null;overlayControls=null;if(range&&series())$('latestWindow').disabled=false;cases=[];features=[];partialOptions=null;trackingEpoch++;clearFrozenPath();$('trackingRows').replaceChildren();$('batchPattern').disabled=$('comparePattern').disabled=true;selectedCases=new Set();$('pastOutcomePanel').hidden=true;clearFollowupChart('actualOutcomeChart');$('outcomeRepeat').replaceChildren();$('outcomeStatus').textContent='';$('overlayChoices').replaceChildren();$('result').hidden=true;$('caseDetail').hidden=true;for(const id of ['patternFollowupRows','matches','metrics','historyChart','futureChart','topCases','partialCases','caseCurrent','casePast','caseActualCurrent','caseActualPast','caseVolume','caseFuture','recentMap','mapLegend'])$(id).replaceChildren();$('futurePanel').hidden=true;$('pathOverview').replaceChildren();$('pathNote').textContent='';};
const add=(label,value)=>{const div=document.createElement('div');div.className='metric';const s=document.createElement('span'),b=document.createElement('strong');s.textContent=label;b.textContent=value;div.append(s,b);$('metrics').append(div);};
function caseButton(root,c){const b=document.createElement('button');b.type='button';b.dataset.detailCase=c.id;b.setAttribute('aria-pressed','false');b.style.borderLeft='4px solid '+c.color;const a=document.createElement('strong'),s=document.createElement('small');a.textContent=c.id+' · '+c.queryStart+' ~ '+c.queryEnd;s.textContent='↔ '+c.start+' ~ '+c.end+' · 거리 '+fmt(c.distancePct,2);b.append(a,s);b.onclick=()=>selectCase(c.id,true);root.append(b);}
$('file').addEventListener('change',async()=>{const token=++generation;clearPriorPrices();autoTrackingData=null;$('trackLaterAnalyses').checked=false;data=null;dataOrigin=null;refreshReopen();syncRange(null);clear();charts();$('analyze').disabled=true;$('source').textContent='';$('status').textContent='';try{const file=$('file').files[0];if(!file)return;if(file.size>5_000_000)throw Error('공개 연구자료 크기 제한 초과');const next=validateResearchDataset(JSON.parse(await file.text()),{maxRows:12000});if(token!==generation)return;data=next;dataOrigin='local';resetRange();sourceText();$('analyze').disabled=false;charts();refreshReopen();}catch(e){if(token===generation)$('status').textContent='자료 읽기 중단: '+e.message;}});
for(const id of ['symbol','window','horizon','threshold','lookback','method','partLength','maProfile','caseCount'])$(id).addEventListener('change',()=>{const prev=range;
 if(id==='window'&&prev&&(pendingDates()||prev.endIndex+1<Number($('window').value))){
  $('window').value=PATTERN_PERIODS.includes(prev.length)?String(prev.length):'custom';
  $('windowStatus').textContent=pendingDates()?'먼저 편집 중인 날짜를 적용하세요.':'적용된 종료일까지 관측일이 부족합니다. '+describeCommittedRange();
  return;
 }
 if(id==='window'&&prev&&data&&series()){
  const length=Number($('window').value);
  if(Number.isInteger(length)&&length>=3&&length<=240&&length<=prev.endIndex+1){
   clear(true);syncRange(patternWindow(series().rows,{length,endIndex:prev.endIndex}),true);describe();sourceText();runRangeAnalysis();return;
  }
 }
 clear();if(id==='symbol')resetRange();if(id==='window'){const s=series(),length=Number($('window').value);if(s&&Number.isInteger(length)&&length<=s.rows.length)syncRange(patternWindow(s.rows,{length,endIndex:Math.max(length-1,prev?.endIndex??s.rows.length-1)}));else resetRange();}describe();if(data)sourceText();charts();$('status').textContent='조건 변경 · 다시 분석하세요.';});
$('analyze').onclick=()=>{if(!data)return;if(pendingDates()){previewDates();$('windowStatus').scrollIntoView({block:'nearest'});return;}clear(rangeReanalysis);try{
 const sym=$('symbol').value,s=series();if(!s||!range){$('status').textContent='해당 종목 시세 확보 실패';charts();return;}
 const maPeriods=$('maProfile').value==='requested'?REQUESTED_MA_PERIODS:MA_PERIODS;
 features=buildTechnicalFeatures(s.rows.slice(0,range.endIndex+1),{includeVolume:s.priceBasis!=='index_close',maPeriods:RESEARCH_MA_PERIODS});const opts={maPeriods,asOf:range.end,queryEnd:range.end,priceBasis:s.priceBasis,window:range.length,horizon:Number($('horizon').value),crashThresholdPct:Number($('threshold').value),method:$('method').value,searchFrom:cutoff(),features,displayCount:Number($('caseCount').value)};
 const r=prepareResearchView(data,sym,opts);full=r;trackingConfig=currentTrackingConfig();previewDates();setFormationEvidenceContext(r,sym);renderFormation(s,sym);contextOptions();patternExportOptions();
 const labels={RESEARCH_ONLY:'과거 사례 분석 완료 · 연구용',INSUFFICIENT_MATCHES:r.matches?.length?'유사 사례 부족 · 집계 통계 보류':'유사 사례 없음 · 집계 통계 보류',INSUFFICIENT_HISTORY:'시세 이력 부족',MISSING_QUERY_SESSIONS:'현재 관측 구간 시세 누락',STALE_HISTORY:'시세 지연 · 분석 보류',UNAVAILABLE:'해당 종목 시세 확보 실패'};
 $('status').textContent=labels[r.status]||'분석 보류';if(!['RESEARCH_ONLY','INSUFFICIENT_MATCHES'].includes(r.status)){charts();if(rangeReanalysis&&advancedActive)$('advancedFactorRun').click();return;}
 cases=r.matches.map((m,i)=>({...m,id:String(i+1),color:PATTERN_COLORS[i]}));for(const c of cases)caseButton($('topCases'),c);
 partialOptions=opts;$('partialNote').textContent='상세 부분구간을 열 때 계산합니다.';$('topCaseTitle').textContent='선택 '+$('caseCount').value+'건 중 실제 '+r.matches.length+'건';
 $('result').hidden=false;charts();add('유사 사례 수',fmt(r.matchCount,0)+' / '+$('caseCount').value+'건');add('과거 하락 관측 빈도',r.statistics?fmt(r.statistics.observedCrashFrequencyPct)+'%':'보류');add('이후 중앙 수익률',r.statistics?fmt(r.statistics.medianReturnPct)+'%':'보류');add('이후 10~90백분위',r.statistics?fmt(r.statistics.p10ReturnPct)+'% ~ '+fmt(r.statistics.p90ReturnPct)+'%':'보류');
 $('limits').textContent='분석 '+r.queryStart+' ~ '+r.queryEnd+' · 후보 '+fmt(r.candidateCount,0)+'건 · 기술적 거리 ≤ '+r.maxDistancePct+' · 최소 '+r.minMatches+'개 기술통계 표본 (기존 20건 집계 기준과 별개) · 이후 '+researchTradingPeriod(r.horizon)+' 중 -'+r.crashThresholdPct+'% 기준 · '+(r.periods?.length?'이평선 '+r.periods.join('/')+'일':'가격만 또는 이평선 미확보')+' · '+(r.volumeUsed?'거래량 반영':'거래량 미반영')+' · 복합 거리의 실험 가중치 '+Object.entries(r.weights).filter(([,v])=>v>0).map(([k,v])=>({price:'가격',gap:'이격',slope:'기울기',order:'배열',volume:'거래량'}[k])+' '+fmt(v*100,0)+'%').join(', ');
 episodeSample=null;
 if(r.selectionAudit){
  const a=r.selectionAudit;
  $('limits').textContent+=' · 거리 초과 '+a.outside+'건 · 관측·후속 기간 중복 제외 '+a.overlap+'건 · 선정 '+a.selected+'건 · 정원 도달 후 미검토 '+a.unexamined+'건';
  episodeSample=separatePatternEpisodes(s.rows,sym,r,opts.searchFrom);
  if(episodeSample){
   const note=document.createElement('span');
   note.dataset.episodeSample='true';
   note.textContent=' · 별도 비교 표본 '+episodeSample.matches.length+'건. 같은 하락 구간과 겹친 사례 중 거리가 가장 가까운 사례를 우선합니다. 제외 순위 '+(episodeSample.excluded.join(', ')||'없음')+'. 기존 표본은 유지하며 빈자리를 채우지 않습니다.';
   $('limits').append(note);
  }
 }
 renderChoices();
 if(r.future?.length){const up=r.matches.filter(m=>m.forwardReturnPct>0).length,down=r.matches.filter(m=>m.forwardReturnPct<0).length;$('pathNote').textContent='마지막 관측일 '+r.queryEnd+' · 이후 D+는 상대 거래일 · '+r.matches.length+'개 과거 사례 중 상승 '+up+' / 하락 '+down+' / 보합 '+(r.matches.length-up-down)+' · 실제 미래 확률 아님 · 선택 해제는 표시만 변경하며 통계는 전체 검색표본 유지';}
 renderFollowup(r);
 for(const m of r.matches){const tr=document.createElement('tr');for(const v of [m.rank,m.start,m.end,m.outcomeEnd,fmt(m.distancePct,2),fmt(m.forwardReturnPct)+'%',fmt(m.worstFromStartPct)+'%',fmt(m.maxDrawdownPct)+'%',m.crashObserved?'관측':'없음']){const td=document.createElement('td');td.textContent=v;tr.append(td);}$('matches').append(tr);}
 if(cases.length)selectCase(cases[0].id);if(rangeReanalysis&&cases.length&&pcPacket&&pcValid&&$('pcReuse').checked)renderContext();if(rangeReanalysis&&advancedActive)$('advancedFactorRun').click();if($('partialResearch').open)renderParts();$('batchPattern').disabled=$('comparePattern').disabled=!baseline;$('reviewFrozenPath').disabled=!baseline;
 if(baseline&&$('trackLaterAnalyses').checked){
  if(autoTrackingData!==data){
   $('trackLaterAnalyses').checked=false;
   $('trackingStatus').textContent='입력 자료 변경으로 자동 추가를 껐습니다.';
  }else if(trackingHistory.length>=PATTERN_CHECKPOINT_LIMIT){
   $('trackLaterAnalyses').checked=false;
   autoTrackingData=null;
   $('trackingStatus').textContent='비교 이력 30건에 도달해 자동 추가를 껐습니다. 기존 기록을 유지합니다.';
  }else if(full.queryEnd<=(trackingHistory.at(-1)??baseline).queryEnd){
   $('trackingStatus').textContent='기존 기준일 또는 이전 날짜입니다. 비교 이력을 유지합니다.';
  }else recordComparison(true);
 }
 if(!range.latest&&r.queryEnd){$('pastOutcomePanel').hidden=false;$('revealOutcome').disabled=false;}
 officialSepContext.setContexts([{ticker:sym,date:r.queryEnd}]);
 setResearchComposeSelection('09',{ticker:sym,base:r.queryEnd,from:r.queryStart,window:r.window,horizon:r.horizon});
 }catch(e){clear();charts();$('status').textContent='분석 중단: '+e.message;}};
function renderFollowup(r){
 $('patternFollowupRows').replaceChildren();
 const pct=v=>v===null?'—':fmt(v)+'%',when=v=>v?String(v.hitCount)+' / '+String(v.notReachedCount):'—';
 const times=v=>v&&v.medianSession!==null?fmt(v.medianSession,1)+' ('+v.minSession+'~'+v.maxSession+')':'—';
 for(const f of summarizePatternFollowup(r,{sidewaysBandPct:Number($('patternSidewaysBand').value)})){
  const tr=document.createElement('tr');tr.dataset.sessions=String(f.sessions);
  const status={'outside-selected-horizon':'선택 기간 밖','insufficient-cases':'표본 부족','descriptive-only':'과거 연구용'}[f.status],b=f.boundaryEvents;
  for(const v of [(researchPeriodLabel(f.sessions)?researchPeriodLabel(f.sessions)+' ('+f.sessions+' 관측일)':f.sessions+' 관측일'),f.count,pct(f.medianReturnPct),pct(f.minReturnPct)+' / '+pct(f.maxReturnPct),pct(f.medianMddPct)+' / '+pct(f.worstMddPct),f.upCount===null?'—':f.upCount+' / '+f.flatCount+' / '+f.downCount,status,when(b?.lowBreak),times(b?.lowBreak),when(b?.highBreak),times(b?.highBreak),b?b.sidewaysCount+' / '+b.bandExit.hitCount:'—',times(b?.bandExit),b?'독립 표본·가용성 미검증':status==='과거 연구용'?'형성경로 미확보 / 빈도 보류':'빈도 보류']){
   const td=document.createElement('td');td.textContent=v;tr.append(td);
  }
  $('patternFollowupRows').append(tr);
 }
}
$('patternSidewaysBand').onchange=()=>{if(full&&!$('result').hidden)renderFollowup(full);};
for(const id of ['windowStart','windowEnd'])$(id).oninput=previewDates;
$('applyWindow').onclick=()=>{
 if(!range)return;
 let next;
 try{next=patternWindowByDates(series().rows,$('windowStart').value,$('windowEnd').value);}
 catch(e){
  const hint=[$('windowStart').value,$('windowEnd').value].map(d=>[d,patternDayLabel(d)]).filter(([,v])=>['주말','휴장 예정일'].includes(v)).map(([d,v])=>d+' '+v).join(' · ');
  $('windowStart').value=range.start;
  $('windowEnd').value=range.end;
  previewDates();
  $('windowStatus').textContent='변경하지 않았습니다. '+(hint?hint+' · ':'')+e.message+' · 적용 중인 기간 '+describeCommittedRange();
  return;
 }
 clear(true);syncRange(next,true);runRangeAnalysis();
};
$('windowSlider').oninput=()=>moveRange(Number($('windowSlider').value),false);
$('windowSlider').onchange=()=>moveRange(Number($('windowSlider').value),true);
$('prevWindow').onclick=()=>moveRange(Math.max(range.length-1,range.endIndex-range.length),true);
$('nextWindow').onclick=()=>moveRange(Math.min(series().rows.length-1,range.endIndex+range.length),true);
$('latestWindow').onclick=()=>moveRange(series().rows.length-1,true);
$('selectAllCases').onclick=()=>setSelection(true);$('clearAllCases').onclick=()=>setSelection(false);
$('partialResearch').ontoggle=()=>{if($('partialResearch').open)renderParts();};
function renderOutcomeRepeat(actual){
 const r=reviewOutcomeRepeat(full,actual);if(!r)return;
 const root=$('outcomeRepeat');
 const add=(parent,tag,value='')=>{const el=document.createElement(tag);el.textContent=value;parent.append(el);return el;};
 add(root,'h3','이후 흐름이 얼마나 반복됐나요?');
 add(root,'p','선정한 과거 '+r.count+'건과 기준일 이후 등락 방향을 비교합니다. 보합은 보합끼리만 집계합니다. 방향 일치는 예측 적중률이 아닙니다.');
 const table=add(root,'table'),head=add(add(table,'thead'),'tr'),body=add(table,'tbody');
 for(const label of ['관측일','일자','실제 %','같은 방향','과거 중앙값 %','차이 %p','최대 낙폭 %'])add(head,'th',label);
 for(const step of r.steps){
  const row=add(body,'tr');
  for(const v of ['D+'+step.offset,step.date,fmt(step.value,2),step.same+' / '+r.count,step.medianPct===null?'—':fmt(step.medianPct,2),step.difference===null?'—':fmt(step.difference,2),fmt(step.drawdown,2)])add(row,'td',v);
 }
 if(episodeSample){
  const n=episodeSample.matches.length;
  const result=reviewOutcomeRepeat({...full,matches:episodeSample.matches},actual)?.steps.at(-1);
  const end=r.steps.at(-1);
  const box=add(root,'div');box.dataset.episodeComparison='true';
  add(box,'h4','같은 하락 구간을 한 번만 포함한 결과');
  add(box,'p','검색 범위 안에서 직전 60관측일 고점 대비 8% 하락으로 시작한 구간을 사용합니다. 사례 시작부터 후속 종료까지의 중복을 비교하며 경제적 독립성은 미확인입니다.');
  add(box,'p','D+'+end.offset+' 실제 '+fmt(end.value,2)+'% · 기존 중앙값 '+(end.medianPct===null?'미표시':fmt(end.medianPct,2)+'%')+' · 별도 표본 '+n+'건'+(result?.medianPct!=null?' 중앙값 '+fmt(result.medianPct,2)+'% · 실제와 차이 '+fmt(result.difference,2)+'%p':' · 3건 미만으로 중앙값 미표시')+(n<20?' · 20건 미만 탐색용':''));
 }
 add(root,'p','최대 낙폭은 기준 종가부터 각 관측일까지의 고점 대비 하락폭입니다. 3건 미만은 중앙값과 차이를 생략합니다. 20건 미만은 소표본 탐색용입니다.');
}
$('revealOutcome').onclick=()=>{clearFollowupChart('actualOutcomeChart');$('outcomeRepeat').replaceChildren();try{const a=revealPatternOutcome(series().rows,full);if(!a){$('outcomeStatus').textContent='이후 분석기간 전체 관측자료 미확보';return;}renderOutcomeRepeat(a);const summary=full.future??[],rows=a.map((r,i)=>({...r,median:summary[i]?.median??null}));mountFollowupRange('actualOutcomeChart',rows,[{key:'actual',label:'이후 입력 수익률 (%)'},{key:'median',label:'기존 사례 중앙값 (%)',dashed:true}],{title:'분석 완료 후 공개한 입력 경로',researchDates:true},a[0].date,a.at(-1).date);$('outcomeStatus').textContent='이후 입력 관측 '+a[0].date+' ~ '+a.at(-1).date+' · '+fmt(a.at(-1).actual)+'% · 당시 가용성 미검증 사후 연구';}catch(e){$('outcomeStatus').textContent=e.message;}};
function restoreCaseDetail(){const detail=$('caseDetail');if(detail.parentNode!==$('caseDetailHome'))$('caseDetailHome').append(detail);}
function closeCasePopup(){if($('casePopup').open)$('casePopup').close();restoreCaseDetail();}
$('openCasePopup').onclick=()=>{if(!selectedDetailId||$('caseDetail').hidden)return;$('casePopupContent').append($('caseDetail'));$('casePopup').showModal();selectCase(selectedDetailId);};
$('closeCasePopup').onclick=closeCasePopup;$('casePopup').onclose=restoreCaseDetail;
function currentTrackingConfig(){return {ticker:$('symbol').value,priceBasis:series()?.priceBasis,window:range.length,horizon:Number($('horizon').value),caseCount:Number($('caseCount').value),method:$('method').value,maProfile:$('maProfile').value,lookback:Number($('lookback').value),threshold:Number($('threshold').value),distanceLimit:8,source:data?.source};}

function requireAnalyzedConditions(){
 if(!trackingConfig||!range||pendingDates()||full?.queryEnd!==range.end||JSON.stringify(currentTrackingConfig())!==JSON.stringify(trackingConfig))
  throw Error('검색조건 또는 날짜가 변경됐습니다. 다시 분석하세요.');
}
function trackingSnapshot(){
 requireAnalyzedConditions();
 return freezePatternSnapshot(full,trackingConfig);
}
function showTrackingConditions(c){
 $('trackingRestoreControls').hidden=!c;
 $('restorePattern').disabled=!c;
 $('trackingConditions').textContent=c?[
  '최초 조건 '+displayResearchTicker(c.ticker),c.window+'거래일',c.horizon+'일 후',c.caseCount+'건',
  c.method==='price'?'가격':'기술 지표',c.lookback===40?'2000년 이후':c.lookback+'년',
  '급락 기준 '+c.threshold+'%','적용 이평선 '+(c.effectivePeriods.join('·')||'없음'),
  '거래량 '+(c.volumeUsed?'포함':'제외')
 ].join(' / '):'';
}
$('restorePattern').onclick=()=>{
 const c=baseline?.config,s=series(),status=$('status');
 if(!c||!s||!range||c.ticker!==$('symbol').value||c.priceBasis!==s.priceBasis||c.source!==data.source){
  status.textContent='최초 기록과 같은 종목과 가격 기준의 자료를 선택하세요.';return;
 }
 if(pendingDates()){status.textContent='입력 중인 날짜를 먼저 적용하거나 되돌리세요.';return;}
 const keys=['horizon','caseCount','method','maProfile','lookback','threshold'];
 if(keys.some(k=>![...$(k).options].some(o=>o.value===String(c[k])&&!o.disabled))){
  status.textContent='현재 화면에서 지원하지 않는 최초 검색조건입니다.';return;
 }
 if(range.endIndex+1<c.window){status.textContent='최초 관측 길이를 확보할 수 있는 이후 기준일을 선택하세요.';return;}
 const next=patternWindow(s.rows,{length:c.window,endIndex:range.endIndex});
 autoTrackingData=null;$('trackLaterAnalyses').checked=false;
 clear();
 for(const k of keys)$(k).value=String(c[k]);
 syncRange(next);describe();sourceText();charts();
 $('status').textContent='최초 검색조건 복원 · 기준일과 기록 유지 · 자동 기록 해제 · 다시 분석하세요.';
 $('trackingStatus').textContent='기준일 '+range.end+'과 기존 기록 유지 · 자동 기록 해제 · 다시 분석한 뒤 실제 적용 항목을 비교하세요.';
};
let replayHistory=[];
function replayLabel(date){
 const entry=replayHistory.find(x=>x.queryEnd===date);
 return entry?(entry.mode==='gap'?' · 중간 복원':' · 일괄 계산'):'';
}
function setBaseline(next){replayHistory=[];clearPriorPrices();autoTrackingData=null;$('trackLaterAnalyses').checked=false;$('trackLaterAnalyses').disabled=!next;baseline=next;showTrackingConditions(next?.config);clearFrozenPath();trackingHistory=[];fixedTrackingHistory=[];episodeHistory=[];resetCaseTimeline();renderEpisodeHistory();$('fixedTrackingRows').replaceChildren();$('fixedTrackingStatus').textContent='최초 사례 추적 기록 없음';$('trackingHistoryRows').replaceChildren();$('trackingHistoryStatus').textContent='현재 세션 비교기록 0건';$('trackingRows').replaceChildren();$('exportPattern').disabled=$('exportPatternArchive').disabled=$('clearPattern').disabled=!baseline;$('batchPattern').disabled=$('comparePattern').disabled=!baseline||!full||!['RESEARCH_ONLY','INSUFFICIENT_MATCHES'].includes(full.status);$('reviewFrozenPath').disabled=!baseline||!full;$('trackingStatus').textContent=baseline?'최초 기록 '+displayResearchTicker(baseline.config.ticker)+' · '+baseline.queryStart+' ~ '+baseline.queryEnd+' · '+baseline.cases.length+'개 사례 · 현재 탭 보존':'기준 기록 없음';}
$('freezePattern').onclick=()=>{try{++trackingEpoch;if(baseline)throw Error('기존 기준 기록을 먼저 저장하거나 연결 해제하세요.');setBaseline(trackingSnapshot());}catch(e){$('trackingStatus').textContent=e.message;}};
$('clearPattern').onclick=()=>{++trackingEpoch;setBaseline(null);};
$('exportPattern').onclick=()=>{if(!baseline)return;const raw=JSON.stringify(baseline,null,2),url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='INVESTLAB-pattern-'+baseline.queryEnd+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('exportPatternArchive').onclick=()=>{try{const packet=makePatternArchive(baseline,trackingHistory,fixedTrackingHistory,episodeHistory,replayHistory),raw=JSON.stringify(packet),blob=new Blob([raw],{type:'application/json'});if(blob.size>PATTERN_ARCHIVE_MAX_BYTES)throw Error('연구기록 파일 크기 초과');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='INVESTLAB-pattern-private-'+baseline.queryEnd+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$('trackingStatus').textContent='개인 전체 기록 '+packet.checkpoints.length+'건 저장 요청 · 서버 전송 없음';}catch(e){$('trackingStatus').textContent='저장 보류: '+e.message;}};
$('patternSnapshotFile').onchange=async()=>{const token=++trackingEpoch;try{if(baseline)throw Error('기존 기준 기록을 먼저 저장하거나 연결 해제하세요.');const f=$('patternSnapshotFile').files[0];if(!f||f.size>PATTERN_ARCHIVE_MAX_BYTES)throw Error('파일 크기 오류');const raw=JSON.parse(await f.text()),archive=['INVESTLAB_PATTERN_PRIVATE_ARCHIVE_V1','INVESTLAB_PATTERN_PRIVATE_ARCHIVE_V2','INVESTLAB_PATTERN_PRIVATE_ARCHIVE_V3'].includes(raw?.format)?validatePatternArchive(raw):null;if(!archive&&f.size>1000000)throw Error('최초 기록 파일 크기 오류');const next=archive?archive.baseline:validatePatternSnapshot(raw);if(token===trackingEpoch){setBaseline(next);if(archive){trackingHistory=archive.checkpoints;fixedTrackingHistory=archive.fixedHistory;episodeHistory=archive.episodeHistory??[];replayHistory=archive.replayHistory??[];renderTrackingHistory();renderFixedTracking();renderEpisodeHistory();$('trackingStatus').textContent='개인 전체 기록 '+trackingHistory.length+'건 복원 · 실제 출처 및 가용성 미검증';}}}catch(e){if(token===trackingEpoch)$('trackingStatus').textContent=e.message;}finally{if(token===trackingEpoch)$('patternSnapshotFile').value='';}};
let episodePacket=null,episodeEpoch=0;
function clearEpisodeContext(){++episodeEpoch;episodePacket=null;$('episodeContextFile').value='';$('episodeContextFile').disabled=true;$('episodeContextSelect').replaceChildren();$('episodeContextSelect').disabled=true;$('episodeContextConsent').checked=false;$('episodeContextResults').replaceChildren();$('episodeContextStatus').textContent='이탈 구간 비교 후 자료를 연결하세요.';}
function episodeContextOptions(review){const select=$('episodeContextSelect');for(const [i,e] of review.episodes.entries()){const o=document.createElement('option');o.value=String(i);o.textContent=(i+1)+'번 · '+e.start+' ~ '+e.lastOutsideDate;select.append(o);}select.disabled=!select.options.length||!['NDX','SPX'].includes($('symbol').value);$('episodeContextConsent').disabled=select.disabled;}
function renderIntervalEvidence(box,x,add){
 const section=add(box,'section');
 section.dataset.evidenceInterval=x.from+'|'+x.to;
 section.style.overflowWrap='anywhere';
 add(section,'h4','직전 비교 시점부터의 변화 · '+x.from+' → '+x.to);
 add(section,'p','새 관측 '+x.newCount+'건 · 수정 '+x.revised+'건 · 동일 관측 '+x.reused+'건 · 기관 발표 추가 '+x.releases+'건');
 add(section,'p','검토 가능 전환 '+x.gained+'건 · 검토 불가 전환 '+x.lost+'건 · 양쪽 미확보 '+x.absent+'건');
 const label={absent:'양쪽 미확보',gained:'검토 가능 전환',lost:'검토 불가 전환',reused:'동일 관측',revision:'수정본','new-observation':'새 관측',incompatible:'출처·단위 불일치',conflict:'버전 충돌','older-observation':'관측일 역전'};
 const status={'unbound-source':'출처 미연결','no-eligible-vintage':'해당 시점에 이용 가능한 자료 없음','latest-unusable':'최신값 사용 불가','stale-observation':'유효기간 경과'};
 const evidence=i=>i.value===null?(status[i.status]||'미확인'):
  fmt(i.value,3)+' '+i.unit+' · 관측 '+i.observationDate+' · 공표 '+i.publishedAt+' · 가용 '+i.availableAt+' · '+i.sourceId+' / '+i.versionId+' / '+i.evidenceRef;
 const detail=add(section,'details');
 add(detail,'summary','16개 위험분야별 지표 근거');
 for(const d of x.domains){
  const group=add(detail,'details');
  group.dataset.intervalDomain=d.id;
  const count=d.items.filter(i=>!['absent','reused'].includes(i.kind)).length;
  add(group,'summary',d.id+' '+d.label+' · 변경·보류 '+count+' / '+d.items.length);
  for(const i of d.items){
   const item=add(group,'details');item.dataset.intervalBasis=i.kind;
   add(item,'summary',i.label+' · '+label[i.kind]);
   add(item,'p',x.from+' · '+evidence(i.previous));
   add(item,'p',x.to+' · '+evidence(i.current));
  }
 }
}
function renderEpisodeEvidence(root,evidence,names,add,table,row){
 const panel=add(root,'section');
 panel.id='episodeEvidenceTimeline';
 add(panel,'h3','이탈 당시와 이후에 확인된 자료');
 add(panel,'p','각 날짜 00:00 UTC까지 가용하다고 입력한 자료입니다. 같은 날 뒤늦게 나온 발표는 다음 비교 시점에 포함됩니다. 이탈만으로 급락이나 원인을 판단할 수 없습니다.');
 const changes=add(panel,'section');changes.id='episodeChangeLedger';
 add(changes,'h4','직전 확인 시점과 비교');
 add(changes,'p','새 관측값이 달라진 지표만 변동으로 셉니다. 여러 질문에 연결돼도 같은 지표는 구간별 한 번만 셉니다. 자료 추가·만료와 과거 수치 수정은 따로 표시합니다.');
 const labels={moved:'변동',flat:'불변',blocked:'비교 보류',revision:'개정',gained:'자료 추가',lost:'검토 불가'};
 for(const x of episodeChangeLedger(evidence)){
  const entry=add(changes,'details');entry.dataset.changeAt=x.to;
  add(entry,'summary',(x.phase==='opening'?'이탈 당시':'사후')+' · '+x.from+' → '+x.to+' · 변동 '+x.moved+'개 지표 / '+x.domains.length+'개 분야');
  add(entry,'p','자료 추가 '+x.gained+' · 검토 불가 전환 '+x.lost+' · 개정 '+x.revised+' · 추가 기관 발표 '+x.releases+'건');
  for(const i of x.rows){
   const delta=i.delta===null?'':' · '+(i.delta>0?'+':'')+fmt(i.delta,3)+' '+i.unit;
   add(entry,'p',i.domain+' · '+i.label+' · '+labels[i.status]+delta+' · 검토 주제 '+i.questions.join(' / '));
  }
  if(!x.rows.length)add(entry,'p','새로 비교할 지표가 없습니다. 자료 부족을 위험 해소로 보지 않습니다.');
 }
 for(const point of [evidence.opening,...evidence.later]){
  const opening=point===evidence.opening;
  const box=add(panel,'details');
  box.open=opening;
  box.dataset.phase=opening?'opening':'later';
  add(box,'summary',(opening?'당시':'사후')+' · '+point.roles.map(r=>names[r]).join(' / ')+' · '+point.to);
  add(box,'p',point.from+' 대비 새로 확인 가능한 기관 발표 '+point.releases+'건 · '+point.domains.filter(d=>d.available).length+'개 분야에 검토 자료가 있습니다.');
  renderIntervalEvidence(box,point.interval,add);
  const topics=add(box,'details');
  topics.dataset.questions='true';
  add(topics,'summary','이탈 원인 후보 6가지 검토');
  add(topics,'p','질문마다 관련 지표가 겹칠 수 있습니다. 개정치는 새로운 움직임에 포함하지 않습니다.');
  for(const topic of point.topics){
   const line=add(topics,'details');
   add(line,'summary',topic.label+' · 가용 '+topic.available+'/'+topic.total+' · 값 변동 '+topic.moved.length+' · 개정 '+topic.revised.length);
   add(line,'p',topic.question+' · 관련 분야 '+topic.domainIds.join(', '));
   if(topic.label==='기관 전략')add(line,'p','비교 기간 중 추가로 가용해진 기관 발표 '+point.releases+'건');
   if(!topic.available)add(line,'p','이 시점에 검토할 지표가 없습니다.');
   for(const i of topic.moved)add(line,'p',i.label+' · '+fmt(i.from,3)+' → '+fmt(i.to,3)+' '+i.unit);
   for(const i of topic.revised)add(line,'p',i.label+' · 개정 차이 '+fmt(i.revision,3)+' '+i.unit);
  }
  add(box,'h4',point.from+' 대비 누적 비교');
  const body=table(box,['위험분야','가용 / 전체','새 관측','개정','동일 관측','비교 기준 없음','현재 미확보','비교 보류']);
  for(const d of point.domains)row(body,[d.label,d.available+' / '+d.total,d.newObservations,d.revisions,d.reused,d.newlyAvailable,d.missing,d.blocked]);
  if(!opening){
   const detail=add(box,'details');
   add(detail,'summary','이탈 시작일 대비 지표별 차이');
   renderIndicatorComparison(detail,point.comparison,add,table,row);
  }
 }
 if(!evidence.later.length)add(panel,'p','이탈 시작일 이후 비교할 관측일이 없습니다.');
}
function renderEpisodeContext(){const root=$('episodeContextResults');root.replaceChildren();if(!episodePacket||!$('episodeContextConsent').checked)return;try{const r=reviewPatternEpisodeContext(episodePacket,baseline,series().rows,{ticker:$('symbol').value,priceBasis:series().priceBasis,source:data.source,asOf:range.end,episodeIndex:Number($('episodeContextSelect').value),consent:true});const add=(p,t,v='')=>{const n=document.createElement(t);n.textContent=v;p.append(n);return n;};const table=(p,headers)=>{const w=add(p,'div');w.className='scroll';const t=add(w,'table'),h=add(add(t,'thead'),'tr');for(const x of headers)add(h,'th',x);return add(t,'tbody');};const row=(b,values)=>{const tr=add(b,'tr');for(const x of values)add(tr,'td',String(x));return tr;};const names={baseline:'최초 분석일','episode-start':'이탈 시작일','episode-maximum':'최대 이탈일','episode-last-outside':'마지막 이탈일','next-observation':'다음 관측일'};renderEpisodeEvidence(root,r.evidence,names,add,table,row);for(const s of r.snapshots){const d=add(root,'details');d.dataset.role=s.role;add(d,'summary',names[s.role]+' · '+s.date+' · 선언 가용 발표 '+s.statementCount+'건');const t=table(d,['기관','발표일','가용시점','전망','직전 발표 차이','출처']);for(const x of s.latest.slice(0,100)){const a=x.record,tr=row(t,[a.institution,a.publishedAt,x.availability.availableAt,a.value+' '+a.unit,fmt(x.change,3)+' '+(x.changeUnit??''),'']);const l=add(tr.lastElementChild,'a','원문');l.href=a.sourceUrl;l.target='_blank';l.rel='noopener noreferrer';l.referrerPolicy='no-referrer';}if(s.latest.length>100)add(d,'p','최초 100개 발표 표시');const q=table(d,['위험분야','자료 있음','오래됨','미확보']);for(const x of s.domains)row(q,[x.label,x.availableForReview,x.stale,x.unavailable]);const evidence=add(d,'details');evidence.dataset.indicatorEvidence='true';add(evidence,'summary','40개 지표별 원본·가용시점 및 누락 상태');const t2=table(evidence,['지표','자료 상태','관측일','값','단위','출처 식별자','발표시점','가용시점','버전','근거 참조','경과일']);const statuses={'available-for-review':'검토 가능 (선언값)','stale-observation':'오래된 자료 · 비교 보류','unbound-source':'출처 미연결','no-eligible-vintage':'가용자료 없음','latest-unusable':'최신 자료 사용 불가'};for(const i of s.indicators){const tr=row(t2,[i.label,statuses[i.status]??'미확인',i.observationDate??'미확인',i.value===null?'미확인':fmt(i.value,3),i.unit??'미확인',i.sourceId??'미연결',i.publishedAt??'미확인',i.availableAt??'미확인',i.versionId??'미확인',i.evidenceRef??'미확인',i.ageDays??'미확인']);tr.dataset.indicator=i.id;tr.dataset.status=i.status;}}for(const c of r.comparisons){const d=add(root,'details');add(d,'summary',names[c.from]+' → '+names[c.to]+' · 원값 차이');
 renderIndicatorComparison(d,c,add,table,row);} $('episodeContextStatus').textContent='선택 이탈 '+(r.episodeIndex+1)+'번 · '+r.snapshots.length+'개 시점 비교 · 가용시점 선언값 · 실제 원인 미검증';}catch(e){root.replaceChildren();$('episodeContextStatus').textContent='검토 보류: '+e.message;}}
$('episodeContextConsent').onchange=()=>{++episodeEpoch;episodePacket=null;$('episodeContextFile').value='';$('episodeContextFile').disabled=!$('episodeContextConsent').checked||$('episodeContextSelect').disabled;$('episodeContextResults').replaceChildren();$('episodeContextStatus').textContent=$('episodeContextConsent').checked?'개인 연구자료 파일을 선택하세요.':'자료 연결 해제';};
$('episodeContextSelect').onchange=renderEpisodeContext;
$('episodeContextFile').onchange=async()=>{const token=++episodeEpoch;episodePacket=null;$('episodeContextResults').replaceChildren();try{const f=$('episodeContextFile').files[0];if(!f||f.size>4000000||!$('episodeContextConsent').checked)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(token!==episodeEpoch||!$('episodeContextConsent').checked)return;episodePacket=p;renderEpisodeContext();}catch(e){if(token===episodeEpoch)$('episodeContextStatus').textContent='검토 보류: '+e.message;}finally{if(token===episodeEpoch)$('episodeContextFile').value='';}};
function renderEpisodeResolution(review){
 $('episodeResolution')?.remove();
 if(!review.episodes.length)return;
 const details=document.createElement('details');
 details.id='episodeResolution';
 const add=(tag,msg)=>{
  const el=document.createElement(tag);
  el.textContent=msg;
  details.append(el);
 };
 add('summary','상단·하단 이탈 시작과 이후 경과');
 add('p','첫 이탈을 0회로 두고 이후 관측 횟수를 셉니다. 복귀와 반대편 전환은 먼저 일어난 결과만 집계합니다. 공백이나 기간 종료로 경과를 알 수 없으면 미확인으로 남깁니다.');
 for(const row of summarizeEpisodeResolution([review])){
  const label=row.direction==='below'?'하단':'상단';
  add('p',label+' 시작 '+row.starts+'건 (반대편에서 직접 전환 '+row.fromOpposite+'건 포함) · 같은 방향 지속 '+row.continued+'일');
  if(!row.starts)continue;
  for(const o of row.outcomes){
   add('p',o.offset+'회 후 · 복귀 '+o.returned+' · 반대편 전환 '+o.reversed+' · 계속 이탈 '+o.persisting+' · 미확인 '+o.unknown);
  }
 }
 $('frozenEpisodeStatus').after(details);
}
function renderFrozenEpisodes(review){renderEpisodeResolution(review);episodeContextOptions(review);const root=$('frozenEpisodeRows');root.replaceChildren();const reasons={'returned-within':'범위 복귀 관측','opposite-side':'반대 방향 이탈','data-gap':'자료 공백 · 이후 미확인','horizon-ended':'최초 후속기간 종료 · 복귀 미확인','as-of-ended':'현재 기준일 종료 · 복귀 미확인'};for(const e of review.episodes){const tr=document.createElement('tr');tr.dataset.direction=e.direction;tr.dataset.endReason=e.endReason;for(const v of [e.direction==='below'?'하단':'상단',e.start,e.lastOutsideDate,e.observedSessions,fmt(e.maxExcursionPctPoints,2),e.maxExcursionDate,reasons[e.endReason],e.nextObservedDate??'미확인']){const td=document.createElement('td');td.textContent=v;tr.append(td);}root.append(tr);}const counts=summarizeFrozenEpisodes(review);$('frozenEpisodeStatus').textContent=review.observedCount?'관측 '+review.observedCount+'일 · 이탈 구간 '+review.episodes.length+'건 · 범위 내 '+counts.within+'일 · 상단 초과 '+counts.above+'일 · 하단 미달 '+counts.below+'일 · 복귀 '+counts.returned+'건 · 반대편 이탈 '+counts.reversed+'건 · 복귀 미확인 '+counts.unresolved+'건 · 원인 미검증':'비교 가능한 이후 관측 없음';}
function clearFrozenPath(){$('episodeResolution')?.remove();pendingEpisodeReview=null;$('saveEpisodeReview').disabled=true;clearEpisodeContext();$('episodeContextConsent').disabled=true;$('frozenEpisodeRows').replaceChildren();$('frozenEpisodeStatus').textContent='관측 비교 후 이탈 구간을 표시합니다.';clearFollowupChart('frozenPathChart');$('frozenPathRows').replaceChildren();$('frozenPathStatus').textContent='최초 기록과 현재 분석 기준일을 선택한 후 직접 비교하세요.';$('reviewFrozenPath').disabled=true;}
$('reviewFrozenPath').onclick=()=>{clearFrozenPath();$('reviewFrozenPath').disabled=!baseline||!full;try{const options={asOf:range.end,ticker:$('symbol').value,priceBasis:series().priceBasis,source:data.source},r=reviewFrozenPatternPath(baseline,series().rows,options),episodeReview=frozenPathEpisodes(baseline,series().rows,options);renderFrozenEpisodes(episodeReview);if(r.observations.length){pendingEpisodeReview=options;$('saveEpisodeReview').disabled=false;}const labels={'baseline-unavailable':'최초 구간 미확보','baseline-path-changed':'최초 가격 경로 불일치','insufficient-frozen-cases':'최초 사례 부족 · 범위 미확보','observed-gap':'관측일 간격 이상 · 이후 비교 보류','complete':'최초 기간 관측 완료','partial':'현재 기준일까지 부분 관측','awaiting-observations':'이후 관측 대기'};const below=r.observations.filter(x=>x.position==='below').length,above=r.observations.filter(x=>x.position==='above').length;$('frozenPathStatus').textContent=labels[r.status]+' · 최초 '+r.baselineEnd+' · 기준일 '+r.asOf+' · 후속 기간 '+researchObservationPeriod(r.horizon)+' · 관측 '+r.observedCount+'/'+r.horizon+'건 · 하단 '+below+' / 상단 '+above+' · 원인 및 예측력 미검증';if(!r.observations.length)return;const root=$('frozenPathRows');for(const m of r.observations){const tr=document.createElement('tr');tr.dataset.observedDate=m.date;tr.dataset.position=m.position;for(const v of [m.date,fmt(m.actual,2),fmt(m.median,2),fmt(m.p10,2)+' ~ '+fmt(m.p90,2),fmt(m.medianDifferencePctPoints,2),{within:'범위 안',below:'하단 밖',above:'상단 밖'}[m.position]]){const td=document.createElement('td');td.textContent=v;tr.append(td);}root.append(tr);}mountFollowupRange('frozenPathChart',[{date:r.baselineEnd,actual:0,median:0,p10:0,p90:0},...r.observations],[{key:'actual',label:'관측 수익률 (%)',color:'#80b6ff'},{key:'median',label:'최초 중앙 경로 (%)',color:'#61d7a8',dashed:true},{key:'p10',label:'최초 하단 (%)',color:'#f38b9e',dashed:true},{key:'p90',label:'최초 상단 (%)',color:'#e9b66e',dashed:true}],{title:'최초 경로와 현재 기준일까지의 관측 비교',researchDates:true},r.baselineEnd,r.asOf);}catch(e){$('frozenPathStatus').textContent='비교 보류: '+e.message;}};
function renderEpisodeHistory(){
 const root=$('savedEpisodeRows');root.replaceChildren();const reviews=baseline?patternEpisodeHistoryRows(baseline,episodeHistory):[];
 const labels={'returned-within':'범위 복귀 관측','opposite-side':'반대 방향 이탈','data-gap':'자료 공백','horizon-ended':'최초 후속기간 종료','as-of-ended':'기준일 종료'};
 for(const r of reviews){const row=document.createElement('tr');row.dataset.savedAsOf=r.asOf;for(const value of [r.asOf,r.observedCount+'일',r.episodes.length+'건',r.episodes.map(e=>(e.direction==='below'?'하단':'상단')+' '+e.start+' ~ '+e.lastOutsideDate+' · '+e.observedSessions+'일 · '+labels[e.endReason]).join(' / ')||'이탈 관측 없음']){const td=document.createElement('td');td.textContent=value;row.append(td);}root.append(row);}
 $('savedEpisodeStatus').textContent='개인 이탈 이력 '+reviews.length+'건 · 최대 30건 · 저장 자료의 출처·원인 미검증';
}
$('saveEpisodeReview').onclick=()=>{try{if(!baseline||!pendingEpisodeReview||!range||pendingEpisodeReview.asOf!==range.end)throw Error('현재 관측 비교를 먼저 실행하세요.');episodeHistory=appendPatternEpisodeHistory(baseline,episodeHistory,series().rows,pendingEpisodeReview);renderEpisodeHistory();}catch(e){$('savedEpisodeStatus').textContent='기록 보류: '+e.message;}};
function focusFixedDate(date){
 const row=Array.from($('fixedCaseRows').rows).find(tr=>tr.cells[0].textContent===date);
 if(row){row.tabIndex=-1;row.focus();}
}
function renderCaseTimeline(){
 const links=$('fixedChangeLinks');
 links.replaceChildren();
 const select=$('fixedCaseSelect'),root=$('fixedCaseRows');
 root.replaceChildren();
 if(!baseline?.cases.length){$('fixedCaseDetail').hidden=true;return;}
 $('fixedCaseDetail').hidden=false;
 const {rows,missing,nearest,farthest,closer,farther,comparable}=fixedCaseTimeline(baseline,fixedTrackingHistory,Number(select.value));
 const number=x=>x===null?'—':fmt(x,3);
 const selection={initial:'최초',retained:'유지',returned:'재선택',left:'선택 제외',absent:'미선택 지속'};
 const reason={'missing-or-ineligible':'원본 구간 미확보','missing-features':'특징자료 누락','cycle-mismatch':'경영주기 조건 불일치','wave-mismatch':'파동 조건 불일치','outcome-path-changed':'후속 가격경로 변경 · 비교 보류','source-path-changed':'가격경로 불일치'};
 for(const r of rows){
  const tr=document.createElement('tr');
  const status=reason[r.status]??(r.distance>baseline.config.distanceLimit?'거리 한도 초과':'한도 이내');
  for(const v of [r.date,selection[r.selection],r.rank??'—',number(r.distance),number(r.previousDelta),number(r.initialDelta),status+replayLabel(r.date)]){
   const td=document.createElement('td');td.textContent=v;tr.append(td);
  }
  root.append(tr);
 }
 $('fixedCaseSummary').textContent='최초 포함 최단 거리 '+number(nearest.distance)+' ('+nearest.date+') · 최장 거리 '+number(farthest.distance)+' ('+farthest.date+') · 미확인 '+missing+'회';
 if(rows.length<2)return;
 const hint=document.createElement('p');
 hint.textContent=!comparable?'인접한 저장 기록 간 비교 가능한 거리 없음':
  '인접한 저장 기록 '+comparable+'쌍 비교 · '+(closer||farther?'동률은 첫 구간 표시 · 선택하면 종료일로 이동':'모두 같은 거리');
 links.append(hint);
 for(const [label,pair] of [['최대 거리 감소',closer],['최대 거리 증가',farther]]){
  if(!pair)continue;
  const button=document.createElement('button');
  button.type='button';
  const change=Math.abs(pair.delta);
  button.textContent=label+' '+(change<0.001?'0.001 미만':number(change))+' · '+pair.from+' ~ '+pair.to;
  button.dataset.end=pair.to;
  button.onclick=()=>focusFixedDate(pair.to);
  links.append(button);
 }

}
$('fixedCaseSelect').onchange=renderCaseTimeline;
function renderCohortChanges(){
 $('fixedCohort')?.remove();
 if(!baseline?.cases.length||!fixedTrackingHistory.length)return;
 const dates=[baseline.queryEnd,...fixedTrackingHistory.map(x=>x.queryEnd)];
 const changes=patternSelectionChanges(baseline,trackingHistory);
 const box=document.createElement('section');
 box.id='fixedCohort';
 $('fixedCaseDetail').before(box);
 function add(root,tag,text){
  const el=document.createElement(tag);
  el.textContent=text;root.append(el);return el;
 }
 add(box,'h4','최초 사례 전체의 유사도 변화');
 add(box,'p','최초에 고른 사례만 추적합니다. 검색 순위에서 빠져도 거리가 있으면 포함합니다. 구간 내 저장한 기록에서 거리가 한 번이라도 빠지면 비교에서 제외합니다.');
 const select=add(add(box,'label','비교 종료일 '),'select','');
 select.id='fixedTo';
 for(const date of dates.slice(1).reverse())select.add(new Option(date+replayLabel(date),date));
 const start=add(add(box,'label','비교 시작일 '),'select','');
 start.id='fixedFrom';
 const output=add(box,'div','');
 output.setAttribute('role','status');
 select.onchange=()=>{
  const prior=start.value;
  const choices=dates.slice(0,dates.indexOf(select.value));
  start.replaceChildren(new Option('직전 기록 ('+choices.at(-1)+replayLabel(choices.at(-1))+')',''));
  for(const date of choices)start.add(new Option(date===baseline.queryEnd?'최초 '+date:date+replayLabel(date),date));
  if(choices.includes(prior))start.value=prior;
  start.onchange();
 };
 start.onchange=()=>{
  output.replaceChildren();
  const from=start.value||dates[dates.indexOf(select.value)-1];
  const x=fixedCohortInterval(baseline,fixedTrackingHistory,from,select.value),c=x.counts;
  add(output,'p',x.previous+' → '+x.date+' · 저장 기록 '+(x.steps+1)+'개 · 더 유사 '+c.closer+'건 · 덜 유사 '+c.farther+'건 · 동일 '+c.same+'건 · 비교 불가 '+c.missing+'건');
  add(output,'p','종료일 거리에서 시작일 거리를 뺀 값의 중앙값 '+(x.median===null?'산출 보류':fmt(x.median,3))+' · 검색 제외 '+c.left+'회 · 재선택 '+c.returned+'회 (비교 불가 포함, 반복 집계)');
  const comparison=compareGapPaths(baseline,fixedTrackingHistory,replayHistory,from,select.value);
  if(comparison){
   const panel=add(output,'details','');
   panel.id='gapPathComparison';
   add(panel,'summary','중간 복원 '+comparison.restored.length+'건 · 복원 전후 비교');
   add(panel,'p',comparison.restored.join(', '));
   if(comparison.endpoint){
    add(panel,'p','선택한 시작일이나 종료일이 복원된 날짜입니다. 복원 전에도 있던 두 날짜를 선택하세요.');
   }else{
    const {paired,lost,previousMissing}=comparison;
    add(panel,'p','같은 시작일과 종료일 기준 · 공통 사례 '+paired.length+'건 · 기존 거리 누락 '+previousMissing+'건 · 복원 후 비교 불가 '+lost.length+'건');
    for(const row of lost)add(panel,'p','최초 '+row.rank+'위 · '+row.first+' 거리 미확인으로 비교 제외');
    for(const row of paired)add(panel,'p','최초 '+row.rank+'위 · 방향 전환 '+row.turns.join(' → ')+'회 · 거리 한도 통과 '+row.crossings.join(' → ')+'회');
   }
  }
  showSelectionChanges(output,changes.filter(step=>step.from>=from&&step.to<=x.date),(rank,date)=>{
   $('fixedCaseSelect').value=String(rank);renderCaseTimeline();focusFixedDate(date);
  },fmt);
  const paths=add(output,'details','');
  paths.id='fixedDistancePaths';
  add(paths,'summary','거리 변화 방향 전환 '+x.paths.filter(p=>p.turns.length).length+'건 · 거리 한도 경계 이동 '+x.paths.filter(p=>p.crossings.length).length+'건');
  add(paths,'p','사례 수 기준입니다. 저장된 거리 값이 빠진 사례는 제외합니다. 같은 거리가 이어지면 이전 방향을 유지합니다. 한도 '+baseline.config.distanceLimit+' 이하는 한도 이내이며 검색 순위와 별개입니다.');
  if(!x.paths.length)add(paths,'p','비교 구간 전체의 거리가 확인된 사례가 없습니다.');
  for(const path of x.paths){
   const item=add(paths,'details','');
   item.dataset.pathRank=path.rank;
   add(item,'summary','최초 '+path.rank+'위 · 거리 감소 '+path.closer+'회 · 증가 '+path.farther+'회 · 동일 '+path.flat+'회');
   const jump=(label,step)=>{
    const button=add(item,'button',label+' · '+step.from+' → '+step.to+' · 거리 '+fmt(step.before,3)+' → '+fmt(step.after,3));
    button.type='button';button.style.minHeight='48px';button.style.whiteSpace='normal';button.style.overflowWrap='anywhere';
    button.dataset.checkpoint=step.to;
    button.onclick=()=>{
     $('fixedCaseSelect').value=String(path.rank);
     renderCaseTimeline();
     focusFixedDate(step.to);
    };
   };
   if(!path.turns.length)add(item,'p','방향 전환 없음');
   for(const turn of path.turns)jump(turn.closer?'더 유사해지기 시작':'덜 유사해지기 시작',turn);
   if(!path.crossings.length)add(item,'p','거리 한도 경계 이동 없음');
   for(const step of path.crossings)jump(step.outside?'한도 초과':'한도 이내 복귀',step);
  }
  for(const [label,ranks] of [['더 유사',x.closerRanks],['덜 유사',x.fartherRanks],['동일',x.sameRanks],['비교 불가',x.gaps.map(g=>g.rank)]]){
   if(!ranks.length)continue;
   const group=add(output,'div',label+(label==='동일'||label==='비교 불가'?' ':' · 변화가 큰 순서 '));
   for(const rank of ranks){
    const gap=x.gaps.find(g=>g.rank===rank);
    const b=add(group,'button','최초 '+rank+'위'+(gap?' · 첫 누락 '+gap.first+' · 총 '+gap.count+'건':''));
    b.type='button';b.dataset.rank=String(rank);
    b.onclick=()=>{
     $('fixedCaseSelect').value=String(rank);
     renderCaseTimeline();
     focusFixedDate(gap?.first??x.date);
    };
   }
  }
 };
 select.onchange();
}
function resetCaseTimeline(){
 $('fixedCohort')?.remove();
 $('fixedCaseSelect').replaceChildren(...(baseline?.cases??[]).map(m=>new Option('최초 '+m.rank+'위 · '+m.start+' ~ '+m.end,String(m.rank))));
 renderCaseTimeline();
}
function renderFixedTracking(){renderCaseTimeline();renderCohortChanges();const root=$('fixedTrackingRows');root.replaceChildren();for(const entry of fixedTrackingHistory)for(const m of entry.rows){const tr=document.createElement('tr');tr.dataset.checkpoint=entry.queryEnd;tr.dataset.baselineRank=String(m.baselineRank);const label={rescored:'거리 계산','missing-or-ineligible':'원본 구간 미확보','missing-features':'특징자료 누락','cycle-mismatch':'경영주기 조건 불일치','wave-mismatch':'파동 조건 불일치','outcome-path-changed':'후속 가격경로 변경 · 비교 보류','source-path-changed':'원본 가격경로 불일치'}[m.status];for(const v of [entry.queryEnd,m.start+' ~ '+m.end,m.baselineRank,m.currentRank??'미선택',fmt(m.baselineDistance,2),m.currentDistance===null?'미확인':fmt(m.currentDistance,2),m.distanceChange===null?'미확인':fmt(m.distanceChange,2),label+replayLabel(entry.queryEnd)]){const td=document.createElement('td');td.textContent=v;tr.append(td);}root.append(tr);}$('fixedTrackingStatus').textContent='최초 '+baseline.cases.length+'개 사례 · 비교 '+fixedTrackingHistory.length+'회 · 추가 가능 '+(PATTERN_CHECKPOINT_LIMIT-fixedTrackingHistory.length)+'건 · 미선택은 이탈 확정 아님';}
const trackingLabels={retained:'동일 구간 유지','not-selected':'이번 검색 미선택','newly-selected':'새로 선택',
 'source-path-changed':'과거 가격경로 변경 · 비교 보류','outcome-path-changed':'후속 경로 또는 종료일 변경 · 비교 보류'};
function renderTrackingHistory(){
 const root=$('trackingHistoryRows');root.replaceChildren();
 for(const m of patternCheckpointRows(baseline,trackingHistory)){
  const tr=document.createElement('tr');tr.dataset.checkpoint=m.queryEnd;tr.dataset.selection=m.selection;
  const labels=[{new:'첫 등장',returned:'재등장 · 사이 미선택 '+m.skipped+'회',left:'이번 검색 미선택',retained:'동일 구간 유지'}[m.selection]];
  if(m.initialChange)labels.push('첫 등장 대비 '+trackingLabels[m.initialChange]);
  if(m.previousChange&&m.previousChange!==m.initialChange)labels.push('직전 선택 대비 '+trackingLabels[m.previousChange]);
  for(const v of [m.queryEnd,m.start+' ~ '+m.end,m.baselineRank??'—',m.priorRank??'—',m.currentRank??'—',
   m.priorDistance===null?'미확인':fmt(m.priorDistance,2),m.currentDistance===null?'미확인':fmt(m.currentDistance,2),
   m.distanceChange===null?'미확인':fmt(m.distanceChange,2),labels.join(' · ')+replayLabel(m.queryEnd)]){
   const td=document.createElement('td');td.textContent=v;tr.append(td);
  }
  root.append(tr);
 }
 $('trackingHistoryStatus').textContent='현재 세션 비교기록 '+trackingHistory.length+'건 · 최대 30건 · 서버 저장 없음'+
  (trackingHistory.length?' · 일괄 계산 '+replayHistory.filter(x=>x.mode==='batch').length+'건 · 중간 복원 '+replayHistory.filter(x=>x.mode==='gap').length+'건 · 표시 없는 날짜는 계산 방식 미구분 · 당시 가용성 미확인':'');
}
let autoTrackingData=null;
$('trackLaterAnalyses').onchange=()=>{
 const enabled=$('trackLaterAnalyses').checked;
 autoTrackingData=enabled?data:null;
 $('trackingStatus').textContent=enabled?'다음 분석부터 같은 조건의 이후 기준일을 기록합니다.':'자동 추가를 껐습니다. 기존 비교 이력은 유지합니다.';
};

function clearPriorPrices(){
 cancelBatch();
 $('patternPriorPrices').value='';
 $('patternInputDiff').replaceChildren();
}
$('clearPriorPrices').onclick=clearPriorPrices;
$('patternPriorPrices').onchange=()=>cancelBatch();
function showPatternGaps(){
 const box=$('patternGapPreview');
 box.hidden=!$('patternGapsOnly').checked;
 box.textContent='';
 if(box.hidden)return;
 try{
  if(!baseline||!data?.series?.[baseline.config.ticker])throw Error('기준 기록과 같은 종목의 시세를 선택하세요.');
  const {missing,remaining}=patternGapPlan(data.series[baseline.config.ticker].rows,[baseline,...trackingHistory]);
  box.textContent='파일 내 누락 관측일 '+missing.length+'건 · 남은 '+remaining+'건 · 마지막 기록 이후는 제외합니다.'+
   (missing.length?' '+missing.slice(0,30).join(', '):'')+(missing.length>30?' 외 '+(missing.length-30)+'건':'')+
   (missing.length>remaining?' · 한도 초과로 추가할 수 없습니다.':'');
 }catch(e){box.textContent=e.message;}
}
$('patternGapsOnly').onchange=()=>cancelBatch('',true);
function cancelBatch(message='',keepMode=false){
 if(!keepMode)$('patternGapsOnly').checked=false;
 $('batchPattern').textContent=$('patternGapsOnly').checked?'빠진 관측일 채우기':'중간 관측일 함께 기록';
 showPatternGaps();
 batchId++;
 if(!message)$('patternInputDiff').replaceChildren();
 $('cancelBatchPattern').hidden=true;
 $('batchPattern').disabled=$('comparePattern').disabled;
 $('batchPatternStatus').textContent=message;
}
$('cancelBatchPattern').onclick=()=>cancelBatch('계산을 취소했습니다. 기존 이력은 유지됩니다.');
$('batchPattern').onclick=async()=>{
 const gapsOnly=$('patternGapsOnly').checked;
 const token=++batchId,previous=trackingHistory,initial=baseline,view=full,input=data;
 const status=$('batchPatternStatus');
 const active=()=>token===batchId&&initial===baseline&&previous===trackingHistory&&view===full&&input===data;
 $('batchPattern').disabled=true;
 $('cancelBatchPattern').hidden=false;
 try{
  const archive=makePatternArchive(initial,previous,fixedTrackingHistory,episodeHistory,replayHistory);
  const prior=$('patternPriorPrices').files[0];
  const viewSnapshot=trackingSnapshot();
  const checkSettings=()=>{
   if(!active())throw Error('분석 또는 이력이 변경되어 일괄 기록을 취소했습니다.');
   requireAnalyzedConditions();
  };
  $('patternInputDiff').replaceChildren();
  if(prior){
   if(prior.size>5000000)throw Error('이전 파일 용량 초과');
   const raw=await prior.text();
   if(!active())return;
   checkSettings();
   const old=validateResearchDataset(JSON.parse(raw),{maxRows:12000});
   const diff=comparePatternInputs(old,input,initial.config.ticker,(previous.at(-1)??initial).queryEnd);
   showInputDifferences($('patternInputDiff'),diff);
   if(diff.differences.length)throw Error('기존 구간의 시세 변경으로 일괄 기록을 보류했습니다.');
  }
  const next=await replayPatternDates(input,archive,viewSnapshot,async(i,total,date)=>{
   status.textContent=date+' · '+(i+1)+' / '+total+' 확인 중';
   await new Promise(resolve=>setTimeout(resolve,0));
   checkSettings();
  },{gapsOnly});
  checkSettings();
  trackingHistory=next.checkpoints;
  fixedTrackingHistory=next.fixedHistory;
  replayHistory=next.replayHistory??[];
  renderTrackingHistory();renderFixedTracking();
  $('trackingRows').replaceChildren();
  $('trackingStatus').textContent='최초 '+baseline.queryEnd+' → '+trackingHistory.at(-1).queryEnd+' · 최초 사례와 재검색 이력을 따로 기록했습니다.';
  status.textContent='관측일 '+(trackingHistory.length-previous.length)+'건 추가 · 전체 '+trackingHistory.length+'건';
 }catch(e){if(token===batchId)status.textContent=e.message;}
 finally{if(token===batchId)cancelBatch(status.textContent);}
};
$('comparePattern').onclick=()=>recordComparison(false);
function recordComparison(automatic){cancelBatch();try{const snapshot=trackingSnapshot(),r=comparePatternSnapshots(baseline,snapshot),next=appendPatternCheckpoint(baseline,trackingHistory,snapshot),fixed=appendFixedPatternObservation(baseline,next,fixedTrackingHistory,fixedPatternDistances(features,full,baseline.cases)),root=$('trackingRows');trackingHistory=next;fixedTrackingHistory=fixed;renderTrackingHistory();renderFixedTracking();root.replaceChildren();for(const m of r){const tr=document.createElement('tr');for(const v of [m.start+' ~ '+m.end,m.priorRank??'—',m.currentRank??'—',m.distanceChange===null?'미확인':fmt(m.distanceChange,2),trackingLabels[m.status]]){const td=document.createElement('td');td.textContent=v;tr.append(td);}root.append(tr);}$('trackingStatus').textContent=(automatic?'자동 추가 · ':'')+'최초 '+baseline.queryEnd+' → 현재 '+full.queryEnd+' · 동일 검색조건 · 미선택은 이탈 확정 아님';}catch(e){$('trackingRows').replaceChildren();$('trackingStatus').textContent=(automatic?'자동 추가 보류 · ':'')+e.message;}}
describe();if(excludedPreset&&!patternRefRequested){const p=document.createElement('p');p.className='muted';p.textContent='요청하신 종목은 예측 대상에서 제외되어 나스닥100을 기본 표시합니다.';$('question').before(p);}if(!patternRefRequested&&!warningRequest)autoLoad();else refreshReopen();

initIndexForwardPanel();

function displayResearchTicker(ticker){return ticker==='NDX'?'나스닥100 (NDX)':ticker==='SPX'?'S&P500 (SPX)':ticker;}

import {POLICY_PATTERN,policyPattern} from '../analysis/phase2-policy-pattern.mjs';
{
 const panel=document.createElement('details');
 const title=document.createElement('summary');title.textContent='11번 정책 사건과 연결할 유사사례 저장';panel.append(title);
 const note=document.createElement('p');note.textContent='먼저 연구 요약을 미리 보세요. 11번에서 사용할 연구 ID와 자료 버전, 선택한 과거 구간 안에 발표된 사건 ID를 입력하세요. 조회 종료일이 비교 기준일이 됩니다.';panel.append(note);
 const fields=['연구 ID','자료 버전','사건 ID'].map((name,i)=>{
  const label=document.createElement('label'),input=document.createElement('input');
  label.textContent=name+' ';input.id=['pkStudyId','pkDataVersion','pkEventId'][i];input.maxLength=80;
  input.style.cssText='display:block;max-width:100%;box-sizing:border-box;min-height:44px';
  label.append(input);panel.append(label);return input;
 });
 const save=document.createElement('button'),status=document.createElement('p');
 panel.id='pkPolicy';status.setAttribute('role','status');save.type='button';save.textContent='정책 연구용 JSON 저장';
 panel.append(save,status);$('pkSave').after(panel);
 const clear=()=>{status.textContent='';fields.forEach(x=>x.value='');};
 fields.forEach(x=>x.oninput=()=>status.textContent='');
 new MutationObserver(()=>{if($('pkSave').disabled)clear();}).observe($('pkSave'),{attributes:true,attributeFilter:['disabled']});
 save.onclick=()=>{
  try{
   requirePatternDraft();
   const [researchId,dataVersion,eventId]=fields.map(x=>x.value.trim());
   const packet=policyPattern({format:POLICY_PATTERN,pattern:pkDraft,researchId,dataVersion,eventId},{consent:true,asOf:new Date().toISOString()});
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(packet)],{type:'application/json'}));
   a.download='policy-pattern-'+packet.pattern.case.queryEnd+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
   status.textContent='11번 정책 환경 비교에서 이 파일을 선택하세요. 사건 일치는 연결할 때 확인합니다.';
  }catch(e){status.textContent=e.message;}
 };
}

mountPublicResearchReturn('09',$('question'),x=>{
 const source=data?.series?.[x.ticker];
 if(dataOrigin!=='local'||source?.status!=='ok')throw Error('해당 지수의 기존 로컬 시세 파일을 먼저 선택하세요.');
 const next=patternWindowByDates(source.rows,x.from,x.base);
 if(next.length!==x.window)throw Error('관측 수가 선언된 조회조건과 다릅니다.');
 if(![...$('horizon').options].some(o=>o.value===String(x.horizon)))throw Error('후속 비교 기간 미지원');
 clear();$('symbol').value=x.ticker;$('horizon').value=String(x.horizon);syncRange(next);sourceText();charts();
 $('status').textContent='공개 조회조건 적용 · 나머지 분석 조건 확인 후 직접 분석하세요.';
 return '지수·날짜·관측 수·후속 기간 적용 완료. 거리 기준 등 나머지 조건과 원본 동일 여부는 확인되지 않았습니다. 분석 버튼을 직접 누르세요.';
});
