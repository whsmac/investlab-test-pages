import {mountOfficialSepContext} from './phase2-official-sep-context-panel.mjs';
import {attachExactKnowledgeLookup} from './knowledge-exact-lookup.mjs';
import {appendEventOpinionLink} from './phase2-event-opinion-link.mjs';
import {marketEventResearchLink,eventResearchNumber,findVisibleEventResearchNumber} from '../analysis/phase2-event-research-identity.mjs';
import {showDerivativePairs,forecastIssues,mountSixHorizons} from './forecast-derivative-pairs.mjs';
import {showAuditList,showAuditRows} from './directional-audit-list.mjs';
const byTarget={field:'목표일',value:r=>r.targetDate};
const byInstitution={field:'기관명',value:r=>r.institution,search:true};
import {marketDateGroups,eventDisplayClock} from '../analysis/phase2-statement-dates.mjs';
import {showStatementDates} from './phase2-statement-dates.mjs';
import {researchModelLabel} from './phase2-research-display.mjs';
import {mountCommonPerformance,mountLinkedWarning,showSelectedPerformance} from './phase2-forecast-linked-performance.mjs';
import {renderEventSourceReview} from './phase2-notebook-reference-review.mjs';
import {eventObservedPath} from '../analysis/phase2-event-observed-path.mjs';
import {eventErrorPaths,filterErrorEvidence} from '../analysis/phase2-event-error-paths.mjs';
import {eventSourceReview,reviewNotebook,reviewNotebookHistoricalArchive,NOTEBOOK_HISTORICAL_ARCHIVE_FORMAT,notebookReferenceRecall,notebookDeclaredDomainIndex,filterNotebookEventDomains} from '../analysis/phase2-event-notebook.mjs';
import {RISK_DOMAINS} from '../analysis/phase2-core-indicators.mjs';
import {renderNotebookReferences} from './phase2-notebook-reference-review.mjs';
import {MARKET_INDEX_NAMES} from '../analysis/market-overview.mjs';
import {eventMarkerStyle,filterMarkerEvents} from '../analysis/phase2-display-range.mjs';
import {showEventReferencePopup} from './phase2-event-reference-popup.mjs';
import {mountExpandedCandidateHistoryOverlay,renderExternalCandidateList,showExpandedCandidatePopup,closeExpandedCandidatePopup} from './expanded-candidate-history-overlay.mjs';
import {mountMarkerTypes} from './phase2-marker-types.mjs';
const hiddenMarkerTypes=new Set();
import {forecastComposeLink,forecastComposeText,parseSharedCompose} from '../analysis/shared-compose-context.mjs';
import {researchDateTicks} from './phase2-date-axis.mjs';
import {chartDateAxis,mountEventRange} from './phase2-event-range-chart.mjs';
import {RESEARCH_MODEL_DEFINITIONS,researchModelDefinition,researchModelTopics} from '../analysis/phase2-model-definitions.mjs';
import {mountForecastCaseRecall} from './forecast-case-reference-panel.mjs';
import {makeForecastCase} from '../analysis/forecast-knowledge-case.mjs';
import {buildHypothesisContributionPacket,listContributionPlanCandidates} from '../analysis/shared-hypothesis-contribution.mjs';
import {reviewFuturePriceRegimes,PRICE_REGIMES} from '../analysis/phase2-price-regime-review.mjs';
import {reviewIndexContribution} from '../analysis/phase2-index-contribution.mjs';
import {reviewRevisionPredictions} from '../analysis/phase2-institution-revision.mjs';
import {institutionBenchmarkPairs,compareInstitutionForecasts,compareInstitutionCohort} from '../analysis/phase2-institution-model-comparison.mjs';
import {readInstitutionPacket} from '../analysis/phase2-institution-outlook.mjs';
import {readForecastReview} from '../analysis/phase2-forecast-review.mjs';
import {summarizeErrorLinks,sharedErrorIntervals,forecastEventContext,eventDateForecasts,eventFlankErrors,eventErrorContinuity,errorEventTimeline,screenForecastEvents,explainErrorIncrease} from '../analysis/phase2-forecast-events.mjs';
import {revisionTransitionGroups,jointLossOverlap,pairedBenchmarkOutcomes,pairedForecastReview,pairedGainSensitivity,pairedConfigurationReview} from '../analysis/phase2-forecast-paired.mjs';
import {mountForecastSnapshotAudit} from './phase2-forecast-snapshot-audit-panel.mjs';
import {mountForecastSessionPanel} from './phase2-forecast-session-panel.mjs';
import {mountForecastParametersPanel} from './phase2-forecast-parameters-panel.mjs';
import {mountForecastDetailNotesPanel} from './phase2-forecast-detail-notes-panel.mjs';
import {forecastView,forecastDateDetail,forecastPointContext,commonInterimErrors,interimByRecording} from '../analysis/phase2-forecast-view.mjs';
const $=id=>document.getElementById(id);
const officialSepContext=mountOfficialSepContext($('fvStatus'));
const reopenForecast=parseSharedCompose(location.hash)?.forecast??null;
let packet=null,data=null,epoch=0,asOf=null,chosen=new Set(),view=null,anchors=[],eventView=null,eventEpoch=0,eventWarning='';
// Keep the imported forecast/evaluation asOf immutable. Only event visibility advances.
let eventClock=null,clockTimer=null;
function stopEventClock(){
 clearTimeout(clockTimer);
 clockTimer=null;
 eventClock=null;
}
function syncEventClock(){
 if(!packet||!$('fvConsent').checked)return;
 clearTimeout(clockTimer);
 const previous=eventClock,now=Date.now();
 eventClock=eventDisplayClock(now);
 clockTimer=setTimeout(syncEventClock,eventClock.next-now);
 if(!view||!previous)return;
 if(previous.yesterday===eventClock.yesterday&&previous.next===eventClock.next)return;
 refreshEvents();
 refreshExpandedForecast();
}
window.addEventListener('pageshow',syncEventClock);
window.addEventListener('focus',syncEventClock);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncEventClock();});
// Fixed colors for the existing six research model IDs; unknown profiles are not assigned an approved identity.
const colors=Object.freeze({A:'#7cb8ff',B:'#f1b866',C:'#74d5b4',D:'#d6a0ff',E:'#ff8e98',F:'#a6d66e'});
const modelColor=id=>Object.hasOwn(colors,id)?colors[id]:'#b2bfd5';
const model=researchModelLabel;
function profileText(d){return '초기 연구 설정: 기술적 분석 '+d.weights.technical+'% · 거시경제 '+d.weights.macro+'% · 파동 '+d.weights.wave+'% · 파생상품 수급 '+d.weights.derivatives+'%';}
function showModelProfiles(){
 const root=$('fvProfileRows');root.replaceChildren();
 for(const d of RESEARCH_MODEL_DEFINITIONS){const a=line(root,'article','');a.setAttribute('data-research-model',d.id);line(a,'h4',model(d.id));line(a,'p',profileText(d));line(a,'p','정의 버전 '+d.definitionVersion+' · 실제 구현 및 성과 검증 전');for(const c of researchModelTopics(d.id).components)line(a,'p',c.label+' '+c.weight+'% · 대표 연구대상: '+c.examples);line(a,'p','대표 연구대상은 당시 실제 사용 지표 목록이 아닙니다.');}
}
const statuses={'retrospective-only':'결과 공개 후 기록 · 최종 성과 제외','baseline-unconfirmed':'기준 지수 미확인','local-target-comparison':'목표일 로컬 비교','pending-target':'목표일 미종료','missing-target-observation':'목표일 관측 미확보'};
const fmt=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확보';
const line=(root,tag,text)=>{const n=document.createElement(tag);n.textContent=text;root.append(n);return n;};
const svg=(tag,attrs={},text)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;};
const options=(id,values,prior)=>{$(id).replaceChildren(...values.map(v=>new Option(v,v)));if(values.includes(prior))$(id).value=prior;$(id).disabled=!values.length;};
const parameterRoot=document.createElement('div');parameterRoot.id='fvParameterInput';$('fvDetail').after(parameterRoot);
const parametersPanel=mountForecastParametersPanel(parameterRoot,{recordRoot:$('fvRows'),canRead:()=>!!packet&&$('fvConsent').checked});
const noteRoot=document.createElement('div');noteRoot.id='fvDetailNoteInput';parameterRoot.after(noteRoot);
const detailNotesPanel=mountForecastDetailNotesPanel(noteRoot,{recordRoot:$('fvRows'),getSource:()=>packet&&$('fvConsent').checked?{packet,asOf}:null});
let pairedSessionRows=null;
const sessionRoot=document.createElement('div');sessionRoot.id='fvSessionInput';parameterRoot.after(sessionRoot);
const sessionsPanel=mountForecastSessionPanel(sessionRoot,{
 selectTarget(date){
  const field=$('fvTarget');
  if(field.value===date||![...field.options].some(o=>o.value===date))return;
  field.value=date;
  resetModels(false);
 },
 canRead:()=>!!packet&&$('fvConsent').checked,getContext:()=>view&&data?{ticker:$('fvTicker').value,from:$('fvFrom').value,to:$('fvTo').value,asOf,observations:data.observations,base:$('fvBase').value,target:$('fvTarget').value,evaluationFrom:$('fpFrom').value,evaluationTo:$('fpTo').value,targets:[...$('fvTarget').options].map(o=>o.value),pairs:pairedSessionRows}:null});
const snapshotRoot=document.createElement('div');snapshotRoot.id='fvSnapshotInput';sessionRoot.after(snapshotRoot);
const snapshotPanel=mountForecastSnapshotAudit(snapshotRoot,{getSource:()=>packet&&$('fvConsent').checked?{packet,asOf}:null});
const caseRecall=mountForecastCaseRecall($('fvReopen'),{getSource:()=>packet&&$('fvConsent').checked?{packet,asOf}:null,openExact:r=>{
 $('fvTicker').value=r.ticker;$('fvMode').value=r.mode;resetDates(true,true);
 $('fvBase').value=r.baseDate;resetDates(false,true);$('fvTarget').value=r.targetDate;resetModels(true);
 $('fvVersion').value='all';$('fvFrom').value=r.baseDate;$('fvTo').value=r.targetDate;chosen=new Set([r.modelId]);
 for(const c of $('fvModels').querySelectorAll('input[type=checkbox]'))c.checked=chosen.has(c.dataset.modelId);
 render();const row=[...$('fvRows').children].find(e=>e.dataset.fvRecordKey===r.seriesId+'|'+r.version);
 if(!row)return false;if(view?.dates.includes(r.targetDate)){$('fvDate').value=r.targetDate;details();}
 row.open=true;row.scrollIntoView({block:'nearest'});return true;
}});
 function clear(){officialSepContext.setContexts([]);commonPerformancePanel.setReview(null);linkedWarning.clear();clearReferenceNotebook(true);$('fvReopenApply').disabled=true;if(reopenForecast)$('fvReopenStatus').textContent='연결된 연구 조건 · 원본 자료를 직접 불러온 뒤 적용하세요';$('fvComposeConsent').checked=false;updateForecastCompose();++epoch;clearContributionBridge();clearInstitution();clearEvents();packet=null;data=null;view=null;stopEventClock();snapshotPanel.sourceChanged();caseRecall.sourceChanged();pairedSessionRows=null;parametersPanel.clear();detailNotesPanel.clear();sessionsPanel.clear();expandedForecast.clear();clearIndexContribution();clearPriceRegime();$('fkcConsent').checked=false;$('fkcStatus').textContent='';chosen.clear();$('fvFile').value='';$('fvStatus').textContent='자료 미연결 · 검증된 실제 예측 0건';$('fvControls').hidden=true;$('fpFrom').value='';$('fpTo').value='';$('fpGrowth').value='';$('fpStatus').textContent='';$('fpScope').textContent='';for(const id of ['fvChart','fvLegend','fvRows','fvDetail','fvModels','fpMetrics','fpTrend','fpAudit'])$(id).replaceChildren();}
