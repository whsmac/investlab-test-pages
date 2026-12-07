import {PREDICTION_TICKERS} from '../analysis/prediction-scope.mjs';
import {TICKERS} from '../analysis/research-dashboard.mjs';
import {validateMacroSummary} from '../analysis/macro-research-summary.mjs';
const $=id=>document.getElementById(id),num=x=>Number.isFinite(x)?x.toFixed(4):'—',pct=x=>Number.isFinite(x)?(100*x).toFixed(1)+'%':'—';
let data=null;
function row(id,values){const tr=document.createElement('tr');for(const x of values){const td=document.createElement('td');td.textContent=String(x);tr.append(td);}$ (id).append(tr);}
for(const k of PREDICTION_TICKERS){const o=document.createElement('option');o.value=k;o.textContent=k;$('ticker').append(o);}
function regimes(){
 $('regimes').replaceChildren();if(!data)return;
 const s=data.series[$('ticker').value];
 for(const [k,name] of [['LOW','20 미만'],['MID','20~30 미만'],['HIGH','30 이상']]){
  const r=s.regimes[k],small=r.n<20;
  row('regimes',[name,r.n,small?'표본 부족':num(r.v3.brier),small?'표본 부족':num(r.v4.brier),small?'—':pct(r.v4.recall),small?'—':pct(r.v4.falsePositiveRate)]);
 }
}
$('ticker').onchange=regimes;
(async()=>{try{
 const r=await fetch('./research/macro-research-summary.json',{credentials:'omit',cache:'no-store',redirect:'error'});if(!r.ok)throw Error('연구 결과 미게시');
 const raw=await r.text();if(raw.length>150000)throw Error('자료 크기 제한');data=validateMacroSummary(JSON.parse(raw));
 $('source').textContent='고정 연구 기준 '+data.asOf+' · 검증 실행 '+data.evaluationRun+' · 일별 자동 갱신 대상 아님';
 for(const k of ['VIX','TNX']){const v=data.sourceCoverage[k];row('coverage',[k,v.count.toLocaleString('en-US'),v.first,v.last,v.missingEquitySessions]);}
 for(const k of PREDICTION_TICKERS){const s=data.series[k],p=s.paired;row('comparison',[k,s.eligible,num(p.v3.brier),num(p.restricted.brier),num(p.v4.brier),num(p.baseline.brier),pct(p.v4.falsePositiveRate)]);}
 $('ticker').disabled=false;regimes();
}catch(e){data=null;$('source').textContent='시장 환경 연구 자료 확인 불가: '+e.message;for(const id of ['coverage','comparison','regimes'])$(id).replaceChildren();$('ticker').disabled=true;}})();
