import {MARKET_INDEX_NAMES} from '../analysis/market-overview.mjs';
import {researchModelDefinition} from '../analysis/phase2-model-definitions.mjs';
const displayModel=id=>{const d=researchModelDefinition(id);return d?d.label+' ('+d.id+')':id+' (명칭 확인 필요)';};
import {sampleComparisonInput} from '../analysis/local-comparison.mjs';
import {BUNDLE_FORMAT,MAX_BUNDLE_BYTES} from '../analysis/local-research-bundle.mjs';
const $=id=>document.getElementById(id),out=$('frOutput');
let worker=null,generation=0;
const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
function reset(message='자료 없음 · 성능 미확인'){generation++;worker?.terminate();worker=null;out.replaceChildren();$('frStatus').textContent=message;$('frRun').disabled=false;$('frSample').disabled=false;}
const num=v=>Number.isFinite(v)?v.toFixed(2):'미확인',pct=v=>Number.isFinite(v)?(100*v).toFixed(1)+'%':'미확인';
function render(r,sample){
 $('frStatus').textContent=(sample?'가상 예제 · 실제 성능 아님':'로컬 사후 연구 · 자료 및 시점 미검증')+' / '+(MARKET_INDEX_NAMES[r.ticker]??r.ticker)+' ('+r.ticker+') / '+r.startDate+' ~ '+r.asOf+' / M2 '+r.regime;
 out.append(node('p','계획 '+r.planned+'회 · 공통 평가 '+r.paired+'회 · 평가 가능 비율 '+pct(r.coverage)+' · 급락 기준 충족 '+r.events+'회 · 단순 0% 경로 오차 '+num(r.flatPathMAE)+'%p'));
 out.append(node('p','비교 조건: '+r.window+'일 관측 / '+r.horizon+'일 결과 / -'+r.thresholdPct+'% 기준 / 가상 경보 기준 '+r.alertThresholdPct+'%'));
 if(r.paired<50)out.append(node('p','표본 부족: 탐색용 결과이며 모델 선정 또는 경보에 사용할 수 없습니다.'));
 const t=document.createElement('table');
 function tr(values,tag){const row=document.createElement('tr');for(const value of values)row.append(node(tag,String(value)));t.append(row);}
 tr(['모델','공통 표본','경로 오차 %p','종료 오차 %p','방향 적중','포착/미탐','오경보 수','오경보율','Brier'],'th');
 for(const m of r.metrics)tr([displayModel(m.id),m.n,num(m.pathMAE),num(m.terminalMAE),pct(m.directionAccuracy),m.tp+' / '+m.fn,m.fp,pct(m.falsePositiveRate),num(m.brier)],'td');
 out.append(t);
 const labels={PAIRED:'공통 평가 완료',MISSING_ANCHOR:'기준일 종가 누락',MISSING_QUERY_SESSIONS:'비교 구간 결측',PENDING_CALENDAR_TAIL:'결과 기간 미완료',MISSING_OUTCOME_SESSIONS:'결과 구간 결측',MISSING_QUERY:'비교 자료 부족',MISSING_QUERY_TECHNICAL:'기술 지표 부족',MISSING_QUERY_ENVIRONMENT:'거시환경 부족',MISSING_QUERY_WAVE:'파동 자료 부족',INSUFFICIENT_NONOVERLAP_CAPACITY:'비중복 표본 부족',UNPAIRED_INSUFFICIENT_MATCHES:'4개 모델 공통 비교 불가'};
 out.append(node('p','평가 상태: '+(Object.entries(r.reasons).map(([k,v])=>(labels[k]??k)+' '+v+'회').join(' · ')||'평가일 없음')));
}
function run(bundle,sample){reset('로컬 계산 중 · 취소 가능');const token=generation;try{worker=new Worker(new URL('./local-factorial-review-worker.mjs',import.meta.url),{type:'module'});$('frRun').disabled=true;$('frSample').disabled=true;worker.onmessage=e=>{if(token!==generation)return;worker.terminate();worker=null;$('frRun').disabled=false;$('frSample').disabled=false;if(e.data.ok)render(e.data.result,sample);else reset('자료 형식·정의·분석 조건 확인 필요');};worker.onerror=()=>{if(token===generation)reset('로컬 계산 실패');};worker.postMessage({bundle,profile:$('frProfile').value,sample});}catch{reset('로컬 계산 기능을 지원하지 않는 환경');}}
$('frFile').onchange=()=>reset('파일 선택 변경 · 평가 실행 필요');
$('frProfile').onchange=()=>reset('기간 변경 · 평가 실행 필요');
$('frConsent').onchange=()=>{if(!$('frConsent').checked){reset('개인 자료 사용 해제');$('frFile').value='';}};
$('frClear').onclick=()=>{reset();$('frFile').value='';$('frConsent').checked=false;};
$('frSample').onclick=()=>{ $('frFile').value='';$('frConsent').checked=false;run({format:BUNDLE_FORMAT,regime:'pre_break',...sampleComparisonInput()},true);};
$('frRun').onclick=async()=>{reset('파일 읽는 중');const token=generation;try{const f=$('frFile').files[0];if(!$('frConsent').checked||!f||f.size>MAX_BUNDLE_BYTES)throw Error();const b=JSON.parse(await f.text());if(token===generation&&$('frConsent').checked)run(b,false);}catch{if(token===generation)reset('이용권한 확인 및 통합 연구파일 필요');}};