function subset(){return data?.series.filter(a=>a[0].ticker===$('fvTicker').value&&a[0].mode===$('fvMode').value)??[];}
function applyReopenForecast(){
 const x=reopenForecast,status=$('fvReopenStatus');if(!x||!data||!packet)return;
 const candidates=data.series.filter(a=>a[0].ticker===x.ticker&&a[0].mode===x.mode&&a[0].baseDate===x.base&&a[0].targetDate===x.target);
 const ids=new Set(candidates.map(a=>a[0].modelId));
 if(!candidates.length||x.models.some(m=>!ids.has(m))){status.textContent='연결 조건과 일치하는 입력 예측 미확보 · 자동 대체하지 않았습니다';return;}
 $('fvTicker').value=x.ticker;$('fvMode').value=x.mode;resetDates(true,true);
 $('fvBase').value=x.base;resetDates(false,true);$('fvTarget').value=x.target;resetModels(true);
 $('fvVersion').value=x.version;$('fvFrom').value=x.from;$('fvTo').value=x.to;chosen=new Set(x.models);
 for(const c of $('fvModels').querySelectorAll('input[type=checkbox]'))c.checked=chosen.has(c.dataset.modelId);
 render();
 const missing=[];
 if(x.date){if(view?.dates.includes(x.date)){$('fvDate').value=x.date;details();}else{ $('fvDate').selectedIndex=-1;details();missing.push('선택 날짜 미확보');}}
 if(x.event){const e=eventView?.events.find(e=>e.id===x.event);if(e){$('feSelected').value=e.key;eventDetail();}else{$('feSelected').selectedIndex=-1;eventDetail();missing.push('표시 조건 또는 이벤트 원본 미확보 · 직접 불러온 뒤 다시 적용');}}
 status.textContent='조회 조건 적용 · 원본/버전 일치 독립 검증 전'+(missing.length?' · '+missing.join(' / '):'');
}
$('fvReopenApply').onclick=applyReopenForecast;
if(reopenForecast){$('fvReopen').hidden=false;$('fvReopenStatus').textContent='연결된 연구 조건 · 원본 자료를 직접 불러온 뒤 적용하세요';$('fvReopenText').textContent=forecastComposeText(reopenForecast);}
function resetDates(resetBase=true,resetEvaluation=true){
 const a=subset();
 if(resetBase)options('fvBase',[...new Set(a.map(x=>x[0].baseDate))].sort().reverse(),$('fvBase').value);
 const b=a.filter(x=>x[0].baseDate===$('fvBase').value);
 options('fvTarget',[...new Set(b.map(x=>x[0].targetDate))].sort(),$('fvTarget').value);
 resetModels(resetEvaluation);
}
function resetModels(resetEvaluation=false,keep=null){
 const a=subset().filter(x=>x[0].baseDate===$('fvBase').value&&x[0].targetDate===$('fvTarget').value);
 const ids=[...new Set(a.map(x=>x[0].modelId))].sort();chosen=new Set(keep?ids.filter(id=>keep.has(id)):ids.slice(0,6));
 const root=$('fvModels');root.replaceChildren();
 for(const id of ids){const l=line(root,'label','');const c=document.createElement('input');c.type='checkbox';c.dataset.modelId=id;c.checked=chosen.has(id);c.onchange=()=>{if(c.checked){if(chosen.size>=6){c.checked=false;return;}chosen.add(id);}else chosen.delete(id);render();};l.append(c,document.createTextNode(' '+model(id)));}
 $('fvFrom').value=$('fvBase').value;$('fvTo').value=$('fvTarget').value;
 for(const k of ['fvFrom','fvTo']){$(k).min=$('fvBase').value;$(k).max=$('fvTarget').value;}
 const targets=subset().map(x=>x[0].targetDate).sort();
 if(resetEvaluation||!$('fpFrom').value||!$('fpTo').value){$('fpFrom').value=targets[0]??'';$('fpTo').value=targets.at(-1)??'';}
 const base=$('fvBase').value,target=$('fvTarget').value,days=(Date.parse(target)-Date.parse(base))/86400000;
 $('fvHorizonInfo').textContent=Number.isInteger(days)&&days>0?'선택 예측기간: '+base+' ~ '+target+' · '+days+' 달력일 (공식 거래일 미검증)':'선택 가능한 예측기간 없음';
 render();
}
let chartDisplay=null,expandedForecastEpoch=0,expandedForecastProject=null;
const expandedForecastRoot=document.createElement('div');expandedForecastRoot.id='fvExpandedInput';$('fvEvents').after(expandedForecastRoot);
const expandedForecast=mountExpandedCandidateHistoryOverlay(expandedForecastRoot,()=>refreshExpandedForecast(),{idPrefix:'fv',externalOnly:true});
const expandedForecastContext=document.createElement('div');expandedForecastContext.id='fvExpandedContext';expandedForecastContext.hidden=true;expandedForecastRoot.append(expandedForecastContext);
function resetExpandedForecast(){++expandedForecastEpoch;expandedForecastProject=null;closeExpandedCandidatePopup();expandedForecastContext.replaceChildren();expandedForecastContext.hidden=true;}
async function refreshExpandedForecast(){
 resetExpandedForecast();const token=expandedForecastEpoch,v=view,ticker=$('fvTicker').value;
 if(!v||!data||!packet||!$('fvConsent').checked)return;
 chart(v);
 // All valid supplied observations for this ticker, not only the plotted base-to-target interval.
 const rows=data.observations.filter(o=>o.ticker===ticker).sort((a,b)=>a.date.localeCompare(b.date));
 const yesterday=eventClock.yesterday,to=$('fvTo').value,cutoff=to<yesterday?to:yesterday;
 try{const r=await expandedForecast.externalReview(ticker,rows,cutoff,v.observed);
  if(token!==expandedForecastEpoch||v!==view||ticker!==$('fvTicker').value||!$('fvConsent').checked)return;
  expandedForecastProject=r.project??null;
  // Scope projection accepts observation values in forecast view, not prediction points.
  const scoped=expandedForecastProject?.(v.observed,{isValid:o=>Number.isFinite(o.value)&&o.value>0})??r;
  renderExternalCandidateList(expandedForecastContext,scoped,{label:'예측 검토용 관측 입력'});chart(v);
 }catch(e){if(token===expandedForecastEpoch&&v===view)renderExternalCandidateList(expandedForecastContext,{status:'error',events:[],total:0});}
}
function chart(v){
 const root=$('fvChart');
 if(chartDisplay?.view===v&&chartDisplay.surface.isConnected){drawForecastWindow(v,chartDisplay.surface,chartDisplay.from,chartDisplay.to);return;}
 const {rows,coordinateLabel}=chartDateAxis([$('fvFrom').value,...v.dates,$('fvTo').value],'달력일 (좌표만, 거래일 아님)');
 mountEventRange(root,rows,[],{},{coordinateLabel,description:'그래프 표시 기간만 변경합니다. 예측 조회조건, 모델·성과 비교, 사건 목록과 날짜별 상세는 유지됩니다.',renderChart:(surface,shown)=>{
  chartDisplay={view:v,surface,from:shown[0].date,to:shown.at(-1).date};
  drawForecastWindow(v,surface,chartDisplay.from,chartDisplay.to);
 }});
}
const eventPointLayers=new WeakMap();
function drawForecastWindow(v,root,from,to){
 const legend=$('fvLegend');root.replaceChildren();legend.replaceChildren();
 const inWindow=p=>p.date>=from&&p.date<=to,observed=v.observed.filter(inWindow),displayDates=v.dates.filter(date=>date>=from&&date<=to),visibleEvents=(eventView?.events??[]).filter(inWindow);
 const series=v.series.map(s=>({...s,visiblePoints:s.visiblePoints.filter(inWindow)})).filter(s=>s.visiblePoints.length);
 const expandedMarkers=expandedForecastProject?.(observed,{isValid:r=>Number.isFinite(r.value)&&r.value>0}).markers??[];
 const all=[...observed.map(p=>p.value),...series.flatMap(s=>s.visiblePoints.map(p=>p.predicted))];
 const [statements,extras]=marketDateGroups({from,to,ticker:$('fvTicker').value,observed,asOf:eventClock.asOf});
 if(!all.length&&!visibleEvents.length&&!statements.length&&!extras.length){line(root,'p','선택한 표시 날짜 범위의 자료 없음');return;}
 if(!all.length)line(root,'p','지수·예측값 미확보 · 사건 날짜만 표시 (가격축 없음)');
 // Do not invent intermediate forecast points. Connecting supplied points is only a visual guide.
 const minT=Date.parse(from),maxT=Date.parse(to);
 const lo=all.length?Math.min(...all):null,hi=all.length?Math.max(...all):null,pad=all.length?Math.max((hi-lo)*.08,hi*.001):null;
 const x=d=>minT===maxT?177:51+278*(Date.parse(d)-minT)/(maxT-minT),y=n=>170-145*(n-(lo-pad))/(hi-lo+2*pad);
 const g=svg('svg',{viewBox:expandedMarkers.length?'0 0 350 234':'0 0 350 205',role:'img','aria-label':all.length?'입력 지수 실선 및 예측 점선·목표점':'사건 날짜만 표시 · 가격자료 미확보'});
 if(all.length)for(let i=0;i<4;i++){const value=lo-pad+(hi-lo+2*pad)*i/3,yy=y(value);g.append(svg('line',{x1:51,x2:329,y1:yy,y2:yy,stroke:'#526784',opacity:.6}),svg('text',{x:46,y:yy+3,'text-anchor':'end','font-size':10,fill:'#b2bfd5'},fmt(value)));}
 const axisDates=[...new Set([...displayDates,...visibleEvents.map(e=>e.date),...statements.map(e=>e.date)])].sort().map(date=>({date}));
 for(const t of researchDateTicks(axisDates,350,51,21,{fontSize:9,position:r=>x(r.date),calendarCadence:true})){
  const xx=x(axisDates[t.i].date);g.append(svg('line',{x1:xx,x2:xx,y1:170,y2:175,stroke:'#526784'}),svg('text',{x:xx,y:188+12*(t.line??0),'font-size':9,fill:'#b2bfd5','text-anchor':t.anchor,'data-fv-date-tick':t.label},t.label));
 }
 if(observed.length){
  const p=observed;
  if(p.length>1)g.append(svg('polyline',{points:p.map(r=>x(r.date)+','+y(r.value)).join(' '),stroke:'#edf2ff','stroke-width':3,fill:'none','data-fv-observed':'true'}));
  for(const r of p)g.append(svg('circle',{cx:x(r.date),cy:y(r.value),r:p.length===1?4:2,fill:'#edf2ff','data-fv-observation-date':r.date}));
  line(legend,'p','━ 입력 관측지수 (독립 검증 전)');
 }
 series.forEach(s=>{
  const c=modelColor(s.modelId),p=s.visiblePoints;
  if(p.length>1)g.append(svg('polyline',{points:p.map(r=>x(r.date)+','+y(r.predicted)).join(' '),stroke:c,'stroke-width':1.7,'stroke-dasharray':'5 4',fill:'none','data-fv-forecast':s.seriesId+'|'+s.version}));
  for(const r of p){const dot=svg('circle',{cx:x(r.date),cy:y(r.predicted),r:3.5,fill:c,'data-fv-point':r.date,'data-fv-model':s.modelId});dot.append(svg('title',{},r.date+' · '+fmt(r.predicted)));g.append(dot);}
  const l=line(legend,'p','┄ '+model(s.modelId)+' · '+s.seriesId+' · v'+s.version);l.style.color=c;l.setAttribute('data-fv-model-legend',s.modelId);
 });

 const markerEvents=filterMarkerEvents(visibleEvents,hiddenMarkerTypes);
 if($('feShowMarkers').checked&&markerEvents.length){
  // Preserve each actual input coordinate even when several dates share a header marker.
  const byKey=new Map(markerEvents.map(e=>[e.key,e]));
  const points=new Map();
  for(const point of g.querySelectorAll('[data-fv-observation-date],[data-fv-point]')){
   const date=point.dataset.fvObservationDate??point.dataset.fvPoint;
   if(!points.has(date))points.set(date,[]);
   points.get(date).push(point);
  }
  g.setAttribute('data-event-point-chart','');
  const layer=svg('g',{'pointer-events':'none','aria-hidden':'true'});
  g.append(layer);
  const note=line(legend,'p','');
  note.dataset.eventPointNote='';
  note.setAttribute('role','status');
  eventPointLayers.set(g,key=>{
   layer.replaceChildren();
   note.textContent='';
   const event=byKey.get(key);
   if(!event)return;
   const matches=points.get(event.date)??[];
   let actual=0;
   for(const point of matches){
    const observed=point.hasAttribute('data-fv-observation-date');
    if(observed)actual++;
    layer.append(svg('circle',{cx:point.getAttribute('cx'),cy:point.getAttribute('cy'),
     r:observed?6:4.8,fill:'none',stroke:observed?'#ffda79':point.getAttribute('fill'),
     'stroke-width':1.6,'data-event-point':observed?'observed':'forecast','data-event-date':event.date}));
   }
   note.textContent='선택 사건 '+event.number+'번 · '+event.date+' · '+
    (matches.length?(actual?'금색 원은 관측지수':'관측지수 미확보')+' · 같은 날 예측점 '+(matches.length-actual)+'개':'같은 날 관측지수·예측점 없음 · 날짜만 표시');
  });
  // Group close marker positions on the normalized plot, without changing event dates or numbering.
  const groups=[];
  for(const e of markerEvents){const xx=x(e.date),last=groups.at(-1);if(last&&xx-last.x<28)last.events.push(e);else groups.push({x:xx,events:[e]});}
  for(const group of groups.slice(0,30)){
   const xx=group.x,yy=14,items=group.events,first=items[0];const style=eventMarkerStyle(items),family=style.family;
   const dot=svg('g',{'data-fe-marker':first.date,'data-marker-family':family,'data-fe-keys':JSON.stringify(items.map(e=>e.key)),role:'button',tabindex:0,'aria-label':items.map(e=>e.number+'번 '+e.date).join(', '),'aria-pressed':'false'});
   dot.append(svg('rect',{x:xx-14,y:0,width:28,height:28,fill:'transparent'}),svg('circle',{cx:xx,cy:yy,r:10,fill:style.color,stroke:'transparent','stroke-width':2}),svg('text',{x:xx,y:yy+3,'font-size':9,'text-anchor':'middle',fill:'#111827','pointer-events':'none'},style.symbol+String(first.number)+(items.length>1?'+':'')));
   dot.append(svg('title',{},items.map(e=>e.number+' · '+e.id).join(', ')));
   const activate=()=>{if(!items.some(e=>e.key===$('feSelected').value))$('feSelected').value=first.key;$('fvEvents').open=true;$('feSelected').focus({preventScroll:true});selectEventDate();showEventReferencePopup($('fvTicker').value,items,anchors,key=>{
    if(!dot.isConnected||view!==v||!eventView?.events.some(x=>x.key===key))return;
    $('feSelected').value=key;
    selectEventDate();
    $('feSelected').focus({preventScroll:true});
    $('feSelected').scrollIntoView({block:'center'});
   });};
   dot.addEventListener('click',activate);dot.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate();}});
   g.append(dot);
  }
  line(legend,'p','↓ 급락·하락 변동 · ↑ 급등·상승 변동 · ＋ 주봉 이평 교차 · ◎ 복수 유형 (연구 유형이며 위험등급 아님)');
  if(groups.length>30)line(legend,'p','이벤트 표시 최초 30개 묶음 · 전체 사건은 번호 목록에서 확인');
  if(groups.some(group=>group.events.length>1))line(legend,'p','+ 표시: 가까운 사건 묶음 · 개별 사건은 번호 목록에서 선택');
 }

 if(expandedMarkers.length){
  const layer=svg('g',{'data-fv-expanded-layer':'true'}),groups=[];
  for(const e of expandedMarkers){const xx=x(e.date),last=groups.at(-1);if(last&&xx-last.x<28)last.events.push(e);else groups.push({x:xx,events:[e]});}
  for(const group of groups){const yy=220,items=group.events,first=items[0],style=eventMarkerStyle(items),dot=svg('g',{'data-fv-expanded-marker':first.date,'data-fv-expanded-keys':JSON.stringify(items.map(e=>e.key)),role:'button',tabindex:0,'aria-label':items.map(e=>'확장 '+e.number+'번 '+e.date).join(', ')});
   dot.append(svg('rect',{x:group.x-14,y:206,width:28,height:28,fill:'transparent'}),svg('circle',{cx:group.x,cy:yy,r:10,fill:style.color,stroke:'transparent'}),svg('text',{x:group.x,y:yy+3,'font-size':9,'text-anchor':'middle',fill:'#111827','pointer-events':'none'},style.symbol+String(first.number)+(items.length>1?'+':'')),svg('title',{},items.map(e=>e.number+' · '+e.id).join(', ')));
   const activate=()=>showExpandedCandidatePopup(first,items);dot.addEventListener('click',activate);dot.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate();}});layer.append(dot);
  }g.append(layer);line(legend,'p','아래쪽 별도 표식: 관측 입력 지문 일치 확장 후보 · 예측 오차 연관성 및 검증 성과에 미포함');
 }
 const cursor=svg('line',{x1:0,x2:0,y1:25,y2:170,stroke:'#b2bfd5','stroke-dasharray':'2 3','pointer-events':'none','data-fv-date-cursor':'',visibility:'hidden'});g.append(cursor);
 g.addEventListener('click',e=>{
  if(view!==v||!g.isConnected||e.target.closest('[data-fe-marker],[data-fv-expanded-marker]')||!displayDates.length)return;
  const m=g.getScreenCTM();if(!m)return;const pt=g.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const q=pt.matrixTransform(m.inverse());
  if(q.x<49||q.x>331||q.y<23||q.y>172)return;
  const date=displayDates.reduce((best,d)=>Math.abs(x(d)-q.x)<Math.abs(x(best)-q.x)?d:best,displayDates[0]);
  if([...$('fvDate').options].some(o=>o.value===date)){$('fvDate').value=date;details();}
 });
 root.append(g);line(root,'p','그래프를 누르면 가장 가까운 입력 날짜를 선택합니다. 날짜 선택 메뉴도 사용할 수 있습니다. 거래일 독립 검증 전이며 점선·실선은 입력점 사이의 시각적 연결일 뿐 중간 날짜 수치를 생성하지 않습니다.').className='muted';
 for(const group of [statements,extras])showStatementDates(root,g,group,{
  x,y,top:25,bottom:170,markers:$('feShowMarkers').checked,
  describeSession:(node,date)=>{
   node.dataset.policySession=date;
   node.dataset.from=from;
   node.dataset.through=to<eventClock.yesterday?to:eventClock.yesterday;
   sessionsPanel.describeEvent(node,date,node.dataset.through);
  },
  models:series.map(s=>({label:model(s.modelId)+' · '+s.seriesId+' · v'+s.version,
   points:s.visiblePoints.map(p=>({date:p.date,value:p.predicted}))}))
 });
 syncDateCursor();syncEventMarkers();
}
function syncDateCursor(){
 const c=$('fvChart').querySelector('[data-fv-date-cursor]'),d=$('fvDate').value;if(!c)return;
 if(!view?.dates.includes(d)||chartDisplay?.view!==view||d<chartDisplay.from||d>chartDisplay.to){c.setAttribute('visibility','hidden');c.removeAttribute('data-selected-date');return;}
 const from=Date.parse(chartDisplay.from),to=Date.parse(chartDisplay.to),x=from===to?177:51+278*(Date.parse(d)-from)/(to-from);
 c.setAttribute('x1',x);c.setAttribute('x2',x);c.setAttribute('visibility','visible');c.setAttribute('data-selected-date',d);
}
function updateForecastCompose(){const link=$('fvComposeLink'),preview=$('fvComposePreview');link.removeAttribute('href');link.hidden=true;preview.textContent='';if(!view||!$('fvComposeConsent').checked)return;const e=eventView?.events.find(x=>x.key===$('feSelected').value);const x={ticker:$('fvTicker').value,mode:$('fvMode').value,base:$('fvBase').value,target:$('fvTarget').value,from:$('fvFrom').value,to:$('fvTo').value,version:$('fvVersion').value,models:[...chosen],date:view.dates.includes($('fvDate').value)?$('fvDate').value:'',event:e?.id??''};const href=forecastComposeLink(x);if(!href){preview.textContent='공유 가능한 조회 조건 확인 필요 (미등록 모델 등)';return;}preview.textContent=forecastComposeText(x);link.href=href;link.hidden=false;}
attachExactKnowledgeLookup($('fvComposeLink'),{dynamic:true});
$('fvComposeConsent').onchange=updateForecastCompose;
function details(){updateForecastCompose();
 const root=$('fvDetail');root.replaceChildren();syncDateCursor();if(!view||!view.dates.includes($('fvDate').value))return;
 const d=forecastDateDetail(view,$('fvDate').value);line(root,'p',d.date+' · 입력 관측지수 '+fmt(d.observed));
 const labels={prior:'관측값 공개 전 기록',retrospective:'관측값 공개와 동시에 또는 이후 기록 · 사전 예측으로 해석하지 마세요',simulation:'과거 모의',unknown:'공개 시점 미확인'};
 for(const [i,r] of d.forecasts.entries()){
  line(root,'p',model(r.modelId)+' · v'+r.version+' · 예측 '+fmt(r.predicted)+' · 오차 '+fmt(r.errorPoints)+' 포인트 / '+fmt(r.errorReturnPctPoints)+' %p');
  const x=forecastPointContext(view.series[i],d.date);
  if(!x)continue;
  const section=line(root,'details','');
  line(section,'summary',(x.stage==='target'?'목표일':'중간 관측일')+' · '+labels[x.timing]);
  const rate=v=>v===null?'미확보':fmt(v)+'%';
  line(section,'p',x.predictedReturn===null?'기준 종가 미확인 · 수익률 비교 보류':x.baseDate+' 대비 예상 수익률 '+rate(x.predictedReturn)+' · 관측 수익률 '+rate(x.observedReturn));
  line(section,'p','오차는 예상값에서 관측값을 뺀 값입니다. 입력 시각은 독립 검증 전입니다.');
  const key=r.seriesId+'|'+r.version;
  const jump=line(section,'button',model(r.modelId)+' v'+r.version+' 성과와 분석 근거 보기');
  jump.type='button';jump.dataset.fvOpenRecord=key;
  jump.onclick=()=>{
   if(!jump.isConnected)return;
   const row=[...$('fvRows').children].find(el=>el.dataset.fvRecordKey===key);
   if(!row)return;
   row.open=true;
   row.querySelector('summary').focus({preventScroll:true});
   row.scrollIntoView({block:'start'});
  };
  line(section,'p','기록 '+x.recordedAt+' · 관측값 공개 '+(x.availableAt??'미확보')).style.overflowWrap='anywhere';
 }
}


const eventNames={decline:'급락 후보',surge:'급등 후보',weekly_below:'주봉 하향 교차',weekly_above:'주봉 상향 교차'};
let referenceRecords=null,referenceEpoch=0,referenceDomains=new Map();
for(const d of RISK_DOMAINS)$('feDomain').append(new Option(d.label+' ('+d.id+')',d.id));$('feDomain').onchange=refreshEvents;
const directSources=document.createElement('div');
directSources.id='feDirectSources';
$('feDetail').after(directSources);
function refreshReferenceNotebook(){
 const e=eventView?.events.find(x=>x.key===$('feSelected').value);
 const event=e?{id:e.id,ticker:$('fvTicker').value,date:e.date}:null;
 const options={consent:!!referenceRecords&&$('feNoteConsent').checked&&$('fvConsent').checked};
 renderEventSourceReview(directSources,eventSourceReview(referenceRecords??[],event,options));
 renderNotebookReferences($('feNoteStatus'),$('feNoteRows'),notebookReferenceRecall(referenceRecords??[],event,options));
}
function clearReferenceNotebook(resetConsent=false){const wasFiltered=$('feDomain').value!=='all';++referenceEpoch;referenceRecords=null;referenceDomains=new Map();$('feDomain').value='all';$('feDomain').disabled=true;$('feNoteFile').value='';if(resetConsent)$('feNoteConsent').checked=false;$('feNoteFile').disabled=!$('feNoteConsent').checked;refreshReferenceNotebook();if(wasFiltered&&!resetConsent)refreshEvents();}
$('feNoteConsent').onchange=()=>clearReferenceNotebook();$('feNoteClear').onclick=()=>clearReferenceNotebook(true);
$('feNoteFile').onchange=async()=>{const file=$('feNoteFile').files[0];clearReferenceNotebook();const token=referenceEpoch;try{if(!file||file.size>4000000||!packet||!$('fvConsent').checked||!$('feNoteConsent').checked)throw Error('예측자료 및 연구노트 로컬 이용 동의, 4MB 이하 파일 필요');const p=JSON.parse(await file.text());if(token!==referenceEpoch||!$('feNoteConsent').checked||!$('fvConsent').checked)return;const o={consent:true,asOf:new Date().toISOString()};if(p?.format===NOTEBOOK_HISTORICAL_ARCHIVE_FORMAT){reviewNotebookHistoricalArchive(p,o);referenceRecords=reviewNotebook(p.packet,o).records;}else referenceRecords=reviewNotebook(p,o).records;referenceDomains=notebookDeclaredDomainIndex(referenceRecords,{consent:true});$('feDomain').disabled=false;refreshReferenceNotebook();}catch(e){if(token===referenceEpoch)$('feNoteStatus').textContent='연구노트 연결 보류: '+e.message;}};
function clearEvents(){
 $('feResearchNumber').value='';$('feResearchStatus').textContent='';$('feResearchNumber').disabled=true;$('feResearchFind').disabled=true;
 ++eventEpoch;anchors=[];eventView=null;eventWarning='';
 $('feFile').value='';$('feStatus').textContent='이벤트 자료 미연결';$('feSelected').replaceChildren();$('feSelected').disabled=true;
 $('feDetail').replaceChildren();$('feErrors').replaceChildren();refreshReferenceNotebook();
}
function syncEventMarkers(){
 const chart=$('fvChart');
 eventPointLayers.get(chart.querySelector('[data-event-point-chart]'))?.($('feSelected').value);
 for(const g of $('fvChart').querySelectorAll('[data-fe-marker]')){const active=JSON.parse(g.getAttribute('data-fe-keys')).includes($('feSelected').value);g.setAttribute('aria-pressed',String(active));g.querySelector('circle').setAttribute('stroke',active?'#edf2ff':'transparent');}}
