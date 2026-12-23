import {researchTradingPeriod,researchIndexLabel} from './phase2-research-display.mjs';
import {PREDICTION_TICKERS} from '../analysis/prediction-scope.mjs';
import {validateReturnResearch} from '../analysis/return-research-schema.mjs';
import {TICKERS,MODELS,validateResearchSummary,defaultResearchConditions,validateConditions,previewResearchConditions} from '../analysis/research-dashboard.mjs';
const $=id=>document.getElementById(id),pct=v=>Number.isFinite(v)?(v*100).toFixed(1)+'%':'—',score=v=>Number.isFinite(v)?v.toFixed(1)+'%':'—',num=v=>Number.isFinite(v)?v.toFixed(4):'—';
let data=null;const key='investlab_research_conditions_tab_v1';let conditions=defaultResearchConditions();
try{const s=sessionStorage.getItem(key);if(s)conditions=validateConditions(JSON.parse(s));}catch{}
const today=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
const cells=(root,values)=>{const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=String(v);tr.append(td);}root.append(tr);};
for(const k of PREDICTION_TICKERS){const opt=document.createElement('option');opt.value=k;opt.textContent=researchIndexLabel(k);$('metricTicker').append(opt);}
const issueNames={INDEPENDENT_VALIDATION_REQUIRED:'독립 미래 검증 필요',CURRENT_SAMPLE_INSUFFICIENT:'현재 표본 부족',TOO_FEW_TEST_OBSERVATIONS:'평가 횟수 부족',TOO_FEW_CRASH_EVENTS:'급락 사례 부족',LOW_TEST_COVERAGE:'평가 범위 부족',LOW_PRECISION:'정밀도 부족',LOW_RECALL:'발견율 부족',HIGH_FALSE_POSITIVE_RATE:'오경보율 높음',INSUFFICIENT_BASELINE_IMPROVEMENT:'기준모델 대비 개선 부족'};
function metrics(){
 $('metrics').replaceChildren();$('issues').textContent='';if(!data)return;
 const s=data.series[$('metricTicker').value];for(const [label,m] of [['V2',s.v2Metrics],['V3',s.v3Metrics]])cells($('metrics'),[label,m.n,pct(m.recall),pct(m.precision),pct(m.falsePositiveRate),num(m.brier)]);
 cells($('metrics'),['변동성 기준',s.v3Metrics.n,'—','—','—',num(s.v3Metrics.baselineBrier)]);
 $('issues').textContent='검토 조건: '+(s.issues.map(x=>issueNames[x]||x).join(' · ')||'추가 독립 검증 필요');
}
function returns(){
 $('returnRows').replaceChildren();$('returnMetrics').replaceChildren();$('returnMetricSource').textContent='';
 if(!data?.returnResearch){$('returnStatus').textContent='수익률 연구 자료 미게시';return;}
 try{
  const r=validateReturnResearch(data.returnResearch,data.observedThrough),h=$('returnHorizon').value;
  const age=(Date.parse(today())-Date.parse(r.observedThrough))/86400000;
  $('returnStatus').textContent='관측 '+r.observedThrough+' · 과거 사례 '+researchTradingPeriod(Number(h))+' 수익률 · 연구 전용'+(age<0||age>7?' · 자료 지연 또는 기준일 오류':'');
  $('returnMetricSource').textContent='검증 기준일 '+r.performanceAsOf+' · 같은 과거 평가 표본 · 2020년 이후';
  const signed=v=>Number.isFinite(v)?(v>0?'+':'')+v.toFixed(1)+'%':'—';
  for(const k of PREDICTION_TICKERS){
   const s=r.series[k],x=s.horizons?.[h],p=s.performance[h],a=p.similar,b=p.baseline;
   cells($('returnRows'),[researchIndexLabel(k),s.matches,x?signed(x.median):'표본 부족',x?signed(x.p10)+' ~ '+signed(x.p90):'—',score(x?.positiveFrequency),score(x?.upsideTouchFrequency),score(x?.downsideTouchFrequency)]);
   cells($('returnMetrics'),[researchIndexLabel(k),p.eligible,Number.isFinite(a.mae)?a.mae.toFixed(2)+' / '+b.mae.toFixed(2):'—',pct(a.intervalCoverage),num(a.positiveBrier)+' / '+num(b.positiveBrier),num(a.upsideBrier)+' / '+num(b.upsideBrier)]);
  }
 }catch(e){$('returnStatus').textContent='수익률 연구 자료 검증 실패';$('returnRows').replaceChildren();$('returnMetrics').replaceChildren();}
}
$('returnHorizon').onchange=returns;
function controls(){
 $('conditions').replaceChildren();
 for(const k of PREDICTION_TICKERS){
  const item=document.createElement('div');item.className='condition';
  const l=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=conditions[k].selected;check.dataset.ticker=k;check.dataset.field='selected';l.append(check,document.createTextNode(researchIndexLabel(k)));
  const select=document.createElement('select');select.dataset.ticker=k;select.dataset.field='model';select.setAttribute('aria-label',k+' 모델');for(const m of MODELS){const o=document.createElement('option');o.value=m;o.textContent=m;select.append(o);}select.value=conditions[k].model;
  const threshold=document.createElement('input');threshold.type='number';threshold.min='5';threshold.max='95';threshold.step='1';threshold.value=conditions[k].threshold;threshold.dataset.ticker=k;threshold.dataset.field='threshold';threshold.setAttribute('aria-label',k+' 시험 임계값 %');
  item.append(l,select,threshold);$('conditions').append(item);
 }
}
function readConditions(){
 const next=defaultResearchConditions();
 for(const x of $('conditions').querySelectorAll('[data-ticker]')){const k=x.dataset.ticker,f=x.dataset.field;next[k][f]=f==='selected'?x.checked:f==='threshold'?Number(x.value):x.value;}
 return validateConditions(next);
}
function clearPreview(){$('previewRows').replaceChildren();$('conditionStatus').textContent='조건 변경 · 다시 시험하세요.';}
$('conditions').addEventListener('input',clearPreview);
$('metricTicker').onchange=metrics;
$('preview').onclick=()=>{if(!data)return;clearPreview();try{
 conditions=readConditions();try{sessionStorage.setItem(key,JSON.stringify(conditions));}catch{}
 const rows=previewResearchConditions(data,conditions,{today:today()}).filter(x=>x.selected&&PREDICTION_TICKERS.includes(x.ticker));
 for(const r of rows){const p=document.createElement('p');p.textContent=researchIndexLabel(r.ticker)+' · '+r.model+' · '+(r.status==='STALE'?'자료 지연 · 시험 보류':r.status==='INSUFFICIENT'?'표본 부족':score(r.value)+' / 기준 '+r.threshold+'% · '+(r.conditionMet?'시험 조건 충족':'시험 조건 미충족'))+' · 실제 알림 없음';$('previewRows').append(p);}
 $('conditionStatus').textContent=rows.length+'개 종목 시험 · 실제 알림 비활성';
}catch(e){$('conditionStatus').textContent=e.message;}};
$('reset').onclick=()=>{conditions=defaultResearchConditions();try{sessionStorage.removeItem(key);}catch{}controls();clearPreview();};
controls();
(async()=>{try{
 const r=await fetch('./research/research-summary.json',{cache:'no-store',credentials:'omit',redirect:'error'});if(!r.ok)throw Error('연구 결과 미게시');
 const raw=await r.text();if(raw.length>100000)throw Error('자료 크기 제한');data=validateResearchSummary(JSON.parse(raw));
 const stale=(Date.parse(today())-Date.parse(data.observedThrough))/86400000>7;
 $('source').textContent='관측 종가 '+data.observedThrough+' · 연구 기준일 '+data.asOf+' · '+(stale?'자료 지연 · ':'')+'Yahoo Finance 공개 종가 · 모델 '+data.modelCommit.slice(0,8)+' · 독립 검증 미완료'+(data.historicalMetricAsOf?' · 과거 성능 기준 '+data.historicalMetricAsOf:'');
 for(const k of PREDICTION_TICKERS){const s=data.series[k];cells($('scores'),[researchIndexLabel(k),score(s.v2),score(s.v3),s.matches,s.training,'연구 전용 · 알림 잠금']);}
 const progress=data.shadowProgress;
 if(progress&&progress.format==='INVESTLAB_SHADOW_PROGRESS_V1'&&progress.notificationsEnabled===false&&progress.latestSession===data.observedThrough&&Number.isSafeInteger(progress.recordCount)&&progress.recordCount>0&&TICKERS.every(k=>{const p=progress.byTicker?.[k];return p&&Number.isSafeInteger(p.recorded)&&Number.isSafeInteger(p.matured)&&p.matured>=0&&p.recorded>=p.matured&&p.recorded<=progress.recordCount;})){
  $('shadowStatus').textContent='관측 거래일 '+progress.recordCount+'회 · 최신 '+progress.latestSession+' · 실제 경보 비활성';
  for(const k of PREDICTION_TICKERS){const p=progress.byTicker[k];cells($('shadowRows'),[researchIndexLabel(k),p.recorded,p.matured]);}
 }else $('shadowStatus').textContent='신규 일별 관측 기록 미게시';
 metrics();returns();$('preview').disabled=false;
}catch(e){data=null;$('source').textContent='연구 결과 확인 불가: '+e.message;$('preview').disabled=true;$('shadowStatus').textContent='자료 확인 불가';$('returnStatus').textContent='자료 확인 불가';}})();
