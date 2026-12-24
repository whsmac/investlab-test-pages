import {marketDateGroups} from '../analysis/phase2-statement-dates.mjs';
import {showStatementDates} from './phase2-statement-dates.mjs';
import {researchIndexLabel,researchModelLabel,researchObservationPeriod} from './phase2-research-display.mjs';
import {reviewShockReleases} from '../analysis/phase2-shock-releases.mjs';
import {mountHistoricalEventOverlay,drawHistoricalEventMarkers} from './historical-event-overlay.mjs';
import {mountExpandedCandidateHistoryOverlay} from './expanded-candidate-history-overlay.mjs';
import {institutionDistanceHistory,buildLongHistoryView,reviewLongHistoryForecasts,reviewLongHistoryInstitutions,reviewLongHistoryInstitutionRevisions,reviewLongHistoryInstitutionEvaluations,reviewLongHistoryCases} from '../analysis/phase2-long-history.mjs';
import {parseManualEventCsv} from '../analysis/phase2-manual-event-csv.mjs';
import {calendarRangeRows,mountEventRange} from './phase2-event-range-chart.mjs';
import {researchDateTicks} from './phase2-date-axis.mjs';
import {setCaseInput,updateLongResearchPriceContext,registerLongHistoricalEvents,notifyLongHistoricalEvents} from './phase2-long-price-context.mjs';
const $=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';
const labels={optimistic:'낙관',base:'기준',pessimistic:'비관'},colors={optimistic:'#61d7a8',base:'#e9b66e',pessimistic:'#f38b9e'};
const el=(tag,attrs={},value)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(value!==undefined)n.textContent=value;return n;};
const fmt=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확인';
let history=null,scenario=null,loadId=0,forecastPacket=null,forecastLoad=0;const eventConsumers=new Set(),historicalEvents=mountHistoricalEventOverlay($('longEventOverlay'),()=>{render();for(const notify of eventConsumers)notify();notifyLongHistoricalEvents();});
registerLongHistoricalEvents((ticker,rows,cutoff)=>historicalEvents.readContext(ticker,rows,cutoff),(event,group)=>historicalEvents.openPopup(event,group));
const expandedRoot=document.createElement('div');expandedRoot.id='longExpandedEventOverlay';$('longEventOverlay').after(expandedRoot);const expandedCandidates=mountExpandedCandidateHistoryOverlay(expandedRoot,()=>{render();for(const notify of eventConsumers)notify();});
// Same in-memory anchor consent and filters, but independent date scope for additional local charts.
export function readLongResearchEventContext(ticker,rows,cutoff){return historicalEvents.readContext(ticker,rows,cutoff);}
export function readExpandedWaveCandidateContext(ticker,rows,cutoff,visible){return expandedCandidates.externalReview(ticker,rows,cutoff,visible);}
export function openLongResearchEventPopup(e,group=[e]){historicalEvents.openPopup(e,group);}
export function subscribeLongResearchEvents(notify){eventConsumers.add(notify);return ()=>eventConsumers.delete(notify);}
const panel=document.createElement('details');panel.id='lhModelOverlay';
const add=(p,t,txt='')=>{const n=document.createElement(t);n.textContent=txt;p.append(n);return n;};
add(panel,'summary','과거 INVESTLAB 전망 겹쳐보기 · 로컬 자료');
add(panel,'p','기존 예측성과 JSON의 발행 선언 기록만 사용합니다. 당시 기준 종가와 입력 가용시각이 일치한 기록 중 선택한 버전의 제공된 점만 표시합니다. 실제 발행 진위는 미검증이며 모의예측은 제외합니다.');
const consentLabel=add(panel,'label',' 로컬 자료 이용조건 확인');const consent=add(consentLabel,'input');consent.type='checkbox';consent.id='lhModelConsent';consentLabel.prepend(consent);
const fileLabel=add(panel,'label','예측성과 JSON');const modelFile=add(fileLabel,'input');modelFile.id='lhModelFile';modelFile.type='file';modelFile.accept='.json,application/json';modelFile.disabled=true;
const selectLabel=add(panel,'label','표시할 예측 버전');const modelSelect=add(selectLabel,'select');modelSelect.id='lhModelSelect';modelSelect.style.maxWidth='100%';modelSelect.disabled=true;
const mvl=add(panel,'label',' 그래프에 자체 전망 표시'),modelVisible=add(mvl,'input');modelVisible.type='checkbox';modelVisible.id='lhShowModel';modelVisible.checked=true;mvl.prepend(modelVisible);
const modelStatus=add(panel,'p');modelStatus.id='lhModelStatus';modelStatus.setAttribute('role','status');
const modelDetail=add(panel,'div');modelDetail.id='lhModelDetail';modelDetail.style.overflowWrap='anywhere';
$('lhChart').before(panel);
function clearModel(){forecastLoad++;forecastPacket=null;modelFile.value='';modelSelect.replaceChildren();modelSelect.disabled=true;modelFile.disabled=!consent.checked||!history;modelStatus.textContent='과거 전망 미연결';}
function modelCandidates(){return reviewLongHistoryForecasts(forecastPacket,{ticker:history.ticker,baseDate:$('lsDate').value,rows:history.rows,pastYears:Number($('lhPast').value),asOf:new Date().toISOString(),consent:consent.checked}).candidates;}
function refreshModels(){const prior=modelSelect.value;modelSelect.replaceChildren();const empty=add(modelSelect,'option','선택 안 함');empty.value='';modelSelect.disabled=true;if(!forecastPacket||!history||!consent.checked)return;try{const rows=modelCandidates();for(const r of rows){const o=add(modelSelect,'option',r.seriesId+' v'+r.version+' · '+researchModelLabel(r.modelId)+' · '+r.targetDate);o.value=r.id;}if(rows.some(r=>r.id===prior))modelSelect.value=prior;modelSelect.disabled=rows.length===0;modelStatus.textContent='조회 가능 '+rows.length+'개 버전 · 발행 선언 자료 · 실제 발행 미검증';}catch(e){modelStatus.textContent='연결 보류: '+e.message;}}
consent.onchange=()=>{clearModel();render();};modelSelect.onchange=render;modelVisible.onchange=render;
modelFile.onchange=async()=>{const f=modelFile.files[0],id=++forecastLoad;forecastPacket=null;refreshModels();render();if(!f||!consent.checked||!history)return;try{if(f.size>4000000)throw Error('파일 크기 초과');const raw=JSON.parse(await f.text());if(id!==forecastLoad||!consent.checked||!history)return;forecastPacket=raw;refreshModels();render();}catch(e){if(id===forecastLoad)modelStatus.textContent='연결 보류: '+e.message;}};
let institutionPacket=null,institutionLoad=0;
const institutionPanel=document.createElement('details');institutionPanel.id='lhInstitutionOverlay';
add(institutionPanel,'summary','과거 기관 전망 목표값 겹쳐보기 · 로컬 자료');
add(institutionPanel,'p','같은 기관·시나리오·정확한 목표일의 최초 및 마지막 제공 전망만 비교합니다. 월·연도 목표를 임의 날짜로 환산하거나 목표값을 전망 경로로 연결하지 않습니다.');
const icl=add(institutionPanel,'label',' 로컬 기관 자료 이용조건 확인'),ic=add(icl,'input');ic.type='checkbox';ic.id='lhInstitutionConsent';icl.prepend(ic);
const ifl=add(institutionPanel,'label','기관 전망 JSON'),ifile=add(ifl,'input');ifile.id='lhInstitutionFile';ifile.type='file';ifile.accept='.json,application/json';ifile.disabled=true;
const isl=add(institutionPanel,'label','기관·시나리오·목표일'),isel=add(isl,'select');isel.id='lhInstitutionSelect';isel.style.maxWidth='100%';isel.disabled=true;
const ivl=add(institutionPanel,'label',' 그래프에 기관 목표 표시'),institutionVisible=add(ivl,'input');institutionVisible.type='checkbox';institutionVisible.id='lhShowInstitution';institutionVisible.checked=true;ivl.prepend(institutionVisible);
const ist=add(institutionPanel,'p','과거 기관 전망 미연결');ist.id='lhInstitutionStatus';ist.setAttribute('role','status');
const detail=add(institutionPanel,'div');detail.id='lhInstitutionDetail';detail.style.overflowWrap='anywhere';
const revisionRoot=add(institutionPanel,'details');revisionRoot.id='lhInstitutionRevisionCompare';revisionRoot.hidden=true;
const evaluationRoot=add(institutionPanel,'details');evaluationRoot.id='lhInstitutionEvaluation';evaluationRoot.hidden=true;
let evaluationSelected='';
$('lhChart').before(institutionPanel);