// A user selection may move the date. Passive filter refreshes never overwrite a saved chart date.
function selectEventDate(){
 const event=eventView?.events.find(x=>x.key===$('feSelected').value);
 if(event){
  $('fvDate').value=view.dates.includes(event.date)?event.date:'';
  details();
 }
 eventDetail();
}
$('feResearchFind').onclick=()=>{
 const status=$('feResearchStatus');
 if(!eventView||!$('fvConsent').checked){status.textContent='이벤트 자료 연결 필요';return;}
 try{
  const event=findVisibleEventResearchNumber($('feResearchNumber').value.trim(),$('fvTicker').value,eventView.events);
  if(!event){status.textContent='현재 조회 범위에서 동일 연구번호 미확보 · 기존 사건 선택 유지';return;}
  $('feSelected').value=event.key;selectEventDate();
  status.textContent='동일 연구번호 선택 · '+event.date+' · 로컬 참조';
 }catch{status.textContent='연구번호 형식 또는 중복 오류 · 기존 사건 선택 유지';}
};
$('feResearchNumber').oninput=()=>{$('feResearchStatus').textContent='';};
$('feResearchNumber').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('feResearchFind').click();}};
function eventDetail(){
 const root=$('feDetail');root.replaceChildren();syncEventMarkers();updateForecastCompose();refreshReferenceNotebook();
 const e=eventView?.events.find(x=>x.key===$('feSelected').value);if(!e)return;
 line(root,'p',e.number+'. '+eventNames[e.kind]+' · '+e.id);
 line(root,'p','사건 연구번호 (로컬): '+eventResearchNumber({ticker:$('fvTicker').value,id:e.id,date:e.date})).style.overflowWrap='anywhere';
 const late=e.confirmationDate>eventView.through;
 if(late)line(root,'p','조회 종료 후 확인된 사건 · 당시에는 미확정');
 if(e.sourceAsOf>eventView.through)line(root,'p','조회 종료 후 자료로 사후 대조 · 당시 공개 여부 미확인');
 const dates=[[e.date,'관측일']];
 if(e.confirmationDate!==e.date)dates.push([e.confirmationDate,'확인일']);
 for(const [date,label] of dates){
  if(date>eventView.through||!view.dates.includes(date)){
   line(root,'p',label+' '+date+(date>eventView.through?' · 조회 범위 밖':' · 해당 날짜의 지수·예측 입력 없음'));
   continue;
  }
  const go=line(root,'button',label+' '+date+' 상세 보기');
  go.type='button';go.dataset.feJump=date;
  go.onclick=()=>{
   if(!go.isConnected||!view?.dates.includes(date))return;
   $('fvDate').value=date;details();$('fvDate').focus();
  };
 }
 line(root,'p','일일 변동 중요도 · '+e.importance+(e.importance==='미확인'?' · 직전 달력일과 당일 관측값이 모두 필요합니다.':' · 종가 변동폭 기준'));
 line(root,'p','관측일 '+e.date+' · 확인일 '+e.confirmationDate+' · 해당일 입력 지수 '+fmt(e.observed));
 if(e.priorObservedDate&&Date.parse(e.date)-Date.parse(e.priorObservedDate)>7*86400000)line(root,'p','직전 관측과 7일 초과 공백 · 변화율 산출 보류');
 else if(e.priorObservedDate)line(root,'p','직전 표시 관측일 '+e.priorObservedDate+' · 지수 '+fmt(e.priorObservedValue)+' · 해당일 변화율 '+fmt(e.observedChangePct)+'% (거래일 독립 검증 전)');
 else line(root,'p','직전 표시 관측값 미확보 · 변화율 산출 보류');
 line(root,'p','출처 '+e.source+' · '+e.calendar+' · 최초 가용성/원인 미확인');
 line(root,'p','사건 참조 '+e.key+' · 사건 원본 식별자 '+e.id+' · 자료 기준일 '+e.sourceAsOf+' · 원본 관측 범위 '+e.sourceFirstDate+' ~ '+e.sourceLastDate);
 line(root,'p','시장 영향 추정 및 실제 사건 원인 미확인 · 위 변화율은 입력 관측값 비교이며 인과효과가 아닙니다.');
 const path=eventObservedPath(e,view.observed,data.observations,eventView.through);
 const audit=line(root,'section','');
 audit.dataset.eventObserved=e.key;
 audit.style.overflowWrap='anywhere';
 line(audit,'h5','실제 지수 관측과 출처');
 const sessionNote=line(audit,'p','');sessionNote.id='feSessionContext';
 sessionNote.dataset.date=e.date;sessionNote.dataset.through=eventView.through;
 sessionsPanel.describeEvent(sessionNote,e.date,eventView.through);
 if(!path.anchor)line(audit,'p','사건일 지수 미확보 · 가까운 날짜로 대체하지 않습니다.');
 else{
  const show=(label,x)=>{
   const p=line(audit,'p',label+' · '+x.date+' · '+fmt(x.close)+(x.changePct===null?'':' · '+fmt(x.changePct)+'%')+(x.afterSnapshot?' · 사건 자료 기준일 이후':''));
   line(p,'br','');
   line(p,'small',x.sourceRef?'입력 출처 '+x.sourceRef+' · 가용 시각 '+x.availableAt:'날짜별 출처 미확인');
  };
  if(path.prior)show('직전 관측',path.prior);
  show(path.prior?'사건일 (직전 대비 '+(-path.prior.calendarDays)+'달력일 변화)':'사건일',path.anchor);
  line(audit,'p','이후 수치는 사건일 종가 대비 변화입니다. 입력 관측점 수와 달력일을 구분하며 7일 초과 공백을 건너지 않습니다.');
  for(const {step,point} of path.follow)if(point)show('이후 '+step+'관측점 ('+point.calendarDays+'달력일)',point);
  const missing=path.follow.filter(x=>!x.point).map(x=>x.step);
  if(missing.length)line(audit,'p','범위 내 후속 관측 부족 · '+missing.join('·')+'관측점');
  line(audit,'p','가용 시각은 입력자 선언입니다. 이후 변동을 사건 당시 정보나 원인으로 해석하지 않습니다.');
 }
 const comparison=eventDateForecasts(e,view);
 if(comparison.rows.length){
  const toggle=line(root,'button','사건일 이전 기록 비교 '+comparison.prior+'/'+comparison.rows.length+'개 버전');
  toggle.type='button';toggle.setAttribute('aria-expanded','false');
  const rows=line(root,'section','');rows.id='feDateModels';rows.hidden=true;
  toggle.setAttribute('aria-controls',rows.id);
  toggle.onclick=()=>{rows.hidden=!rows.hidden;toggle.setAttribute('aria-expanded',String(!rows.hidden));};
  line(rows,'p','사건 관측일 0시(UTC)와 해당 종가 공개 전 모두 기록된 예측만 비교합니다. 방향은 각 예측 기준일 종가 대비이며 사건 자체의 경보 성과와 구분합니다.');
  const reasons={missingPoint:'사건일 예측점 없음',simulation:'과거 모의',unknown:'기록 또는 공개 시각 미확인',retrospective:'종가 공개 동시 또는 이후 기록',sameOrLater:'사건일 당일 또는 이후 기록',missingBaseOrClose:'기준 또는 관측 종가 확인 필요'};
  for(const row of comparison.rows){
   const description=row.status==='prior'?'방향 '+(row.matches?'일치':'불일치')+' · 예상−관측 '+fmt(row.error)+' %p · 기록 '+row.recordedAt:reasons[row.status];
   line(rows,'p',model(row.modelId)+' v'+row.version+' · '+description).style.overflowWrap='anywhere';
  }
  const flanks=eventFlankErrors(view,path,comparison);
  for(const [i,pair] of flanks.entries()){
   const label=i===0?'직전 관측일 → 사건일':'사건일 → 다음 관측일';
   if(!pair){line(rows,'p',label+' · 연결 가능한 인접 관측값 없음');continue;}
   line(rows,'h5',label+' · '+pair.from+' ~ '+pair.to);
   line(rows,'p',(pair.common?'선택 버전 전체 공통 비교':pair.rows.length?'개별 경로만 표시 · 전체 비교 보류':'비교 가능한 경로 없음')+' · '+pair.rows.length+'/'+comparison.rows.length+'개 버전');
   for(const x of pair.rows){
    const delta=Math.abs(x.increase)<1e-10?'동일':fmt(Math.abs(x.increase))+' %p '+(x.increase>0?'확대':'축소');
    line(rows,'p',model(x.modelId)+' v'+x.version+' · 절대오차 '+fmt(x.before)+' → '+fmt(x.after)+' %p · '+delta);
   }
  }
  const continuity=eventErrorContinuity(flanks);
  line(rows,'h5','사건 전후 세 관측일의 절대오차');
  if(!continuity)line(rows,'p','인접 관측일 부족으로 전후 비교 보류');
  else if(!continuity.rows.length)line(rows,'p','두 구간에 공통인 예측 버전 없음');
  else{
   const states={noOnset:'사건일 확대 없음',wider:'추가 확대',unchanged:'확대폭 유지',partial:'일부 축소',recovered:'사건 전 수준 이하로 축소'};
   line(rows,'p','세 시점 공통 '+continuity.rows.length+'/'+comparison.rows.length+'개 버전 · 사건의 인과 효과는 확인되지 않았습니다.');
   for(const x of continuity.rows){
    line(rows,'p',model(x.modelId)+' · '+x.seriesId+' v'+x.version+' · '+[x.prior,x.event,x.next].map(n=>fmt(n)).join(' → ')+' %p · '+states[x.state]).style.overflowWrap='anywhere';
   }
  }
  line(rows,'p','두 종가 모두 공개되기 전의 같은 버전만 비교합니다. 인접 관측일은 공식 거래일과 다를 수 있습니다.');
 }
 const {paths,total}=eventErrorPaths(e,eventView.errors);
 const d=line(root,'details','');line(d,'summary','관련 오차 증가 기록 '+total+'건 (시점 후보)');
 if(!total)line(d,'p','현재 선택 자료에서 연결 후보 없음 · 사건 영향 부재를 뜻하지 않음');
 else{
  line(d,'p','선택 범위에서 '+paths.length+'개 경로·버전을 구분합니다. 최초는 관측된 첫 확대일이며 중간 자료가 없을 때 실제 시작일은 알 수 없습니다. 최대 증가폭 동률은 이른 날짜를 표시합니다.');
  line(d,'p','사건 관측일부터 확대일까지 달력일 기준입니다. 같은 날의 선후관계와 당시 자료 이용 가능 여부, 인과관계는 미확인입니다.');
  const position={prior:'직전 비교일 또는 이전',between:'두 비교일 사이',same:'확대 당일'};
  const timing={earlier:'확대 전',same:'확대 당일',later:'확대 후'};
  const list=line(d,'div','');
  const more=line(d,'button','경로 더 보기');
  more.type='button';
  let offset=0;
  function showPaths(){
   for(const {first,largest,items} of paths.slice(offset,offset+10)){
    const section=line(list,'section','');
    section.dataset.errorPath=first.seriesId;
    section.style.overflowWrap='anywhere';
    line(section,'h5',model(first.modelId)+' · '+first.seriesId+' v'+first.version+' · '+items.length+'건');
    line(section,'p','최초 확대 '+first.date+' (관측 후 '+first.lagDays+'일) · 최대 증가 '+largest.date+' (+'+fmt(largest.increasePctPoints)+' %p)');
    for(const r of items){
     line(section,'p',r.previousDate+' → '+r.date+' · 절대오차 증가 '+fmt(r.increasePctPoints)+' %p · 사건 관측 '+position[r.position]+' · 확인 '+timing[r.confirmation]+' · 자료 기준 '+timing[r.snapshot]+(r.missingBetween?' · 중간 오차 미확보 '+r.missingBetween+'개':''));
    }
   }
   offset+=10;
   more.hidden=offset>=paths.length;
  }
  more.onclick=showPaths;
  showPaths();
 }
 const link=line(root,'a','11번 이벤트 연구에서 동일 식별자 조회');link.href=marketEventResearchLink($('fvTicker').value,e);link.target='_blank';link.rel='noopener noreferrer';attachExactKnowledgeLookup(appendEventOpinionLink(root,$('fvTicker').value,e));
}
function events(v){
 $('feResearchStatus').textContent='';$('feResearchNumber').disabled=true;$('feResearchFind').disabled=true;
 eventView=null;$('feDetail').replaceChildren();$('feErrors').replaceChildren();refreshReferenceNotebook();
 const prev=$('feSelected').value;$('feSelected').replaceChildren();$('feSelected').disabled=true;
 if(!anchors.length){$('feStatus').textContent=eventWarning||'이벤트 자료 미연결';return;}
 try{
  eventView=forecastEventContext(anchors,v,{ticker:$('fvTicker').value,from:$('fvFrom').value,to:$('fvTo').value,asOf:eventClock.asOf,kind:$('feKind').value,windowDays:Number($('feDays').value),priorOnly:$('fePriorOnly').checked,confirmation:$('feConfirmation').value,relatedOnly:$('feRelatedOnly').checked});
  if(referenceRecords&&$('feNoteConsent').checked&&$('fvConsent').checked&&$('feDomain').value!=='all')eventView=filterNotebookEventDomains(eventView,$('fvTicker').value,referenceDomains,$('feDomain').value);
  eventView=screenForecastEvents(eventView,$('fvTicker').value,$('feImportance').value);
  eventView=filterErrorEvidence(eventView,$('feEvidence').value);
  const r=eventView;$('feStatus').textContent='연결 후보 '+r.events.length+'건'+(r.relatedOnly?' / 전체 '+r.totalEventCount+'건 (오차 관련만)':'')+(r.declaredDomain?' · 선언 분야 '+r.declaredDomain+' '+r.events.length+'/'+r.domainCandidateCount+'건':'')+' · '+$('fvFrom').value+' ~ '+r.through+' (조회 종료일과 한국시간 어제 중 이른 날까지) · 원인/독립 검증 없음'+(r.coverage.length?' · 자료범위 '+r.coverage.map(x=>x.mode+' '+x.from+'~'+x.to).join(' / '):' · 선택 유형 자료 미연결 또는 숨김');
  if(r.confirmation!=='retrospective')$('feStatus').textContent+=' · 시점 제외(분야·중요도 적용 전) 확인일 초과 '+r.excluded.confirmation+'건 · 자료 기준일 초과 '+r.excluded.snapshot+'건 · 최초 공개시각 미검증';
  const counts=r.importanceCounts;
  $('feStatus').textContent+=' · 중요도 선택 전 주요 이상 '+counts.major+'건 · 기준 미만 '+counts.other+'건 · 미확인 '+counts.unknown+'건'+(counts.unknown&&r.importanceLevel==='major'?' · 미확인은 전체 연구 대상에서 조회하세요.':'');
  const evidence=r.evidenceCounts;
  $('feStatus').textContent+=' · 시점 선택 전 연결 기록 (경로별 중복 포함) · 확대 전 '+evidence.earlier+'건 · 당일 '+evidence.same+'건 · 이후 '+evidence.later+'건';
  for(const e of r.events)$('feSelected').append(new Option(e.number+'. '+e.date+' · '+eventNames[e.kind]+(e.confirmationDate>r.through?' · 종료 후 확인':e.sourceAsOf>r.through?' · 사후 자료':''),e.key));
  if(r.events.some(e=>e.key===prev))$('feSelected').value=prev;$('feSelected').disabled=!r.events.length;$('feResearchNumber').disabled=!r.events.length;$('feResearchFind').disabled=!r.events.length;eventDetail();
  line($('feErrors'),'p','오차 증가 구간 '+r.errors.length+'건 · 증가폭 순');
  const selectedEvents=new Map(r.events.map(e=>[e.key,e]));
  const links=summarizeErrorLinks(r.errors,selectedEvents);
  const summary=line($('feErrors'),'p','현재 조건에서 연결된 이벤트 '+links.linkedEvents+'건 · 모델 '+links.models+'개 · 시작일·종료일 기준 고유 구간 '+links.intervals+'개');
  summary.dataset.errorLinkSummary='';
  line($('feErrors'),'p','모델·버전별 오차 확대 기록 중 연결 '+links.linkedRows+'건 · 미연결 '+links.unlinkedRows+'건 · 중복 포함 연결 '+links.links+'건. 같은 날짜 구간은 한 번만 세며, 인과관계는 미확인입니다.');
  const t=r.timingCounts;
  line($('feErrors'),'p','기간 내 확대 구간 전체 · 두 종가 공개 전 기록 '+t.prior+'건 (중간 오차 누락 '+t.gaps+'건) · 직전 종가만 공개 '+t.previousKnown+'건 · 현재 종가 공개 후 또는 동시 '+t.currentKnown+'건 · 모의 '+t.simulation+'건 · 미확인 '+t.unknown+'건');
  if(r.priorOnly)line($('feErrors'),'p','예측 기록시각 기준 선별입니다. 사건 자료의 당시 가용성과 공식 거래일 연속성은 미확인입니다.');
  renderSharedIntervals(r);
  let count=0;
  function showErrors(){
  for(const e of r.errors.slice(count,count+50)){
   const d=line($('feErrors'),'details','');line(d,'summary',model(e.modelId)+' v'+e.version+' · '+e.date+' · +'+fmt(e.increasePctPoints)+' %p');
   line(d,'p',e.previousDate+' → '+e.date+' · 절대오차 '+fmt(e.previousAbsPctPoints)+' → '+fmt(e.absPctPoints)+' %p');
   line(d,'p',e.elapsedCalendarDays+' 달력일 간격 · 중간 오차 미확보 '+e.missingBetween+'개 (거래일 및 연속 경로 미검증)');
   line(d,'p','직전 비교 관측 '+fmt(e.previousObserved)+' / 예측 '+fmt(e.previousPredicted)+' · 현재 비교 관측 '+fmt(e.observed)+' / 예측 '+fmt(e.predicted));
   const signed=n=>n>0?'과대 '+fmt(n):n<0?'과소 '+fmt(-n):'일치';
   const direction=line(d,'p','예측과 관측 차이 · '+signed(e.direction.before)+' → '+signed(e.direction.current)+' %p'+(e.direction.crossed?' · 양 끝의 오차 방향이 바뀜':''));
   direction.dataset.errorDirection=e.seriesId;
   const timingName={prior:'두 종가 공개 전 기록',previousKnown:'직전 종가 공개 후 또는 동시 기록',currentKnown:'현재 종가 공개 후 또는 동시 기록',simulation:'과거 모의',unknown:'시각 미확인'};
   line(d,'p',timingName[e.timing]+' · 기록 '+(e.recordedAt??'미확인')).style.overflowWrap='anywhere';
   for(const [label,date,time] of [['직전',e.previousDate,e.previousAvailableAt],['현재',e.date,e.availableAt]]){
    line(d,'p',label+' 종가 공개 '+(time??'미확인')).style.overflowWrap='anywhere';
    const button=line(d,'button',date+' 상세 보기');button.type='button';button.dataset.errorDate=date;
    button.onclick=()=>{
     if(!button.isConnected||!view?.dates.includes(date))return;
     $('fvDate').value=date;details();$('fvDate').focus();
    };
   }
   renderErrorIncrease(d,e);
   const f=e.follow;
   const follow=line(d,'p',!f?'조회 범위에 다음 예측점 없음':f.absolute===null?'다음 예측점 '+f.date+' · 관측 오차 미확보':
    '다음 예측점 '+f.date+' · 절대오차 '+fmt(f.absolute)+' %p · '+(f.absolute<=e.previousAbsPctPoints+1e-9?'확대 전 이하':f.absolute<e.absPctPoints-1e-9?'일부 축소':f.absolute>e.absPctPoints+1e-9?'추가 확대':'유지'));
   follow.dataset.errorFollow=e.seriesId;
   const phases={prior:'직전 비교일 또는 이전',between:'비교일 사이',same:'확대일 당일',later:'확대일 이후'};
   const timeline=errorEventTimeline(e,selectedEvents);
   for(const item of timeline){
    const event=line(d,'p','#'+item.number+' · 관측 '+item.observed+' ('+phases[item.observedPhase]+') · 확인 '+item.confirmed+' ('+phases[item.confirmedPhase]+') · 자료 기준 '+item.sourceAsOf+' ('+phases[item.sourcePhase]+')');
    event.dataset.errorEventTiming=item.number;
   }
   if(timeline.length)line(d,'p','같은 날의 선후관계와 당시 자료 이용 가능 여부는 미확인입니다. 시간상 겹침만으로 원인을 판단하지 않습니다.');
   line(d,'p',e.related.length?'관련 시점 후보 '+e.related.map(x=>'#'+x.number+(x.confirmationAfterError?' (오차 이후 확인)':'')).join(', '):'선택 자료에서 관련 시점 후보 없음 (사건 부재를 의미하지 않음)');
  }
  count+=50;
  if(count<r.errors.length){
   const more=line($('feErrors'),'button','오차 기록 더 보기 · 남은 '+(r.errors.length-count)+'건');
   more.type='button';
   more.onclick=()=>{more.remove();showErrors();};
  }
  }
  showErrors();
 }catch(e){eventView=null;$('feStatus').textContent='이벤트 연결 보류: '+e.message;}
}
// Shortcuts only change the three event display controls. Keep the user's
// domain, evidence cutoff, chart range and forecast selection unchanged.
const shortcuts=document.createElement('div');
shortcuts.id='feDisplayModes';
$('feImportance').closest('.fv-grid').before(shortcuts);
line(shortcuts,'p','이벤트 빠른 선택 · 분야와 자료 시점, 그래프 표시 설정은 유지됩니다.');
for(const [key,label] of [['major','주요 이벤트'],['all','전체 연구 대상'],['related','예측오차 관련'],['none','이벤트 숨김']]){
 const b=line(shortcuts,'button',label);b.type='button';b.dataset.displayMode=key;
 b.style.cssText='min-height:44px;margin:3px;font-size:1rem';
 b.onclick=()=>{
  $('feKind').value=key==='none'?'none':'all';
  $('feImportance').value=key==='major'?'major':'all';
  $('feRelatedOnly').checked=key==='related';
  refreshEvents();
 };
}
function syncDisplayMode(){
 const kind=$('feKind').value,importance=$('feImportance').value,related=$('feRelatedOnly').checked;
 const mode=kind==='none'?'none':kind!=='all'?null:related?(importance==='all'?'related':null):importance;
 for(const b of shortcuts.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.displayMode===mode));
}
syncDisplayMode();
function renderSharedIntervals(r){
 const groups=sharedErrorIntervals(r);
 if(!groups.length)return;
 const box=line($('feErrors'),'details','');box.id='feSharedIntervals';
 line(box,'summary','두 모델 이상에서 오차가 커진 동일 구간 '+groups.length+'건');
 line(box,'p','시작일과 종료일이 모두 같은 구간입니다. 같은 모델의 여러 버전은 한 모델로 셉니다. 표시한 사건은 시간상 관련 후보이며 원인은 미확인입니다.');
 const select=line(box,'select','');select.setAttribute('aria-label','여러 모델의 오차 확대 구간');
 for(const g of groups)select.append(new Option(g.start+' ~ '+g.end+' · '+g.modelCount+'개 모델'));
 const rows=line(box,'section','');rows.style.overflowWrap='anywhere';
 function draw(){
  const g=groups[select.selectedIndex];
  rows.replaceChildren();
  line(rows,'strong',g.modelCount+'개 모델 · '+g.versions.length+'개 예측 버전 · 관련 후보 '+g.events.length+'건');
  for(const v of g.versions){
   line(rows,'p',model(v.modelId)+' · '+v.seriesId+' v'+v.version+' · 절대오차 '+fmt(v.previousAbsPctPoints)+' → '+fmt(v.absPctPoints)+'%p · 중간 누락 '+v.missingBetween+'개');
  }
  for(const event of g.events){
   const later=event.confirmationDate>g.end||event.sourceAsOf>g.end;
   const b=line(rows,'button','#'+event.number+' · '+event.date+' '+eventNames[event.kind]+(later?' · 사후 확인 또는 사후 자료':'')+' 보기');
   b.type='button';b.dataset.sharedEvent=event.key;
   b.onclick=()=>{
    if(!b.isConnected||eventView!==r)return;
    $('feSelected').value=event.key;selectEventDate();$('feSelected').focus();
   };
  }
 }
 select.onchange=draw;draw();
}
function refreshEvents(){syncDisplayMode();if(view){events(view);chart(view);updateForecastCompose();}}
$('feFile').onchange=async()=>{
 const files=[...$('feFile').files];clearEvents();const token=eventEpoch;
 try{
  if(!packet||!$('fvConsent').checked||!files.length||files.length>6||files.some(f=>f.size>2000000))throw Error('예측자료 및 이용조건, 이벤트 JSON 1~6개 확인');
  const input=await Promise.all(files.map(async f=>JSON.parse(await f.text())));
  if(token!==eventEpoch||!packet||!$('fvConsent').checked)return;
  // Validate even if the current forecast view is empty.
  forecastEventContext(input,{observed:[],series:[]},{ticker:$('fvTicker').value,from:'1990-01-01',to:'1990-01-02',asOf:eventClock.asOf,kind:'none'});
  anchors=input;refreshEvents();
 }catch(e){if(token===eventEpoch){eventWarning='이벤트 등록 보류: '+e.message;$('feStatus').textContent=eventWarning;refreshEvents();}}
};
$('feClear').onclick=()=>{clearEvents();refreshEvents();};
const cutoffLabel=document.createElement('label');
cutoffLabel.textContent='사건 확인 범위';
const cutoffSelect=line(cutoffLabel,'select','');cutoffSelect.id='feConfirmation';
for(const [key,name] of [['retrospective','사후 확인 포함'],['confirmed','종료일까지 확인'],['snapshot','확인일과 자료 기준일 모두 종료일 이내']])cutoffSelect.append(new Option(name,key));
$('feImportance').closest('label').after(cutoffLabel);
cutoffSelect.onchange=refreshEvents;
const priorLabel=document.createElement('label');
const priorInput=line(priorLabel,'input','');priorInput.type='checkbox';priorInput.id='fePriorOnly';
priorLabel.append(' 두 종가 공개 전 기록되고 중간 예측점의 오차 누락이 없는 확대 구간만');
cutoffLabel.after(priorLabel);priorInput.onchange=refreshEvents;
const markerTypeRoot=document.createElement('div');$('feShowMarkers').closest('label').after(markerTypeRoot);mountMarkerTypes(markerTypeRoot,['move-down','move-up','structure'],hiddenMarkerTypes,()=>{if(view)chart(view);});
$('feShowMarkers').onchange=()=>{if(view)chart(view);};$('feKind').onchange=refreshEvents;$('feImportance').onchange=refreshEvents;$('feRelatedOnly').onchange=refreshEvents;$('feEvidence').onchange=refreshEvents;$('feDays').onchange=refreshEvents;$('feSelected').onchange=selectEventDate;


