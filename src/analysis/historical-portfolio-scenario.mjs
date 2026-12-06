// Current allocation hypothetically invested at historical start, no rebalancing.
// Uses only exact-date, split-checked closes. Not actual ledger performance.
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const positive=x=>Number.isFinite(x)&&x>0;
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
function pearson(a,b){
 const ma=mean(a),mb=mean(b);let xy=0,xx=0,yy=0;
 for(let i=0;i<a.length;i++){const x=a[i]-ma,y=b[i]-mb;xy+=x*y;xx+=x*x;yy+=y*y;}
 return xx>1e-20&&yy>1e-20?Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))):null;
}
export function historicalPortfolioScenario(allocation,market,{start,end,sessions=252,today}={}){
 const blank={status:'UNAVAILABLE',missing:[],path:[],correlations:[],mode:allocation?.mode??'KRW'};
 if(!allocation?.complete||!positive(allocation.total)||!Array.isArray(allocation.rows))return blank;
 if(!validDay(today)||!['KRW','USD'].includes(allocation.mode)||!(market instanceof Map))throw Error('invalid historical input');
 const assets=allocation.rows.filter(r=>r.kind==='security'),cash=allocation.rows.filter(r=>r.kind==='cash');
 if(!assets.length||assets.length>50||cash.length>1||new Set(assets.map(r=>r.ticker)).size!==assets.length||allocation.rows.some(r=>!['cash','security'].includes(r.kind)||!Number.isFinite(r.amount)||r.amount<0)||Math.abs(allocation.rows.reduce((n,r)=>n+r.amount,0)-allocation.total)>Math.max(1e-7,allocation.total*1e-10))throw Error('invalid allocation');
 const calendar=market.get('NDX')??[];
 if(!calendar.length)return {...blank,status:'CALENDAR_UNAVAILABLE'};
 if(calendar.some((r,i)=>!validDay(r.date)||!positive(r.close)||(i>0&&r.date<=calendar[i-1].date)))throw Error('invalid index calendar');
 const completed=calendar.filter(r=>r.date<today);
 if(!completed.length)return {...blank,status:'CALENDAR_UNAVAILABLE'};
 let days;
 if(start!==undefined||end!==undefined){
  if(!validDay(start)||!validDay(end)||start>end||end>=today)throw Error('invalid period');
  if(start<completed[0].date||end>completed.at(-1).date)return {...blank,status:'PERIOD_UNAVAILABLE'};
  days=completed.filter(r=>r.date>=start&&r.date<=end);
 }else{
  if(![60,252].includes(sessions))throw Error('invalid sessions');
  if(Date.parse(today)-Date.parse(completed.at(-1).date)>7*86400000||completed.length<sessions+1)return {...blank,status:'PERIOD_UNAVAILABLE'};
  days=completed.slice(-(sessions+1));
 }
 if(days.length<2||days.length>1300||days.some((r,i)=>i>0&&Date.parse(r.date)-Date.parse(days[i-1].date)>7*86400000))return {...blank,status:'PERIOD_UNAVAILABLE'};
 const prices=new Map(),missing=[];
 for(const r of assets){
  const byDate=new Map();
  for(const q of market.get(r.ticker)??[]){
   if(byDate.has(q.date))throw Error('duplicate price date');
   byDate.set(q.date,q);
  }
  const series=days.map(d=>byDate.get(d.date));
  if(series.some(q=>!q||!positive(q.close)||!positive(q.as_traded_close)||!positive(q.split_factor)||Math.abs(q.as_traded_close-q.close*q.split_factor)>Math.max(1e-7,q.as_traded_close*1e-8))){missing.push(r.ticker);continue;}
  prices.set(r.ticker,series.map(q=>q.close));
 }
 if(missing.length)return {...blank,status:'MISSING_OR_UNCHECKED_PRICE',missing,start:days[0].date,end:days.at(-1).date};
 const initial=allocation.total,initialCash=cash[0]?.amount??0;
 let peak=initial,mdd=0,peakDate=days[0].date,drawdownFrom=peakDate,drawdownTo=peakDate;
 const path=days.map((d,i)=>{
  const total=initialCash+assets.reduce((n,r)=>{const p=prices.get(r.ticker);return n+r.amount*p[i]/p[0];},0);
  if(!Number.isFinite(total))throw Error('nonfinite valuation');
  if(total>peak){peak=total;peakDate=d.date;}
  const drawdown=100*(total/peak-1);if(drawdown<mdd){mdd=drawdown;drawdownFrom=peakDate;drawdownTo=d.date;}
  return {date:d.date,portfolio:100*total/initial,ndx:100*d.close/days[0].close,total,drawdown};
 });
 const returns=assets.map(r=>{const p=prices.get(r.ticker);return p.slice(1).map((v,i)=>v/p[i]-1);});
 const correlations=days.length>=21?assets.map((r,i)=>({ticker:r.ticker,values:returns.map(b=>pearson(returns[i],b))})):[];
 const equity=assets.reduce((n,r)=>n+r.amount,0),hhi=equity>0?assets.reduce((n,r)=>n+(r.amount/equity)**2,0):null;
 const topWeight=Math.max(...assets.map(r=>100*r.amount/initial));
 return {status:'READY',mode:allocation.mode,start:days[0].date,end:days.at(-1).date,observations:days.length,returnSessions:days.length-1,initial,after:path.at(-1).total,changePct:path.at(-1).portfolio-100,mdd,drawdownFrom,drawdownTo,path,correlations,concentration:{equityHhi:hhi,topWeight,cashWeight:100*initialCash/initial},missing:[]};
}
