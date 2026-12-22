// Descriptive fixed-window AI investment, quantity, price and funding comparisons.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const qnum=q=>typeof q==='string'&&/^(19[9][0-9]|20[0-9][0-9]|2100)-Q[1-4]$/.test(q)?Number(q.slice(0,4))*4+Number(q.slice(-1))-1:null;
const end=q=>Date.UTC(Math.floor(q/4),((q%4)+1)*3,1);
const roles={
 'data-center-capex':['investment','nominal-usd-quarter-flow'],
 'electricity-demand':['quantity','mwh-quarter-flow'],
 'ai-service-demand':['quantity','task-count-quarter-flow'],
 'semiconductor-price':['price','price-index'],
 'electronics-price':['price','price-index'],
 'software-price':['price','price-index'],
 'service-price':['price','price-index'],
 'ai-processing-price':['price','usd-per-task'],
 'funding-rate':['rate','annual-rate-bp']
};
const core=['data-center-capex','electricity-demand','ai-service-demand','ai-processing-price','funding-rate'];
function source(s,classification){
 let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'source URL declaration');
 req(classification==='synthetic'?u.hostname==='example.org':u.hostname!=='example.org','classification domain');
}
const sign=v=>v>0?'up':v<0?'down':'unchanged';
export function reviewAiDemandCostInflation(p,{consent=false,asOf}={}){
 const cutoff=instant(asOf);
 req(consent===true&&cutoff!==null&&exact(p,['format','classification','series','records','design'])&&p.format==='INVESTLAB_AI_DEMAND_COST_INFLATION_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const d=p.design;
 req(exact(d,['scopeId','windows','lags'])&&token(d.scopeId)&&Array.isArray(d.lags)&&d.lags.length>=1&&d.lags.length<=5&&d.lags.every(x=>Number.isInteger(x)&&x>=0&&x<=4)&&new Set(d.lags).size===d.lags.length&&Array.isArray(d.windows)&&d.windows.length>=1&&d.windows.length<=300,'fixed design');
 req(Array.isArray(p.series)&&p.series.length>=6&&p.series.length<=9,'one declared series per role');
 const byId=new Map(),byRole=new Map();
 for(const s of p.series){
  req(exact(s,['id','role','scopeId','definitionId','unit','seasonalAdjustment','qualityProtocolId'])&&token(s.id)&&!byId.has(s.id)&&Object.hasOwn(roles,s.role)&&!byRole.has(s.role)&&s.unit===roles[s.role][1]&&token(s.scopeId)&&token(s.definitionId)&&token(s.qualityProtocolId)&&['SA','NSA','not-applicable'].includes(s.seasonalAdjustment),'series definition');
  req(core.includes(s.role)?s.scopeId===d.scopeId:s.scopeId==='US-national','core scope vs national price context');
  byId.set(s.id,s);byRole.set(s.role,s);
 }
 req(core.every(k=>byRole.has(k))&&p.series.some(s=>!core.includes(s.role)),'required core and national price context');
 req(Array.isArray(p.records)&&p.records.length<=10000&&p.records.length*d.windows.length*d.lags.length<=600000,'bounded records');
 const ids=new Set(),groups=new Map();
 for(const r of p.records){
  req(exact(r,['id','seriesId','quarter','publishedAt','availableAt','value','observationType','qualityProtocolId','sourceUrl','sourceVersion'])&&token(r.id)&&!ids.has(r.id)&&byId.has(r.seriesId)&&qnum(r.quarter)!==null&&token(r.sourceVersion)&&token(r.qualityProtocolId)&&['observed-declared','forecast-declared'].includes(r.observationType),'record identity');
  const s=byId.get(r.seriesId),q=qnum(r.quarter),t=instant(r.publishedAt),a=r.availableAt===null?null:instant(r.availableAt);
  req(t!==null&&(r.observationType!=='observed-declared'||t>=end(q))&&(r.availableAt===null||a!==null&&a>=t),'publication chronology');
  req(r.value===null||typeof r.value==='number'&&Number.isFinite(r.value)&&(s.role==='funding-rate'?r.value>=-1000&&r.value<=10000:r.value>=0.000001&&r.value<=1e15),'value range');
  source(r.sourceUrl,p.classification);ids.add(r.id);const key=s.id+':'+q;if(!groups.has(key))groups.set(key,[]);groups.get(key).push({...r,t,a});
 }
 function select(s,q,t){
  const all=(groups.get(s.id+':'+q)??[]).filter(r=>r.t<=t),obs=all.filter(r=>r.observationType==='observed-declared'),vis=obs.filter(r=>r.a!==null&&r.a<=t);
  const base={status:'no-declared-observation',id:null,value:null};
  if(!vis.length)return {...base,status:obs.length?'availability-missing-or-late':all.some(r=>r.observationType==='forecast-declared'&&r.a!==null&&r.a<=t)?'forecast-only':'no-declared-observation'};
  const latest=Math.max(...vis.map(r=>r.t)),top=vis.filter(r=>r.t===latest);
  if(top.length!==1)return {...base,status:'ambiguous-latest'};
  const r=top[0];return {status:r.qualityProtocolId!==s.qualityProtocolId?'quality-mismatch':r.value===null?'explicit-missing':'included',id:r.id,value:r.qualityProtocolId===s.qualityProtocolId?r.value:null};
 }
 function change(role,q,t){
  const s=byRole.get(role),prior=select(s,q-1,t),current=select(s,q,t),ok=prior.status==='included'&&current.status==='included',isRate=role==='funding-rate';
  const value=ok?(isRate?current.value-prior.value:100*(current.value/prior.value-1)):null;
  return {role,category:roles[role][0],unit:isRate?'basis-point-change':'quarter-over-quarter-nonannualized-percent',status:ok?'included':'excluded',prior,current,value,direction:ok?sign(value):null};
 }
 let last=-Infinity,lastT=-Infinity;
 const audit=d.windows.map(w=>{
  req(exact(w,['quarter','anchorAt'])&&qnum(w.quarter)!==null&&instant(w.anchorAt)!==null,'window identity');
  const q=qnum(w.quarter),t=instant(w.anchorAt);req(q>last&&t>lastT&&t>=end(q)&&t<end(q+2),'ordered distinct quarters and bounded anchor');last=q;lastT=t;
  const row={quarter:w.quarter,anchorAt:w.anchorAt,status:'pending',nationalPrices:[],lags:[]};if(t>cutoff)return row;
  row.nationalPrices=p.series.filter(s=>!core.includes(s.role)).map(s=>change(s.role,q,t));
  row.lags=d.lags.map(lag=>{
   const inputs=core.map(role=>change(role,q-lag,t)),complete=inputs.every(v=>v.status==='included')&&row.nationalPrices.every(v=>v.status==='included');
   const get=k=>inputs.find(v=>v.role===k),price=get('ai-processing-price'),demand=get('ai-service-demand');
   const coexistence=price.status!=='included'||demand.status!=='included'?'unavailable':price.value<0&&demand.value>0?'declared-price-down-quantity-up':'other-observed-direction';
   return {lag,status:complete?'included':'excluded',inputs,coexistence};
  });
  row.status=row.lags.every(x=>x.status==='included')?'common-included':row.lags.some(x=>x.status==='included')?'partial':'excluded';return row;
 });
 const common=audit.filter(r=>r.status==='common-included');
 const summary=(rows,lag)=>{
  const eligible=rows.filter(r=>r.lags.some(x=>x.lag===lag&&x.status==='included'));
  const matches=eligible.filter(r=>r.lags.find(x=>x.lag===lag).coexistence==='declared-price-down-quantity-up');
  return {count:eligible.length,priceDownQuantityUpCount:matches.length,otherObservedCount:eligible.length-matches.length,nationalPriceDirections:p.series.filter(s=>!core.includes(s.role)).map(s=>({role:s.role,up:matches.filter(r=>r.nationalPrices.find(x=>x.role===s.role).direction==='up').length,down:matches.filter(r=>r.nationalPrices.find(x=>x.role===s.role).direction==='down').length,unchanged:matches.filter(r=>r.nationalPrices.find(x=>x.role===s.role).direction==='unchanged').length}))};
 };
 const results=d.lags.map(lag=>({lag,allIncluded:summary(audit,lag),commonIncluded:summary(common,lag)}));
 const coverage={};for(const r of audit)coverage[r.status]=(coverage[r.status]??0)+1;
 return {format:'INVESTLAB_AI_DEMAND_COST_INFLATION_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,scopeId:d.scopeId,plannedCount:audit.length,commonCount:common.length,coverage,audit,results,nominalCapexIsNotRealVolume:true,nationalPricesAreContextNotScopeMatched:true,fundingRateChangeUnit:'basis-points',crossCategorySumComputed:false,priceContributionComputed:false,totalInflationAttributedToAi:false,sourceIdentityVerified:false,firstAvailableVerified:false,qualityEquivalenceVerified:false,independentSampleVerified:false,causalEffectVerified:false,optimalLagSelected:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}

// All lags retain the same reference quarters; rising activity is not a price index.
export function demandExpansion(review){
 const common=review.audit.filter(w=>w.status==='common-included');
 return review.results.map(({lag})=>{
  const matches=[];
  for(const w of common){
   const x=w.lags.find(v=>v.lag===lag);
   if(x.coexistence!=='declared-price-down-quantity-up')continue;
   const change=role=>x.inputs.find(v=>v.role===role).value;
   matches.push({quarter:w.quarter,capexUp:change('data-center-capex')>0,
    powerUp:change('electricity-demand')>0,rateBp:change('funding-rate')});
  }
  const both=matches.filter(r=>r.capexUp&&r.powerUp);
  return {lag,common:common.length,matches,both:both.length,
   higher:both.filter(r=>r.rateBp>0).length,lower:both.filter(r=>r.rateBp<0).length,
   flat:both.filter(r=>r.rateBp===0).length};
 });
}