let institutionPacket=null,institutionEpoch=0,institutionWarning='';
function clearInstitution(){
 commonPerformancePanel.set('institution',null);
 clearRevision();
 ++institutionEpoch;institutionPacket=null;institutionWarning='';$('fiConsent').checked=false;$('fiFile').disabled=true;$('fiFile').value='';options('fiScenario',[]);$('fiRows').replaceChildren();$('fiAudit').replaceChildren();$('fiStatus').textContent='기관 자료 미연결 · 검증 0건';$('fcFrom').value='';$('fcTo').value='';options('fcGroup',[]);$('fcStatus').textContent='기관 자료 미연결';$('fcMetrics').replaceChildren();$('fcAudit').replaceChildren();$('irvFile').disabled=true;
}
const institutionStatuses={'duplicate-model':'모델 중복','missing-model':'모델 미확보','simulation-excluded':'과거 모의예측 비교 제외','model-or-outcome-unconfirmed':'모델 발행/기준/결과 미확인','no-exact-prior-target':'발행 이전 동일 목표일 자료 없음','ambiguous-latest':'동일 발표시각 중복','stale':'발표일 허용 차이 초과','unsupported-unit-or-baseline':'전망 단위/수익률 기준 불일치','invalid-target-value':'목표값 오류'};


let revisionEpoch=0;
function clearRevision(){
 ++revisionEpoch;$('irvFile').value='';$('irvFile').disabled=!institutionPacket||!packet||!$('fiConsent').checked;
 $('irvStatus').textContent='명시적 수정방향 예측자료 미연결 · 실제 검증 0건';$('irvMetrics').replaceChildren();$('irvAudit').replaceChildren();
}
$('irvClear').onclick=clearRevision;
$('irvFile').onchange=async()=>{
 const f=$('irvFile').files[0];clearRevision();const token=revisionEpoch;
 try{
  if(!f||f.size>4000000||!packet||!institutionPacket||!$('fiConsent').checked)throw Error('기관/자체 자료 및 이용조건 확인');
  const p=JSON.parse(await f.text());if(token!==revisionEpoch||!packet||!institutionPacket||!$('fiConsent').checked)return;
  const r=reviewRevisionPredictions(packet,institutionPacket,p,{consent:true,asOf});
  $('irvStatus').textContent=r.institution+' · '+(MARKET_INDEX_NAMES[r.ticker]??r.ticker)+' · '+r.scenario+' · '+r.horizonDays+'일 이내 다음 발표 · 비교 '+r.pairedCount+'/'+r.plannedCount+'건 · 발표 미확보 '+r.observedNoStatementCount+'건 · 실제 검증 0건';
  line($('irvMetrics'),'p','모든 모델이 발행시각에 기록한 기간 '+r.atIssue.n+'건 · 지연 기록 포함 기간 '+r.atIssue.delayed+'건 · 후속 발표 미확보는 유지로 세지 않습니다.');
  line($('irvMetrics'),'p','조건 문구 일치 '+r.wording.same+'건 · 다름 '+r.wording.different+'건 · 미입력 포함 '+r.wording.missing+'건 · 원래 비교 표본 유지');
  function againstMaintain(parent,label,m){
   const result=m.n?'예상 일치 '+m.correct+'/'+m.n+'건 · 유지 가정 일치 '+m.maintainCorrect+'/'+m.n+'건 · 일치율 차이 '+fmt(m.accuracyDeltaPP)+'%p · 예상만 적중 '+m.onlyModel+' · 유지 가정만 적중 '+m.onlyMaintain+' · 모두 적중 '+m.bothCorrect+' · 모두 불일치 '+m.bothWrong:'비교 가능 기간 없음';
   line(parent,'p',label+' · '+result);
  }
  for(const [i,m] of r.metrics.entries()){const a=line($('irvMetrics'),'article','');line(a,'h4',model(m.modelId)+' · '+m.version);line(a,'p','방향 일치 '+m.correct+'/'+m.n+'건 · '+fmt(m.accuracy===null?null:m.accuracy*100)+'% · 수정 방향 일치 '+m.changedCorrect+'/'+m.changedCount+'건 · 평균 적중 선행 (수정방향 기록시각 기준) '+fmt(m.meanCorrectChangeLeadHours)+'시간 · 발행 선언 기준 '+fmt(m.meanCorrectChangeIssueLeadHours)+'시간');
   againstMaintain(a,'전체 공통 기간',m);
   againstMaintain(a,'조건 문구 일치 기간',r.wording.metrics[i]);
   againstMaintain(a,'발행시각 일치 기간',r.atIssue.metrics[i]);
   renderRevisionErrors(a,m,r.atIssue.metrics[i],r.leads.map(x=>({hours:x.hours,metric:x.metrics[i]})),r.leadBands.map(x=>({lower:x.lower,upper:x.upper,metric:x.metrics[i]})));
  }
  if(r.pairs.length){
   const panel=line($('irvMetrics'),'details','');panel.id='irvPairs';
   line(panel,'summary','같은 발표에 대한 모델 간 예상 비교');
   line(panel,'p','같은 기간을 여러 모델 쌍에서 사용합니다. 모델 쌍별 건수를 합산하지 않습니다.');
   renderRevisionBands(panel,r);
   for(const [i,pair] of r.pairs.entries()){
    const section=line(panel,'article','');
    line(section,'h4',model(pair.left)+' / '+model(pair.right));
    for(const [name,x] of [['전체',pair],['전 모델 발행시각 일치',r.atIssue.pairs[i]]]){
     const c=x.counts,g=x.conflicts,f=x.falseAlarms;
     if(!x.n){line(section,'p',name+' · 공통 기간 없음');continue;}
     line(section,'p',name+' '+x.n+'건 · 앞 모델만 적중 '+c.leftOnly+' · 뒤 모델만 적중 '+c.rightOnly+' · 모두 적중 '+c.both+' · 모두 미적중 '+c.neither+' · 앞 − 뒤 '+fmt(x.differencePP)+'%p');
     line(section,'p','상향과 하향으로 엇갈림 '+g.opposite+' · 수정과 유지로 엇갈림 '+g.changeVsHold);
     line(section,'p',x.unchanged?'실제 유지 '+x.unchanged+'건 중 수정 오경보 · 앞 모델만 '+f.leftOnly+' · 뒤 모델만 '+f.rightOnly+' · 양쪽 '+f.both+' · 오경보 없음 '+f.neither:'실제 유지 발표가 없어 오경보 비교 보류');
    }
   }
  }
  const names={up:'상향',down:'하향',unchanged:'유지'},states={'paired':'비교 포함','overlap':'기간 중복','reference-unconfirmed':'기준 발표 미확인','reference-not-unique-latest':'기준 최신 발표 불일치','pending':'기간 미종료','missing-prediction':'명시적 예측 누락','target-mismatch':'목표일 불일치','no-statement-observed':'후속 발표 미확보','next-statement-unconfirmed':'후속 발표 중복/단위 오류','recorded-after-statement':'발표 전 기록 미확인'};
  showAuditRows($('irvAudit'),r.audit,'기관 수정 전망',(page,a)=>{
   const d=line(page,'details','');line(d,'summary',a.windowId+' · '+states[a.status]);
   if(a.wording)line(d,'p','시나리오 조건 문구 · '+({same:'일치',different:'다름',missing:'미입력 포함'})[a.wording]);
   if(a.status==='paired')line(d,'p',(a.recordedAtIssue?'전 모델 발행시각 일치':'기록 지연으로 발행시각 일치 표본에서 제외')+' · 마지막 모델 기록부터 후속 발표까지 '+fmt(a.commonLeadHours)+'시간');
   line(d,'p','발행 '+a.issuedAt+' · 평가 종료 '+a.deadline+' · 기준 '+a.referenceId);
   if(a.status==='paired'){line(d,'p','기관 '+fmt(a.referenceValue)+' → '+fmt(a.nextValue)+' · '+names[a.actual]+' · '+a.nextPublishedAt+' · '+a.nextId);for(const m of a.models)line(d,'p',model(m.modelId)+' · '+names[m.direction]+' · '+(m.correct?'일치':'불일치')+' · 기록 '+m.recordedAt+' · 기록시각 기준 선행 '+fmt(m.recordedLeadHours)+'시간');line(d,'p','원본 후보 '+a.sourceUrl);}
  },{field:'발행일 (UTC)',value:a=>new Date(a.issuedAt).toISOString().slice(0,10)});

 }catch(e){if(token===revisionEpoch)$('irvStatus').textContent='등록 보류: '+e.message;}
};

function institutionGroups(){
 const root=$('fcGroup'),prev=root.value;root.replaceChildren();
 const groups=new Map();
 for(const r of institutionPacket?.records??[]){if(r.ticker===$('fvTicker').value&&r.scenario===$('fiScenario').value){const key=JSON.stringify([r.groupId,r.institution]);groups.set(key,r.institution+' · '+r.groupId);}}
 for(const [k,v] of [...groups].sort((a,b)=>a[1].localeCompare(b[1])))root.append(new Option(v,k));
 if(groups.has(prev))root.value=prev;root.disabled=!groups.size;
}
function institutionCohort(){
 commonPerformancePanel.set('institution',null);
 const metrics=$('fcMetrics'),audit=$('fcAudit');metrics.replaceChildren();audit.replaceChildren();institutionGroups();
 if(!institutionPacket||!packet||!$('fcGroup').value){if(institutionWarning)commonPerformancePanel.set('institution',{blocked:true});$('fcStatus').textContent='기관 자료 미연결';return;}
 if($('fvMode').value!=='declared-issued'||$('fvVersion').value==='all'||!chosen.size||!$('fvBase').value||!$('fvTarget').value){$('fcStatus').textContent='발행 입력자료 및 최초/최신, 비교 모델 선택 필요';return;}
 try{
  const [groupId,institutionName]=JSON.parse($('fcGroup').value);
  const r=compareInstitutionCohort(packet,institutionPacket,{consent:true,asOf,ticker:$('fvTicker').value,mode:$('fvMode').value,models:[...chosen],version:$('fvVersion').value,scenario:$('fiScenario').value,maxAgeDays:Number($('fiAge').value),groupId,institutionName,horizonDays:(Date.parse($('fvTarget').value)-Date.parse($('fvBase').value))/86400000,from:$('fcFrom').value,to:$('fcTo').value});
  commonPerformancePanel.set('institution',r);
  $('fcStatus').textContent='공통 표본 '+r.n+'/'+r.candidateCount+'건 · '+r.horizonDays+' 달력일 · '+(r.minimumSampleMet?'로컬 기술통계':'표본 부족 (임시 50건 기준)')+' · 실제 검증 0건';
  for(const m of r.metrics){const d=line(metrics,'article','');line(d,'h4',model(m.modelId)+' · '+(m.modelVersion??'합산 보류'));line(d,'p','공통 '+m.n+'건 · 자체 MAE '+fmt(m.modelMaePctPoints)+' %p · 기관 MAE '+fmt(m.institutionMaePctPoints)+' %p · 보합 MAE '+fmt(m.flatMaePctPoints)+' %p');line(d,'p','기관 대비 절대오차 감소 '+fmt(m.improvementPctPoints)+' %p · 자체 방향 '+fmt(m.modelDirectionRate===null?null:100*m.modelDirectionRate)+'% · 기관 방향 '+fmt(m.institutionDirectionRate===null?null:100*m.institutionDirectionRate)+'%');if(!m.stableConfiguration)line(d,'p','모델 버전 또는 설정 변경 혼재 · 자체 합산 보류');}

  const states={'paired':'포함','overlap':'기간 중복','duplicate-model':'중복 모델','missing-model':'모델 누락','different-cutoff':'발행/자료시점 불일치','late-recording':'발행일 이후 기록','unpaired':'기관 또는 모델 대조 미확보','different-statement':'기관 발표자료 불일치'};
  renderInstitutionTiming(metrics,r,states);
  showAuditList(audit,r.audit,'기관 공통 표본',a=>a.baseDate+' → '+a.targetDate+' · '+states[a.status]+(a.details.length?' · '+a.details.map(x=>institutionStatuses[x.status]??x.status).join(' / '):''),byTarget);

 }catch(e){commonPerformancePanel.set('institution',{blocked:true});$('fcStatus').textContent='비교 보류: '+e.message;}
}
for(const k of ['fcGroup','fcFrom','fcTo'])$(k).onchange=institutionCohort;

