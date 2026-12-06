import {portfolioStress,STRESS_PRESETS,compareStressBudget,stressLossContributions} from '../analysis/portfolio-stress.mjs';
const $=id=>document.getElementById(id);
let state=null,scope=null,common=-10,overrides=Object.create(null),lossLimit=null;
const money=(x,mode)=>Number.isFinite(x)?mode+' '+Math.round(x).toLocaleString('en-US'):'—';
const signed=(x,mode)=>Number.isFinite(x)?(x<0?'−':x>0?'+':'')+money(Math.abs(x),mode):'—';
const pct=x=>Number.isFinite(x)?(x>0?'+':'')+x.toFixed(1)+'%':'—';
function cell(tr,v){const td=document.createElement('td');td.textContent=v;tr.append(td);return td;}
function clear(){for(const id of ['stressRows','stressPresets','stressContributors'])$(id).replaceChildren();for(const id of ['stressInitial','stressAfter','stressChange','stressPct'])$(id).textContent='—';$('stressBudgetStatus').textContent='';$('stressBudgetStatus').className='muted';}
function paint(){
 clear();
 if(!state)return;
 try{
 const result=portfolioStress(state,{common,overrides});
 $('stressStatus').textContent=result.status==='READY'?'선택 계좌 · 현재 평가액 기준 · 가상 가격 변화만 적용':'전체 평가자료 확보 후 계산할 수 있습니다.';
 if(result.status!=='READY')return;
 const m=result.mode;
 $('stressInitial').textContent=money(result.initial,m);$('stressAfter').textContent=money(result.after,m);$('stressChange').textContent=signed(result.change,m);$('stressPct').textContent=pct(result.changePct);
 const budget=compareStressBudget(result,lossLimit);
 if(budget.status==='NOT_SET')$('stressBudgetStatus').textContent='허용 손실률을 입력하면 가상 손실과 비교합니다.';
 else if(budget.status!=='UNAVAILABLE'){
  const e=$('stressBudgetStatus');e.textContent='가상 손실 '+money(budget.loss,m)+' ('+budget.lossPct.toFixed(1)+'%) · 허용 금액 '+money(budget.allowed,m)+' · '+(budget.status==='EXCEEDED'?'한도 초과 '+money(-budget.remaining,m):'한도 잔여 '+money(Math.max(0,budget.remaining),m));e.className='muted '+(budget.status==='EXCEEDED'?'negative':'');
 }
 for(const r of stressLossContributions(result)){
  const tr=document.createElement('tr');cell(tr,r.ticker);cell(tr,money(r.loss,m));cell(tr,r.portfolioPct.toFixed(1)+'%');
  const td=cell(tr,'');const bar=document.createElement('div');bar.className='risk-loss-track';const fill=document.createElement('span');fill.style.width=r.share+'%';bar.append(fill);td.append(bar,document.createTextNode(r.share.toFixed(1)+'%'));$('stressContributors').append(tr);
 }
 for(const shock of STRESS_PRESETS){const a=portfolioStress(state,{common:shock}),tr=document.createElement('tr');for(const v of [pct(shock),money(a.after,m),signed(a.change,m),pct(a.changePct)])cell(tr,v);$('stressPresets').append(tr);}
 for(const r of result.rows){const tr=document.createElement('tr');cell(tr,r.label);cell(tr,money(r.initial,m));const td=cell(tr,'');
 if(r.kind==='cash')td.textContent='0.0%';else{const input=document.createElement('input');input.type='number';input.min='-100';input.max='100';input.step='0.1';input.value=r.shock;input.setAttribute('aria-label',r.ticker+' 가상 가격 변동률');input.dataset.ticker=r.ticker;input.style.width='86px';
 input.addEventListener('change',()=>{const v=input.valueAsNumber;if(!Number.isFinite(v)||v< -100||v>100){input.value=r.shock;$('stressStatus').textContent='변동률은 -100~100% 범위로 입력하세요.';return;}overrides[r.ticker]=v;paint();});td.append(input);}
 cell(tr,money(r.after,m));cell(tr,signed(r.change,m));$('stressRows').append(tr);}
 }catch{$('stressStatus').textContent='시나리오 계산 오류 · 평가자료를 확인하세요.';}
}
export function renderPortfolioStress({allocation,holdings,selected,asOf}){
 const panel=$('portfolioStress');if(!panel)return;
 const active=!asOf&&Array.isArray(holdings)&&holdings.length>0;
 const nextScope=active?JSON.stringify([selected,...holdings.map(h=>h.symbol).sort()]):null;
 if(nextScope!==scope){scope=nextScope;common=-10;overrides=Object.create(null);lossLimit=null;}
 panel.hidden=!active;
 if(!active){state=null;clear();$('stressLossLimit').value='';$('stressStatus').textContent='';return;}
 state=allocation;
 $('stressCommon').value=String(common);
 $('stressLossLimit').value=lossLimit===null?'':String(lossLimit);
 $('stressLossLimit').onchange=()=>{const input=$('stressLossLimit'),v=input.valueAsNumber;if(input.value===''){lossLimit=null;paint();return;}if(!Number.isFinite(v)||v<0||v>100){input.value=lossLimit===null?'':String(lossLimit);$('stressBudgetStatus').textContent='허용 손실률은 0~100% 범위로 입력하세요.';return;}lossLimit=v;paint();};
 $('stressCommon').onchange=()=>{const v=$('stressCommon').valueAsNumber;if(!Number.isFinite(v)||v< -100||v>100){$('stressCommon').value=common;$('stressStatus').textContent='변동률은 -100~100% 범위로 입력하세요.';return;}common=v;overrides=Object.create(null);paint();};
 $('stressReset').onclick=()=>{common=-10;overrides=Object.create(null);$('stressCommon').value=common;paint();};
 paint();
}