const revisionColors=['#e9b66e','#9fe0b5','#cfadff','#f38b9e','#6dd2de','#ffe082','#ffb4a2','#c7d2fe'];
let revisionScope='',revisionSelected=new Set();
function showInstitutionRevisions(r){
 revisionRoot.hidden=false;
 add(revisionRoot,'summary','기관별 전망 변경 시점과 시장 관측 비교');
 const scope=JSON.stringify([r.ticker,r.target,r.scenario,r.series.map(g=>g.id)]);
 if(scope!==revisionScope){revisionScope=scope;revisionSelected=new Set(r.series.slice(0,3).map(g=>g.id));}
 add(revisionRoot,'p',researchIndexLabel(r.ticker)+' · 동일 목표일 '+r.target+' · '+r.scenario+' · 목표일 제공 종가 '+fmt(r.actualAtTarget)+' · '+r.series.length+'개 전망 그룹');
 add(revisionRoot,'p','파랑 실선은 제공 시장 관측, 각 기관 색 점은 UTC 발표일의 목표 지수값입니다. 점선은 발표점 순서만 연결하며 중간 전망·실제 가격 경로는 아닙니다. 동일 날짜 안의 종가·발표 선후관계 및 원문·발표 진위는 미검증입니다.');
 if(!r.series.length){add(revisionRoot,'p','조회기간 내 동일 목표일·시나리오 발표 자료 없음');return;}
 const choices=add(revisionRoot,'div');choices.className='revision-choices';
 const status=add(revisionRoot,'p');status.setAttribute('role','status');
 const surface=add(revisionRoot,'div');surface.id='lhInstitutionRevisionChart';
 const eventStatus=add(revisionRoot,'p');eventStatus.id='lhInstitutionRevisionEventStatus';eventStatus.setAttribute('role','status');
 const referenceRows=r.observedSegments.flat().map(p=>({date:p.date,close:p.value}));
 const revisionEvents=historicalEvents.readContext(r.ticker,referenceRows,r.end);
 const overview=add(revisionRoot,'div');overview.className='wave-scroll revision-overview';
 const wrap=add(revisionRoot,'div');wrap.className='wave-scroll';
 const inputMap=new Map();
 const colorsFor=()=>new Map(r.series.filter(g=>revisionSelected.has(g.id)).map((g,i)=>[g.id,revisionColors[i]]));
 for(const g of r.series){const label=add(choices,'label',' '+g.institution+' · '+g.groupId);const input=add(label,'input');label.prepend(input);input.type='checkbox';input.checked=revisionSelected.has(g.id);input.dataset.lhRevisionGroup=g.id;inputMap.set(g.id,{input,label});input.onchange=()=>{if(input.checked&&revisionSelected.size<8)revisionSelected.add(g.id);else revisionSelected.delete(g.id);draw();};}
 function draw(){
  const selected=r.series.filter(g=>revisionSelected.has(g.id)),colors=colorsFor();
  for(const [id,{input,label}] of inputMap){input.checked=revisionSelected.has(id);input.disabled=!input.checked&&selected.length>=8;label.style.color=colors.get(id)??'';}
  status.textContent='표시 '+selected.length+' / '+r.series.length+' · 최대 8개 동시 선택 (순위 아님)';
  surface.replaceChildren();overview.replaceChildren();wrap.replaceChildren();
  const values=[...r.observedSegments.flat().map(p=>p.value),...selected.flatMap(g=>g.segments.flat().map(p=>p.value))];
  if(values.length){
   const w=360,h=245,l=67,right=16,t=18,b=42,first=Date.parse(r.start),last=Date.parse(r.end),x=date=>first===last?(l+w-right)/2:l+(Date.parse(date)-first)/(last-first)*(w-l-right);
   let min=Math.min(...values),max=Math.max(...values);if(min===max){const delta=Math.max(1,Math.abs(max)*.05);min-=delta;max+=delta;}const pad=(max-min)*.07;min=Math.max(0,min-pad);max+=pad;
   const y=v=>h-b-(v-min)/(max-min)*(h-t-b),svg=el('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':'동일 목표일 기관별 발표 목표값 및 시장 관측 시간 비교'});
   for(let i=0;i<=4;i++){const v=min+(max-min)*i/4,yy=y(v);svg.append(el('line',{x1:l,x2:w-right,y1:yy,y2:yy,stroke:'#34415e'}),el('text',{x:l-5,y:yy+3,'text-anchor':'end',fill:'#bac8df','font-size':10},fmt(v)));}
   const axis=[...new Set([r.start,r.end,...r.observedSegments.flat().map(p=>p.date),...selected.flatMap(g=>g.entries.filter(p=>p.visible).map(p=>p.date))])].sort().map(date=>({date}));
   for(const q of researchDateTicks(axis,w,l,right,{fontSize:10,position:p=>x(p.date),calendarCadence:true}))svg.append(el('text',{x:x(axis[q.i].date),y:h-17+(q.line??0)*12,'text-anchor':q.anchor,fill:'#bac8df','font-size':10},q.label));
   svg.append(el('line',{x1:x(r.target),x2:x(r.target),y1:t,y2:h-b,stroke:'#bac8df','stroke-dasharray':'3 3','data-lh-revision-target':r.target}));
   const path=seg=>seg.map((p,i)=>(i?'L':'M')+x(p.date)+' '+y(p.value)).join(' ');
   for(const seg of r.observedSegments){if(seg.length===1)svg.append(el('circle',{cx:x(seg[0].date),cy:y(seg[0].value),r:2.6,fill:'#80b6ff','data-lh-revision-market-point':seg[0].date}));else svg.append(el('path',{d:path(seg),fill:'none',stroke:'#80b6ff','stroke-width':1.6,'data-lh-revision-market-path':'true'}));}
   for(const g of selected)for(const seg of g.segments){const color=colors.get(g.id);if(seg.length>1)svg.append(el('path',{d:path(seg),fill:'none',stroke:color,'stroke-dasharray':'4 3','stroke-width':1.5,'data-lh-revision-guide':g.id}));for(const p of seg){const c=el('circle',{cx:x(p.date),cy:y(p.value),r:3.5,fill:color,stroke:'#182234','stroke-width':.8,'data-lh-revision-point':p.id,'data-lh-revision-published':p.publishedAt});c.append(el('title',{},g.institution+' · '+p.publishedAt+' · 목표 '+fmt(p.value)));svg.append(c);}}
   const layer=el('g',{'data-lh-revision-event-layer':''});svg.append(layer);
   drawHistoricalEventMarkers(layer,revisionEvents.markers??[],x,t,h-b,(e,group)=>historicalEvents.openPopup(e,group));
   surface.append(svg);
  }else surface.textContent='표시 가능한 관측·전망점 없음';
  eventStatus.textContent=revisionEvents.packetCount?'동일 지수 · 시장 관측점의 사건 후보 '+(revisionEvents.markers?.length??0)+'건 표시 · 전망 발표 또는 수정의 원인 미검증':'기존 사건 연구자료 미연결 · 위 사건 표시 조건을 공유합니다.';
  if(!selected.length)return;
  const brief=add(overview,'table'),briefHead=add(add(brief,'thead'),'tr'),briefBody=add(brief,'tbody');add(brief,'caption','기관별 최초·최종 전망과 동일 목표일 종가');
  for(const h of ['기관 / 그룹','최초 제공 전망','최종 제공 전망','목표일 종가'])add(briefHead,'th',h);
  for(const g of selected){const tr=add(briefBody,'tr');tr.dataset.lhRevisionOverview=g.id;const first=g.entries.find(p=>p.id===g.firstSuppliedId),last=g.entries.find(p=>p.id===g.latestSuppliedId);for(const v of [g.institution+' / '+g.groupId,first?fmt(first.value):'동시 발표 상충',last?fmt(last.value):'동시 발표 상충',fmt(r.actualAtTarget)])add(tr,'td',v);}
  const table=add(wrap,'table'),caption=add(table,'caption','제공 발표 기록 · 최초/최종·수정 및 목표일 관측 비교'),head=add(add(table,'thead'),'tr'),body=add(table,'tbody');
  for(const h of ['기관 / 그룹','발표 시각 (제공값)','구분','목표 지수','이전 대비 지수점','목표일 종가','오차 지수점','상태'])add(head,'th',h);
  for(const g of selected)for(const e of g.entries){const tr=add(body,'tr');tr.dataset.lhRevisionRecord=e.id;
   const role=e.role==='first-supplied'&&g.entries.length===1?'최초·최종 제공':({'first-supplied':'최초 제공','latest-supplied':'최종 제공',revision:'수정'})[e.role];
   for(const v of [g.institution+' / '+g.groupId,e.publishedAt,role,fmt(e.value),fmt(e.change),fmt(e.actualValue),fmt(e.error),e.ambiguous?'동일 발표시각 상충 · 그래프 제외':!e.visible?'표시기간 이전 · 원기록 유지':e.outcomeStatus==='local-comparison-only'?'로컬 비교':'목표일 종가 미확인'])add(tr,'td',v);
  }
 }
 draw();
}