function institutionCompare(){
 institutionCohort();
 $('fiRows').replaceChildren();$('fiAudit').replaceChildren();
 if(!institutionPacket){$('fiStatus').textContent=institutionWarning||'기관 자료 미연결 · 검증 0건';return;}
 if(!packet||!$('fvBase').value||!$('fvTarget').value||!$('fiScenario').value||$('fvVersion').value==='all'||!chosen.size||$('fvTo').value!==$('fvTarget').value){$('fiStatus').textContent='동일 목표일 포함 범위, 모델 및 최초/최신 버전 선택 필요';return;}
 try{
  const r=compareInstitutionForecasts(packet,institutionPacket,{consent:true,asOf,ticker:$('fvTicker').value,mode:$('fvMode').value,baseDate:$('fvBase').value,targetDate:$('fvTarget').value,models:[...chosen],version:$('fvVersion').value,scenario:$('fiScenario').value,maxAgeDays:Number($('fiAge').value)});
  $('fiStatus').textContent='로컬 대조 '+r.rows.length+'건 · 대상 기관/부문 '+r.scopedGroupCount+'개 · 목표일 불명확 자료 '+r.unresolvedPrecisionCount+'건 · 독립 검증 0건';
  const t=r.inputTiming;
  const status={included:'시각 조건 충족',lateStatement:'입력 마감 후 기관 발표',delayedRecord:'자체 기록 지연',both:'입력 마감 후 기관 발표 및 자체 기록 지연'};
  line($('fiRows'),'p','개별 대조 시각 조건 충족 '+t.included+'/'+r.rows.length+'건 · 마감 후 발표만 '+t.lateStatement+'건 · 기록 지연만 '+t.delayedRecord+'건 · 두 사유 모두 '+t.both+'건');
  line($('fiRows'),'p','각 모델의 입력 마감까지 발표되고 발행과 기록 시각이 같은 경우를 셉니다. 실제 수신 여부는 미확인입니다. 전 모델 공통 표본은 누적 비교에서 확인하세요.');
  showAuditRows($('fiRows'),r.rows,'기관별 대조',(page,a)=>{
   const d=line(page,'details','');line(d,'summary',a.institution+' · '+model(a.modelId)+' v'+a.version+' · '+status[a.timing]);
   line(d,'p','입력 마감 '+a.inputThrough+' · 자체 기록 '+a.recordedAt);
   line(d,'p','목표 '+a.targetDate+' · 입력 관측 '+fmt(a.actual)+' · 자체 '+fmt(a.modelPrediction)+' · 기관 '+fmt(a.institutionPrediction));
   line(d,'p','자체 오차 '+fmt(a.modelErrorPctPoints)+' %p · 기관 오차 '+fmt(a.institutionErrorPctPoints)+' %p · 보합 오차 '+fmt(a.flatErrorPctPoints)+' %p');
   line(d,'p','기관 대비 절대오차 감소 '+fmt(a.absoluteErrorDifferencePctPoints)+' %p · 자체 방향 '+(a.modelDirectionMatch?'일치':'불일치')+' · 기관 방향 '+(a.institutionDirectionMatch?'일치':'불일치'));
   line(d,'p','자체 발행 '+a.issuedAt+' · 기관 발표 '+a.publishedAt+' · '+a.ageDays+' 달력일 차이 · '+a.recordId);
   if(a.revision){
    const x=a.revision;
    const reasons={missing:'마감 당시 발표 없음',ambiguous:'마감 당시 동시 발표 충돌',stale:'이전 발표 허용기간 초과',scope:'단위 또는 시나리오 조건 변경',baseline:'수익률 기준 불일치',invalid:'환산값 확인 필요'};
    if(x.status==='compared'){
     line(d,'p','입력 마감 당시 '+x.publishedAt+' · '+x.recordId+' · 목표지수 '+fmt(x.before)+' → 발행 당시 '+fmt(x.after)+' · 마감 후 발표 '+x.afterCutoffCount+'건');
     line(d,'p','기관 절대오차 감소 '+fmt(x.gain)+'%p'+(x.reversed?' · 자체 모델과 절대오차 우열 역전':'')+' · 사후 대조이며 공통 표본은 그대로 유지합니다.');
    }else line(d,'p','마감 전후 대조 보류 · '+reasons[x.status]);
   }
   line(d,'p','원문 후보 '+a.sourceUrl+' · 독립 검증 전');
  },byInstitution);

  showAuditList($('fiAudit'),r.audit.filter(x=>x.status!=='paired'),'제외 내역',a=>model(a.modelId)+' · '+(a.institution??'')+' · '+institutionStatuses[a.status],byInstitution);
 }catch(e){$('fiStatus').textContent='비교 보류: '+e.message;}
}
$('fiConsent').onchange=()=>{const checked=$('fiConsent').checked;clearInstitution();$('fiConsent').checked=checked;$('fiFile').disabled=!checked;};
$('fiClear').onclick=clearInstitution;
$('fiFile').onchange=async()=>{
 const f=$('fiFile').files[0],token=++institutionEpoch;institutionPacket=null;clearRevision();institutionWarning='';options('fiScenario',[]);institutionCompare();
 try{
  if(!f||f.size>4000000||!packet||!$('fiConsent').checked)throw Error('예측 자료 및 기관 이용조건 확인');
  const p=JSON.parse(await f.text());if(token!==institutionEpoch||!packet||!$('fiConsent').checked)return;
  const rows=readInstitutionPacket(p,{consent:true}).filter(x=>Date.parse(x.publishedAt)<=Date.parse(asOf));
  if(!rows.length)throw Error('조회 시점까지 발표된 기관 자료가 없습니다.');
  institutionPacket={...p,records:rows};clearRevision();options('fiScenario',[...new Set(rows.map(x=>x.scenario))].sort());$('fcFrom').value=$('fpFrom').value;$('fcTo').value=$('fpTo').value;institutionCompare();
 }catch(e){if(token===institutionEpoch){institutionWarning='기관 등록 보류: '+e.message;institutionCompare();commonPerformancePanel.set('institution',{blocked:true});}}
 finally{if(token===institutionEpoch)$('fiFile').value='';}
};
$('fiAge').onchange=institutionCompare;$('fiScenario').onchange=institutionCompare;

const growthLabel=document.createElement('label');growthLabel.textContent='단순 연간 상승률 가정 % (선택, 0~100)';
const growthInput=document.createElement('input');growthInput.id='fpGrowth';growthInput.type='number';growthInput.min='0';growthInput.max='100';growthInput.step='any';growthLabel.append(growthInput);$('fpScope').before(growthLabel);
const growthNote=document.createElement('p');growthNote.className='muted';growthNote.textContent='직접 입력한 가상 연간 상승률을 365일 복리로 환산합니다. 결과에 맞춰 추정한 값이 아니며 사전등록·실제 성과는 검증되지 않았습니다.';$('fpScope').before(growthNote);
growthInput.oninput=()=>{
 paired();sessionsPanel.sync();
 $('fcBenchmarks')?.dispatchEvent(new Event('benchmarkchange'));
};
const commonPerformancePanel=mountCommonPerformance($('fpMetrics'),model,fmt);
const linkedWarning=mountLinkedWarning($('fpMetrics'),model,fmt,r=>commonPerformancePanel.set('warning',r));
function openPairedPeriod(p){
 const keep=new Set(chosen);
 $('fvBase').value=p.baseDate;
 const rows=subset().filter(x=>x[0].baseDate===p.baseDate);
 options('fvTarget',[...new Set(rows.map(x=>x[0].targetDate))].sort(),p.targetDate);
 resetModels(false,keep);
 $('fvTarget').focus();
}
function paired(){
 commonPerformancePanel.setReview(null);
 linkedWarning.sync(null);
 pairedSessionRows=null;
 const root=$('fpMetrics'),trend=$('fpTrend'),audit=$('fpAudit');
 for(const n of [root,trend,audit])n.replaceChildren();
 const scope=$('fpScope');scope.textContent='';
 if(packet&&$('fvBase').value&&$('fvTarget').value){
  const base=$('fvBase').value,target=$('fvTarget').value,days=(Date.parse(target)-Date.parse(base))/86400000;
  const version={'first':'최초','latest':'최신','all':'전체'}[$('fvVersion').value];
  scope.textContent=($('fvTicker').value==='NDX'?'나스닥100':'S&P500')+' · '+($('fvMode').value==='declared-issued'?'발행 입력 기록 (미검증)':'과거 모의예측')+' · '+version+' 버전 · 선택 기준 '+base+' ~ '+target+' ('+days+' 달력일) · 평가 목표일 '+($('fpFrom').value||'미선택')+' ~ '+($('fpTo').value||'미선택')+' · 모델 '+([...chosen].sort().map(model).join(', ')||'없음');
 }
  const status={'paired':'포함','duplicate':'중복 예측','missing-model':'일부 모델 누락','different-cutoff':'기준/발행/자료 시점 불일치','late-recording':'발행일 이후 기록 (공통 발행 성과 제외)','incomplete':'결과 미확정','overlap':'기간 중복'};
 if(packet&&$('fvVersion').value!=='all'&&subset().some(a=>['E','F'].includes(a[0].modelId))){
  mountSixHorizons(root,packet,{asOf,ticker:$('fvTicker').value,mode:$('fvMode').value,from:$('fpFrom').value,to:$('fpTo').value,version:$('fvVersion').value},fmt,status);
 }
 if(!packet||!$('fvBase').value||!$('fvTarget').value||chosen.size<2||$('fvVersion').value==='all'){
  $('fpStatus').textContent='비교 모델 2개 이상 및 최초 또는 최신 버전 선택 필요';return;
 }
 try{
  if(growthInput.validity.badInput||!growthInput.validity.valid)throw Error('가상 연간 상승률 범위 확인');
  const annualGrowthPct=growthInput.value.trim()===''?null:Number(growthInput.value);
  const r=pairedForecastReview(packet,{annualGrowthPct,consent:true,asOf,ticker:$('fvTicker').value,mode:$('fvMode').value,version:$('fvVersion').value,models:[...chosen],horizonDays:(Date.parse($('fvTarget').value)-Date.parse($('fvBase').value))/86400000,from:$('fpFrom').value,to:$('fpTo').value});
  pairedSessionRows=r.paired.map(({baseDate,targetDate})=>({baseDate,targetDate}));
  $('fpStatus').textContent='동일 표본 '+r.n+'/'+r.candidateCount+'건 · '+r.horizonDays+' 달력일 · '+(r.minimumSampleMet?'로컬 기술통계':'표본 부족 (임시 기준 50건)')+' · 독립 검증 0건';
  line(root,'p','제공된 후보 중 시간순 최초 기간을 먼저 고정합니다. 자료 누락 시 겹치는 후속 기간으로 대체하지 않습니다. 전체 후보 확보·사전 등록은 미검증입니다.');

  showSelectedPerformance(root,r,$('fvBase').value,$('fvTarget').value,status,openPairedPeriod,model,fmt);
  linkedWarning.sync({review:r,packet,options:{consent:true,asOf,ticker:$('fvTicker').value,mode:$('fvMode').value}});
  commonPerformancePanel.setReview(r,packet,asOf);
  showDerivativePairs(root,r,fmt);
  renderGainSensitivity(root,r);
  renderConfigurationReview(root,r);
  if(r.revisionWindows)renderRevisionWindows(root,r);
  const timingBox=line(root,'details','');timingBox.id='fpRecordingScope';
  line(timingBox,'summary','발행시각 일치 '+r.timing.atIssue+'건 · 당일 지연 포함 '+r.timing.sameDay+'건 · 모의 '+r.timing.simulation+'건');
  line(timingBox,'p','선택한 모든 모델의 기록시각이 각 발행시각과 일치한 기간만 따로 비교합니다. 입력 시각의 일치만으로 실제 발행을 인증하지 않습니다.');
  if(!r.timing.atIssue)line(timingBox,'p','일치 표본 없음 · 별도 비교 보류');
  else for(const x of r.timing.metrics){
   const gain=v=>v===0?'동일':fmt(Math.abs(v))+' %p '+(v>0?'감소':'증가');
   line(timingBox,'p',model(x.modelId)+' · '+(x.mae===null?'설정 혼합 · 비교 보류':'평균 절대오차 '+fmt(x.mae)+' %p · 보합 대비 '+gain(x.flatGain)+(x.growthGain===null?'':' · 가상 상승 대비 '+gain(x.growthGain))));
  }
  line(root,'h4','전체 공통 표본 · '+($('fvMode').value==='historical-simulation'?'과거 모의':'당일 지연 입력 포함'));
  for(const m of r.metrics){
   const card=line(root,'article','');card.dataset.fpMetricModel=m.modelId;card.dataset.fpSampleCount=String(m.n);
   line(card,'h4',model(m.modelId)+' · '+(m.modelVersion??'버전 비교 보류')+' · 공통 표본 '+m.n+'건');
   line(card,'p',m.stableConfiguration?'평균 절대오차 '+fmt(m.maePctPoints)+' %p · 평균 편향 '+fmt(m.meanSignedErrorPctPoints)+' %p · 방향 일치 '+fmt(m.directionRate===null?null:m.directionRate*100)+'% · 보합 대비 오차 감소 '+fmt(m.improvementPctPoints)+' %p':'모델 설정 변경 혼재 · 합산 보류');
  }
  const directions=line(root,'details','');directions.id='fpDirectionSummary';
  line(directions,'summary','실제 상승·보합·하락별 방향 적중과 단순 가정 비교');
  line(directions,'p','기준일과 목표일의 종가만 비교합니다. 하락 적중은 급락 경보나 국면 예측 성과에 포함하지 않습니다.');
  for(const [scope,title] of [['all','전체 공통 기간'],['atIssue','발행시각 일치 기간']]){
   const rows=r.directionSummaryByTime[scope];
   line(directions,'h4',title);
   if(!rows[0]?.n){line(directions,'p','비교 가능 기간 없음');continue;}
   for(const x of rows){
    const box=line(directions,'section','');box.dataset.directionScope=scope;
    line(box,'h5',model(x.modelId)+' · '+x.n+'건');
    if(x.status==='mixed'){line(box,'p','설정 혼합 · 비교 보류');continue;}
    line(box,'p','방향 적중 '+x.correct+'/'+x.n+'건 · '+x.bySign.map((b,i)=>['상승','보합','하락'][i]+' '+(b.n?b.correct+'/'+b.n+'건':'표본 없음')).join(' · '));
    for(const [name,b] of [['보합',x.flat],['가상 연간 상승률',x.growth]]){
     if(b)line(box,'p',name+' 가정 적중 '+b.correct+'/'+x.n+'건 · 모델 적중률 차이 '+fmt(b.deltaPP)+'%p · 모델만 적중 '+b.onlyModel+'건 · 가정만 적중 '+b.onlyBaseline+'건');
    }
   }
  }
  if(r.growthBenchmark){const g=r.growthBenchmark,d=line(root,'div','');d.id='fpGrowthResult';line(d,'p','가상 연간 상승률 '+fmt(g.annualGrowthPct)+'% · '+r.horizonDays+'일 환산 '+fmt(g.horizonReturnPct)+'% · 동일 표본 '+g.n+'건 · MAE '+fmt(g.maePctPoints)+' %p · 방향 일치 '+fmt(g.directionRate===null?null:100*g.directionRate)+'%');for(const m of r.metrics){const x=line(d,'p',model(m.modelId)+' · 상승 가정 대비 절대오차 감소 '+fmt(m.growthImprovementPctPoints)+' %p');x.dataset.fpGrowthModel=m.modelId;}line(d,'p','사용자 가정 비교 · 사전 등록 및 실제 예측성과 미검증');}
  if(r.growthBenchmark&&r.n){
   const joint=line(root,'details','');joint.id='fpJointBenchmarks';
   line(joint,'summary','같은 기간에 보합·상승 기준과 오차 비교');
   line(joint,'p','각 기준의 절대오차에서 모델 절대오차를 뺍니다. 양수는 개선, 음수는 악화입니다. 설정이 섞인 모델은 제외합니다.');
   if(r.growthBenchmark.annualGrowthPct===0)line(joint,'p','연간 상승률 0%로 두 기준이 같습니다.');
   const timing={'at-issue':'발행·기록 일치','same-day':'당일 지연 포함',simulation:'과거 모의'};
   const labels={better:'개선',equal:'동일',worse:'악화'};
   const outcomes=pairedBenchmarkOutcomes(r);
   if(!outcomes.length)line(joint,'p','비교 가능한 동일 설정 표본 없음');
   const overlap=jointLossOverlap(r,outcomes);
   if(outcomes.length&&!overlap.length)line(joint,'p','선택한 모든 모델의 동일 설정 자료가 필요해 모델 간 중복 비교를 보류합니다.');
   for(const x of overlap){
    const d=line(joint,'details','');d.dataset.lossOverlap=x.timing;
    const c=x.counts;
    line(d,'summary',timing[x.timing]+' · 두 기준 모두 미달한 모델 수 · 전체 모델 '+c.all+'건 · 일부(2개 이상, 전체 제외) '+c.some+'건 · 한 모델 '+c.one+'건 · 없음 '+c.none+'건');
    line(d,'p','공통 '+x.rows.length+'개 기간 중 두 기준에 모두 미달한 모델이 있는 기간만 표시합니다. 미달이 없어도 동률이 포함될 수 있습니다.');
    for(const w of x.rows)if(w.losses.length)
     line(d,'p',w.baseDate+' → '+w.targetDate+' · '+w.losses.length+'/'+r.metrics.length+'개 · '+w.losses.map(m=>model(m.modelId)).join(', '));
   }
   for(const x of outcomes){
    const item=line(joint,'details','');item.dataset.jointModel=x.modelId;
    line(item,'summary',model(x.modelId)+' · '+timing[x.timing]+' · '+x.n+'건 · 양쪽 개선 '+x.betterBoth+'건 · 양쪽 악화 '+x.worseBoth+'건');
    if(x.worseBoth){
     const patterns={opposite:'방향 반대',overshoot:'같은 방향 변동폭 과대',flatActual:'실제 보합'};
     const losses=x.groups.find(c=>c.flat==='worse'&&c.growth==='worse').windows;
     const detail=line(item,'details','');detail.dataset.jointLoss=x.modelId;
     line(detail,'summary','양쪽 악화 유형 · '+Object.entries(patterns).map(([k,v])=>v+' '+losses.filter(w=>w.pattern===k).length+'건').join(' · '));
     line(detail,'p','오차 형태를 구분합니다. 발생 원인이나 모델 채택 여부는 판단하지 않습니다.');
     for(const w of losses){
      line(detail,'p',w.baseDate+' → '+w.targetDate+' · '+patterns[w.pattern]+' · 예측 '+fmt(w.predictedReturnPct)+'% · 실제 '+fmt(w.actualReturnPct)+'%');
     }
    }
    for(const c of x.groups){
     line(item,'p','보합 대비 '+labels[c.flat]+' · 상승 대비 '+labels[c.growth]+' · '+c.windows.length+'건');
     for(const w of c.windows)line(item,'p',w.baseDate+' → '+w.targetDate+' · 보합 '+fmt(w.flatGain)+' %p · 상승 '+fmt(w.growthGain)+' %p');
    }
   }
  }
  if(r.n){const d=line(root,'details','');d.id='fpRegimeReview';line(d,'summary','예측 당시 시장 환경별 성과');line(d,'p','기준일 이전 60개 관측 간격 추세 ±5%, 최근 20개 관측 간격 연율 변동성 25% 기준. 자료 가용시점 또는 관측 간격 문제는 미확인으로 유지합니다. 실제 국면 예측 적중률과 별개입니다.');const names={UP_LOWER:'상승 · 상대적 저변동성',UP_HIGH:'상승 · 고변동성',SIDEWAYS_LOWER:'횡보 · 상대적 저변동성',SIDEWAYS_HIGH:'횡보 · 고변동성',DOWN_LOWER:'하락 · 상대적 저변동성',DOWN_HIGH:'하락 · 고변동성',UNKNOWN:'미확인'};line(d,'p','공통 표본 '+r.n+'건 · 환경 분류 미확인 '+r.regimeReview.unknownCount+'건');for(const g of r.regimeReview.segments){const a=line(d,'article','');a.dataset.fpRegime=g.bucket;line(a,'h4',names[g.bucket]+' · '+g.n+'건');line(a,'p',g.minimumSampleMet?'건수 기준 충족 · 독립 검증 전':'표본 부족 또는 환경 미확인');if(g.n){line(a,'p','보합 MAE '+fmt(g.flatMaePctPoints)+' %p'+(r.growthBenchmark?' · 상승 가정 MAE '+fmt(g.growthMaePctPoints)+' %p':''));for(const m of g.metrics)line(a,'p',model(m.modelId)+' · MAE '+fmt(m.maePctPoints)+' %p · 방향 일치 '+fmt(m.directionRate===null?null:100*m.directionRate)+'%');}}line(d,'p','환경별 결과는 기술통계입니다. 공식 거래일·실제 발행 및 독립 검증 전이며 모델 순위나 승인 근거가 아닙니다.');}
  if(r.n)line(root,'p','동일 표본 단순 보합 평균 절대오차 '+fmt(r.metrics.find(m=>m.stableConfiguration)?.flatMaePctPoints??null)+' %p');
  const stable=r.metrics.filter(m=>m.stableConfiguration);
  if(r.n&&stable.length){
   const dates=r.paired.map(p=>p.targetDate),a=dates[0],z=dates.at(-1),plot=line(trend,'div','');
   // Calculate cumulative error once for the complete fixed paired sample; crop display only.
   const cumulative=stable.map(m=>{let sum=0;const pts=r.paired.map((p,j)=>{sum+=Math.abs(p.errors.find(e=>e.modelId===m.modelId).errorPctPoints);return {date:p.targetDate,value:sum/(j+1),sampleCount:j+1};});const color=modelColor(m.modelId),l=line(trend,'p',model(m.modelId)+' · 누적 평균 절대오차');l.style.color=color;l.setAttribute('data-fp-model-legend',m.modelId);return {id:m.modelId,color,pts};});
   function drawCumulative(surface,from,to){
    surface.replaceChildren();const visible=cumulative.map(m=>({...m,pts:m.pts.filter(p=>p.date>=from&&p.date<=to)})),displayDates=[...new Set(visible.flatMap(m=>m.pts.map(p=>p.date)))].sort();
    const info=line(surface,'p','그래프 표시 '+from+' ~ '+to+' · 공통 표본 관측 '+displayDates.length+'/'+r.n+'건 · 누적값 기준은 전체 선택 평가기간 고정');Object.assign(info.dataset,{fpDisplayFrom:from,fpDisplayTo:to,fpVisibleSamples:String(displayDates.length)});
    if(!displayDates.length){line(surface,'p','표시기간 내 공통 표본 없음');return;}
    let max=1;for(const m of visible)for(const p of m.pts)max=Math.max(max,p.value);
    const start=Date.parse(from),end=Date.parse(to),x=d=>start===end?180:43+286*(Date.parse(d)-start)/(end-start),y=v=>145-120*v/max;
    const g=svg('svg',{viewBox:'0 0 350 180',role:'img','aria-label':'공통 표본 누적 평균 절대오차 추이'});
    for(let i=0;i<3;i++){const n=max*i/2;g.append(svg('line',{x1:43,x2:329,y1:y(n),y2:y(n),stroke:'#526784'}),svg('text',{x:39,y:y(n)+3,'text-anchor':'end','font-size':10,fill:'#b2bfd5','data-fp-axis-value':n},fmt(n)));}
    for(const m of visible){const pts=m.pts;if(pts.length>1)g.append(svg('polyline',{points:pts.map(p=>x(p.date)+','+y(p.value)).join(' '),fill:'none',stroke:m.color,'stroke-width':2}));
     for(const p of pts){const dot=svg('circle',{cx:x(p.date),cy:y(p.value),r:3,fill:m.color,'data-fp-point':p.date,'data-fp-model':m.id,'data-fp-cumulative-mae':p.value,'data-fp-cumulative-samples':p.sampleCount});dot.append(svg('title',{},p.date+' · '+model(m.id)+' · 누적 '+p.sampleCount+'건 · MAE '+fmt(p.value)+' %p'));g.append(dot);}}
    const axisDates=displayDates.map(date=>({date}));for(const t of researchDateTicks(axisDates,350,43,21,{fontSize:9,position:r=>x(r.date),calendarCadence:true}))g.append(svg('text',{x:x(axisDates[t.i].date),y:162+12*(t.line??0),'font-size':9,fill:'#b2bfd5','text-anchor':t.anchor,'data-fp-date-tick':t.label},t.label));
    surface.append(g);
   }
   if(a===z){drawCumulative(plot,a,z);}
   else {
    const {rows:axisRows,coordinateLabel}=chartDateAxis(dates,'달력일 좌표 (평가 표본 아님)');
    mountEventRange(plot,axisRows,[],{},{coordinateLabel,description:'표시 기간만 변경합니다. 전체 선택 평가기간의 고정 공통 표본, 누적 평균, 성과 지표와 제외 근거를 재계산하지 않습니다.',renderChart:(surface,shown)=>drawCumulative(surface,shown[0].date,shown.at(-1).date)});
   }
  }

  showAuditList(audit,r.audit,'예측 공통 표본',a=>a.baseDate+' → '+a.targetDate+' · '+status[a.status]+forecastIssues(a),byTarget);

 }catch(e){$('fpStatus').textContent='비교 보류: '+e.message;}
}

