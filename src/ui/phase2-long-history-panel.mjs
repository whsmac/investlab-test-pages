import {mountHistoricalEventOverlay,drawHistoricalEventMarkers} from './historical-event-overlay.mjs';
import {buildLongHistoryView,reviewLongHistoryForecasts} from '../analysis/phase2-long-history.mjs';
import {parseManualEventCsv} from '../analysis/phase2-manual-event-csv.mjs';
const $=id=>document.getElementById(id),ns='http://www.w3.org/2000/svg';
const labels={optimistic:'낙관',base:'기준',pessimistic:'비관'},colors={optimistic:'#61d7a8',base:'#e9b66e',pessimistic:'#f38b9e'};
const el=(tag,attrs={},value)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(value!==undefined)n.textContent=value;return n;};
const fmt=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확인';
let history=null,scenario=null,loadId=0,forecastPacket=null,forecastLoad=0;const historicalEvents=mountHistoricalEventOverlay($('longEventOverlay'),render);
const panel=document.createElement('details');panel.id='lhModelOverlay';
const add=(p,t,txt='')=>{const n=document.createElement(t);n.textContent=txt;p.append(n);return n;};
add(panel,'summary','과거 INVESTLAB 전망 겹쳐보기 · 로컬 자료');
add(panel,'p','기존 예측성과 JSON의 발행 선언 기록만 사용합니다. 당시 기준 종가와 입력 가용시각이 일치한 기록 중 선택한 버전의 제공된 점만 표시합니다. 실제 발행 진위는 미검증이며 모의예측은 제외합니다.');
const consentLabel=add(panel,'label',' 로컬 자료 이용조건 확인');const consent=add(consentLabel,'input');consent.type='checkbox';consent.id='lhModelConsent';consentLabel.prepend(consent);
const fileLabel=add(panel,'label','예측성과 JSON');const modelFile=add(fileLabel,'input');modelFile.id='lhModelFile';modelFile.type='file';modelFile.accept='.json,application/json';modelFile.disabled=true;
const selectLabel=add(panel,'label','표시할 예측 버전');const modelSelect=add(selectLabel,'select');modelSelect.id='lhModelSelect';modelSelect.style.maxWidth='100%';modelSelect.disabled=true;
const modelStatus=add(panel,'p');modelStatus.id='lhModelStatus';modelStatus.setAttribute('role','status');
$('lhChart').before(panel);
function clearModel(){forecastLoad++;forecastPacket=null;modelFile.value='';modelSelect.replaceChildren();modelSelect.disabled=true;modelFile.disabled=!consent.checked||!history;modelStatus.textContent='과거 전망 미연결';}
function modelCandidates(){return reviewLongHistoryForecasts(forecastPacket,{ticker:history.ticker,baseDate:$('lsDate').value,rows:history.rows,pastYears:Number($('lhPast').value),asOf:new Date().toISOString(),consent:consent.checked}).candidates;}
function refreshModels(){const prior=modelSelect.value;modelSelect.replaceChildren();const empty=add(modelSelect,'option','선택 안 함');empty.value='';modelSelect.disabled=true;if(!forecastPacket||!history||!consent.checked)return;try{const rows=modelCandidates();for(const r of rows){const o=add(modelSelect,'option',r.seriesId+' v'+r.version+' · '+r.modelId+' · '+r.targetDate);o.value=r.id;}if(rows.some(r=>r.id===prior))modelSelect.value=prior;modelSelect.disabled=rows.length===0;modelStatus.textContent='조회 가능 '+rows.length+'개 버전 · 발행 선언 자료 · 실제 발행 미검증';}catch(e){modelStatus.textContent='연결 보류: '+e.message;}}
consent.onchange=()=>{clearModel();render();};modelSelect.onchange=render;
modelFile.onchange=async()=>{const f=modelFile.files[0],id=++forecastLoad;forecastPacket=null;refreshModels();render();if(!f||!consent.checked||!history)return;try{if(f.size>4000000)throw Error('파일 크기 초과');const raw=JSON.parse(await f.text());if(id!==forecastLoad||!consent.checked||!history)return;forecastPacket=raw;refreshModels();render();}catch(e){if(id===forecastLoad)modelStatus.textContent='연결 보류: '+e.message;}};
export function setLongHistoryScenario(value){scenario=value;render();}
function render(){
 const root=$('lhChart');root.replaceChildren();$('lhDetail').textContent='';historicalEvents.review($('lsTicker').value,[],null);
 if(!history){$('lhStatus').textContent='로컬 지수 자료 미연결';return;}
 if(history.ticker!==$('lsTicker').value){$('lhStatus').textContent='지수 변경: 자료를 다시 선택하세요.';return;}
 try{
 const r=buildLongHistoryView({ticker:history.ticker,baseDate:$('lsDate').value,rows:history.rows,pastYears:Number($('lhPast').value),futureYears:Number($('lhFuture').value),scenario,showHistory:$('lhShowHistory').checked,showScenario:$('lhShowScenario').checked});
 const status={'not-entered':'시나리오 계산 전','base-observation-missing':'기준일 종가 없음','base-level-mismatch':'시나리오 기준 지수와 종가 불일치','outside-view':'목표일이 조회범위 밖','assumption-endpoints':'사용자 가정 목표값만 표시','assumptions-missing':'시나리오 수치 미입력'};
 $('lhStatus').textContent='출처: '+history.source+' · '+r.start+' ~ '+r.end+' · 관측 '+r.observedCount+'건 · '+(status[r.scenarioStatus]??'미확인')+' · 출처 및 거래일 독립 검증 전'+(r.historyFloorApplied?' · 2000년 이후로 조회범위 제한':'');
 const model=forecastPacket&&consent.checked&&modelSelect.value?modelCandidates().find(x=>x.id===modelSelect.value):null;
 const points=[...r.segments.flat(),...r.endpoints,...(model?.points??[])];if(!points.length){root.textContent='표시할 자료 없음';return;}
 const w=360,h=245,l=66,right=16,t=18,b=42,first=Date.parse(r.start),last=Date.parse(r.end),x=d=>l+(Date.parse(d)-first)/(last-first)*(w-l-right);
 let min=Math.min(...points.map(p=>p.value)),max=Math.max(...points.map(p=>p.value));if(min===max){const delta=Math.max(1,max*.05);min-=delta;max+=delta;}const pad=(max-min)*.07;min=Math.max(0,min-pad);max+=pad;
 const y=v=>h-b-(v-min)/(max-min)*(h-t-b),g=el('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':'관측 지수 실선, 선택된 과거 전망 점선 및 미래 목표 가정점'});
 for(let i=0;i<=4;i++){const v=min+(max-min)*i/4,yy=y(v);g.append(el('line',{x1:l,x2:w-right,y1:yy,y2:yy,stroke:'#34415e'}),el('text',{x:l-6,y:yy+3,'text-anchor':'end',fill:'#bac8df','font-size':10},fmt(v)));}
 for(const [date,anchor] of [[r.start,'start'],[r.baseDate,'middle'],[r.end,'end']])g.append(el('text',{x:x(date),y:h-17,'text-anchor':anchor,fill:'#bac8df','font-size':10},date));
 g.append(el('line',{x1:x(r.baseDate),x2:x(r.baseDate),y1:t,y2:h-b,stroke:'#bac8df','stroke-dasharray':'3 3','data-base-date':r.baseDate}));
 for(const seg of r.segments){if(seg.length===1)g.append(el('circle',{cx:x(seg[0].date),cy:y(seg[0].value),r:2.6,fill:'#80b6ff','data-observed-point':seg[0].date}));else g.append(el('path',{d:seg.map((p,i)=>(i?'L':'M')+x(p.date)+' '+y(p.value)).join(' '),fill:'none',stroke:'#80b6ff','stroke-width':1.7,'data-observed-path':'true'}));}
 for(const p of r.endpoints){const c=el('circle',{cx:x(p.date),cy:y(p.value),r:4,fill:colors[p.scenario],stroke:'#161f32','stroke-width':1,'data-scenario-point':p.scenario});c.append(el('title',{},labels[p.scenario]+' '+p.date+' '+fmt(p.value)+' (가정)'));g.append(c);}
 if(model){if(model.points.length>1)g.append(el('path',{d:model.points.map((p,i)=>(i?'L':'M')+x(p.date)+' '+y(p.value)).join(' '),fill:'none',stroke:'#cfadff','stroke-width':1.7,'stroke-dasharray':'5 4','data-model-path':'true'}));for(const p of model.points){const c=el('circle',{cx:x(p.date),cy:y(p.value),r:3,fill:'#cfadff','data-model-point':p.date});c.append(el('title',{},model.seriesId+' v'+model.version+' · '+p.date+' · '+fmt(p.value)+' · 발행 선언'));g.append(c);}}
 const eventRows=history.rows.filter(p=>p.date>=r.start&&p.date<=r.baseDate);const events=historicalEvents.review(history.ticker,eventRows,r.baseDate);if($('lhShowHistory').checked)drawHistoricalEventMarkers(g,events,x,t,h-b,e=>historicalEvents.select(e));
 root.append(g);
 $('lhDetail').textContent=(r.first?'공급 관측범위 '+r.first+' ~ '+r.last+' · ':'')+'파랑 실선: 관측값 · '+r.endpoints.map(p=>labels[p.scenario]+' '+p.date+' '+fmt(p.value)).join(' / ')+(r.endpoints.length?' · 미래 점은 가정이며 중간 경로 없음':'')+(model?' · 보라 점선/점: '+model.seriesId+' v'+model.version+' 제공 전망점 연결(중간 일별 수치 없음) · 실제 발행 미검증':'');
 }catch(e){$('lhStatus').textContent='표시 보류: '+e.message;}
}
function forget(){loadId++;history=null;clearModel();$('lhFile').value='';render();}
$('lhFile').addEventListener('change',async()=>{const f=$('lhFile').files[0],id=++loadId;history=null;clearModel();render();if(!f)return;
 try{if(!$('lhConsent').checked||f.size>4000000)throw Error('이용조건 확인 또는 파일 크기 오류');
 const ticker=$('lsTicker').value,source=$('lhSource').value,raw=await f.text();if(id!==loadId||!$('lhConsent').checked||ticker!==$('lsTicker').value)return;
 const p=parseManualEventCsv(raw,{ticker,source,consent:true});
 // Retain original gaps without inventing dates: parse source rows after validated format.
 const original=raw.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/).slice(1).map(l=>{const [date,value]=l.split(',').map(s=>s.trim());return {date,close:['','.'].includes(value)?null:Number(value)};});
 history={ticker,source:p.source,rows:original};modelFile.disabled=!consent.checked;render();
 }catch(e){if(id===loadId)$('lhStatus').textContent='자료 등록 보류: '+e.message;}});
$('lhConsent').onchange=()=>{if(!$('lhConsent').checked)forget();};
$('lhSource').oninput=forget;$('lhClear').onclick=()=>{$('lhConsent').checked=false;$('lhSource').value='';forget();};
$('lsTicker').addEventListener('change',forget);
for(const id of ['lhFuture','lhShowHistory','lhShowScenario'])$(id).addEventListener('change',render);
$('lhPast').addEventListener('change',()=>{refreshModels();render();});
$('lsDate').addEventListener('input',()=>{clearModel();render();});$('lsDate').addEventListener('change',()=>{clearModel();render();});
clearModel();
render();
