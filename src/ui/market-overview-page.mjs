import {appendEventOpinionLink} from './phase2-event-opinion-link.mjs';
import {marketEventResearchLink,eventResearchNumber} from '../analysis/phase2-event-research-identity.mjs';
import {statementTracker} from './phase2-statement-dates.mjs';
import {publishOverviewEvents} from './overview-event-state.mjs';
import {mountInstitutionLocalContext} from './phase2-institution-local-context-panel.mjs';
import {showEventReferencePopup} from './phase2-event-reference-popup.mjs';
import {combineMarkerParts,markerParts} from '../analysis/phase2-display-range.mjs';
import {researchPeriodLabel} from '../analysis/phase2-common-contracts.mjs';
import {forecastEventContext,eventDisplayWindow} from '../analysis/phase2-forecast-events.mjs';
import {drawTrackerChart,updateTrackerHistoricalEvents} from './pilot-tracker-chart.mjs';
import {mountExpandedCandidateHistoryOverlay,renderExternalCandidateList} from './expanded-candidate-history-overlay.mjs';
import {indexObservation,INDEXES,MARKET_INDEX_NAMES,marketHistoryView,marketRiskReadiness} from '../analysis/market-overview.mjs';
import {validateInflectionHistory,loadInflectionHistory,MAX_INFLECTION_BYTES} from './market-inflection-history.mjs';
import {mountEventRange} from './phase2-event-range-chart.mjs';
const $=id=>document.getElementById(id);const institutionLocalContext=mountInstitutionLocalContext($('institutionLocalContext'));let generation=0,activeData=null,activeOrigin=null,eventPackets=[],eventEpoch=0,eventAsOf=null;
const expandedRefresh=new Map(),expanded=mountExpandedCandidateHistoryOverlay($('oeExpandedInput'),()=>{for(const refresh of expandedRefresh.values())refresh();},{idPrefix:'oe',externalOnly:true});
const risk=marketRiskReadiness();$('marketRiskState').textContent=risk.level;$('marketRiskReason').textContent=risk.reason;
const fmt=v=>v===null?'미확인':(v>0?'+':'')+v.toFixed(2)+'%';
function clear(message){
 $('overviewDataDates').textContent='미확인';
 // Price files carry no trusted server analysis timestamp.
 $('overviewAnalysisTime').textContent='미확인';
 institutionLocalContext.setContexts([]);activeData=null;activeOrigin=null;expandedRefresh.clear();$('observationStatus').textContent=message;for(const t of INDEXES){$('obs'+t).textContent='관측자료 미확인';$('peak'+t).textContent='';$('range'+t).textContent='';$('chart'+t).replaceChildren();$('oeList'+t).replaceChildren();$('oeExpandedList'+t).replaceChildren();$('oeExpandedList'+t).hidden=true;}}