function render(){
 officialSepContext.setContexts([]);caseRecall.viewChanged();resetExpandedForecast();$('fvComposeConsent').checked=false;updateForecastCompose();
 $('fkcConsent').checked=false;$('fkcStatus').textContent='';
 $('fvChart').replaceChildren();$('fvLegend').replaceChildren();$('fvRows').replaceChildren();$('fvDetail').replaceChildren();parametersPanel.sync([]);detailNotesPanel.sync([]);view=null;sessionsPanel.sync();eventView=null;$('feDetail').replaceChildren();$('feErrors').replaceChildren();refreshReferenceNotebook();$('feStatus').textContent=anchors.length?'예측 조회 범위 선택 필요':eventWarning||'이벤트 자료 미연결';
 paired();institutionCompare();
 if(!packet||!$('fvBase').value||!$('fvTarget').value){$('fvStatus').textContent='선택 조건의 입력 예측 없음 · 실제 검증 0건';options('fvDate',[]);options('feSelected',[]);return;}
 try{
  const opts={consent:true,asOf,ticker:$('fvTicker').value,mode:$('fvMode').value,baseDate:$('fvBase').value,targetDate:$('fvTarget').value,version:$('fvVersion').value,from:$('fvFrom').value,to:$('fvTo').value,models:[...chosen]};
  const v=forecastView(packet,opts);
  if(v.series.length>30||v.observed.length+v.series.reduce((n,s)=>n+s.visiblePoints.length,0)>6000)throw Error('표시 범위를 좁혀 주세요 (30개 버전 / 6,000점 이하)');
  view=v;sessionsPanel.sync();$('fvStatus').textContent='로컬 비교 '+v.series.length+'개 버전 · 독립 검증 0건 · 실제 예측성과 아님';
  events(v);chart(v);refreshExpandedForecast();options('fvDate',v.dates,$('fvDate').value||v.dates.at(-1));details();
  const common=commonInterimErrors(v,asOf);
  if(common){
   const wrap=line($('fvRows'),'div','');
   wrap.dataset.fvCommonDates='';
   if(!common.dates.length)line(wrap,'p','모든 선택 버전에 공통인 중간 관측일이 없어 비교를 보류합니다.');
   else{
    const box=line(wrap,'details','');
    line(box,'summary',(common.simulation?'과거 모의':'관측값 공개 전 기록')+' · 선택한 '+v.series.length+'개 버전의 공통 중간 관측일 '+common.dates.length+'건');
    line(box,'p','목표일은 제외합니다. 평균 오차가 양수이면 평균적으로 높게, 음수이면 낮게 예측했습니다. 같은 경로의 여러 날짜는 독립된 예측 건수가 아닙니다.');
    const select=line(box,'select','');select.setAttribute('aria-label','공통 중간 관측일 선택');
    for(const date of common.dates)line(select,'option',date).value=date;
    const go=line(box,'button','선택한 날짜 상세 보기');go.type='button';
    go.onclick=()=>{
     if(view!==v||!common.dates.includes(select.value))return;
     $('fvDate').value=select.value;details();$('fvDate').focus();
    };
   }
  }
  for(const [index,s] of v.series.entries()){const a=line($('fvRows'),'details','');a.dataset.fvRecordKey=s.seriesId+'|'+s.version;line(a,'summary',model(s.modelId)+' · v'+s.version+' · '+statuses[s.status]);
   const back=line(a,'button','그래프의 선택 날짜로 돌아가기');back.type='button';back.dataset.fvBackToDate='';
   back.onclick=()=>{
    if(!back.isConnected||view!==v)return;
    const origin=[...$('fvDetail').querySelectorAll('[data-fv-open-record]')].find(el=>el.dataset.fvOpenRecord===a.dataset.fvRecordKey);
    const target=origin?.closest('details')?.open?origin:$('fvDate');
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'center'});
   };
   line(a,'p','예측 기준 '+s.baseDate+' · 목표 '+s.targetDate+' · 발행 입력 '+s.issuedAt+' · 기록 입력 '+s.recordedAt);if(s.recordingDelayed)line(a,'p',s.mode==='declared-issued'?'발행일 이후 입력 기록 (UTC) · 공통 발행 성과 비교 제외 · 사후 입력 비교용':'과거 모의예측 사후 기록 (UTC) · 실제 발행 성과 아님');
   line(a,'p',s.status==='retrospective-only'?'종가 공개와 동시에 또는 이후 기록했습니다. 그래프에서 사후 대조만 가능합니다.':s.targetInView?'목표 오차 '+fmt(s.finalErrorPoints)+' 포인트 / '+fmt(s.finalErrorReturnPctPoints)+' %p · 방향 '+(s.directionMatch===null?'미확인':s.directionMatch?'일치':'불일치')+' · 단순 보합 오차 '+fmt(s.flatBaselineErrorPoints)+' 포인트':'목표일이 조회범위 밖이므로 최종 성과 표시 보류');
   const cmp=s.comparison;
   const label={simulation:'과거 모의 · 실제 발행 아님','at-issue':'발행·기록 시각 일치 (입력값)','same-day':'발행 당일 지연 기록',later:'발행일 이후 기록','after-outcome':'목표 종가 공개 시각과 같거나 이후 입력 · 사후 대조만 가능'};
   const comparison=line(a,'div','');comparison.dataset.fvComparison=s.seriesId+'|'+s.version;
   line(comparison,'p',(s.version===1?'최초 기록':'수정 기록')+' · '+label[cmp.timing]);
   if(s.targetInView&&cmp.flatGain!==null){
    const describeGain=v=>v===0?'동일':fmt(Math.abs(v))+' 포인트 '+(v>0?'감소':'증가');
    line(comparison,'p','기준 종가 보합 대비 절대오차 '+describeGain(cmp.flatGain));
    if(s.version>1){
     line(comparison,'p','최초 모델 '+cmp.firstVersion+' · '+label[cmp.initialTiming]);
     line(comparison,'p',cmp.initialStatus==='compared'?'최초 전망 대비 절대오차 '+describeGain(cmp.initialGain)+' · 수정 시점과 남은 기간이 달라 우열 판정 보류':
      cmp.initialStatus==='unconfirmed-order'?'최초 전망이 수정 발행 뒤에 기록되어 비교 보류':'최초 기준 종가의 당시 가용 여부 미확인 · 비교 보류');
    }
   }
   const timing=interimByRecording(s,asOf);
   const interim=timing.simulationOnly?timing.simulation:timing.prior;
   const scope=timing.simulationOnly?'과거 모의 전용':'종가 가용 전 기록 · 선언 발행';
   const total=interim.count+timing.missing+timing.retrospective.count;
   const range=interim.count?' · '+interim.dates[0]+' ~ '+interim.dates.at(-1):'';
   const middle=line(a,'p',scope+' · 중간 입력점 비교 '+interim.count+'/'+total+'건 · 미확보 '+timing.missing+'건 · 평균 절대오차 '+fmt(interim.mae)+' %p'+range+' · 목표일 최종성과와 별도');
   if(common?.dates.length){
    const row=common.rows[index];
    const comparison=line(a,'p','공통 중간 관측일 '+common.dates.length+'/'+row.eligible+'건 · 평균 절대오차 '+fmt(row.mae)+' %p · 평균 오차 '+fmt(row.bias)+' %p');
    comparison.dataset.fvCommonError=s.seriesId+'|'+s.version;
    const f=common.flat[index];
    const flat=line(a,'details','');flat.dataset.fvCommonFlat=s.seriesId+'|'+s.version;
    line(flat,'summary','공통 중간일 · 보합 대비 오차 감소 '+f.better+'건 · 동일 '+f.tied+'건 · 증가 '+f.worse+'건');
    line(flat,'p','기준 종가를 유지한다고 본 평균 절대오차 '+fmt(f.mae)+' %p · 보합 오차에서 모델 오차를 뺀 값 '+fmt(f.gain)+' %p');
    line(flat,'p','기준일 대비 상승·보합·하락 방향 일치 '+f.matched+'/'+common.dates.length+'건 · '+fmt(100*f.matched/common.dates.length)+'%');
    line(flat,'p','목표일 성과와 별도입니다. 방향이 맞아도 변동폭을 크게 예상하면 보합보다 오차가 클 수 있습니다.');
   }
   middle.dataset.fvInterim=s.seriesId+'|'+s.version;
   if(timing.retrospective.count){
    const late=line(a,'details','');
    late.dataset.fvRetrospective=s.seriesId+'|'+s.version;
    line(late,'summary','종가 가용 시각과 같거나 이후 기록 · 사후 대조 '+timing.retrospective.count+'건');
    line(late,'p','중간 평균에서 제외 · 사후 평균 절대오차 '+fmt(timing.retrospective.mae)+' %p');
    line(late,'p',timing.retrospective.dates.join(', '));
   }
   line(a,'p','모델 버전 '+s.modelVersion+' · 입력 해시 '+s.inputHash+' · 설정 해시 '+s.parametersHash);
   const localConfig=line(a,'div','');localConfig.dataset.fvParameterRecord=s.seriesId+'|'+s.version;
   const notes=line(a,'div','');notes.dataset.fvDetailNoteRecord=s.seriesId+'|'+s.version;
   const profile=researchModelDefinition(s.modelId);line(a,'p',profile?profileText(profile)+' · 당시 실제 적용 설정과의 일치 미확인':'등록된 초기 연구 설정 없음 · 당시 설정 원문 확인 필요');
   if(profile){const topics=researchModelTopics(s.modelId),panel=line(a,'details','');panel.dataset.fvRecordProfile=s.seriesId+'|'+s.version;line(panel,'summary','초기 분석방법·대표 활용지표 보기');line(panel,'p','정의 버전 '+topics.definitionVersion+' · 당시 실제 적용 지표 목록·가중치 미확인');for(const c of topics.components)line(panel,'p',c.label+' '+c.weight+'% · 대표 연구대상: '+c.examples);line(panel,'p','초기 연구 설정 설명이며 실제 발행 당시 지표 또는 검증된 성과가 아닙니다.');}
   if(s.targetInView&&s.status==='local-target-comparison'){
    const b=line(a,'button','연구 사례 JSON 저장');b.type='button';b.setAttribute('data-fkc-case',s.seriesId+'|'+s.version);
    b.onclick=()=>{try{const r=makeForecastCase(packet,{consent:$('fkcConsent').checked,asOf,seriesId:s.seriesId,version:s.version});const u=URL.createObjectURL(new Blob([JSON.stringify(r.packet,null,2)],{type:'application/json'})),link=document.createElement('a');link.href=u;link.download='INVESTLAB-forecast-case.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);$('fkcStatus').textContent='개인 사례 파일 생성 · 공동 투자 지식센터에서 등록 · 미검증';}catch(e){$('fkcStatus').textContent='저장 보류: '+e.message;}};
   }
  }
  parametersPanel.sync(v.series);detailNotesPanel.sync(v.series);
  if(v.series.length)officialSepContext.setContexts([{ticker:opts.ticker,date:opts.baseDate}],{asOf});
 }catch(e){$('fvStatus').textContent='조회 보류: '+e.message;options('fvDate',[]);}
}
$('fvConsent').onchange=()=>{clear();$('fvFile').disabled=!$('fvConsent').checked;};
$('fvClear').onclick=()=>{$('fvConsent').checked=false;$('fvFile').disabled=true;clear();};
$('fvFile').onchange=async()=>{const f=$('fvFile').files[0];clear();const token=epoch;try{if(!f||f.size>6000000||!$('fvConsent').checked)throw Error('파일 및 이용조건 확인');const raw=JSON.parse(await f.text());if(token!==epoch||!$('fvConsent').checked)return;asOf=new Date().toISOString();data=readForecastReview(raw,{consent:true,asOf});packet=raw;syncEventClock();snapshotPanel.sourceChanged();$('ixcFile').disabled=false;$('pfrFile').disabled=false;$('fvControls').hidden=false;resetDates();caseRecall.sourceChanged();$('fvReopenApply').disabled=!reopenForecast;}catch(e){if(token===epoch)$('fvStatus').textContent='등록 보류: '+e.message;}};
for(const k of ['fvTicker','fvMode','fvBase'])$(k).onchange=()=>resetDates(k!=='fvBase',k!=='fvBase');
$('fvTarget').onchange=()=>resetModels(false);for(const k of ['fvFrom','fvTo','fvVersion'])$(k).onchange=render;$('fvDate').onchange=details;for(const k of ['fpFrom','fpTo'])$(k).onchange=()=>{paired();sessionsPanel.sync();};

let indexContributionEpoch=0;
function clearIndexContribution(){
 ++indexContributionEpoch;$('ixcFile').value='';$('ixcFile').disabled=!packet||!$('fvConsent').checked;
 $('ixcStatus').textContent='지수 기여도 자료 미연결 · 실제 평가 0건';$('ixcMetrics').replaceChildren();$('ixcAudit').replaceChildren();
}
$('ixcClear').onclick=clearIndexContribution;
$('ixcFile').onchange=async()=>{
 const f=$('ixcFile').files[0];clearIndexContribution();const token=indexContributionEpoch;
 try{
  if(!f||f.size>4000000||!packet||!$('fvConsent').checked)throw Error('예측자료 및 이용조건 확인');
  const p=JSON.parse(await f.text());if(token!==indexContributionEpoch||!packet||!$('fvConsent').checked)return;
  const r=reviewIndexContribution(packet,p,{consent:true,asOf});
  $('ixcStatus').textContent=r.signal.label+' · '+(MARKET_INDEX_NAMES[r.ticker]??r.ticker)+' · '+r.mode+' · '+r.horizonDays+' 달력일 · 목표일 '+r.target.n+'/'+r.plannedCount+'건 · 완전 경로 '+r.path.n+'건 · 실제 평가 0건';
  const root=$('ixcMetrics');
  line(root,'p','모델 '+r.baselineId+' → '+r.augmentedId+' · '+r.version+' · '+(r.minimumSampleMet?'로컬 기술통계':'표본 부족 또는 누락'));
  line(root,'p','목표일 MAE '+fmt(r.target.baselineMae)+' → '+fmt(r.target.augmentedMae)+' %p · 감소 '+fmt(r.target.maeReduction)+' %p · 보합 '+fmt(r.target.flatMae)+' %p');
  line(root,'p','완전 계획경로 MAE '+fmt(r.path.baselineMae)+' → '+fmt(r.path.augmentedMae)+' %p · 감소 '+fmt(r.path.maeReduction)+' %p');
  line(root,'p','목표 방향 일치 '+fmt(r.target.baselineDirectionRate===null?null:r.target.baselineDirectionRate*100)+' → '+fmt(r.target.augmentedDirectionRate===null?null:r.target.augmentedDirectionRate*100)+'%');
  const states={overlap:'기간 중복',pending:'기간 미종료','duplicate-model':'모델 중복','missing-model':'모델 누락','configuration-mismatch':'설정 불일치','cutoff-mismatch':'시점 불일치','late-recording':'기록 지연','observation-unconfirmed':'관측 미확인','training-after-cutoff':'학습자료 사후 확보','evidence-missing':'증거 미확보','evidence-after-cutoff':'지표 사후 확보','input-link-mismatch':'입력 불일치',included:'포함'};
  const pathStates={'target-only':'목표일만','incomplete-path':'경로 누락','complete-path':'완전 경로','not-evaluated':'경로 미평가'};
  showAuditList($('ixcAudit'),r.audit,'지수 기여도',a=>a.baseDate+' → '+a.targetDate+' · '+states[a.status]+' · '+pathStates[a.pathStatus]+' ('+a.comparedPoints+'/'+a.plannedPoints+')',byTarget);

 }catch(e){if(token===indexContributionEpoch)$('ixcStatus').textContent='등록 보류: '+e.message;}
};

