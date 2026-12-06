import {compareTerminalStress} from '../analysis/simulator-terminal-stress.mjs';
const $=id=>document.getElementById(id),money=x=>Number.isFinite(x)?Math.round(x).toLocaleString('en-US'):'—',pct=x=>Number.isFinite(x)?x.toFixed(1)+'%':'—';
let result=null;
export function clearSimulatorStress(){
 result=null;const panel=$('simulatorStress');if(!panel)return;
 panel.hidden=true;$('simulatorStressRows').replaceChildren();$('simulatorStressStatus').textContent='';
 $('simulatorStressShock').value='-10';$('simulatorStressLimit').value='';
}
function paint(){
 const body=$('simulatorStressRows');body.replaceChildren();
 if(!result)return;
 const shock=$('simulatorStressShock').valueAsNumber,limit=$('simulatorStressLimit').value===''?null:$('simulatorStressLimit').valueAsNumber;
 try{
  if(!Number.isFinite(shock)||shock< -100||shock>0)throw Error('추가 하락률은 -100~0% 범위입니다.');
  const rows=compareTerminalStress(result,{shock,limit});
  for(const pair of rows)for(const [label,x] of [['계속 보유',pair.hold],['가상 거래 후',pair.strategy]]){
   const tr=document.createElement('tr');
   const budget=x.budget.status==='EXCEEDED'?'초과 '+money(-x.budget.remaining):x.budget.status==='WITHIN'?'잔여 '+money(Math.max(0,x.budget.remaining)):'—';
   for(const v of [pair.name,label,money(x.initial),money(x.cash),money(x.after),pct(x.changePct),budget]){const td=document.createElement('td');td.textContent=v;tr.append(td);}
   body.append(tr);
  }
  $('simulatorStressStatus').textContent='각 전략의 최종 가정주가 기준 · 세전 추가 하락 시험 · 실제 거래 없음';
 }catch(e){$('simulatorStressStatus').textContent=e.message;body.replaceChildren();}
}
export function renderSimulatorStress(value){
 clearSimulatorStress();if(!$('simulatorStress'))return;
 result=structuredClone(value);
 $('simulatorStress').hidden=false;
 $('simulatorStressShock').onchange=paint;$('simulatorStressLimit').onchange=paint;paint();
}