const points=v=>v.toLocaleString('en-US',{maximumFractionDigits:1});
const eventNames={decline:'급락 후보',surge:'급등 후보',weekly_below:'주봉 하향 교차',weekly_above:'주봉 상향 교차'};
function refreshExpandedChart(t,surface,visible){
 const full=activeData?.series?.[t]?.rows,cutoff=visible.at(-1)?.date,list=$('oeExpandedList'+t);
 let serial=0;
 const refresh=async()=>{
  const token=++serial;updateTrackerHistoricalEvents(surface,[],()=>{});list.hidden=true;list.replaceChildren();
  if(!full||!cutoff||!visible.length)return;
  try{
   const r=await expanded.externalReview(t,full,cutoff,visible);
   if(token!==serial||expandedRefresh.get(t)!==refresh||full!==activeData?.series?.[t]?.rows||!surface.isConnected)return;
   const select=renderExternalCandidateList(list,r);updateTrackerHistoricalEvents(surface,r.markers,select);
  }catch(e){if(token===serial&&expandedRefresh.get(t)===refresh&&surface.isConnected){renderExternalCandidateList(list,{status:'error',total:0,events:[]});}}
 };
 expandedRefresh.set(t,refresh);refresh();
}
function renderEventChart(t,surface,rows,series,options){
 options={...options,onPlot:statementTracker(rows,{ticker:t})};
 const list=$('oeList'+t);list.replaceChildren();let events=[];
 // Keep the fixed summary intact; chart extrema follow the actual displayed range.
 const valid=rows.filter(r=>Number.isFinite(r.close)&&r.close>0);
 if(valid.length){
  let high=valid[0],low=valid[0];for(const row of valid){if(row.close>=high.close)high=row;if(row.close<=low.close)low=row;}
  options={...options,markers:[{date:high.date,label:'그래프 표시구간 최고 종가'},{date:low.date,label:'그래프 표시구간 최저 종가'}]};
 }else options={...options,markers:[]};
 if(eventPackets.length&&rows.length){
  const r=forecastEventContext(eventPackets,{observed:rows.map(x=>({date:x.date,value:x.close})),series:[]},{ticker:t,from:rows[0].date,to:rows.at(-1).date,asOf:eventAsOf,kind:$('oeKind').value});
  const window=eventDisplayWindow(r.events,$('oeStart').value);
  events=window.events;const title=document.createElement('summary');title.textContent='시장 이벤트 후보 '+window.total+'건 · 날짜 일치 기준';const d=document.createElement('details');d.append(title);list.append(d);
  if(!events.length){const p=document.createElement('p');p.textContent='선택범위 입력 사건 미확보 · 사건 없음이나 안전을 뜻하지 않음';d.append(p);}
  const nodes=new Map();
  for(const e of events){const a=document.createElement('details');a.dataset.oeEvent=e.id;a.dataset.eventReference=e.key;const s=document.createElement('summary');s.textContent=e.number+'. '+e.date+' · '+eventNames[e.kind];a.append(s);const p=document.createElement('p');p.textContent='사건 참조 '+e.key+' · 확인일 '+e.confirmationDate+' · 입력지수 '+(e.observed===null?'미확보 (그래프 가격점 없음)':points(e.observed))+' · 자료 기준 '+e.sourceAsOf+' · 원인/최초 가용성 미확인';a.append(p);const identity=document.createElement('p');identity.textContent='사건 연구번호 (로컬): '+eventResearchNumber({ticker:t,id:e.id,date:e.date});identity.style.overflowWrap='anywhere';a.append(identity);const l=document.createElement('a');l.textContent='11번 동일 사건 후보 조회';l.href=marketEventResearchLink(t,e);l.target='_blank';l.rel='noopener noreferrer';l.referrerPolicy='no-referrer';a.append(l);appendEventOpinionLink(a,t,e);d.append(a);nodes.set(e.key,a);}
  if(window.nextDate){const p=document.createElement('p');p.textContent=events.length+'건 표시 · 다음 사건 표시 시작일 '+window.nextDate;d.append(p);}
  const byDate=new Map();for(const e of events.filter(e=>e.observed!==null)){const group=byDate.get(e.date)??[];group.push(e);byDate.set(e.date,group);}
  const markers=[...byDate].map(([date,group])=>{return combineMarkerParts(date,markerParts(group,e=>e.number+'. '+eventNames[e.kind]));});
  drawTrackerChart(surface,rows,series,{...options,markers:[...options.markers,...markers],historicalMarkerTopOffset:24,selectMarkerDate:true,onMarkerSelect:m=>{const targets=(m.eventKeys??[]).map(key=>nodes.get(key)).filter(Boolean);if(targets.length){d.open=true;for(const a of targets)a.open=true;targets[0].querySelector('summary').focus({preventScroll:true});const keys=new Set(m.eventKeys??[]);showEventReferencePopup(t,events.filter(e=>keys.has(e.key)),eventPackets);}}});refreshExpandedChart(t,surface,rows);return;
 }
 drawTrackerChart(surface,rows,series,{...options,historicalMarkerTopOffset:24,selectMarkerDate:true,onMarkerSelect:()=>{}});refreshExpandedChart(t,surface,rows);
}
function publishEventInput(){publishOverviewEvents({eventStart:$('oeStart').value,packets:eventPackets,asOf:eventAsOf,kind:$('oeKind').value,show:$('oeShowMarkers').checked});}
function resetEventInput(){eventEpoch++;eventPackets=[];eventAsOf=null;$('oeStart').value='';$('oeFile').value='';$('oeFile').disabled=!$('oeConsent').checked;$('oeStatus').textContent='이벤트 자료 미연결 · 기존 연구자료만 사용';publishEventInput();renderCharts();}
$('oeConsent').onchange=resetEventInput;$('oeClear').onclick=()=>{$('oeConsent').checked=false;resetEventInput();};$('oeStart').onchange=$('oeKind').onchange=()=>{publishEventInput();renderCharts();};$('oeShowMarkers').onchange=()=>{for(const t of INDEXES)$('chart'+t).classList.toggle('oe-markers-hidden',!$('oeShowMarkers').checked);publishEventInput();};
$('oeFile').onchange=async()=>{const files=[...$('oeFile').files],token=++eventEpoch;eventPackets=[];eventAsOf=null;$('oeStart').value='';publishEventInput();renderCharts();try{if(!$('oeConsent').checked||!files.length||files.length>6||files.some(f=>f.size>2000000)||files.reduce((n,f)=>n+f.size,0)>6000000)throw Error('파일 개수·용량 및 이용조건 확인');const p=await Promise.all(files.map(async f=>JSON.parse(await f.text())));if(token!==eventEpoch||!$('oeConsent').checked)return;const asOf=new Date().toISOString();forecastEventContext(p,{observed:[],series:[]},{ticker:'NDX',from:'2000-01-01',to:'2000-01-01',asOf,kind:'none'});eventPackets=p;eventAsOf=asOf;$('oeStatus').textContent='이벤트 자료 '+p.length+'개 연결 · 독립 검증 전 · 자동 수집 없음';publishEventInput();renderCharts();}catch(e){if(token===eventEpoch)$('oeStatus').textContent='이벤트 등록 보류: '+e.message;}};