let priceRegimeEpoch=0;
function clearPriceRegime(){
 commonPerformancePanel.set('regime',null);
 ++priceRegimeEpoch;$('pfrFile').value='';$('pfrFile').disabled=!packet||!$('fvConsent').checked;
 $('pfrStatus').textContent='시장 국면 자료 미연결 · 실제 평가 0건';$('pfrMetrics').replaceChildren();$('pfrAudit').replaceChildren();
}
$('pfrClear').onclick=clearPriceRegime;
$('pfrFile').onchange=async()=>{
 const f=$('pfrFile').files[0];clearPriceRegime();const token=priceRegimeEpoch;
 try{
  if(!f||f.size>4000000||!packet||!$('fvConsent').checked)throw Error('예측자료 및 이용조건 확인');
  const p=JSON.parse(await f.text());if(token!==priceRegimeEpoch||!packet||!$('fvConsent').checked)return;
  const r=reviewFuturePriceRegimes(packet,p,{consent:true,asOf}),labels={UP:'상승',SIDEWAYS:'횡보',DOWN:'하락'},pct=v=>v===null?'미평가':fmt(v*100)+'%';
  $('pfrStatus').textContent=(MARKET_INDEX_NAMES[r.ticker]??r.ticker)+' · '+r.mode+' · '+r.horizonDays+' 달력일 · 공통 표본 '+r.includedCount+'/'+r.plannedCount+'건 · 실제 평가 0건';
  const root=$('pfrMetrics');line(root,'p',(r.minimumSampleMet?'로컬 기술통계':'표본 부족 또는 누락')+' · 실제 '+r.classCounts.map(x=>labels[x.label]+' '+x.n+'건').join(' / '));
  const timing=line(root,'section','');timing.id='pfrTiming';
  line(timing,'h4','최초 판단 기록시각 대조');
  line(timing,'p','가격 방향만 비교합니다. 종료 수익률 +5% 이상은 상승, −5% 이하는 하락, 그 사이는 횡보입니다. 경제 국면 판정이나 실제 발행 인증은 포함하지 않습니다.');
  line(timing,'p','전체 공통 표본 중 전 모델 발행시각 일치 '+r.timing.atIssue+'건 · 당일 지연 입력 '+r.timing.laterSameDay+'건 · 과거 모의 '+r.timing.simulated+'건');
  if(r.timing.atIssue)for(const m of r.timing.models)line(timing,'p',model(m.modelId)+' · 발행시각 일치 표본 적중 '+m.correct+'/'+m.n+' · '+pct(m.accuracy));
  else line(timing,'p','발행시각에 모두 기록된 표본이 없어 해당 적중률을 보류합니다.');
  const paths=line(root,'details','');paths.id='pfrPaths';
  line(paths,'summary','종료 방향별 중간 경로 · 중간 종가 확보 '+r.pathGroups.reduce((n,g)=>n+g.observed,0)+'/'+r.includedCount+'건');
  line(paths,'p','발행일 다음 날부터 목표일 전날까지 제공된 종가를 기준 종가와 비교합니다. ±5%에 닿은 날도 포함합니다. 중간 자료가 없는 기간은 따로 셉니다.');
  for(const g of r.pathGroups)if(g.total){
   line(paths,'p','종료 '+labels[g.actual]+' '+g.total+'건 · 중간 종가 미확보 '+g.missing+'건');
   if(g.observed)line(paths,'p','관측 '+g.observed+'건 중 +5%만 도달 '+g.upOnly+'건 · −5%만 도달 '+g.downOnly+'건 · 양쪽 도달 '+g.both+'건 · 양쪽 미관측 '+g.neither+'건');
  }
  line(paths,'h4','명시 방향이 맞았던 기간의 중간 움직임');
  line(paths,'p','상승 적중은 중간 −5% 이하, 하락 적중은 +5% 이상, 횡보 적중은 어느 한쪽에 도달한 경우를 셉니다. 모델마다 적중한 기간은 다를 수 있습니다.');
  for(const model of r.hitPaths){
   if(!model.groups.some(g=>g.hits))line(paths,'p',researchModelLabel(model.modelId)+' · 적중 사례 없음');
   for(const g of model.groups)if(g.hits){
    const detail=g.observed?'중간 기준 도달 '+g.excursions+'/'+g.observed+'건 ('+pct(g.share)+')':'중간 경로 비교 보류';
    line(paths,'p',researchModelLabel(model.modelId)+' · '+labels[g.label]+' 적중 '+g.hits+'건 · '+detail+' · 중간 종가 미확보 '+g.missing+'건');
   }
  }
  line(paths,'p','관측 공백이나 장중 움직임은 확인할 수 없습니다. 종료 방향 적중률은 그대로 유지합니다.');
  line(root,'h4',r.mode==='historical-simulation'?'과거 모의 표본':'전체 공통 표본 · 당일 지연 입력 포함');
  for(const m of r.models){
   const d=line(root,'details','');line(d,'summary',model(m.modelId)+' · 적중 '+m.correct+'/'+m.n+' · 정확도 '+pct(m.accuracy));line(d,'p','균형 정확도 '+pct(m.balancedAccuracy)+' · 횡보 고정 기준 '+pct(m.sidewaysBenchmark));line(d,'p','단순 고정 방향 동일표본: '+m.fixedBenchmarks.map(b=>labels[b.label]+' '+pct(b.accuracy)).join(' · ')+' (최고값 사후 선택 아님)');line(d,'p','최초 수치 전망의 방향 환산 적중 '+m.endpointImpliedCorrect+'/'+m.n+' · '+pct(m.endpointImpliedAccuracy)+' · 명시 국면/수치 방향 일치 '+m.explicitImpliedAgreementCount+'/'+m.n+' · '+pct(m.explicitImpliedAgreementRate)+' (명시 예측을 대체하지 않음)');
   for(const c of m.perClass)line(d,'p',labels[c.label]+' · 실제 '+c.actualCount+'건 · 예측 '+c.predictedCount+'건 · 포착률 '+pct(c.recall)+' · 정밀도 '+pct(c.precision));
   line(d,'p','혼동행렬: 실제 → 예측 (상승 / 횡보 / 하락)');m.matrix.forEach((a,i)=>line(d,'p',labels[PRICE_REGIMES[i]]+' → '+a.join(' / ')));
  }
  if(r.pairs.length){
   const box=line(root,'details','');box.id='pfrPairs';
   line(box,'summary','같은 기간의 방향 적중 비교 · '+r.pairs.length+'쌍');
   line(box,'p','차이는 앞 모델 적중률에서 뒤 모델 적중률을 뺀 값입니다. 여러 쌍에서 같은 기간을 사용하므로 건수를 합산하지 않습니다.');
   for(const pair of r.pairs){
    const item=line(box,'details','');
    line(item,'summary',model(pair.left)+' ↔ '+model(pair.right));
    const show=(title,g)=>line(item,'p',title+' · '+(g.n?
     '공통 '+g.n+'건 · 동시 적중 '+g.both+'건 · '+model(pair.left)+'만 '+g.leftOnly+'건 · '+model(pair.right)+'만 '+g.rightOnly+'건 · 모두 불일치 '+g.neither+'건 · 차이 '+fmt(g.gapPctPoints)+'%p':'비교할 기간 없음'));
    show('전체',pair.all);
    if(r.mode==='declared-issued')show('전 모델 발행시각 일치',pair.atIssue);
    for(const g of pair.byActual)if(g.n)show('종료 '+labels[g.label],g);
   }
  }
  const states={overlap:'기간 중복',pending:'기간 미종료','missing-observation':'관측 누락 또는 시점 불일치','duplicate-model':'모델 중복','missing-model':'모델 누락','configuration-mismatch':'설정 불일치','cutoff-mismatch':'시점 불일치','link-mismatch':'예측 연결 불일치','late-recording':'기록 지연',included:'포함'};
  const audit=$('pfrAudit'),filter=document.createElement('select'),list=line(audit,'div','');
  filter.id='pfrAuditFilter';filter.setAttribute('aria-label','국면 평가 기간 필터');
  const timingNames={'at-issue':'발행시각 일치','later-same-day':'당일 지연 입력',simulation:'과거 모의'};
  const options={all:'전체 기간',...timingNames,excluded:'제외·보류'};
  for(const [key,name] of Object.entries(options))filter.append(new Option(name,key));
  audit.prepend(filter);
  function renderAudit(){
   list.replaceChildren();
   const rows=r.audit.filter(a=>filter.value==='all'||(filter.value==='excluded'?a.status!=='included':a.timing===filter.value));
   line(list,'p',rows.length+'건 · 발행 이후 제공된 종가만 사용합니다. 관측 사이의 누락 여부는 미확인입니다.');
   let offset=0;
   const more=line(list,'button','다음 50건 보기');more.type='button';
   function next(){
    more.remove();
    for(const a of rows.slice(offset,offset+50)){
     const item=line(list,'details','');
     line(item,'summary',a.baseDate+' → '+a.targetDate+' · '+states[a.status]+(a.actual?' · '+timingNames[a.timing]+' · 실제 '+labels[a.actual]+' '+fmt(a.actualReturnPct)+'%':''));
     if(!a.actual){line(item,'p','공통 표본 제외 · '+states[a.status]);continue;}
     line(item,'p','발행 '+a.issuedAt+' · 전 모델 기록 완료 '+a.recordedAt);
     for(const [k,v] of Object.entries(a.predictions))line(item,'p',model(k)+' 명시 '+labels[v]+' / 수치 '+labels[a.endpointImplied[k]]+' · '+(v===a.actual?'적중':'불일치'));
     const x=a.path;
     if(!x){line(item,'p','중간 종가 미확보 · 경로 비교 보류');continue;}
     line(item,'p','목표일 전 첫 관측 · +5% 이상 '+(x.first.UP??'미관측')+' · −5% 이하 '+(x.first.DOWN??'미관측'));
     line(item,'p','기준 종가 포함 '+x.count+'개 관측 · 기준 대비 최저 '+fmt(x.lowPct)+'% ('+x.lowDate+') · 최고 '+fmt(x.highPct)+'% ('+x.highDate+')');
     line(item,'p',x.peakDate?'관측 종가 최대 낙폭 '+fmt(x.drawdown)+'% · '+x.peakDate+' → '+x.troughDate:'관측 종가에서 고점 대비 하락 없음');
    }
    offset+=50;if(offset<rows.length)list.append(more);
   }
   more.onclick=next;next();
  }
  filter.onchange=renderAudit;renderAudit();
  commonPerformancePanel.set('regime',r);
 }catch(e){if(token===priceRegimeEpoch){commonPerformancePanel.set('regime',{blocked:true});$('pfrStatus').textContent='등록 보류: '+e.message;}}
};

let bridgeEpoch=0,bridgePacket=null,bridgeDraft=null;
function invalidateBridgeOutput(){bridgePacket=null;$('hcbExportConsent').checked=false;$('hcbExportConsent').disabled=true;$('hcbExport').disabled=true;$('hcbAudit').replaceChildren();}
function clearBridgeDraft(){bridgeDraft=null;$('hcbDraftFile').value='';$('hcbDraftRows').replaceChildren();$('hcbDraftBuild').disabled=true;}
function clearContributionBridge(){
 ++bridgeEpoch;invalidateBridgeOutput();clearBridgeDraft();$('hcbDraftFile').disabled=true;
 $('hcbConsent').checked=false;$('hcbFile').value='';$('hcbFile').disabled=true;
 $('hcbExportConsent').checked=false;$('hcbExportConsent').disabled=true;$('hcbExport').disabled=true;
 $('hcbStatus').textContent='비교계획 미연결 · 실제 검증 0건';$('hcbAudit').replaceChildren();
}
$('hcbConsent').onchange=()=>{
 const agreed=$('hcbConsent').checked;clearContributionBridge();$('hcbConsent').checked=agreed;
 $('hcbFile').disabled=!agreed||!packet||!$('fvConsent').checked;$('hcbDraftFile').disabled=$('hcbFile').disabled;
};
$('hcbFile').onchange=async()=>{
 const f=$('hcbFile').files[0],source=packet,token=++bridgeEpoch;
 invalidateBridgeOutput();clearBridgeDraft();
 $('hcbStatus').textContent='비교계획 검사 중';
 try{
  if(!source||!$('fvConsent').checked||!$('hcbConsent').checked||!f||f.size>2000000)throw Error('합성 예측 및 2MB 이하 비교계획 확인 필요');
  const template=JSON.parse(await f.text());
  if(token!==bridgeEpoch||packet!==source||!$('hcbConsent').checked)return;
  renderBridgeResult(buildHypothesisContributionPacket(source,template,{consent:true,asOf}));
 }catch(e){if(token===bridgeEpoch)$('hcbStatus').textContent='생성 보류: '+e.message;}
};
function renderBridgeResult(r){
  bridgePacket=r.packet;
  $('hcbStatus').textContent='동일 표본 '+r.result.n+'/'+r.result.plannedCount+'건 · '+(r.result.minimumSampleMet?'입력 표본 조건 충족':'표본 부족 또는 제외')+' · 실제 검증 0건';
  const labels={paired:'포함','missing-model':'모델 자료 누락','different-cutoff':'발행·입력 시점 불일치','different-observation':'관측자료 불일치','training-after-cutoff':'학습자료 시점 초과','research-after-cutoff':'연구·계획 시점 초과','evidence-missing':'가설 근거 누락','evidence-time-mismatch':'근거 이용 시점 불일치','input-link-mismatch':'입력 식별정보 불일치'};
  for(const a of r.result.audit)line($('hcbAudit'),'p',a.baseDate+' → '+a.targetDate+' · '+(a.status==='paired'?'포함':'제외: '+(labels[a.status]??'미확인')));
  $('hcbExportConsent').disabled=false;
}
$('hcbDraftFile').onchange=async()=>{
 const f=$('hcbDraftFile').files[0],source=packet,token=++bridgeEpoch;
 invalidateBridgeOutput();bridgeDraft=null;$('hcbDraftRows').replaceChildren();$('hcbDraftBuild').disabled=true;$('hcbFile').value='';
 $('hcbStatus').textContent='선언 범위 및 원본 후보 검사 중';
 try{
  if(!source||!$('fvConsent').checked||!$('hcbConsent').checked||!f||f.size>2000000)throw Error('합성 예측 및 2MB 이하 비교계획 확인 필요');
  const template=JSON.parse(await f.text());
  if(token!==bridgeEpoch||packet!==source||!$('hcbConsent').checked)return;
  const d=listContributionPlanCandidates(source,template,{consent:true,asOf});
  bridgeDraft=d.template;
  for(const [i,row] of d.rows.entries()){
   const area=line($('hcbDraftRows'),'fieldset','');line(area,'legend',row.baseDate+' → '+row.targetDate);
   for(const [name,label,items] of [['baselineRef','기존 모델',row.baseline],['augmentedRef','가설 추가 모델',row.augmented]]){
    const l=line(area,'label',label+' · 후보 '+items.length+'건'),select=document.createElement('select');select.dataset.hcbRef=name;select.dataset.hcbWindow=String(i);
    select.setAttribute('aria-label',row.targetDate+' '+label);select.append(new Option('미연결 (표본 제외)',''));
    for(const ref of items)select.append(new Option(ref.seriesId+' · v'+ref.version,JSON.stringify(ref)));
    const prior=bridgeDraft.windows[i][name];if(prior)select.value=JSON.stringify({seriesId:prior.seriesId,version:prior.version});
    select.onchange=()=>{bridgeDraft.windows[i][name]=select.value?JSON.parse(select.value):null;invalidateBridgeOutput();$('hcbStatus').textContent='참조 변경 · 다시 비교자료 검사 필요';};
    l.append(select);
   }
  }
  $('hcbDraftBuild').disabled=false;$('hcbStatus').textContent='선언 표본 '+d.rows.length+'건 · 참조 직접 선택 후 검사 · 결과 사전 표시 없음';
 }catch(e){if(token===bridgeEpoch){bridgeDraft=null;$('hcbDraftRows').replaceChildren();$('hcbDraftBuild').disabled=true;$('hcbStatus').textContent='초안 보류: '+e.message;}}
};
$('hcbDraftBuild').onclick=()=>{
 invalidateBridgeOutput();
 try{
  if(!bridgeDraft||!packet||!$('hcbConsent').checked||!$('fvConsent').checked)throw Error('선택 자료 및 이용조건 확인');
  renderBridgeResult(buildHypothesisContributionPacket(packet,bridgeDraft,{consent:true,asOf}));
 }catch(e){$('hcbStatus').textContent='생성 보류: '+e.message;}
};
$('hcbExportConsent').onchange=()=>{$('hcbExport').disabled=!bridgePacket||!$('hcbExportConsent').checked;};
$('hcbExport').onclick=()=>{
 if(!bridgePacket||!$('hcbConsent').checked||!$('hcbExportConsent').checked||!$('fvConsent').checked)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(bridgePacket)],{type:'application/json'})),a=document.createElement('a');
 a.href=url;a.download='INVESTLAB-hypothesis-contribution.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('hcbExportConsent').checked=false;$('hcbExport').disabled=true;
 $('hcbStatus').textContent='합성 비교자료 파일 내보내기 요청 · 13번에서 원본 대조 필요 · 실제 검증 0건';
};
showModelProfiles();
clear();

function renderInstitutionTiming(root,r,states){
 const block=line(root,'details','');block.id='fcInputTiming';
 const t=r.timing,c=t.counts;
 line(block,'summary','입력 마감 전후 비교 · 시각 조건 충족 '+c.included+'/'+r.n+'건');
 line(block,'p','기관 발표가 공통 입력 마감까지 나왔고 모든 모델의 선언 발행시각과 기록시각이 일치하는 기간만 사용합니다. 이미 선택한 기관 발표를 과거판으로 바꾸지 않습니다.');
 line(block,'p','마감 후 발표만 '+c.lateStatement+'건 · 모델 기록 지연만 '+c.delayedRecord+'건 · 두 사유 모두 '+c.both+'건');
 const funnel=line(block,'section','');funnel.id='fcSampleScope';
 line(funnel,'p','입력 후보 '+r.candidateCount+'건 → 공통 '+r.n+'건 → 시각 조건 충족 '+c.included+'건');
 line(funnel,'p','공통 표본 제외 '+(r.candidateCount-r.n)+'건'+Object.entries(t.excluded).map(([k,n])=>' · '+states[k]+' '+n+'건').join(''));
 line(funnel,'p','입력된 모델 중 하나라도 있는 기간만 후보입니다. 같은 기간에 여러 사유가 있어도 최초 제외 사유로 한 번만 셉니다.');
 for(const x of t.comparisons){
  const title=model(x.modelId),s=x.stats;
  if(!s){line(block,'p',title+' · '+(x.reason==='mixed'?'버전·설정 혼재로 합산 보류':'비교 표본 없음'));continue;}
  const group=line(block,'section','');group.dataset.inputComparison=x.modelId;
  line(group,'h4',title+' · 공통 '+s.n+'건');
  line(group,'p','평균 절대오차(%p) · 자체 '+fmt(s.model)+' · 기관 '+fmt(s.institution)+' · 보합 '+fmt(s.flat)+' · 기관 대비 감소 '+fmt(s.improvement));
  line(group,'p','절대오차가 작은 쪽 · 자체 '+s.smaller.model+'건 · 기관 '+s.smaller.institution+'건 · 동률 '+s.smaller.equal+'건');
  const a=s.accuracy;
  line(group,'p','방향 적중 · 자체만 '+a.modelOnly+'건 · 기관만 '+a.institutionOnly+'건 · 양쪽 '+a.both+'건 · 둘 다 미적중 '+a.neither+'건 · 자체−기관 '+fmt(s.directionDifference)+'%p');
  const effect=t.sensitivity.find(v=>v.modelId===x.modelId).change;
  if(effect&&s.n<r.n){
   const compare=(name,y)=>line(group,'p',name+' · 공통 '+fmt(y.full)+' → 시각 조건 충족 '+fmt(y.filtered)+'%p · 차이 '+fmt(y.difference)+'%p'+(y.reversed?' · 부호 반전':''));
   compare('기관 대비 절대오차 감소',effect.error);
   compare('방향 적중률 차이',effect.direction);
   line(group,'p','같은 예측을 두 표본에서 집계한 결과입니다. 표본 변경에 따른 차이로 모델 개선이나 선행성을 판정하지 않습니다.');
  }
 }
 if(c.included){
  const box=line(block,'section','');box.id='fcBenchmarks';
  function update(){
   box.replaceChildren();
   line(box,'h4','같은 기간에 단순 예측보다 오차가 작았나요?');
   line(box,'p','자체와 기관 모두 같은 시각 조건을 적용합니다. 동률은 개선에 포함하지 않습니다. 연간 상승률은 모델 비교의 입력값을 사용합니다.');
   const input=$('fpGrowth');
   const rates=[null];
   if(input&&!input.validity.valid)line(box,'p','연간 상승률 범위를 확인하세요. 보합만 표시합니다.');
   else if(input?.value)rates.push(Number(input.value));
   for(const rate of rates){
    if(rate===0){line(box,'p','연 0%는 보합과 같아 한 번만 표시합니다.');continue;}
    const label=rate===null?'보합':'가상 연 '+fmt(rate)+'% 상승';
    for(const x of institutionBenchmarkPairs(r,rate)){
     if(!x.summary)continue;
     const {n,counts,mae,own,external,expected}=x.summary;
     const row=line(box,'div','');row.dataset.simplePair=x.modelId;
     line(row,'strong',model(x.modelId)+' · '+label+' · '+n+'구간');
     line(row,'p','기간 가정 '+fmt(expected)+'% · 기준 평균 절대오차 '+fmt(mae)+'%p · 자체 감소 '+fmt(own)+'%p · 기관 감소 '+fmt(external)+'%p');
     line(row,'p','둘 다 개선 '+counts.both+' · 자체만 '+counts.modelOnly+' · 기관만 '+counts.institutionOnly+' · 둘 다 개선 없음 '+counts.neither);
     const loss=line(row,'details','');loss.dataset.benchmarkLoss=x.modelId;
     line(loss,'summary','기준보다 절대오차가 큰 구간 · 두 예측 모두 악화 '+x.summary.bothWorse+'건');
     for(const [name,side] of [['자체',x.summary.modelLosses],['기관',x.summary.institutionLosses]]){
      line(loss,'p',name+' · 개선 '+side.improved+' · 동률 '+side.tied+' · 방향을 맞혔으나 오차 증가 '+side.magnitudeMiss+' · 방향도 틀리고 오차 증가 '+side.directionMiss);
      const w=side.worst;
      if(w){
       const excess=w.excess<0.005?'0.005%p 미만':fmt(w.excess)+'%p';
       line(loss,'p',name+' 최대 악화 '+w.baseDate+' → '+w.targetDate+' · 기준 초과 '+excess+' · 실제 변화 '+fmt(w.observed)+'% · 예측 − 실제 '+fmt(w.error)+'%p · 방향 '+(w.matched?'일치':'불일치'));
      }
     }
    }
   }
  }
  box.addEventListener('benchmarkchange',update);update();
 }
 const cut=t.cutoff;
 if(cut.events.length){
  const box=line(block,'section','');box.id='fcCutoffChanges';
  line(box,'h4','입력 마감부터 발행까지의 기관 전망 변화');
  line(box,'p','마감 후 발표 '+cut.events.length+'구간 중 대조 가능 '+cut.compared+'구간 · 기관 절대오차 개선 '+cut.improved+' · 악화 '+cut.worsened+' · 동일 '+cut.tied);
  line(box,'p','같은 목표일의 기관 발표를 모델 수와 관계없이 한 번만 셉니다. 이전 발표를 찾더라도 시각 조건 충족 표본에 넣지 않습니다.');
  const reasons={missing:'마감 당시 발표 없음',ambiguous:'동시 발표 충돌',stale:'이전 발표 허용기간 초과',scope:'단위 또는 조건 변경',baseline:'수익률 기준 불일치',invalid:'계산 범위 초과'};
  for(const [key,count] of Object.entries(cut.reasons))line(box,'p',reasons[key]+' · '+count+'구간');
  showAuditRows(box,cut.events,'발표 변경',(page,e)=>{
   const p=line(page,'p',e.baseDate+' → '+e.targetDate+' · '+(e.status==='compared'?
    e.publishedAt+' 발표 '+fmt(e.before)+' → '+e.selectedAt+' 발표 '+fmt(e.after)+' · 마감 후 발표 '+e.afterCutoffCount+'건 · 절대오차 감소 '+fmt(e.gain)+'%p · 자체와 우열 역전 '+(e.reversals.map(k=>model(k)).join(', ')||'없음'):reasons[e.status]));
   if(e.delayed.length)p.append(' · 자체 기록 지연 '+e.delayed.map(k=>model(k)).join(', '));
  },byTarget);

 }
 const audit=line(block,'details','');line(audit,'summary','기간별 발표·마감·발행 시각');
 showAuditRows(audit,t.windows,'기관 발표 시각',(page,w)=>{
  line(page,'p',w.baseDate+' → '+w.targetDate+' · 기관 발표 '+w.publishedAt+' · 입력 마감 '+w.inputThrough+' · 모델 발행 '+w.issuedAt+
   (w.afterInput?' · 마감 후 발표':'')+(w.delayed.length?' · 기록 지연 '+w.delayed.map(k=>model(k)).join(', '):'')+(w.status==='included'?' · 포함':''));
 },byTarget);

 line(block,'p','발표와 기록은 입력된 시각입니다. 실제 수신 시각이나 모델 사용 여부를 입증하지 않으며 순위를 매기지 않습니다.');
}