function drawInstitutionDistances(root,rows){
 const box=add(root,'details');box.id='lhDistanceHistory';
 add(box,'summary','관측일별 최초·수정 목표와 종가 대조 · '+rows.length+'개 입력일');
 add(box,'p','조회한 과거 범위에서 목표기간 종료 전, 각 관측일보다 먼저 발표된 목표만 대조합니다. 목표와 종가의 차이는 중간 참고값입니다. 월별 전망을 추정하지 않습니다.');
 if(!rows.length){add(box,'p','발표 이후 비교할 입력일이 없습니다.');return;}
 const select=add(add(box,'label','대조할 입력일'),'select');select.id='lhDistanceDate';
 select.style.cssText='min-height:44px;max-width:100%;font-size:16px';
 for(const x of rows)select.append(new Option(x.date,x.date));
 select.selectedIndex=rows.length-1;
 const detail=add(box,'div');detail.id='lhDistanceDetail';detail.setAttribute('aria-live','polite');
 function draw(){
  detail.replaceChildren();const x=rows[select.selectedIndex];
  add(detail,'p',x.date+' · '+(x.status==='closed'?'휴장일 · 비교 보류':x.status==='missing'?'종가 결측 · 비교 보류':'입력 종가 '+fmt(x.close)));
  for(const [name,p] of [['최초 제공',x.first],['당시 마지막 수정',x.latest]]){
   if(!p){add(detail,'p','이 날짜 전의 수정 전망 없음');continue;}
   add(detail,'strong',name+' · '+p.id+' · '+p.publishedAt);
   add(detail,'p',p.ambiguous?'동일 발표시각 상충 · 비교 보류':'목표 '+fmt(p.target)+(p.gap===null?'':' · 목표에서 종가를 뺀 값 '+fmt(p.gap)+'점'));
  }
  if(x.reduction!==null)add(detail,'p','최초 대비 수정 목표와 종가의 절대 거리 '+(x.reduction===0?'동일':fmt(Math.abs(x.reduction))+'점 '+(x.reduction>0?'감소':'증가')));
 }
 select.onchange=draw;draw();
}
function showInstitutionEvaluations(r){
 evaluationRoot.hidden=false;add(evaluationRoot,'summary','기관 전망기간 중간 점검 / 최종 평가');
 add(evaluationRoot,'p','기간 기준 '+r.baseDate+' · 중간 '+r.candidates.filter(g=>g.evaluationStage==='interim').length+'개 · 종료 '+r.candidates.filter(g=>g.evaluationStage==='final').length+'개. 정확한 일 목표가 종료되고 같은 날짜 종가가 제공된 경우만 최종 오차를 계산합니다. 월·연 목표는 기간 구분만 하며 임의 날짜로 환산하지 않습니다.');
 const excluded=add(evaluationRoot,'details');excluded.id='lhInstitutionExcludedPublications';
 add(excluded,'summary','평가 제외 발표 '+r.excludedPublications.length+'건 (목표 종료일 당일·이후)');
 add(excluded,'p','기준일 이전에 발표된 기록 중 평가 범위의 목표 종료일 당일 또는 이후 발표는 최초·수정 전망 오차 비교에서 제외합니다. 기준일 이후 발표는 표시하지 않습니다. 비교 대상 발표 '+r.eligiblePublicationCount+'건.');
 for(const e of r.excludedPublications.slice(0,100)){const p=add(excluded,'p',e.institution+' · '+e.target+' ('+e.precision+') · '+e.scenario+' · '+e.publishedAt+' · '+(e.reason==='target-end-day'?'목표 종료일 당일':'목표 종료일 이후'));p.dataset.lhExcludedPublication=e.id;}
 if(r.excludedPublications.length>100)add(excluded,'p','최초 100건 표시');
 const label=add(evaluationRoot,'label','평가할 기관·목표·시나리오'),select=add(label,'select');select.id='lhInstitutionEvaluationSelect';add(select,'option','선택 안 함').value='';
 for(const g of r.candidates){add(select,'option',g.institution+' · '+g.target+' ('+g.precision+') · '+g.scenario+' · '+(g.evaluationStage==='interim'?'중간':'종료')).value=g.id;}
 select.value=r.candidates.some(g=>g.id===evaluationSelected)?evaluationSelected:'';select.disabled=!r.candidates.length;
 const output=add(evaluationRoot,'div');output.id='lhInstitutionEvaluationOutput';
 function draw(){output.replaceChildren();evaluationSelected=select.value;const g=r.candidates.find(x=>x.id===select.value);if(!g)return;
  add(output,'p',g.institution+' · '+g.target+' · '+(g.evaluationStage==='interim'?'중간 점검: 최종 오차 계산 금지':'최종 평가 구간: 정확 목표일 관측 확보 시만 비교')).dataset.lhEvaluationStage=g.evaluationStage;
  const dayLabels={unavailable:'예정표 미연결',outside:'예정표 범위 밖',scheduled:'예정 거래일',early:'조기 종료 예정일',weekend:'주말 휴장',closed:'거래소 휴장'};
  if(g.targetContext){
   const x=g.targetContext;
   const observation={absent:'날짜 없음',missing:'종가 결측',observed:'종가 입력됨'};
   add(output,'p','목표일 · '+dayLabels[x.schedule]+' · '+observation[x.state]).dataset.targetSchedule=x.schedule;
   if(x.state!=='observed'||x.closed)add(output,'p','조회 범위 내 이전 관측일 '+(x.previous||'없음')+' · 다음 관측일 '+(x.next||'없음')+' · 목표일 종가 대체 금지');
  }
  if(g.referenceContext)add(output,'p','중간 참조 후보일 · '+dayLabels[g.referenceContext.schedule]);
  drawInstitutionDistances(output,institutionDistanceHistory(g,r.checkpoints,r.baseDate));
  if(g.comparison){
   const x=g.comparison;
   const label=x.stage==='final'?'최종 절대오차':'중간 참조 종가와의 절대 거리';
   add(output,'p','최초 대비 마지막 제공 전망 · '+label+' '+(x.difference===0?'동일':fmt(Math.abs(x.difference))+'점 '+(x.difference>0?'감소':'증가'))).dataset.revisionDistance=x.stage;
  }
  const wrap=add(output,'div');wrap.className='wave-scroll';const table=add(wrap,'table'),head=add(add(table,'thead'),'tr'),body=add(table,'tbody');
  const states={'closed-date-conflict':'휴장일과 입력 종가 상충 · 평가 보류','closed-reference':'휴장일 입력 · 중간 참조 보류','closed-target':'목표일 휴장 · 평가 보류','ambiguous-publication':'발표시각 상충','final-target-precision-unresolved':'목표일 정밀도 미확정','final-local':'최종 로컬 비교','target-close-missing':'정확 목표일 종가 미확보','reference-missing':'참조 종가 미확보','reference-gap':'최근 제공 종가 결측','reference-stale':'참조 종가 7일 초과','reference-not-after-publication':'발표 이후 참조일 미확보','interim-reference-only':'중간 참조 (최종 오차 아님)'};
  for(const h of ['발표 시각','구분','제공 목표 지수','목표 변경 지수점','중간 참조일·종가','목표까지 차이 (중간)','목표일 종가 (최종)','최종 오차','상태'])add(head,'th',h);
  for(const e of g.entries){const tr=add(body,'tr');tr.dataset.lhEvaluationRecord=e.id;const role=e.role==='first-supplied'&&g.entries.length===1?'최초·최종 제공':({'first-supplied':'최초 제공','latest-supplied':'최종 제공',revision:'수정'})[e.role];for(const value of [e.publishedAt,role,fmt(e.targetValue),fmt(e.change),e.referenceDate?e.referenceDate+' · '+fmt(e.referenceClose):'미확인',fmt(e.distanceToTargetPoints),fmt(e.actualValue),fmt(e.finalErrorPoints),states[e.status]??e.status])add(tr,'td',value);}
  add(output,'p','원문·가용시각·거래일 미검증. 중간 차이는 목표 지수－최근 제공 종가이며 전망 오차 또는 월별 전망 경로가 아닙니다. 최초 및 수정 기록은 공급 파일 내에서만 보존·조회합니다.');
 }
 select.onchange=draw;draw();
}
function clearInstitution(){institutionLoad++;institutionPacket=null;ifile.value='';isel.replaceChildren();isel.disabled=true;ifile.disabled=!ic.checked||!history;ist.textContent='과거 기관 전망 미연결';detail.replaceChildren();revisionRoot.replaceChildren();revisionRoot.hidden=true;evaluationRoot.replaceChildren();evaluationRoot.hidden=true;evaluationSelected='';revisionScope='';revisionSelected.clear();}
function institutionCandidates(){return reviewLongHistoryInstitutions(institutionPacket,{ticker:history.ticker,baseDate:$('lsDate').value,rows:history.rows,pastYears:Number($('lhPast').value),asOf:new Date().toISOString(),consent:ic.checked}).candidates;}
function refreshInstitutions(){const prior=isel.value;isel.replaceChildren();const empty=add(isel,'option','선택 안 함');empty.value='';isel.disabled=true;detail.replaceChildren();if(!institutionPacket||!history||!ic.checked)return;try{const rows=institutionCandidates();for(const r of rows){const o=add(isel,'option',r.institution+' · '+r.scenario+' · '+r.target);o.value=r.id;}if(rows.some(r=>r.id===prior))isel.value=prior;isel.disabled=!rows.length;ist.textContent='조회 가능 '+rows.length+'개 목표 그룹 · 제공 원문 및 실제 발표 미검증';}catch(e){ist.textContent='연결 보류: '+e.message;}}
ic.onchange=()=>{clearInstitution();render();};isel.onchange=render;institutionVisible.onchange=render;
ifile.onchange=async()=>{const f=ifile.files[0],id=++institutionLoad;institutionPacket=null;refreshInstitutions();render();if(!f||!ic.checked||!history)return;try{if(f.size>4000000)throw Error('파일 크기 초과');const raw=JSON.parse(await f.text());if(id!==institutionLoad||!ic.checked||!history)return;institutionPacket=raw;refreshInstitutions();render();}catch(e){if(id===institutionLoad)ist.textContent='연결 보류: '+e.message;}};
export function setLongHistoryScenario(value){scenario=value;render();}
function render(){
 const root=$('lhChart');root.replaceChildren();detail.replaceChildren();revisionRoot.replaceChildren();revisionRoot.hidden=true;evaluationRoot.replaceChildren();evaluationRoot.hidden=true;modelDetail.replaceChildren();$('lhDetail').textContent='';historicalEvents.review($('lsTicker').value,[],null);
 if(!history){expandedCandidates.review(null,null,null,null);$('lhStatus').textContent='로컬 지수 자료 미연결';return;}
 if(history.ticker!==$('lsTicker').value){expandedCandidates.review(null,null,null,null);$('lhStatus').textContent='지수 변경: 자료를 다시 선택하세요.';return;}
 try{
 const r=buildLongHistoryView({ticker:history.ticker,baseDate:$('lsDate').value,rows:history.rows,pastYears:Number($('lhPast').value),futureYears:Number($('lhFuture').value),scenario,showHistory:$('lhShowHistory').checked,showScenario:$('lhShowScenario').checked});
 const status={'not-entered':'시나리오 계산 전','base-observation-missing':'기준일 종가 없음','base-level-mismatch':'시나리오 기준 지수와 종가 불일치','outside-view':'목표일이 조회범위 밖','assumption-endpoints':'사용자 가정 목표값만 표시','assumptions-missing':'시나리오 수치 미입력'};
 $('lhStatus').textContent='출처: '+history.source+' · '+r.start+' ~ '+r.end+' · 관측 '+r.observedCount+'건 · '+(status[r.scenarioStatus]??'미확인')+' · 출처 및 거래일 독립 검증 전'+(r.historyFloorApplied?' · 2000년 이후로 조회범위 제한':'');
 const model=forecastPacket&&consent.checked&&modelSelect.value?modelCandidates().find(x=>x.id===modelSelect.value):null;
 if(model){add(modelDetail,'p',model.seriesId+' v'+model.version+' · 제공 전망점 '+model.points.length+'건 · 일치 관측 비교 '+model.pairedCount+'건');const wrap=add(modelDetail,'div');wrap.className='wave-scroll';const table=add(wrap,'table'),head=add(add(table,'thead'),'tr'),body=add(table,'tbody');for(const x of ['날짜','전망 지수','일치 관측','오차 지수점','기준 대비 오차 %p','비교 상태'])add(head,'th',x);const status={'target-day-not-completed':'기준일 당일 미평가','local-close-missing':'지수 자료 미확보','packet-close-missing':'예측성과 파일 종가 미확보','close-conflict':'두 자료 종가 불일치','availability-after-cutoff':'기준일 이후 가용','paired-local':'로컬 일치 비교'};for(const x of model.comparisons){const tr=add(body,'tr');for(const v of [x.date,fmt(x.predicted),fmt(x.observed),fmt(x.errorPoints),fmt(x.errorReturnPctPoints),status[x.status]])add(tr,'td',v);}add(modelDetail,'p','오차는 전망－관측, 수익률 오차는 최초 기준 종가 대비 차이입니다. 실제 발행·예측성과 독립 검증 아님.');}
 if(institutionPacket&&ic.checked)showInstitutionEvaluations(reviewLongHistoryInstitutionEvaluations(institutionPacket,{ticker:history.ticker,baseDate:r.baseDate,rows:history.rows,pastYears:r.pastYears,futureYears:r.futureYears,asOf:new Date().toISOString(),consent:ic.checked}));
 const institution=institutionPacket&&ic.checked&&isel.value?institutionCandidates().find(q=>q.id===isel.value):null;
 const ip=[institution?.first,institution?.latest].filter(Boolean);
 if(institution){add(detail,'p',institution.institution+' · '+institution.scenario+' · 목표일 '+institution.target+' · 제공 기록 '+institution.revisionCount+'건');for(const [role,q,ambiguous] of [['최초 제공',institution.first,institution.ambiguousFirst],['최종 제공',institution.latest,institution.ambiguousLatest]])add(detail,'p',role+' · '+(q?q.publishedAt+' · 목표 '+fmt(q.value)+' · '+(q.actualValue===null?'비교 가능한 종가 미확보':'관측 '+fmt(q.actualValue)+' · 오차 '+fmt(q.error)):ambiguous?'동일 발표시각 상충 · 표시 제외':'별도 수정 전망 없음'));add(detail,'p','원본·가용시각 독립 검증 전 · 기관별 성과 또는 전망 경로로 해석 금지');showInstitutionRevisions(reviewLongHistoryInstitutionRevisions(institutionPacket,{ticker:history.ticker,baseDate:r.baseDate,rows:history.rows,pastYears:r.pastYears,asOf:new Date().toISOString(),consent:ic.checked,target:institution.target,scenario:institution.scenario}));}
 const eventRows=history.rows.filter(p=>p.date>=r.start&&p.date<=r.baseDate);const events=historicalEvents.review(history.ticker,eventRows,r.baseDate);const expandedEvents=expandedCandidates.review(history.ticker,history.rows,r.baseDate,r.start);
 mountEventRange(root,calendarRangeRows(r.start,r.end),[],{},{coordinateLabel:'달력일 (좌표만, 거래일 아님)',description:'그래프 표시 기간만 변경합니다. 기준일·과거 연구기간·미래 시나리오·기관 및 모델 비교 조건은 그대로 유지합니다.',renderChart:(target,shown)=>{
 const from=shown[0].date,to=shown.at(-1).date,inWindow=p=>p.date>=from&&p.date<=to,segments=r.segments.map(seg=>seg.filter(inWindow)).filter(seg=>seg.length),endpoints=r.endpoints.filter(inWindow),modelPoints=(modelVisible.checked?model?.points??[]:[]).filter(inWindow),institutionPoints=(institutionVisible.checked?ip:[]).filter(inWindow),guides=r.scenarioGuides.filter(q=>inWindow(q.from)&&inWindow(q.to));target.replaceChildren();
 const points=[...segments.flat(),...endpoints,...modelPoints,...institutionPoints,...guides.map(q=>q.from)];if(!points.length){target.textContent='표시기간의 입력 관측·전망점 없음';return;}
 const w=360,h=245,l=66,right=16,t=18,b=42,first=Date.parse(from),last=Date.parse(to),x=d=>first===last?(l+w-right)/2:l+(Date.parse(d)-first)/(last-first)*(w-l-right);
 let min=Math.min(...points.map(p=>p.value)),max=Math.max(...points.map(p=>p.value));if(min===max){const delta=Math.max(1,max*.05);min-=delta;max+=delta;}const pad=(max-min)*.07;min=Math.max(0,min-pad);max+=pad;
 const y=v=>h-b-(v-min)/(max-min)*(h-t-b),g=el('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':'관측 지수 실선, 선택된 과거 자체 전망 점선, 기관 목표점, 미래 가정점과 시각적 안내선'});
 for(let i=0;i<=4;i++){const v=min+(max-min)*i/4,yy=y(v);g.append(el('line',{x1:l,x2:w-right,y1:yy,y2:yy,stroke:'#34415e'}),el('text',{x:l-6,y:yy+3,'text-anchor':'end',fill:'#bac8df','font-size':10},fmt(v)));}
 const axis=[...new Set([from,to,...points.map(p=>p.date),...(r.baseDate>=from&&r.baseDate<=to?[r.baseDate]:[])])].sort().map(date=>({date}));
 for(const q of researchDateTicks(axis,w,l,right,{fontSize:10,position:p=>x(p.date),calendarCadence:true}))g.append(el('text',{x:x(axis[q.i].date),y:h-17+(q.line??0)*12,'text-anchor':q.anchor,fill:'#bac8df','font-size':10,'data-lh-date-tick':q.label},q.label));
 if(r.baseDate>=from&&r.baseDate<=to)g.append(el('line',{x1:x(r.baseDate),x2:x(r.baseDate),y1:t,y2:h-b,stroke:'#bac8df','stroke-dasharray':'3 3','data-base-date':r.baseDate}));
 for(const seg of segments){if(seg.length===1)g.append(el('circle',{cx:x(seg[0].date),cy:y(seg[0].value),r:2.6,fill:'#80b6ff','data-observed-point':seg[0].date}));else g.append(el('path',{d:seg.map((p,i)=>(i?'L':'M')+x(p.date)+' '+y(p.value)).join(' '),fill:'none',stroke:'#80b6ff','stroke-width':1.7,'data-observed-path':'true'}));}
 for(const q of guides){const guide=el('line',{x1:x(q.from.date),y1:y(q.from.value),x2:x(q.to.date),y2:y(q.to.value),stroke:colors[q.scenario],'stroke-width':1.4,'stroke-dasharray':'3 5','data-scenario-guide':q.scenario,'data-guide-kind':'endpoint-only'});guide.append(el('title',{},labels[q.scenario]+' 기준일–목표일 시각적 안내선 · 중간 전망값 없음'));g.append(guide);}
 for(const p of endpoints){const c=el('circle',{cx:x(p.date),cy:y(p.value),r:4,fill:colors[p.scenario],stroke:'#161f32','stroke-width':1,'data-scenario-point':p.scenario});c.append(el('title',{},labels[p.scenario]+' '+p.date+' '+fmt(p.value)+' (가정)'));g.append(c);}
 if(model&&modelPoints.length){if(modelPoints.length>1)g.append(el('path',{d:modelPoints.map((p,i)=>(i?'L':'M')+x(p.date)+' '+y(p.value)).join(' '),fill:'none',stroke:'#cfadff','stroke-width':1.7,'stroke-dasharray':'5 4','data-model-path':'true'}));for(const p of modelPoints){const c=el('circle',{cx:x(p.date),cy:y(p.value),r:3,fill:'#cfadff','data-model-point':p.date});c.append(el('title',{},model.seriesId+' v'+model.version+' · '+p.date+' · '+fmt(p.value)+' · 발행 선언'));g.append(c);}}
 for(const p of institutionPoints){const first=p.role==='first-supplied',c=el('circle',{cx:x(p.date),cy:y(p.value),r:first?5:3,fill:first?'none':'#f0a55c',stroke:'#f0a55c','stroke-width':2,'data-institution-point':p.role});c.append(el('title',{},institution.institution+' · '+p.role+' · '+p.publishedAt+' · 목표 '+fmt(p.value)));g.append(c);}
 if($('lhShowHistory').checked){drawHistoricalEventMarkers(g,events.filter(inWindow),x,t,h-b,(e,group)=>historicalEvents.select(e,group));const expandedLayer=el('g',{'data-expanded-event-layer':''});drawHistoricalEventMarkers(expandedLayer,expandedEvents.filter(inWindow),x,t+24,h-b,(e,group)=>expandedCandidates.select(e,group));g.append(expandedLayer);}
 target.append(g);
 if($('lhShowHistory').checked){
  const groups=marketDateGroups({ticker:history.ticker,from,to,asOf:new Date().toISOString(),baseDate:r.baseDate,observed:segments.flat()});
  for(const events of groups)showStatementDates(target,g,events,{x,y,top:t,bottom:h-b,
   models:model?[{label:model.seriesId+' · v'+model.version,points:modelPoints}]:[]});
 }
 }});
 const legend=[r.first?'공급 관측범위 '+r.first+' ~ '+r.last:'공급 관측 없음',$('lhShowHistory').checked?'파랑 실선: 제공 관측값':'관측값 그래프 숨김'];
 if(r.endpoints.length)legend.push(r.endpoints.map(p=>labels[p.scenario]+' '+p.date+' '+fmt(p.value)).join(' / ')+' · 미래 점은 사용자 가정 · 점선은 기준일–목표일 시각적 안내선, 중간 전망값 없음');
 if(model)legend.push(modelVisible.checked?'보라 점선/점: '+model.seriesId+' v'+model.version+' 제공 전망점 연결(중간 일별 수치 없음) · 실제 발행 미검증':'자체 전망 그래프 숨김');
 if(institution)legend.push(institutionVisible.checked?'주황 빈 점/채운 점: '+institution.institution+' 최초/최종 제공 목표일 전망 · 실제 발행 미검증':'기관 전망 그래프 숨김');
 $('lhDetail').textContent=legend.join(' · ');
 }catch(e){expandedCandidates.review(null,null,null,null);$('lhStatus').textContent='표시 보류: '+e.message;}
}
function notifyPriceContext(){updateLongResearchPriceContext(history&&$('lhConsent').checked&&history.ticker===$('lsTicker').value?{...history,baseDate:$('lsDate').value}:null);}
function forget(){loadId++;history=null;notifyPriceContext();clearModel();clearInstitution();clearCaseStudy();$('lhFile').value='';render();}
$('lhFile').addEventListener('change',async()=>{const f=$('lhFile').files[0],id=++loadId;history=null;notifyPriceContext();clearModel();clearInstitution();clearCaseStudy();render();if(!f)return;
 try{if(!$('lhConsent').checked||f.size>4000000)throw Error('이용조건 확인 또는 파일 크기 오류');
 const ticker=$('lsTicker').value,source=$('lhSource').value,raw=await f.text();if(id!==loadId||!$('lhConsent').checked||ticker!==$('lsTicker').value)return;
 const p=parseManualEventCsv(raw,{ticker,source,consent:true});
 // Retain original gaps without inventing dates: parse source rows after validated format.
 const original=raw.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/).slice(1).map(l=>{const [date,value]=l.split(',').map(s=>s.trim());return {date,close:['','.'].includes(value)?null:Number(value)};});
 history={ticker,source:p.source,rows:original};notifyPriceContext();modelFile.disabled=!consent.checked;ifile.disabled=!ic.checked;clearCaseStudy();render();
 }catch(e){if(id===loadId)$('lhStatus').textContent='자료 등록 보류: '+e.message;}});
