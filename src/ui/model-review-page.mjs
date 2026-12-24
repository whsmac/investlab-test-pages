import {historicalEvidence} from '../analysis/market-overview.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
import {PREDICTION_TICKERS} from '../analysis/prediction-scope.mjs';
import {TICKERS} from '../analysis/research-dashboard.mjs';
import {historicalMetricChanges,validateModelReview,validateForwardReview} from '../analysis/model-review.mjs';
const $=id=>document.getElementById(id),pct=v=>Number.isFinite(v)?(100*v).toFixed(1)+'%':'—',num=v=>Number.isFinite(v)?v.toFixed(4):'—';
let review=null;
function row(id,values){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=String(v);tr.append(td);}$(id).append(tr);}
for(const k of PREDICTION_TICKERS){const o=document.createElement('option');o.value=k;o.textContent=researchIndexLabel(k);$('ticker').append(o);}
const labels={v1:'V1',v2:'V2',v3:'V3',v4:'V4',v5:'V5',restricted:'V3 제한',baseline:'단순 빈도',unconditional:'단순 빈도',volatility:'변동성 기준'};
const changes=document.createElement('section');
changes.id='historicalChanges';
$('pairInfo').after(changes);
function renderChanges(rows){
 if(!rows.length)return;
 const text=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;changes.append(el);};
 const first=rows[0];
 text('h3',researchIndexLabel($('ticker').value)+' · '+labels[first.after]+'의 과거 평가 차이');
 text('p','공통 평가 '+first.n+'회 중 급락 '+first.events+'회 · 평가 제외 '+first.excluded+'회');
 const signed=(x,d=0)=>x===null?'산출 불가':(x>0?'+':'')+x.toFixed(d);
 const rate=x=>x===null?'분모 없음':signed(x,2)+'%p';
 for(const row of rows){
  const brier=row.errorReduction;
  const label=brier>0?'감소':brier<0?'증가':'동일';
  text('h4',labels[row.control]+' 대비');
  text('p','확률 오차(Brier) '+label+(brier===0?'':' '+Math.abs(brier).toFixed(6))+' · 미탐 '+signed(row.missed)+'건 · 오경보 '+signed(row.falseAlarms)+'건');
  text('p','발견율 변화 '+rate(row.recallChange)+' · 오경보율 변화 '+rate(row.falsePositiveRateChange));
 }
 if(first.events===0)text('p','급락 사례가 없어 포착 성능을 판단할 수 없습니다.');
 else if(first.errorReduction>0&&first.missed>=0)text('p','확률 오차는 줄었지만 직전 비교 모델보다 급락을 더 많이 포착하지는 못했습니다.');
 text('p','건수와 비율은 선택한 모델에서 비교 대상을 뺀 값입니다. 비교군마다 표본이 다를 수 있습니다. 사후 비교로 인과관계나 실제 발행 성과를 입증할 수 없습니다.');
}
function draw(){ changes.replaceChildren();$('metrics').replaceChildren();$('pairInfo').textContent='';if(!review)return;const p=review.comparisons[$('pair').value],s=p.series[$('ticker').value];
 if(!s){$('pairInfo').textContent='해당 모델의 지원 대상 아님';return;}
 $('pairInfo').textContent='공통 평가 '+s.n+'/'+s.total+'회 · 검증 실행 '+p.run+(s.n<50?' · 표본 부족':'');
 renderChanges(historicalMetricChanges(review,$('pair').value,$('ticker').value));
 for(const k of p.models){const m=s.metrics[k];row('metrics',[labels[k],s.n,m.tp+' / '+m.fn,pct(m.recall),pct(m.precision),pct(m.falsePositiveRate),num(m.brier)]);}
}
$('pair').onchange=draw;$('ticker').onchange=draw;
async function read(file,max){const r=await fetch(file,{credentials:'omit',cache:'no-store',redirect:'error'});if(!r.ok)throw Error('미게시');const text=await r.text();if(text.length>max)throw Error('자료 크기 제한');return JSON.parse(text);}
// Share the existing model review. Missing macro coverage must not disable other comparisons.
async function showHistoricalEvidence(model){
 try{
  const h=historicalEvidence(await read('./research/macro-research-summary.json',150000),model);
  for(const s of h.series)row('historyRows',[researchIndexLabel(s.ticker),s.n,s.detected+' / '+s.events,s.missed,num(s.brier),num(s.baselineBrier)]);
  for(const [k,c] of Object.entries(h.coverage))row('coverageRows',[k,c.first+' ~ '+c.last,c.count,c.missingEquitySessions]);
  $('historicalStatus').textContent='고정 사후 연구 기준 '+h.asOf+' · 자료 실행 '+h.sourceRun;
 }catch{
  $('historyRows').replaceChildren();$('coverageRows').replaceChildren();
  $('historicalStatus').textContent='고정 연구 자료 확인 불가';
 }
}
(async()=>{
 try{
  review=validateModelReview(await read('./research/model-review.json',150000));
  $('source').textContent='고정 연구 기준일 '+review.asOf+' · 비교군별 동일 표본 · 사후 연구';
  $('pair').disabled=false;$('ticker').disabled=false;draw();
 }catch{
  $('source').textContent='과거 성능 자료 확인 불가';
  $('historicalStatus').textContent='고정 연구 자료 확인 불가';
  return;
 }
 await showHistoricalEvidence(review);
})();
(async()=>{try{const d=validateForwardReview(await read('./research/forward-review.json',30000));$('forwardStatus').textContent='전체 관측 '+d.recordCount+'회 · 최신 기록 '+(d.latestSession??'—')+' · 실제 알림 비활성';for(const k of PREDICTION_TICKERS){const s=d.series[k];row('forwardRows',[researchIndexLabel(k),s.eligibleRecords,s.n+(s.pending?' (대조 대기)':''),s.n<50?'표본 부족':num(s.v2.brier),s.n<50?'표본 부족':num(s.v3.brier)]);}}catch{$('forwardStatus').textContent='새 시장자료 검증 집계 미게시 또는 확인 불가';}})();
