import {setForecastScenario} from './phase2-forecast-references-panel.mjs';
import {setLongHistoryScenario} from './phase2-long-history-panel.mjs';
import {buildLongScenario,LONG_HORIZONS,SCENARIOS} from '../analysis/phase2-long-scenarios.mjs';
const $=id=>document.getElementById(id);
const labels={optimistic:'낙관',base:'기준',pessimistic:'비관'};
const fmt=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:d}):'미입력';
const number=id=>{const el=$(id),s=el.value.trim();if(el.validity.badInput||s!==''&&!el.validity.valid)throw Error('입력 범위를 확인하세요.');return s===''?null:Number(s);};
const fields=['lsTicker','lsDate','lsHorizon','lsLevel','lsTotal','lsCash','lsTarget',...SCENARIOS.flatMap(s=>['ls-'+s+'-index','ls-'+s+'-asset'])];
function clearResults(){setForecastScenario(null);setLongHistoryScenario(null);$('lsOutput').replaceChildren();$('lsOutput').hidden=true;$('lsStatus').textContent='가정 입력 전에는 전망 수치를 표시하지 않습니다.';}
function render(){clearResults();try{
 const total=number('lsTotal'),cash=number('lsCash'),target=number('lsTarget');
 const portfolio=[total,cash,target].every(v=>v===null)?null:[total,cash,target].every(v=>v!==null)?{total,cash,targetCashPct:target}:(()=>{throw Error('자산총액·현재 현금·변경 현금비율을 모두 입력하세요.');})();
 const r=buildLongScenario({ticker:$('lsTicker').value,baseDate:$('lsDate').value,months:Number($('lsHorizon').value),indexLevel:number('lsLevel'),assumptions:SCENARIOS.map(s=>({scenario:s,indexReturnPct:number('ls-'+s+'-index'),assetReturnPct:number('ls-'+s+'-asset')})),portfolio});
 const root=$('lsOutput');const add=(parent,tag,txt)=>{const el=document.createElement(tag);el.textContent=txt;parent.append(el);return el;};
 add(root,'p',r.baseDate+' 기준 → '+r.targetDate+' (달력 기준 목표일, 거래일 미확인) · '+(r.ticker==='NDX'?'나스닥100':'S&P500'));
 const table=add(root,'table','');const head=add(table,'thead',''),hr=add(head,'tr','');for(const h of ['시나리오','지수 등락 가정 %','목표지수 가정','위험자산 등락 가정 %','현재 구성 평가액','변경 구성 평가액','손익 차이'])add(hr,'th',h);
 const body=add(table,'tbody','');for(const x of r.rows){const tr=add(body,'tr','');for(const v of [labels[x.scenario],fmt(x.indexReturnPct),fmt(x.indexEndpoint),fmt(x.assetReturnPct),fmt(x.portfolio?.originalEnd,0),fmt(x.portfolio?.newEnd,0),fmt(x.portfolio?.profitDifference,0)])add(tr,'td',v);}
 const p=r.rows.find(x=>x.portfolio)?.portfolio;if(p){add(root,'p','현금 '+fmt(p.originalCash,0)+' → '+fmt(p.targetCash,0)+'원 · 변경 '+fmt(p.cashChange,0)+'원 (가상 계산)');for(const x of r.rows){if(x.portfolio)add(root,'p',labels[x.scenario]+' 총자산 수익률: 현재 구성 '+fmt(x.portfolio.originalReturnPct)+'% / 변경 구성 '+fmt(x.portfolio.newReturnPct)+'% · 목표일 평가액 가정');}}
 add(root,'p','손익 차이가 양수이면 해당 가정에서 변경 구성의 평가액이 더 높고, 음수이면 더 낮습니다. 수익률 경로·낙폭·거래비용·세금·환율·현금 이자·종목별 특성은 계산하지 않습니다.');
 setLongHistoryScenario(r);setForecastScenario(r);root.hidden=false;$('lsStatus').textContent='사용자 입력 가정 계산 · 기관 전망 또는 실제 예측 아님 · 자동 주문 없음';
 }catch(e){$('lsStatus').textContent='계산 보류: '+e.message;}}
function resetAssumptions(){for(const s of SCENARIOS)for(const f of ['index','asset'])$('ls-'+s+'-'+f).value='';}
function reset(){for(const id of fields)if($(id).tagName==='INPUT')$(id).value='';$('lsTicker').value='NDX';$('lsHorizon').value='3';clearResults();}
$('lsRun').onclick=render;$('lsClear').onclick=reset;
for(const id of fields)$(id).addEventListener('input',clearResults);
// Changing target date, horizon or index requires re-entered assumptions; never reuse previous target values silently.
for(const id of ['lsTicker','lsHorizon','lsDate'])$(id).addEventListener('change',()=>{resetAssumptions();if(id==='lsTicker'||id==='lsDate')$('lsLevel').value='';clearResults();});
reset();
