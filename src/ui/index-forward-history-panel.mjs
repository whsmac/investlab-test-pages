import {readFixedReview,reportReader} from './fixed-review-read.mjs';
import {researchObservationPeriod} from './phase2-research-display.mjs';
import {validateIndexForwardHistory,caseComparison,cumulativeHistory} from '../analysis/index-forward-history.mjs';
import {METHODS} from '../analysis/index-forward-summary.mjs';
import {mountEventRange} from './phase2-event-range-chart.mjs';
const $=id=>document.getElementById(id),names={historical:'단순 과거 통계',price:'가격형',technical:'기술형',joint:'지수 연계형',jointRestricted:'연계형 공통후보',jointMacro:'시장환경형'},colors=['#aebbd2','#80b6ff','#61d7a8','#e9b66e','#c5a2f5','#79d8ec'],statuses={NO_FORECAST:'자료 부족',PENDING:'평가 대기',TP:'하락 발견',FP:'오경보',FN:'하락 미발견',TN:'경보 없음'};
const fmt=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'—';
export async function initIndexForwardHistory(report=()=>{}){
 const ids=['historyDate','historyIndex','historyWindow','historyHorizon','historyThreshold','historyCohort'],controls=ids.map($),status=$('indexHistoryStatus');
 controls.forEach(c=>c.disabled=true);
 return reportReader(status,'예측 이력',async()=>{
 const d=validateIndexForwardHistory(await readFixedReview('./research/index-forward-history.json'));
 report('history',d);
 status.textContent='전체 '+d.totalRecords+'회 · 조회 가능 최근 '+d.records.length+'회 · 실제 경보 비활성';
 if(!d.records.length){$('historyCaseInfo').textContent='저장된 기록 없음';return;}
 for(const r of d.records.slice().reverse()){const o=document.createElement('option');o.value=r.session;o.textContent=r.session;$('historyDate').append(o);}
 const draw=()=>{const [date,k,w,hs,ts,cohort]=controls.map(c=>c.value),h=Number(hs),t=Number(ts),r=d.records.find(x=>x.session===date),c=caseComparison(r,k,w,h,t),s=r.series[k],actual=c.actual;
 $('historyCaseInfo').textContent='기준 종가 '+fmt(s.referenceClose,1)+'p · 기록 '+r.recordedAt.slice(0,16).replace('T',' ')+' UTC · '+(actual?'실제 평가 종료 '+s.outcomes[h].end:'아직 '+researchObservationPeriod(Number(h))+' 만기 평가 없음')+' · '+(r.macroAvailable?'시장환경 자료 확보':'시장환경 자료 미확보');
 const series=c.models.filter(m=>m.path).map(m=>({key:m.method,label:names[m.method],color:colors[METHODS.indexOf(m.method)],dashed:true}));if(actual)series.push({key:'actual',label:'실제 주가',color:'#ffffff'});
 const rows=Array.from({length:h+1},(_,i)=>({date:i?'D+'+i:'기준',...Object.fromEntries(c.models.filter(m=>m.path).map(m=>[m.method,i?m.path[i-1]:0])),...(actual?{actual:i?actual[i-1]:0}:{})}));
 mountEventRange($('historyPathChart'),rows,series,{title:'기록 당시 예상 경로 및 만기 실제 수익률 (%)',digits:1},{coordinateMode:'ordered',coordinateLabel:'경로 관측점',description:'기준 이후 순번만 잘라 봅니다. 기록 당시 전망과 만기 평가는 그대로 유지됩니다.'});
 $('historyCaseRows').replaceChildren();for(const m of c.models){const tr=document.createElement('tr');for(const v of [names[m.method],m.frequency===null?'—':fmt(m.frequency*100,1)+'%',fmt(m.mae),statuses[m.status]]){const td=document.createElement('td');td.textContent=v;tr.append(td);}$('historyCaseRows').append(tr);}
 const cum=cumulativeHistory(d.records,k,w,h,t,cohort==='macro'),methods=cohort==='macro'?METHODS:METHODS.slice(0,4);
 $('historyTrendInfo').textContent=cum.length?'공통 비중복 '+cum.length+'건 · 최근 120기록 범위에서 누적 평균 · 우수 모델 선정 보류':'평가 완료 공통 표본 없음 · 누적 그래프 표시 보류';
 for(const [id,suffix,title] of [['historyMaeChart','','누적 주가 경로 오차 (%p)'],['historyRiskChart','Risk','누적 하락 위험 오차 (Brier)']]){const el=$(id);if(!cum.length){el.replaceChildren();continue;}mountEventRange(el,cum,methods.map(m=>({key:m+suffix,label:names[m],color:colors[METHODS.indexOf(m)]})),{title,digits:suffix?3:2},{description:'표시 기간만 바뀝니다. 누적 평균은 표시 시작일 이전의 공통 표본도 포함합니다.'});}
 };controls.forEach(c=>{c.disabled=false;c.onchange=draw;});draw();
 },()=>{
  $('historyDate').replaceChildren();
  controls.forEach(x=>{x.disabled=true;x.onchange=null;});
  for(const id of ['historyCaseInfo','historyCaseRows','historyTrendInfo','historyPathChart','historyMaeChart','historyRiskChart'])$(id).replaceChildren();
 })();
}
