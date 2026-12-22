// Parallel descriptive evidence, never a net inflation pressure score.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {reviewAiProductivityAssociation} from './phase2-ai-productivity-association.mjs';
import {reviewAiDemandCostInflation} from './phase2-ai-demand-cost-inflation.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const qnum=q=>typeof q==='string'&&/^(19[9][0-9]|20[0-9][0-9]|2100)-Q[1-4]$/.test(q)?Number(q.slice(0,4))*4+Number(q.slice(-1))-1:null;
const end=q=>Date.UTC(Math.floor(q/4),((q%4)+1)*3,1);
const roles=['core-cpi','core-pce'];
function source(s,classification,role){
 let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'declared source URL');
 req(classification==='synthetic'?u.hostname==='example.org':(role==='core-cpi'?['www.bls.gov','data.bls.gov']:['www.bea.gov','apps.bea.gov']).includes(u.hostname),'declared source domain');
}
function pattern(values,predicate){return values.some(x=>x.status!=='included')?'unavailable':values.every(predicate)?'pattern-present':'other-observed-pattern';}
export function reviewAiInflationPressures(p,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&exact(p,['format','productivity','demand','inflation'])&&p.format==='INVESTLAB_AI_INFLATION_PRESSURE_LOCAL_V1','local consent/schema');
 const a=reviewAiProductivityAssociation(p.productivity,{consent:true,asOf}),b=reviewAiDemandCostInflation(p.demand,{consent:true,asOf});
 req(a.classification===b.classification&&a.scopeId===b.scopeId&&p.productivity.design.lags.includes(0)&&p.demand.design.lags.includes(0)&&a.audit.length===b.audit.length,'same scope, classification and zero lag');
 const c=p.inflation;
 req(exact(c,['series','records'])&&Array.isArray(c.series)&&c.series.length===2&&Array.isArray(c.records)&&c.records.length<=10000&&c.records.length*a.audit.length<=600000,'inflation series schema');
 const byId=new Map(),byRole=new Map(),groups=new Map(),ids=new Set();
 for(const s of c.series){
  req(exact(s,['id','role','definitionId','unit','scopeId','seasonalAdjustment','aggregation'])&&token(s.id)&&!byId.has(s.id)&&roles.includes(s.role)&&!byRole.has(s.role)&&token(s.definitionId)&&s.unit==='price-index'&&s.scopeId==='US-national'&&s.seasonalAdjustment==='SA'&&s.aggregation==='quarterly-average-declared','fixed core price definition');
  byId.set(s.id,s);byRole.set(s.role,s);
 }
 for(const r of c.records){
  req(exact(r,['id','seriesId','quarter','publishedAt','availableAt','value','sourceUrl','sourceVersion'])&&token(r.id)&&!ids.has(r.id)&&byId.has(r.seriesId)&&qnum(r.quarter)!==null&&token(r.sourceVersion),'observation identity');
  const q=qnum(r.quarter),t=instant(r.publishedAt),v=r.availableAt===null?null:instant(r.availableAt);
  req(t!==null&&t>=end(q)&&(r.availableAt===null||v!==null&&v>=t)&&(r.value===null||typeof r.value==='number'&&Number.isFinite(r.value)&&r.value>=0.000001&&r.value<=1e12),'observation chronology/value');
  source(r.sourceUrl,a.classification,byId.get(r.seriesId).role);ids.add(r.id);const key=r.seriesId+':'+q;if(!groups.has(key))groups.set(key,[]);groups.get(key).push({...r,t,v});
 }
 function select(role,q,t){
  const s=byRole.get(role),all=(groups.get(s.id+':'+q)??[]).filter(r=>r.t<=t),visible=all.filter(r=>r.v!==null&&r.v<=t);
  if(!visible.length)return {status:all.length?'availability-missing-or-late':'no-declared-record',id:null,value:null};
  const latest=Math.max(...visible.map(r=>r.t)),top=visible.filter(r=>r.t===latest);
  if(top.length!==1)return {status:'ambiguous-latest',id:null,value:null};
  return {status:top[0].value===null?'explicit-missing':'included',id:top[0].id,value:top[0].value};
 }
 let previousQuarter=null,downRun=0,upRun=0;
 const audit=a.audit.map((x,i)=>{
  const y=b.audit[i],q=qnum(x.quarter),t=instant(x.anchorAt);
  req(x.quarter===y.quarter&&t===instant(y.anchorAt),'same fixed quarterly anchor');
  if(previousQuarter===null||q!==previousQuarter+1){downRun=0;upRun=0;}previousQuarter=q;
  const row={quarter:x.quarter,anchorAt:x.anchorAt,status:'pending',downward:null,upward:null,prices:[]};
  if(x.status==='pending'||y.status==='pending'){downRun=0;upRun=0;return row;}
  const l=y.lags.find(v=>v.lag===0),get=role=>l.inputs.find(v=>v.role===role),prod=x.productivity,price=get('ai-processing-price'),demand=get('ai-service-demand'),power=get('electricity-demand'),capex=get('data-center-capex'),funding=get('funding-rate');
  const down=pattern([prod,price],v=>v===prod?v.value>0:v.value<0);
  const up=pattern([demand,power,capex],v=>v.value>0);
  downRun=down==='pattern-present'?downRun+1:0;upRun=up==='pattern-present'?upRun+1:0;
  row.downward={status:down,consecutiveQuarters:down==='unavailable'?null:downRun,productivityGrowthPct:prod.value,processingPriceChangePct:price.value};
  row.upward={status:up,consecutiveQuarters:up==='unavailable'?null:upRun,demandGrowthPct:demand.value,powerGrowthPct:power.value,nominalCapexGrowthPct:capex.value,fundingRateChangeBp:funding.value};
  row.prices=roles.map(role=>{
   const observations=[select(role,q-2,t),select(role,q-1,t),select(role,q,t)];
   if(observations.some(v=>v.status!=='included'))return {role,status:'excluded',observations,growthPct:null,previousGrowthPct:null,accelerationPp:null,direction:null,downwardCounterexample:null,upwardCounterexample:null};
   const [m,n,z]=observations.map(v=>v.value),growth=100*(z/n-1),prior=100*(n/m-1),acc=growth-prior;
   const direction=acc>1e-10?'accelerating':acc< -1e-10?'decelerating':'unchanged';
   return {role,status:'included',observations,growthPct:growth,previousGrowthPct:prior,accelerationPp:acc,direction,downwardCounterexample:down==='unavailable'?null:down==='pattern-present'&&direction==='accelerating',upwardCounterexample:up==='unavailable'?null:up==='pattern-present'&&direction==='decelerating'};
  });
  row.status=down!=='unavailable'&&up!=='unavailable'&&row.prices.every(v=>v.status==='included')?'common-included':'incomplete';
  return row;
 });
 const included=audit.filter(r=>r.status==='common-included');
 const coverage={};for(const r of audit)coverage[r.status]=(coverage[r.status]??0)+1;
 const patterns={both:0,downwardOnly:0,upwardOnly:0,neither:0};
 for(const r of included){const d=r.downward.status==='pattern-present',u=r.upward.status==='pattern-present';patterns[d&&u?'both':d?'downwardOnly':u?'upwardOnly':'neither']++;}
 const priceContext=roles.map(role=>{const rows=included.map(r=>r.prices.find(v=>v.role===role));return {role,count:rows.length,accelerating:rows.filter(v=>v.direction==='accelerating').length,decelerating:rows.filter(v=>v.direction==='decelerating').length,unchanged:rows.filter(v=>v.direction==='unchanged').length,downwardCounterexamples:rows.filter(v=>v.downwardCounterexample===true).length,upwardCounterexamples:rows.filter(v=>v.upwardCounterexample===true).length};});
 return {format:'INVESTLAB_AI_INFLATION_PRESSURE_REVIEW_V1',classification:a.classification,visibility:'private-local-only',asOf,scopeId:a.scopeId,plannedCount:audit.length,commonCount:included.length,coverage,patterns,priceContext,audit,patternRules:'declared productivity up and processing price down; declared demand, power and nominal capex up',counterexamplesAreDirectionalNotCausal:true,quarterlyAggregationVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,independentSampleVerified:false,causalEffectVerified:false,netPressureScoreComputed:false,inflationContributionComputed:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}

export function inflationDirectionPairs(review){
 const pairs=['both','downwardOnly','upwardOnly','neither'].map(pattern=>({
  pattern,quarters:[],accelerating:0,decelerating:0,flat:0,opposite:[],oneFlat:0
 }));
 for(const w of review.audit){
  if(w.status!=='common-included')continue;
  const down=w.downward.status==='pattern-present',up=w.upward.status==='pattern-present';
  const pair=pairs[down?(up?0:1):(up?2:3)];
  const [cpi,pce]=roles.map(role=>w.prices.find(x=>x.role===role).direction);
  pair.quarters.push(w.quarter);
  if(cpi===pce)pair[cpi==='unchanged'?'flat':cpi]++;
  else if([cpi,pce].includes('unchanged'))pair.oneFlat++;
  else pair.opposite.push({quarter:w.quarter,cpi,pce});
 }
 return pairs;
}
