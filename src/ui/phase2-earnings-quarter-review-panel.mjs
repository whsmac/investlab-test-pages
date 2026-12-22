import {actualRevisionEffects,earningsRevisionGroups,reviewEarningsQuarter,EARNINGS_METRICS} from '../analysis/phase2-earnings-quarter-review.mjs';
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
 const panel=add(root,'details');panel.id='eqRevisionGroups';
 add(panel,'summary','실적 발표 전 전망 수정으로 오차가 줄었는지 확인');
 add(panel,'p','같은 기업·지표·출처의 분기 중 발표 전 전망이 두 버전 이상인 경우만 비교합니다. 최초 실적을 고정하며 이후 정정은 반영하지 않습니다. 실적에서 전망을 뺀 값이 양수면 전망이 낮았습니다.');
 for(const g of earningsRevisionGroups(v)){
  const item=add(panel,'section');item.dataset.revisionGroup=g.ticker;
  add(item,'h4',g.ticker+' · '+EARNINGS_METRICS[g.metric].label+' · '+(g.unit==='USD-million'?'백만 USD':'USD/주'));
  add(item,'p','전망 '+g.estimateSource+' · 실적 '+g.actualSource+' · 공통 '+g.pairs.length+'분기 · 수정 없음 '+g.unchangedVersion+' · 자료 미비 '+g.unavailable);
  if(!g.pairs.length){add(item,'p','비교할 수정 이력이 없습니다.');continue;}
  add(item,'p','평균 절대오차 '+fmt(g.firstMae)+' → '+fmt(g.lastMae)+' · 평균 감소량 '+fmt(g.meanReduction)+' · 수정 후 평균 부호 오차 '+fmt(g.bias));
  add(item,'p','오차 감소 '+g.improved+' · 증가 '+g.worse+' · 동일 '+g.tied);
  for(const x of g.pairs)add(item,'p',x.periodEnd+' · 실적과 전망 차이 '+fmt(x.firstError)+' → '+fmt(x.lastError));
 }
 const corrections=add(root,'details');corrections.id='eqActualEffects';
 add(corrections,'summary','실적 정정 전후에 전망과의 차이가 달라진 분기');
 add(corrections,'p','발표 전 마지막 전망을 고정해 최초 실적과 검토 시점 최신 실적을 대조합니다. 초과·일치·미달은 실적과 전망의 수치 비교입니다. 최초 오차 평가를 변경하거나 회계 신뢰도를 판정하지 않습니다.');
 const direction=x=>x>0?'초과':x<0?'미달':'일치';
 for(const g of actualRevisionEffects(v)){
  const box=add(corrections,'section');
  add(box,'h4',g.ticker+' · '+EARNINGS_METRICS[g.metric].label+' · '+(g.unit==='USD-million'?'백만 USD':'USD/주'));
  add(box,'p','전망 '+g.estimateSource+' · 실적 '+g.actualSource+' · 복수 실적 버전 '+g.pairs.length+'분기 · 단일 버전 '+g.unrevised+' · 자료 미비 '+g.unavailable);
  if(!g.pairs.length)continue;
  add(box,'p','비교 구분 변경 '+g.changed+'분기 · 평균 절대오차 '+fmt(g.firstMae)+' → '+fmt(g.latestMae));
  for(const x of g.pairs)add(box,'p',x.periodEnd+' · 전망 v'+x.estimateVersion+' 고정 · 실적 v1 → v'+x.actualVersion+' · '+direction(x.before)+' → '+direction(x.after)+' · 실적 차이 '+fmt(x.shift)+' · 절대오차 변화 '+fmt(x.absoluteChange));
 }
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
