import {historicalPortfolioScenario} from '../analysis/historical-portfolio-scenario.mjs';
import {loadPortfolioHistoryMarket} from './pilot-portfolio-history-ui.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
const $=id=>document.getElementById(id),pct=x=>Number.isFinite(x)?x.toFixed(1)+'%':'—',money=(x,m)=>Number.isFinite(x)?m+' '+Math.round(x).toLocaleString('en-US'):'—';
let state=null,scope=null,valuationKey=null,requested=false,generation=0,market=null,pending=null,loadedAt=0;
const today=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
const cell=(tr,v,tag='td')=>{const td=document.createElement(tag);td.textContent=v;tr.append(td);return td;};
function clear(){++generation;requested=false;$('historicalRiskResult').hidden=true;for(const id of ['historicalRiskChart','historicalRiskCorrHead','historicalRiskCorrRows'])$(id).replaceChildren();for(const id of ['historicalRiskInitial','historicalRiskAfter','historicalRiskReturn','historicalRiskMdd'])$(id).textContent='—';$('historicalRiskInfo').textContent='';$('historicalRiskConcentration').textContent='';}
function show(r){
 const labels={UNAVAILABLE:'현재 평가자료가 부족합니다.',CALENDAR_UNAVAILABLE:'시장 거래일 자료를 확보하지 못했습니다.',PERIOD_UNAVAILABLE:'선택 기간의 시세 자료가 부족하거나 지연되었습니다.',MISSING_OR_UNCHECKED_PRICE:'선택 기간의 종목별 시세 또는 분할 기준 확인 불가: '+r.missing.join(', ')};
 if(r.status!=='READY'){$('historicalRiskStatus').textContent=labels[r.status]||'분석 보류';return;}
 $('historicalRiskResult').hidden=false;$('historicalRiskStatus').textContent='가상 과거 재현 완료 · 실제 투자성과 아님';
 $('historicalRiskInitial').textContent=money(r.initial,r.mode);$('historicalRiskAfter').textContent=money(r.after,r.mode);$('historicalRiskReturn').textContent=pct(r.changePct);$('historicalRiskMdd').textContent=pct(r.mdd);
 $('historicalRiskInfo').textContent=r.start+' ~ '+r.end+' · '+r.returnSessions+'거래일 수익률 · 최대 낙폭 구간 '+r.drawdownFrom+' ~ '+r.drawdownTo;
 $('historicalRiskConcentration').textContent='최대 단일 종목 총자산 비중 '+pct(r.concentration.topWeight)+' · 현금 '+pct(r.concentration.cashWeight)+' · 주식·ETF 내부 집중도 HHI '+(r.concentration.equityHhi===null?'—':r.concentration.equityHhi.toFixed(3))+' (1에 가까울수록 집중)';
 drawTrackerChart($('historicalRiskChart'),r.path,[{key:'portfolio',label:'가상 자산지수'},{key:'ndx',label:'NDX 지수'}],{title:'과거 가상 자산지수 (시작 100)',digits:1});
 if(r.correlations.length){const h=document.createElement('tr');cell(h,'종목','th');for(const x of r.correlations)cell(h,x.ticker,'th');$('historicalRiskCorrHead').append(h);
 for(const x of r.correlations){const tr=document.createElement('tr');cell(tr,x.ticker);for(const v of x.values)cell(tr,Number.isFinite(v)?v.toFixed(2):'—');$('historicalRiskCorrRows').append(tr);}}
 else{const tr=document.createElement('tr');cell(tr,'20개 일별 수익률 미만 · 상관계수 표시 보류');$('historicalRiskCorrRows').append(tr);}
}
export function renderHistoricalPortfolioRisk({allocation,holdings,selected,asOf}){
 const panel=$('historicalRisk');if(!panel)return;
 const active=!asOf&&Array.isArray(holdings)&&holdings.length>0;
 const next=active?JSON.stringify([selected,allocation?.mode,...holdings.map(h=>[h.symbol,h.qty]).sort()]):null;
 const nextValuation=active&&allocation?.complete?JSON.stringify([allocation.mode,allocation.total,allocation.rows.map(r=>[r.kind,r.ticker,r.amount]).sort((a,b)=>String(a[1]).localeCompare(String(b[1])))]):null;
 if(next!==scope){scope=next;clear();$('historicalRiskStatus').textContent=active?'기간을 선택하고 분석하세요.':'';}
 if(nextValuation!==valuationKey&&requested){clear();$('historicalRiskStatus').textContent='기준 평가액 변경 · 다시 분석하세요.';}
 valuationKey=nextValuation;
 panel.hidden=!active;state=active?allocation:null;$('historicalRiskRun').disabled=!active||!allocation?.complete;
 $('historicalRiskPeriod').onchange=()=>{clear();$('historicalRiskStatus').textContent='조건 변경 · 다시 분석하세요.';};
 $('historicalRiskRun').onclick=async()=>{
  if(!state?.complete)return;clear();requested=true;const token=generation,snapshot=structuredClone(state),period=$('historicalRiskPeriod').value;
  $('historicalRiskStatus').textContent='공개 과거 시세 확인 중…';
  try{
   if(!market||Date.now()-loadedAt>15*60*1000){
    if(!pending)pending=loadPortfolioHistoryMarket().then(m=>{market=m;loadedAt=Date.now();return m;}).finally(()=>{pending=null;});
    await pending;
   }
   if(token!==generation||!state)return;
   const opts=period==='2022'?{start:'2022-01-03',end:'2022-10-12'}:period==='2025'?{start:'2025-04-02',end:'2025-04-08'}:{sessions:Number(period)};
   show(historicalPortfolioScenario(snapshot,market,{...opts,today:today()}));
  }catch{if(token===generation)$('historicalRiskStatus').textContent='과거 시세 검증 실패 · 결과 미표시';}
 };
}