function render(data,origin){
 const missing=INDEXES.filter(t=>!indexObservation(data,t)).map(t=>MARKET_INDEX_NAMES[t]);
 if(missing.length===INDEXES.length){clear('표시할 지수 관측자료 없음'+readFailureTime());return;}
 const label=origin==='local'?'로컬 입력자료 (실제·가상 여부 미확인)':'게시 후보자료 (원자료 독립 검증 전)';clear(label+' · 자료 기준 '+data.asOf+' · 실시간 시세 아님 · 거래일 달력 및 원자료 권리 별도 확인 필요'+(missing.length?' · '+missing.join(', ')+' 자료 없음':''));activeData=data;activeOrigin=origin;
 const source=origin==='local'?'로컬 입력':'게시 후보';
 const dates=INDEXES.map(t=>MARKET_INDEX_NAMES[t]+' '+(indexObservation(data,t)?.date??'미확인'));
 $('overviewDataDates').textContent='('+source+') '+dates.join(' · ');
 renderCharts();
}
function renderCharts(){
 if(!activeData)return;
 const institutionContexts=[];
 const months=Number($('overviewPeriod').value),maPeriods=[...document.querySelectorAll('[data-overview-ma]:checked')].map(x=>Number(x.dataset.overviewMa));
 for(const t of INDEXES){
  const s=indexObservation(activeData,t),h=marketHistoryView(activeData,t,{months,maPeriods});if(!s||!h)continue;institutionContexts.push({ticker:t,date:s.date});
  const changeText=n=>{const v=s.changes[n];const label=n===1?'1관측일':researchPeriodLabel(n)+' ('+n+'관측일)';return label+' '+(v?fmt(v.pct)+' · '+v.from+' ~ '+v.to:'자료 부족');};
  $('obs'+t).textContent='관측 기준일 '+s.date+' · '+points(s.close)+' 지수 포인트 · '+[1,5,20].map(changeText).join(' / ');
  $('peak'+t).textContent='최근 1년 관측 최고 종가 '+points(h.peak.close)+' ('+h.peak.date+') · 대비 '+fmt(h.peak.pct)+' · '+h.peak.elapsedCalendarDays+'일 경과 (달력일) · 관측 '+h.peak.observedFrom+' ~ '+h.peak.through+(h.peak.partialStart?' · 시작 자료 부족':'');
  $('range'+t).textContent='조회 '+h.requestedFrom+' ~ '+h.through+' · 입력 관측 '+h.observedFrom+' ~ '+h.through+' · '+h.observedCount+'건'+(h.partialStart?' · 시작 자료 부족':'')+' · 최고 '+points(h.high.close)+' ('+h.high.date+') · 최저 '+points(h.low.close)+' ('+h.low.date+')';
  mountEventRange($('chart'+t),h.allRows,[{key:'close',label:MARKET_INDEX_NAMES[t]+' 종가 (지수 포인트)',changeUnit:'포인트'},...maPeriods.map(n=>({key:'ma'+n,label:n+' 관측일 이동평균',changeUnit:'포인트'}))],{title:MARKET_INDEX_NAMES[t]+(activeOrigin==='local'?' 로컬 입력 흐름 (실제·가상 미확인)':' 게시 후보 흐름 (독립 검증 전)'),researchDates:true,markers:[]},{initialStart:h.observedFrom,initialEnd:h.through,onEmpty:()=>{expandedRefresh.delete(t);$('oeExpandedList'+t).replaceChildren();$('oeExpandedList'+t).hidden=true;},renderChart:(surface,rows,series,options)=>renderEventChart(t,surface,rows,series,options),description:(activeOrigin==='local'?'로컬 입력 흐름 · 실제·가상 여부 미확인. ':'게시 후보 흐름 · 원자료 독립 검증 전. ')+'그래프 고점·저점은 현재 표시 범위 기준입니다. 위 요약은 기본 조회기간 기준을 유지합니다.'});
 }
 institutionLocalContext.setContexts(institutionContexts);
}
$('overviewPeriod').onchange=renderCharts;
for(const c of document.querySelectorAll('[data-overview-ma]'))c.onchange=renderCharts;
import {readFailureTime} from './fixed-review-read.mjs';
let priceRequest=null;
function releaseRequest(){
 if(!priceRequest)return;
 clearTimeout(priceRequest.timer);
 priceRequest.controller.abort();
 priceRequest=null;
 $('loadPrices').disabled=false;
}
$('loadPrices').onclick=async()=>{
 if(priceRequest)return;
 const token=++generation,controller=new AbortController();
 priceRequest={controller,timer:setTimeout(()=>controller.abort(),15000)};
 $('loadPrices').disabled=true;
 $('priceFile').value='';
 clear('자료 확인 중');
 try{
  const d=await loadInflectionHistory((path,options)=>fetch(path,{...options,signal:controller.signal}));
  if(token===generation)render(d,'published');
 }catch{
  if(token===generation)clear((controller.signal.aborted?'공개 지수 자료 응답 시간 초과':'공개 지수 자료 미게시 또는 검증 실패')+readFailureTime()+' · 다시 조회하거나 로컬 파일을 선택하세요.');
 }finally{
  if(token===generation)releaseRequest();
 }
};
$('priceFile').onchange=async()=>{const token=++generation;releaseRequest();clear('로컬 자료 확인 중');try{const f=$('priceFile').files[0];if(!f||f.size>MAX_INFLECTION_BYTES)throw Error('size');const d=validateInflectionHistory(JSON.parse(await f.text()));if(token===generation)render(d,'local');}catch{if(token===generation)clear('연구용 자료 형식 검증 실패');}};

import {mountMissingReports} from './important-missing-reports.mjs';
mountMissingReports(document.getElementById('marketRiskLevel'));
