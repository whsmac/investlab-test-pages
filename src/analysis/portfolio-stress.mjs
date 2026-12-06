// Deterministic stress test in the portfolio's selected currency. No forecasts or orders.
export const STRESS_PRESETS=Object.freeze([-5,-10,-20,-30]);
const validShock=x=>typeof x==='number'&&Number.isFinite(x)&&x>=-100&&x<=100;
export function portfolioStress(allocation,{common=-10,overrides={}}={}){
 const empty={status:'UNAVAILABLE',rows:[],initial:null,after:null,change:null,changePct:null,mode:allocation?.mode??'KRW'};
 if(!allocation?.complete||!Array.isArray(allocation.rows)||!Number.isFinite(allocation.total)||allocation.total<=0)return empty;
 if(!['KRW','USD'].includes(allocation.mode)||!validShock(common)||!overrides||typeof overrides!=='object'||Array.isArray(overrides))throw Error('시나리오 입력 오류');
 const seen=new Set();let cashSeen=false;
 const rows=allocation.rows.map(r=>{
  if(!Number.isFinite(r.amount)||r.amount<0||!['cash','security'].includes(r.kind))throw Error('평가금액 오류');
  if(r.kind==='cash'){if(cashSeen)throw Error('현금 중복');cashSeen=true;}
  else {if(typeof r.ticker!=='string'||!r.ticker||seen.has(r.ticker))throw Error('종목 중복 또는 오류');seen.add(r.ticker);}
  const shock=r.kind==='cash'?0:Object.hasOwn(overrides,r.ticker)?overrides[r.ticker]:common;
  if(!validShock(shock))throw Error('변동률은 -100~100% 범위입니다');
  const after=r.amount*(1+shock/100);
  return {ticker:r.kind==='cash'?null:r.ticker,label:r.kind==='cash'?'현금':r.ticker,kind:r.kind,initial:r.amount,shock,after,change:after-r.amount};
 });
 if(Object.keys(overrides).some(k=>!seen.has(k)))throw Error('선택 계좌에 없는 종목 조건');
 const initial=rows.reduce((n,r)=>n+r.initial,0),after=rows.reduce((n,r)=>n+r.after,0);
 if(!Number.isFinite(initial)||!Number.isFinite(after)||Math.abs(initial-allocation.total)>Math.max(1e-7,initial*1e-10))throw Error('총자산 합계 오류');
 return {status:'READY',mode:allocation.mode,initial,after,change:after-initial,changePct:(after/initial-1)*100,rows};
}

// The user's own loss tolerance, not a recommendation or estimated probability.
export function compareStressBudget(result,limit){
 if(limit===null||limit===undefined)return {status:'NOT_SET'};
 if(typeof limit!=='number'||!Number.isFinite(limit)||limit<0||limit>100)throw Error('허용 손실률은 0~100% 범위입니다');
 if(result?.status!=='READY'||!Number.isFinite(result.initial)||result.initial<=0||!Number.isFinite(result.change)||!Number.isFinite(result.changePct))return {status:'UNAVAILABLE'};
 const allowed=result.initial*limit/100,loss=Math.max(0,-result.change),remaining=allowed-loss;
 return {status:remaining< -Math.max(1e-7,result.initial*1e-12)?'EXCEEDED':'WITHIN',limit,allowed,loss,remaining,lossPct:100*loss/result.initial};
}
export function stressLossContributions(result){
 if(result?.status!=='READY')return [];
 const rows=result.rows.filter(r=>r.kind==='security'&&r.change<0).map(r=>({ticker:r.ticker,loss:-r.change,portfolioPct:-100*r.change/result.initial}));
 const gross=rows.reduce((n,r)=>n+r.loss,0);
 return rows.map(r=>({...r,share:gross?100*r.loss/gross:0})).sort((a,b)=>b.loss-a.loss||a.ticker.localeCompare(b.ticker));
}
