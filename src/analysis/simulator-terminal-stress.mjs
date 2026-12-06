import {portfolioStress,compareStressBudget} from './portfolio-stress.mjs';
// Apply a common additional shock to terminal equity, not to the original
// trades or index. Each scenario retains its own terminal price assumptions.
export function compareTerminalStress(result,{shock=-10,limit=null}={}){
 if(!result?.baseline||!Array.isArray(result.scenarios)||!result.scenarios.length)throw Error('계산 결과 필요');
 const row=(name,terminal,cash)=>{
  if(!Number.isFinite(terminal)||!Number.isFinite(cash)||terminal<0||cash<0||cash-terminal>1e-7)throw Error('최종 평가액 오류');
  if(terminal===0)return {name,status:'UNAVAILABLE',initial:0,after:null,change:null,changePct:null,cash,budget:{status:'UNAVAILABLE'}};
  const x=portfolioStress({complete:true,mode:'USD',total:terminal,rows:[{kind:'security',ticker:'EQUITY',amount:Math.max(0,terminal-cash)},{kind:'cash',amount:cash}]},{common:shock});
  return {name,status:x.status,initial:x.initial,after:x.after,change:x.change,changePct:x.changePct,cash,budget:compareStressBudget(x,limit)};
 };
 const rows=[];
 for(const s of result.scenarios){
  // Compare each strategy against holding with the SAME scenario-specific prices.
  if(typeof s.name!=='string'||!s.name.trim())throw Error('전략 이름 오류');
  rows.push({name:s.name,hold:row('계속 보유',s.baselineTerminalValue,result.baseline.final.cash),strategy:row(s.name,s.terminalValue,s.final.cash)});
 }
 return rows;
}
