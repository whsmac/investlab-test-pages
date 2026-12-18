import {reviewEarningsQuarter,EARNINGS_METRICS} from '../analysis/phase2-earnings-quarter-review.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const e=document.createElement(t);e.textContent=s;p.append(e);return e;};
const area=add($('longScenario'),'details');area.id='lsEarningsReview';add(area,'summary','기업 실적 전망과 실제 분기실적 비교');
add(area,'p','개인자료를 제외한 이용권한 있는 로컬 연구 JSON을 직접 선택하세요. 동일 기업·회계분기·지표 정의·단위·출처의 최초 및 발표 전 가용 확인 최신 전망을 최초 실제 실적과 비교합니다. 실적 발표 이후 전망은 제외하고 이후 수정 실적은 별도로 표시합니다. 원자료 및 최초 가용시각은 독립 검증하지 않습니다.');
const label=add(area,'label',' 로컬 자료 이용조건 확인'),consent=add(label,'input');consent.type='checkbox';consent.id='eqConsent';label.prepend(consent);
const fl=add(area,'label','분기 전망·실적 연구 JSON (INVESTLAB_EARNINGS_QUARTER_LOCAL_V1)'),file=add(fl,'input');file.id='eqFile';file.type='file';file.accept='.json,application/json';file.disabled=true;
const clear=add(area,'button','자료 지우기');clear.type='button';clear.id='eqClear';const status=add(area,'p','자료 미연결');status.id='eqStatus';status.setAttribute('role','status');const root=add(area,'div');root.id='eqOutput';
let epoch=0;
function reset(){++epoch;file.value='';file.disabled=!consent.checked;root.replaceChildren();status.textContent='자료 미연결';}
consent.onchange=reset;clear.onclick=()=>{consent.checked=false;reset();};
const fmt=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:4}):'미확인',states={'eligible':'선언자료 확인','no-eligible-record':'가용 기록 없음','incomplete-revisions':'버전 누락 · 비교 보류','unverified-newer-revision':'후속 버전 가용 미확인 · 비교 보류'};
function draw(v){
 status.textContent=(v.classification==='synthetic'?'합성 검증자료':'사용자 제공 미검증 자료')+' · 기준 '+v.asOf+' · 계획 '+v.rows.length+'건 · 원자료/실제 전망 검증 미완료';
 const point=r=>r?'v'+r.revision+' · '+fmt(r.value)+' · 발표 '+r.publishedAt+' · 가용 '+r.availableAt+' · 근거 '+r.evidenceRef:'미확인';
 for(const r of v.rows){const item=add(root,'article');item.dataset.earningsRow=r.ticker+'-'+r.periodEnd+'-'+r.metric;
  add(item,'h4',r.ticker+' · '+r.fiscalQuarter+' ('+r.periodEnd+') · '+EARNINGS_METRICS[r.metric].label+' · '+(r.unit==='USD-million'?'백만 USD':'USD/주'));
  add(item,'p','전망 '+r.estimateSource+' · '+states[r.estimateStatus]+' / 실적 '+r.actualSource+' · '+states[r.actualStatus]);
  add(item,'p','최초 전망: '+point(r.firstEstimate));add(item,'p',(r.estimateCutoff?'발표 전 가용 확인 최신 전망: ':'공개시각 미확인 · 검토시점 최신 전망: ')+point(r.lastEstimate));add(item,'p','최초 실제 실적: '+point(r.firstActual));add(item,'p','기준시각까지 가용 확인 최신 실적: '+point(r.latestActual));
  add(item,'p','최초 실적 − 최초 전망: '+fmt(r.firstError)+' · 최초 실적 − 발표 전 가용 확인 최신 전망: '+fmt(r.lastError)+' · 실적 수정 차이: '+fmt(r.revisedActualDelta)+' · 최신 실적 − 발표 전 가용 확인 최신 전망: '+fmt(r.revisedActualError));
  add(item,'p','발표 후 또는 동시 전망 제외 '+r.postReleaseExcluded+'건 · 실제 실적 미확인 시 오차 미산출');
 }
 add(root,'p','비교 계획 이외 기록 '+v.excludedOutsidePlan+'건 제외. 정확한 회계 분기·정의의 직접 분기값만 비교하며 누계·조정 EPS·다른 단위는 자동 변환하지 않습니다. 산업구조나 AI 투자의 수익성 또는 실제 예측성과를 단정하지 않습니다.');
}
file.onchange=async()=>{const f=file.files[0],n=++epoch;root.replaceChildren();status.textContent='자료 검토 중';if(!consent.checked||!f){reset();return;}try{if(f.size>4*1024*1024)throw Error('자료 크기 오류');const text=await f.text();if(n!==epoch||!consent.checked)return;const packet=globalThis.INVESTLAB_RESEARCH.strictParse(text);draw(reviewEarningsQuarter(packet,{consent:true}));}catch(e){if(n===epoch){root.replaceChildren();status.textContent='연결 보류: '+e.message;}}};
