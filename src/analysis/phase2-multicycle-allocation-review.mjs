// Declared daily total-return paths, local descriptive comparison. No actual trades.
import {STRATEGY_IDS,RISK_STATES,reachesDip} from './phase2-allocation-strategies.mjs';
import {PATH_ASSETS} from './phase2-portfolio-paths.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const num=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const tok=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
const sum=a=>a.reduce((s,x)=>s+x,0),mean=a=>a.length?sum(a)/a.length:null;
const assets=PATH_ASSETS;
const cycleKinds=['expansion','contraction','recovery','mixed'];
// Also reused by the existing price-close research lane, with validated active roles.
export function simulateMulticyclePath(rows,q,id,activeAssets=assets){
 const assets=activeAssets;
 const start=rows[0],total=q.cash+sum(Object.values(q.assets)),fee=q.costBps/10000;
 let units=Object.fromEntries(assets.map(k=>[k,q.assets[k]/start.levels[k]])),cash=q.cash,peak=total,mdd=0,assetPeak=start.levels[q.buyAsset],previousDrawdown=0,turnover=0,cost=0,triggered=new Set(),path=[];
 const values=r=>Object.fromEntries(assets.map(k=>[k,units[k]*r.levels[k]]));
 const net=r=>cash+sum(Object.values(values(r)));
 function allocate(r,cashPct,weights){
  const old=values(r),pre=net(r),ws=sum(assets.map(k=>weights[k]));
  const target=v=>{const c=ws>0?Math.min(v,Math.max(q.reserveFloor,v*cashPct/100)):v;const a=Object.fromEntries(assets.map(k=>[k,ws>0?(v-c)*weights[k]/ws:0]));return {c,a,t:sum(assets.map(k=>Math.abs(a[k]-old[k])))}};
  let lo=0,hi=pre;
  for(let i=0;i<65;i++){const m=(lo+hi)/2,x=target(m);if(m+fee*x.t>pre)hi=m;else lo=m}
  const v=(lo+hi)/2,x=target(v);for(const k of assets)units[k]=x.a[k]/r.levels[k];cash=x.c;turnover+=x.t;cost+=fee*x.t;
  req(Math.abs(net(r)+fee*x.t-pre)<=1e-8*Math.max(1,pre),'cost accounting')
 }
 function cashTarget(r,pct){const old=values(r);allocate(r,pct,sum(Object.values(old))?old:q.assets)}
 function snapshot(r,action,signal,tradeBefore,costBefore){
  const value=net(r);req(Number.isFinite(value)&&value>=0&&value<=1e18,'value bound');peak=Math.max(peak,value);const dd=100*(value/peak-1);mdd=Math.min(mdd,dd);
  path.push({date:r.date,value,cash,returnPct:100*(value/total-1),drawdownPct:dd,turnover:turnover-tradeBefore,cost:cost-costBefore,action,signal,floorShortfall:Math.max(0,q.reserveFloor-cash)})
 }
 if(id==='fixed-cash')cashTarget(start,q.fixedCashPct);
 if(id==='mixed'||id==='periodic')allocate(start,q.mixWeights.cash,q.mixWeights);
 snapshot(start,'initial',null,0,0);
 for(let i=1;i<rows.length;i++){
  const r=rows[i],prior=rows[i-1],beforeT=turnover,beforeC=cost;cash*=1+r.cashReturnPct/100;
  let action='hold',signal=null;
  if(id==='fixed-cash'){cashTarget(r,q.fixedCashPct);action='fixed-cash'}
  if(id==='risk-cash'){signal=prior.riskState;if(signal==='unknown')action='unknown-skip';else{cashTarget(r,q.riskCashPct[signal]);action='prior-risk'}}
  if(id==='periodic'&&i%q.rebalanceEvery===0){allocate(r,q.mixWeights.cash,q.mixWeights);action='rebalance'}
  if(id==='dip-staged')for(let j=0;j<q.dipThresholds.length;j++)if(!triggered.has(j)&&reachesDip(previousDrawdown,q.dipThresholds[j])){
   const budget=Math.min(Math.max(0,cash-q.reserveFloor),(q.cash-q.reserveFloor)/2),purchase=budget/(1+fee);
   units[q.buyAsset]+=purchase/r.levels[q.buyAsset];cash-=budget;turnover+=purchase;cost+=purchase*fee;triggered.add(j);action='prior-dip'
  }
  snapshot(r,action,signal,beforeT,beforeC);assetPeak=Math.max(assetPeak,r.levels[q.buyAsset]);previousDrawdown=100*(1-r.levels[q.buyAsset]/assetPeak)
 }
 const end=path.at(-1);
 const shortages=path.filter(x=>x.floorShortfall>Number.EPSILON*Math.max(1,q.reserveFloor)*32);
 return {strategy:id,shortfallSessions:shortages.length,firstShortfall:shortages[0]?.date??null,
   maxShortfall:shortages.reduce((a,x)=>Math.max(a,x.floorShortfall),0),finalValue:end.value,returnPct:end.returnPct,maxDrawdownPct:mdd,cost,turnover,remainingCash:end.cash,path}
}
export function reviewMulticycleAllocation(p,{consent=false,asOf}={}){
 const now=instant(asOf);req(consent===true&&now!==null&&exact(p,['format','classification','plan','series','sessions','observations','risk'])&&p.format==='INVESTLAB_MULTICYCLE_ALLOCATION_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const q=p.plan;req(exact(q,['currency','lockedAt','calendarId','cycles','assets','cash','reserveFloor','buyAsset','costBps','fixedCashPct','riskCashPct','dipThresholds','mixWeights','rebalanceEvery'])&&['USD','KRW'].includes(q.currency)&&instant(q.lockedAt)!==null&&instant(q.lockedAt)<=now&&tok(q.calendarId)&&exact(q.assets,assets)&&assets.every(k=>num(q.assets[k],0,1e12))&&num(q.cash,0,1e12)&&q.cash+sum(Object.values(q.assets))>0&&num(q.reserveFloor,0,q.cash)&&assets.includes(q.buyAsset)&&num(q.costBps,0,500)&&num(q.fixedCashPct,0,100),'fixed strategy design');
 req(exact(q.riskCashPct,['low','neutral','high'])&&Object.values(q.riskCashPct).every(x=>num(x,0,100))&&q.riskCashPct.low<=q.riskCashPct.neutral&&q.riskCashPct.neutral<=q.riskCashPct.high&&Array.isArray(q.dipThresholds)&&q.dipThresholds.length===2&&q.dipThresholds.every(x=>num(x,0.000001,100))&&q.dipThresholds[0]<q.dipThresholds[1]&&exact(q.mixWeights,[...assets,'cash'])&&Object.values(q.mixWeights).every(x=>num(x,0,100))&&Math.abs(sum(Object.values(q.mixWeights))-100)<1e-8&&[5,10,20,60,120,240].includes(q.rebalanceEvery),'allocation rules');
 req(exact(p.series,[...assets,'cash'])&&[...assets,'cash'].every(k=>exact(p.series[k],['id','providerId','currency','basis'])&&tok(p.series[k].id)&&tok(p.series[k].providerId)&&p.series[k].currency===q.currency&&p.series[k].basis===(k==='cash'?'single-session-cash-return':'total-return-level'))&&new Set(Object.values(p.series).map(x=>x.id)).size===4,'total-return and cash basis; no leveraged approximation or currency mixing');
 req(Array.isArray(p.sessions)&&p.sessions.length<=30000&&Array.isArray(p.observations)&&p.observations.length<=120000&&Array.isArray(p.risk)&&p.risk.length<=30000&&Array.isArray(q.cycles)&&q.cycles.length>=2&&q.cycles.length<=100,'bounded inputs');
 let last=-Infinity,priorDate='';const sessions=p.sessions.map(s=>{const t=instant(s.closeAt);req(exact(s,['date','closeAt'])&&day(s.date)&&s.date>="2000-01-01"&&t!==null&&new Date(t).toISOString().slice(0,10)===s.date&&t>last&&s.date>priorDate,'declared calendar');last=t;priorDate=s.date;return {...s,t}});
 const byDate=new Map(sessions.map((s,i)=>[s.date,{...s,i}])),records=new Map(),risk=new Map();
 for(const o of p.observations){const s=byDate.get(o.date),a=instant(o.availableAt),k=o.role;req(exact(o,['date','role','seriesId','value','availableAt','sourceRef'])&&s&&Object.hasOwn(p.series,k)&&o.seriesId===p.series[k].id&&tok(o.sourceRef)&&a!==null&&a>=s.t&&a<=now&&(o.value===null||(k==='cash'?num(o.value,-99.999,100):num(o.value,0.000001,1e12))),'observation identity');const key=o.date+'|'+k;req(!records.has(key),'duplicate observation');records.set(key,{...o,a})}
 for(const r of p.risk){const s=byDate.get(r.date),a=instant(r.availableAt);req(exact(r,['date','state','availableAt','sourceRef'])&&s&&!risk.has(r.date)&&RISK_STATES.includes(r.state)&&((r.state==='unknown'&&r.availableAt===null&&r.sourceRef===null)||(r.state!=='unknown'&&a!==null&&a<=now&&tok(r.sourceRef))),'declared risk evidence');risk.set(r.date,{...r,a})}
 const ids=new Set(),audit=[];let end=-1;
 for(const c of q.cycles){req(exact(c,['id','kind','startDate','endDate'])&&tok(c.id)&&!ids.has(c.id)&&cycleKinds.includes(c.kind)&&byDate.has(c.startDate)&&byDate.has(c.endDate),'declared cycle');ids.add(c.id);const i=byDate.get(c.startDate).i,j=byDate.get(c.endDate).i;req(i>end&&j>i&&instant(q.lockedAt)<sessions[i].t,'nonoverlapping frozen cycle');end=j;
  const row={id:c.id,kind:c.kind,startDate:c.startDate,endDate:c.endDate,status:'pending',missing:[],late:[],strategies:[]};
  if(sessions[j].t<=now){
   const path=sessions.slice(i,j+1).map((s,k)=>{const roles=k===0?assets:[...assets,'cash'];const levels={};for(const role of roles){const o=records.get(s.date+'|'+role);if(!o||o.value===null)row.missing.push(s.date+'|'+role);else if(i+k<j&&o.a>=sessions[i+k+1].t)row.late.push(s.date+'|'+role);levels[role]=o?.value??null}const r=risk.get(s.date);return {date:s.date,levels,cashReturnPct:k===0?0:levels.cash,riskState:r&&r.a!==null&&r.a<=s.t?r.state:'unknown'}});
   if(row.missing.length)row.status='incomplete-path';else if(row.late.length)row.status='late-prior-observation';else{row.status='included';row.unknownRiskCount=path.slice(0,-1).filter(r=>r.riskState==='unknown').length;row.strategies=STRATEGY_IDS.map(id=>simulateMulticyclePath(path,q,id));const hold=row.strategies[0];row.strategies.forEach(s=>{s.returnDifferenceVsHold=s.returnPct-hold.returnPct})}
  }
  audit.push(row)
 }
 const included=audit.filter(r=>r.status==='included');
 const summary=STRATEGY_IDS.map(strategy=>{const xs=included.map(r=>r.strategies.find(s=>s.strategy===strategy));return {strategy,n:xs.length,
   shortfallCycles:xs.filter(x=>x.shortfallSessions>0).length,
   worstShortfall:xs.length?Math.max(...xs.map(x=>x.maxShortfall)):null,
   meanReturnPct:mean(xs.map(x=>x.returnPct)),meanMaxDrawdownPct:mean(xs.map(x=>x.maxDrawdownPct)),meanCost:mean(xs.map(x=>x.cost)),meanDifferenceVsHold:mean(xs.map(x=>x.returnDifferenceVsHold))}});
 return {format:'INVESTLAB_MULTICYCLE_ALLOCATION_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,currency:q.currency,plannedCount:audit.length,includedCount:included.length,distinctIncludedCycleKinds:new Set(included.map(r=>r.kind)).size,summary,audit,cycleLabelsRetrospectiveOnly:true,executionAtDeclaredCloseAssumption:true,returnsIncludeDeclaredDistributions:true,actualInstrumentFeesVerified:false,taxesIncluded:false,fxConversionIncluded:false,calendarVerified:false,rightsVerified:false,firstAvailableVerified:false,planLockVerified:false,actualBacktestPerformed:false,actualHoldings:false,actualOrders:false,modelEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0}
}
