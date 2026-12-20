import {researchIndexLabel} from './phase2-research-display.mjs';
import {PREDICTION_TICKERS} from '../analysis/prediction-scope.mjs';
import {TICKERS} from '../analysis/research-dashboard.mjs';
import {validateModelReview,validateForwardReview} from '../analysis/model-review.mjs';
const $=id=>document.getElementById(id),pct=v=>Number.isFinite(v)?(100*v).toFixed(1)+'%':'—',num=v=>Number.isFinite(v)?v.toFixed(4):'—';
let review=null;
function row(id,values){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=String(v);tr.append(td);}$(id).append(tr);}
for(const k of PREDICTION_TICKERS){const o=document.createElement('option');o.value=k;o.textContent=researchIndexLabel(k);$('ticker').append(o);}
const labels={v1:'V1',v2:'V2',v3:'V3',v4:'V4',v5:'V5',restricted:'V3 제한',baseline:'단순 빈도',unconditional:'단순 빈도',volatility:'변동성 기준'};
function draw(){ $('metrics').replaceChildren();$('pairInfo').textContent='';if(!review)return;const p=review.comparisons[$('pair').value],s=p.series[$('ticker').value];
 if(!s){$('pairInfo').textContent='해당 모델의 지원 대상 아님';return;}
 $('pairInfo').textContent='공통 평가 '+s.n+'/'+s.total+'회 · 검증 실행 '+p.run+(s.n<50?' · 표본 부족':'');
 for(const k of p.models){const m=s.metrics[k];row('metrics',[labels[k],s.n,m.tp+' / '+m.fn,pct(m.recall),pct(m.precision),pct(m.falsePositiveRate),num(m.brier)]);}
}
$('pair').onchange=draw;$('ticker').onchange=draw;
async function read(file,max){const r=await fetch(file,{credentials:'omit',cache:'no-store',redirect:'error'});if(!r.ok)throw Error('미게시');const text=await r.text();if(text.length>max)throw Error('자료 크기 제한');return JSON.parse(text);}
(async()=>{try{review=validateModelReview(await read('./research/model-review.json',150000));$('source').textContent='고정 연구 기준일 '+review.asOf+' · 비교군별 동일 표본 · 사후 연구';$('pair').disabled=false;$('ticker').disabled=false;draw();}catch{$('source').textContent='과거 성능 자료 확인 불가';}})();
(async()=>{try{const d=validateForwardReview(await read('./research/forward-review.json',30000));$('forwardStatus').textContent='전체 관측 '+d.recordCount+'회 · 최신 기록 '+(d.latestSession??'—')+' · 실제 알림 비활성';for(const k of PREDICTION_TICKERS){const s=d.series[k];row('forwardRows',[researchIndexLabel(k),s.eligibleRecords,s.n+(s.pending?' (대조 대기)':''),s.n<50?'표본 부족':num(s.v2.brier),s.n<50?'표본 부족':num(s.v3.brier)]);}}catch{$('forwardStatus').textContent='새 시장자료 검증 집계 미게시 또는 확인 불가';}})();