function renderRevisionErrors(parent,all,timely,leads,bands){
 const d=line(parent,'details','');d.dataset.revisionReview=all.modelId;
 line(d,'summary','목표 수정 방향별 결과와 공통 선행시간');
 line(d,'p','기관의 다음 발표에서 목표가 바뀌었는지를 비교합니다. 후속 발표가 없으면 제외합니다. 마지막 모델 기록부터 발표까지의 경과시간을 사용하며 시간별 표본은 서로 겹칩니다.');
 const labels={up:'상향',down:'하향',unchanged:'유지'};
 for(const x of all.outcomes.matrix)line(d,'p','실제 '+labels[x.actual]+' · 예상 상향 '+x.up+'건 · 하향 '+x.down+'건 · 유지 '+x.unchanged+'건');
 function show(title,metric){
  const row=line(d,'div','');
  const {counts:c,n,precision,recall,expected,changed}=metric.outcomes;
  line(row,'strong',title+' · '+n+'건');
  if(!n)return row;
  line(row,'p','수정 방향 적중 '+c.correctChange+' · 반대 방향 예상 '+c.opposite+' · 수정 미탐 '+c.missed+' · 유지인데 수정 예상 '+c.falseChange+' · 유지 적중 '+c.correctHold);
  const rate=(v,k)=>v===null?'분모 없음':c.correctChange+'/'+k+'건 ('+fmt(100*v)+'%)';
  line(row,'p','수정 예상 중 방향 적중 '+rate(precision,expected)+' · 실제 수정 중 방향 적중 '+rate(recall,changed));
  return row;
 }
 show('전체',all);show('발행시각 일치',timely);
 line(d,'h5','중복 없는 선행시간 구간');
 line(d,'p','모든 모델 중 마지막 기록을 기준으로 각 기간을 한 번만 셉니다. 평가 기한을 넘긴 발표는 제외합니다.');
 for(const {lower,upper,metric} of bands){
  const label=lower+'시간 이상'+(upper===null?'':' '+upper+'시간 미만');
  show(label,metric).dataset.leadBand=lower;
 }
 line(d,'h5','최소 선행시간별 누적 비교');
 for(const {hours,metric} of leads)show('공통 '+hours+'시간 이상',metric).dataset.commonLead=hours;
}

function renderGainSensitivity(root,review){
 const panel=line(root,'details','');panel.id='fpSensitivity';
 line(panel,'summary','한 기간을 제외하면 단순 예측 대비 결과가 달라지는가?');
 line(panel,'p','공통 평가 기간을 고정하고 한 기간씩 제외한 평균 절대오차 감소폭을 비교합니다. 양수이면 모델 오차가 작습니다. 이 범위는 신뢰구간이 아니며 평가 표본이나 모델 설정을 바꾸지 않습니다.');
 for(const strict of [false,true]){
  line(panel,'h4',strict?'모든 모델 발행·기록시각 일치':'전체 공통 기간');
  for(const x of pairedGainSensitivity(review,strict)){
   const box=line(panel,'section','');box.dataset.fpBenchmark=x.benchmark;
   line(box,'strong',model(x.modelId)+' · '+(x.benchmark==='flat'?'보합':'가상 연간 상승률')+' 대비 · '+x.n+'건');
   if(x.status!=='local'){
    line(box,'p',{empty:'비교 기간 없음',mixed:'모델 설정 혼재로 비교 보류',invalid:'오차 수치 확인 필요'}[x.status]);continue;
   }
   line(box,'p','평균 감소 '+fmt(x.gain)+'%p · 개선 '+x.better+'건 · 동률 '+x.equal+'건 · 악화 '+x.worse+'건');
   if(x.n===1){line(box,'p','한 기간만 있어 제외 비교를 보류합니다.');continue;}
   line(box,'p','한 기간 제외 범위 '+fmt(x.low)+' ~ '+fmt(x.high)+'%p'+(x.signReversal?' · 제외한 기간에 따라 우열이 바뀝니다.':''));
   line(box,'p','하한은 '+x.best.date+' 종료분 제외 · 상한은 '+x.worst.date+' 종료분 제외 · 동률이면 첫 종료일을 표시합니다.');
  }
 }
}

function renderConfigurationReview(root,review){
 const panel=line(root,'details','');panel.id='fpConfigurations';
 const groups=pairedConfigurationReview(review);
 line(panel,'summary','설정별 단순 예측 비교 · '+groups.length+'개 조합');
 line(panel,'p','모든 모델의 버전·설정과 기록 시점 구분이 같은 공통 기간만 묶었습니다. 설정 번호는 현재 화면에서만 유효합니다. 기간이 다른 조합 간 순위 비교는 보류합니다.');
 line(panel,'p','오차 감소폭은 단순 예측의 절대오차에서 모델 절대오차를 뺀 값입니다. 개선분과 두 종류의 초과분은 각각 조합 전체 건수로 나눈 기여도입니다. 실제 원인을 확정하거나 모델을 변경하지 않습니다.');
 if(!groups.length)line(panel,'p','공통 평가 기간 없음');
 const timing={'at-issue':'발행시각 일치','same-day':'당일 지연 포함',simulation:'과거 모의'};
 for(const g of groups){
  const box=line(panel,'details','');box.dataset.fpTiming=g.timing;
  line(box,'summary',timing[g.timing]+' · '+g.from+' ~ '+g.to+' · '+g.n+'건'+(g.n<50?' · 표본 부족':' · 기술통계'));
  for(const m of g.metrics){
   line(box,'h5',model(m.modelId)+' · '+m.modelVersion+' · 설정 '+m.setting);
   if(m.status==='invalid'){line(box,'p','오차 확인 필요');continue;}
   line(box,'p','평균 절대오차 '+fmt(m.mae)+'%p · 방향 일치 '+m.hits+'/'+g.n+'건');
   for(const x of m.comparisons){
    line(box,'strong',x.benchmark==='flat'?'보합 대비':'가상 연 '+fmt(review.growthBenchmark.annualGrowthPct)+'% 상승 대비');
    if(x.status==='invalid'){line(box,'p','비교값 확인 필요');continue;}
    line(box,'p','평균 감소폭 '+fmt(x.gain)+'%p · 개선 '+x.wins+' · 동률 '+x.ties+' · 악화 '+x.losses+'건');
    line(box,'p','개선분 '+fmt(x.saved)+'%p · 방향 불일치 초과분 '+fmt(x.missCost)+'%p ('+x.misses+'건) · 방향 일치 초과분 '+fmt(x.magnitudeCost)+'%p ('+(x.losses-x.misses)+'건)');
    const w=x.worst;
    if(w)line(box,'p','최대 악화 '+w.baseDate+' ~ '+w.targetDate+' · 실제 '+(['하락','보합','상승'][w.observedSign+1])+' · '+(w.signedError>0?'과대':'과소')+' 예측 · 오차 차이 '+fmt(-w.gain)+'%p');
   }
  }
 }
}

function renderRevisionWindows(root,r){
 const panel=line(root,'details','');panel.id='fpRevisionWindows';
 const count=r.revisionWindows.filter(w=>w.status==='compared').length;
 line(panel,'summary','최초와 최신의 오차 변화 · '+count+'/'+r.n+'기간');
 line(panel,'p','최신 공통 기간 중 모든 모델이 수정되고 최초 발행시각과 자료 기준도 모델 간 일치한 기간입니다. 수정 시점에는 정보가 늘 수 있어 오차 감소만으로 모델 개선을 판정하지 않습니다.');
 if(r.growthBenchmark)line(panel,'p','동시 미달은 두 기준보다 절대오차가 모두 큰 경우입니다. 한 기준과 동률이 되어도 동시 미달은 해소됩니다.');
 const reason={unrevised:'일부 또는 전체 미수정',unavailable:'최초 기준값 또는 기록 순서 확인 필요',cutoff:'최초 시각 조건 불일치',late:'최초 기록 지연',invalid:'오차 확인 필요'};
 const timing={'at-issue':'발행시각 일치','same-day':'당일 지연 포함',simulation:'과거 모의'};
 const labels={resolved:'해소',persistent:'지속',new:'신규 발생',neither:'두 시점 모두 해당 없음'};
 const cutoff={later:'자료 기준 늦어짐',same:'자료 기준 동일',earlier:'자료 기준 앞당겨짐'};
 const groups=revisionTransitionGroups(r);
 if(groups.length){
  const section=line(panel,'details','');section.id='fpRevisionGroups';
  line(section,'summary','자료 기준·설정·입력별 동시 미달 변화');
  line(section,'p','같은 기간이라도 모델별로 한 번씩 집계합니다. 자료 기준이 늦어져도 입력 내용이 같을 수 있습니다.');
  for(const g of groups){
   const group=line(section,'details','');
   line(group,'summary',model(g.modelId)+' · '+timing[g.timing]+' · '+cutoff[g.cutoff]+' · '+(g.settingChanged?'설정 변경':'설정 동일')+' · '+(g.inputChanged?'입력 변경':'입력 동일')+' · '+g.windows.length+'건');
   line(group,'p',Object.entries(g.counts).map(([k,n])=>labels[k]+' '+n+'건').join(' · '));
   for(const w of g.windows)line(group,'p',w.baseDate+' → '+w.targetDate+' · '+fmt(w.shiftHours)+'시간 · '+labels[w.transition]);
  }
 }
 for(const w of r.revisionWindows){
  const box=line(panel,'details','');box.dataset.fpRevision=w.status;
  line(box,'summary',w.baseDate+' ~ '+w.targetDate+' · '+(reason[w.status]??timing[w.timing]));
  if(w.status!=='compared')continue;
  line(box,'p','자료 기준시각 변화 '+fmt(w.shiftHours)+'시간');
  for(const m of w.models){
   line(box,'h5',model(m.modelId)+' · '+(m.settingChanged?'설정 변경':'설정 동일')+' · '+(m.inputChanged?'입력 해시 변경':'입력 해시 동일'));
   line(box,'p','절대오차 '+fmt(m.initial)+' → '+fmt(m.final)+'%p · '+(m.gain===0?'동일':fmt(Math.abs(m.gain))+'%p '+(m.gain>0?'감소':'증가')));
   if(m.transition){
    const result=line(box,'p','보합·가상 상승 동시 미달 · '+labels[m.transition]);
    result.dataset.jointTransition=m.transition;
   }
   for(const [name,value] of Object.entries(w.benchmarks)){
    const rank=error=>Math.abs(error-value)<=1e-9?'동률':error<value?'우세':'열세';
    line(box,'p',(name==='flat'?'보합':'가상 상승')+' 오차 '+fmt(value)+'%p 대비 '+rank(m.initial)+' → '+rank(m.final));
   }
  }
 }
}

function renderErrorIncrease(root,error){
 const x=explainErrorIncrease(error);
 if(!x)return;
 const box=line(root,'details','');box.dataset.errorParts=error.seriesId;
 const signed=n=>(n>0?'+':'')+fmt(n);
 line(box,'summary','지수 포인트로 본 절대오차 변화 · '+fmt(x.before)+' → '+fmt(x.after));
 line(box,'p','실제 지수 변화 '+signed(x.observedMove)+' · 예측 경로 변화 '+signed(x.predictedMove)+'포인트');
 line(box,'p','직전 예측값 고정 시 오차 '+fmt(x.frozenForecast)+' · 직전 지수 고정 시 오차 '+fmt(x.frozenMarket)+'포인트');
 line(box,'p','오차 증감분 · 지수 쪽 '+signed(x.observedPart)+' · 예측 경로 쪽 '+signed(x.predictedPart)+' · 합계 '+signed(x.change)+'포인트');
 line(box,'p','각 값을 먼저 바꿀 때와 나중에 바꿀 때의 오차 변화를 평균했습니다. 양수는 확대, 음수는 축소입니다. 반올림으로 합계가 다를 수 있습니다.');
 if(x.orderSensitive)line(box,'p','바꾸는 순서에 따라 증감 방향이 달라집니다.');
 if(x.missingBetween)line(box,'p','중간 오차가 누락되어 양 끝만 비교합니다.');
 line(box,'p','같은 버전의 두 예측점을 비교한 계산입니다. 사건의 영향이나 모델 수정 효과는 판단하지 않습니다.');
}

function renderRevisionBands(parent,review){
 const root=line(parent,'section','');root.id='irvPairBands';
 line(root,'h4','선행시간별 불일치와 수정 오경보');
 line(root,'p','마지막 모델 기록부터 첫 후속 발표까지의 시간으로 구분합니다. 오경보율의 분모는 기관이 목표를 유지한 발표 수입니다.');
 function choose(id,label,entries){
  const control=line(line(root,'label',label),'select','');
  control.id=id;control.style.maxWidth='100%';control.style.minHeight='44px';
  for(const [value,name] of entries)line(control,'option',name).value=value;
  return control;
 }
 const pair=choose('irvPairSelect','비교할 모델 ',review.pairs.map((p,i)=>[i,model(p.left)+' / '+model(p.right)]));
 const filter=choose('irvPairReason','표시할 사례 ',[['conflict','서로 다른 예상'],['alarm','수정 오경보'],['miss','실제 수정 미탐'],['opposite','실제와 반대 방향'],['all','전체']]);
 const out=line(root,'div','');out.style.overflowWrap='anywhere';
 const windows=new Map(review.audit.filter(x=>x.status==='paired').map(x=>[x.windowId,x]));
 const direction={up:'상향',down:'하향',unchanged:'유지'};
 function render(){
  out.replaceChildren();
  for(const band of review.leadBands){
   if(!band.n)continue;
   const x=band.pairs[Number(pair.value)];
   const box=line(out,'div','');box.dataset.pairLead=band.lower;
   line(box,'strong',band.lower+'시간 이상 '+(band.upper===null?'':band.upper+'시간 미만 ')+'· '+band.n+'건');
   line(box,'p','상향과 하향 '+x.conflicts.opposite+'건 · 수정과 유지 '+x.conflicts.changeVsHold+'건 · 앞 모델만 적중 '+x.counts.leftOnly+'건 · 뒤 모델만 적중 '+x.counts.rightOnly+'건');
   line(box,'p',x.unchanged?'실제 유지 '+x.unchanged+'건 · 오경보율 '+model(x.left)+' '+fmt(x.leftFalsePct)+'% / '+model(x.right)+' '+fmt(x.rightFalsePct)+'%':'실제 유지 발표 없음 · 오경보율 미산출');
   const rows=[];
   for(const id of band.windowIds){
    const r=windows.get(id),items=[x.left,x.right].map(k=>r.models.find(m=>m.modelId===k));
    const include={conflict:items[0].direction!==items[1].direction,
     alarm:r.actual==='unchanged'&&items.some(m=>!m.correct),
     miss:r.actual!=='unchanged'&&items.some(m=>m.direction==='unchanged'),
     opposite:r.actual!=='unchanged'&&items.some(m=>!m.correct&&m.direction!=='unchanged'),all:true};
    if(include[filter.value])rows.push({r,items});
   }
   line(box,'p',rows.length?'선택 사례 '+rows.length+'건':'해당 기간 없음');
   let offset=0;
   const more=line(box,'button','다음 10건');more.type='button';
   function page(){
    more.remove();
    for(const {r,items} of rows.slice(offset,offset+10)){
     const entry=line(box,'div','');
     line(entry,'p',r.windowId+' · 목표일 '+r.target+' · '+r.nextPublishedAt+' 발표 '+direction[r.actual]+' · 마지막 기록 기준 '+fmt(r.commonLeadHours)+'시간');
     for(const m of items)line(entry,'p',model(m.modelId)+' · '+direction[m.direction]+' · 선행 '+fmt(m.recordedLeadHours)+'시간 · '+(m.correct?'적중':r.actual==='unchanged'?'오경보':m.direction==='unchanged'?'수정 미탐':'반대 방향'));
    }
    offset+=10;
    if(offset<rows.length)box.append(more);
   }
   more.onclick=page;page();
  }
  if(!review.pairedCount)line(out,'p','비교할 공통 발표가 없습니다.');
 }
 pair.onchange=filter.onchange=render;render();
}