$('lhConsent').onchange=()=>{if(!$('lhConsent').checked)forget();};
$('lhSource').oninput=forget;$('lhClear').onclick=()=>{$('lhConsent').checked=false;$('lhSource').value='';forget();};
$('lsTicker').addEventListener('change',forget);
for(const id of ['lhFuture','lhShowHistory','lhShowScenario'])$(id).addEventListener('change',render);
$('lhPast').addEventListener('change',()=>{refreshModels();refreshInstitutions();render();});
$('lsDate').addEventListener('input',()=>{notifyPriceContext();clearModel();clearInstitution();clearCaseStudy();render();});$('lsDate').addEventListener('change',()=>{notifyPriceContext();clearModel();clearInstitution();clearCaseStudy();render();});

 // Historical case comparison uses the already validated local CSV; no second upload of prices.
const casePanel=document.createElement('details');casePanel.id='lhCaseReview';
add(casePanel,'summary','과거 금융충격 당시 위험지표 경로 비교');
add(casePanel,'p','위 지수 CSV를 재사용합니다. 시장 주요 이벤트 연구와 같은 사례 비교 JSON을 선택하세요. 지수와 비교 기준일이 일치해야 하며, 실제 위기 확률이나 전망 조정이 아닙니다.');
const caseLabel=add(casePanel,'label',' 사례 연구자료 이용조건 확인');const caseConsent=add(caseLabel,'input');caseConsent.type='checkbox';caseConsent.id='lhCaseConsent';caseLabel.prepend(caseConsent);
const caseFileLabel=add(casePanel,'label','사례 비교 JSON');const caseFile=add(caseFileLabel,'input');caseFile.type='file';caseFile.id='lhCaseFile';caseFile.accept='.json,application/json';
const caseClear=add(casePanel,'button','자료 지우기');caseClear.type='button';
const caseStatus=add(casePanel,'p');caseStatus.id='lhCaseStatus';caseStatus.setAttribute('role','status');
const caseOutput=add(casePanel,'div');caseOutput.id='lhCaseOutput';caseOutput.style.overflowWrap='anywhere';
$('lhChart').before(casePanel);
let caseGeneration=0;
function clearCaseStudy(){setCaseInput(null);caseGeneration++;caseFile.value='';caseOutput.replaceChildren();caseFile.disabled=!history||!caseConsent.checked;caseStatus.textContent=history?'사례 연구자료 미연결':'먼저 위 지수 CSV를 등록하세요.';}
caseConsent.onchange=clearCaseStudy;caseClear.onclick=clearCaseStudy;
caseFile.onchange=async()=>{setCaseInput(null);const f=caseFile.files[0],token=++caseGeneration,ctx=history,baseDate=$('lsDate').value;caseOutput.replaceChildren();caseStatus.textContent='자료 검토 중';
 if(!f||!ctx||!caseConsent.checked){clearCaseStudy();return;}
 try{if(f.size>4000000)throw Error();const raw=await f.text();if(token!==caseGeneration||!caseConsent.checked||history!==ctx)return;
 const packet=globalThis.INVESTLAB_RESEARCH.strictParse(raw);
 const r=reviewLongHistoryCases(packet,{ticker:ctx.ticker,baseDate,rows:ctx.rows,consent:true,asOf:new Date().toISOString()});
 const q=r.summary;caseStatus.textContent='로컬 선택 사례 연구 · '+r.baseDate+' · 실제 출처·거래일 미검증';
 add(caseOutput,'p','하락군 '+q.event+'건 / 대조군 '+q.control+'건 완전 비교 · 자료 부족 '+q.incomplete+'건 · 기간 중첩 '+q.overlapExcluded+'건 · 결과 미확인 '+q.unknownOutcome+'건 (항목 중복 가능)');
 for(const c of r.cases){const line=add(caseOutput,'p',c.id+' · '+c.date+' · '+({event:'하락 기준 충족',control:'대조',unknown:'결과 미확인'})[c.outcome]+' · 방향 일치율 '+(c.agreementPct===null?'미확인':fmt(c.agreementPct)+'%')+' · 미확인 관측점 '+c.unknownChecks+'/'+c.expectedChecks+(c.overlap?' · 기간 중첩':'') );line.dataset.longCaseId=c.id;}
 const analogues=add(caseOutput,'details','');analogues.id='lhShockAnalogues';
 add(analogues,'summary','후보일 이전 지수 경로가 가까운 순서');
 add(analogues,'p','시작값을 100으로 맞춘 뒤 같은 순번의 종가 차이를 절댓값으로 평균합니다. 차이가 작을수록 먼저 표시하고 동률이면 과거 날짜를 우선합니다. 후보일과 이후 등락은 정렬에 사용하지 않습니다.');
 for(const group of r.analogues){
  const box=add(analogues,'section','');box.dataset.analogWindow=group.window;
  add(box,'h4',group.window+'개 관측 · 비교 '+group.candidates.length+'건 · 자료 부족 '+group.missing+'건 · 기준 구간 중첩 '+group.overlap+'건');
  if(!group.candidates.length)continue;
  const first=group.candidates[0];
  add(box,'p','비교 기준 '+first.currentStart+' ~ '+first.currentEnd);
  for(const [i,c] of group.candidates.entries())add(box,'p',(i+1)+'위 · '+c.id+' · '+c.start+' ~ '+c.end+' · 평균 차이 '+fmt(c.gap)+'점 · 방향 일치 '+c.sameSteps+'/'+c.totalSteps);
  const audit=add(box,'details','');audit.dataset.analogAudit=group.window;
  add(audit,'summary','후보일 이후 하락 여부 · 사후 검토');
  add(audit,'p','후보일 종가에서 이후 '+r.horizon+'개 관측 중 '+r.thresholdPct+'% 이상 하락한 사례를 셉니다. 기준 구간과 겹치는 사례는 제외하고, 과거 경로부터 후속 종료일까지 겹치면 먼저 표시한 유효 사례를 남깁니다.');
  add(audit,'p',group.included?'포함 '+group.included+'건 · 하락 기준 도달 '+group.reached+'건 · 선택 사례의 건수이며 하락 확률이 아닙니다.':'비교 가능한 후속 사례 없음');
  for(const x of group.audit){
   const desc=x.status==='missing'?'후속 자료 부족':x.status==='current-overlap'?'기준 구간과 중첩':x.status==='duplicate'?x.withId+' 구간과 중첩':
    x.end+'까지 최저 등락률 '+fmt(x.min)+'% · '+(x.hit?'첫 도달 '+x.first:'미도달');
   add(audit,'p',x.id+' · '+desc);
  }
 }
 const context=add(caseOutput,'details','');context.id='lhShockContext';
 add(context,'summary','사건 전 지수 경로와 구조 지표 변화 속도');
 add(context,'p','과거 / 비교 기준 순서입니다. 사건 당일과 이후 가격은 제외하며 날짜가 겹치는 비교는 생략합니다. 사건의 원인이나 재발 확률을 나타내지 않습니다.');
 for(const c of r.shockContext){
  const section=add(context,'article','');section.dataset.shockId=c.id;
  add(section,'h4',c.id+' · '+c.date+' 이전 / '+r.baseDate+' 이전');
  for(const p of c.prices){
   const prefix=p.window+'개 관측일 · ';
   add(section,'p',prefix+(p.gap===null?(p.status==='overlap'?'기간 중첩':'가격 비교 보류'):
    '수익률 '+fmt(p.pastReturn)+'% / '+fmt(p.currentReturn)+'% · 최대낙폭 '+fmt(p.pastDrawdown)+'% / '+fmt(p.currentDrawdown)+'% · 시작값 100 기준 평균 절대 차이 '+fmt(p.gap)));
  }
  const persistence=add(section,'details','');persistence.dataset.shockPersistence=c.id;
  const {rows:spans,peers,excluded,sharedWindow}=r.shockPersistence.find(x=>x.id===c.id);
  add(persistence,'summary','D-1 방향 지속기간 · 양쪽 조건 일치 '+spans.filter(x=>x.both).length+' / 비교 가능 '+spans.length+'개');
  add(persistence,'p','과거와 현재 모두 입력 조건에 맞는 지표를 먼저, 같은 조건에서는 현재 관측 간격이 긴 순으로 표시합니다. 변동성 분야는 제외합니다. 관측 사이의 연속 상태나 위험 순위는 확인하지 않습니다.');
  add(persistence,'p','자료 부족·기준 불일치 '+excluded.missing+'개 · 관측기간 중첩 '+excluded.overlap+'개 · 보합 조건 제외 '+excluded.flatRule+'개');
  const direction={increasing:'증가',decreasing:'감소',unchanged:'보합'};
  for(const x of spans){
   const describe=p=>p.start+' ~ '+p.end+' · '+direction[p.direction]+' '+p.days+'일 · 최근 변화 '+p.rate.toLocaleString('ko-KR',{maximumSignificantDigits:5})+' '+x.unit+'/일';
   add(persistence,'h5',x.domain+' · '+x.label+' · '+direction[x.direction]+' 조건');
   add(persistence,'p','과거 '+describe(x.past));add(persistence,'p','현재 '+describe(x.current));
  }
  add(persistence,'p','다른 분야의 두 지표가 각각의 조건에 맞은 관측 구간에서 겹친 일수입니다. 공통 날짜가 하루뿐이면 경과일은 0입니다. 과거와 현재 구간이 교차한 '+sharedWindow+'쌍은 제외합니다.');
  if(!peers.length)add(persistence,'p','대조 가능한 분야 간 지표 쌍 없음');
  for(const x of peers)add(persistence,'p',x.left+' / '+x.right+' · 과거 '+x.pastDays+'일 → 현재 '+x.currentDays+'일'+(x.shared?' · 출처 또는 근거 중복':' · 독립성 미확인'));
  if(!c.paired.length)add(section,'p','서로 겹치지 않는 동일 지표·출처·단위·기간의 비교 자료 부족');
  for(const x of c.paired){
   const speed=p=>p.speed.toLocaleString('ko-KR',{maximumSignificantDigits:5})+' ('+p.from+' ~ '+p.to+')';
   add(section,'p',x.label+' · '+x.period+' · '+x.unit+'/30일 · '+speed(x.past)+' / '+speed(x.current)+' · '+(x.sameDirection?'방향 일치':'방향 다름'));
  }
 }
 const timing=add(caseOutput,'details','');timing.id='lhShockTiming';
 add(timing,'summary','후보일 전후 첫 하락 시점 · 사후 비교');
 add(timing,'p','후보일 '+researchObservationPeriod(r.horizon)+' 전 종가를 기준으로 후보일 후 '+researchObservationPeriod(r.horizon)+'까지 '+r.thresholdPct+'% 이상 하락한 첫날을 찾습니다. 위 하락군 판정은 후보일 종가를 기준으로 합니다. 장중 순서와 실제 경보 선행 여부는 미확인입니다.');
 const reasons={'missing-anchor':'후보일 종가 없음','short-history':'이전 기간 부족','short-followup':'비교 기준일 전 후속 기간 부족',gap:'종가 누락 또는 관측 간격 초과'};
 for(const c of r.shockTiming){
  const x=c.timing;
  const description=x.status!=='complete'?reasons[x.status]:x.phase==='none'?'기간 내 미도달':
   x.firstDate+' · '+(x.offset===0?'후보일 당일':'후보일 '+Math.abs(x.offset)+'관측일 '+(x.offset<0?'전':'후'));
  const el=add(timing,'p',c.id+' · '+c.date+' · '+description+(c.overlap?' · 구간 중첩':''));
  el.dataset.shockTiming=c.id;
  if(x.status==='complete'){
   const e=x.exposure;
   const info=add(timing,'details','');info.dataset.shockExposure=c.id;
   add(info,'summary',c.id+' · 하락 기준 해당 '+e.observations+'회 · 최장 연속 '+e.longest+'회 · 재진입 '+e.reentries+'회'+(e.open?' · 마지막 관측도 해당':''));
   add(info,'p',x.from+' 종가 기준 · '+x.to+'까지 관측한 종가만 셉니다. 하락 기준을 벗어나도 기준 종가까지 회복한 것은 아닙니다.');
   for(const run of e.episodes)add(info,'p',run.start+' ~ '+run.last+' · 연속 '+run.observations+'회 · '+(run.exit?'기준 이탈 '+run.exit:'기간 내 이탈 미관측'));
  }
 }
 const releases=add(caseOutput,'details');releases.id='lhReleaseTiming';
 add(releases,'summary','지표별 방향과 발표·가용시각 대조');
 add(releases,'p','각 점검일의 UTC 자정 직전까지 확인 가능한 자료로 조건을 비교합니다. 최초 일치는 점검일 중 처음이며 실제 신호 발생일이나 장중 순서는 미확인입니다. 변동성 분야는 제외합니다.');
 const menu=add(releases,'select');menu.setAttribute('aria-label','검토할 금융충격 후보');menu.style.maxWidth='100%';
 for(const c of r.cases)menu.append(new Option(c.id+' · '+c.date,c.date));
 const output=add(releases,'div');output.setAttribute('role','status');
 function drawReleases(){
  if(!releases.open||!caseConsent.checked||token!==caseGeneration||!releases.isConnected)return;
  if(output.dataset.date===menu.value)return;
  output.replaceChildren();delete output.dataset.date;
  try{
   const groups=reviewShockReleases(packet,menu.value);
   const direction={increasing:'증가',decreasing:'감소',unchanged:'보합'};
   const changes={initial:'첫 비교 가능 기록',new:'새 관측일',revision:'최신값 수정','prior-revision':'직전값 수정',carried:'같은 자료 유지'};
   const phase={before:'후보일 전','same-day':'후보일 당일',after:'후보일 후'};
   const reasons={'unbound-source':'출처 미연결','no-eligible-vintage':'당시 가용한 자료 없음','latest-unusable':'최신 자료 충돌 또는 결측','stale-observation':'허용 기간 경과','missing-prior':'비교할 직전값 미확보'};
   if(!groups.length)add(output,'p','비교 가능한 지표 조건 없음');
   for(const g of groups){
    const card=add(output,'article');card.dataset.releaseSeries=g.id;
    add(card,'h4',g.label+' · '+direction[g.direction]+' 조건');
    add(card,'p','후보일 전 일치 점검일 '+(g.preEventMatches.join(', ')||'없음')+' · 전체 최초 일치 '+(g.firstMatch??'미관측')+' · 판단 보류 '+g.unknown+'/'+g.points.length+'건');
    const list=add(card,'details');add(list,'summary','점검일별 근거');
    for(const p of g.points){
     const row=add(list,'div');row.dataset.checkpoint=p.label;
     if(p.state==='unknown'){add(row,'p',p.label+' · 보류 · '+(reasons[p.reason]??'자료 부족'));continue;}
     add(row,'p',p.label+' · '+direction[p.direction]+' · '+(p.state==='match'?'일치':'불일치')+' · '+changes[p.update]);
     add(row,'p',p.priorDate+' → '+p.observationDate+' · 두 값 중 나중에 가용한 자료의 관측일 '+p.inputDate+' · 발표 '+p.publishedAt+' · 가용 '+p.availableAt+' ('+phase[p.availabilityPhase]+')');
    }
   }
   output.dataset.date=menu.value;
  }catch{output.replaceChildren();add(output,'p','시간 또는 지표 조건을 확인할 수 없어 비교를 보류합니다.');}
 }
 releases.ontoggle=drawReleases;menu.onchange=drawReleases;
 add(caseOutput,'p','D-90·60·30·14·7·1의 기술적 비교이며 실제 금융위기 발생확률, 인과 또는 전망 조정값이 아닙니다.');
 setCaseInput(packet);
 }catch{if(token===caseGeneration){caseOutput.replaceChildren();caseStatus.textContent='비교 보류: 지수·기준일·파일 형식·이용조건 확인';}}};
clearModel();clearInstitution();clearCaseStudy();
render();

