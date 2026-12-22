// Conditional descriptive evidence, not scenario probabilities or forecast issuance.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {LONG_HORIZONS,scenarioTargetDate} from './phase2-long-scenarios.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const tok=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const qnum=q=>typeof q==='string'&&/^(20[0-9][0-9]|2100)-Q[1-4]$/.test(q)?Number(q.slice(0,4))*4+Number(q.slice(-1))-1:null;
const end=q=>Date.UTC(Math.floor(q/4),((q%4)+1)*3,1);
const spec=Object.freeze({'labor-productivity':['US-national','output-per-hour-index',0.000001,1e9],'core-cpi':['US-national','SA-quarter-average-price-index',0.000001,1e9],'core-pce':['US-national','SA-quarter-average-price-index',0.000001,1e9],'ai-processing-price':['AI-declared','constant-quality-nominal-price',0.000001,1e12],'ai-capex':['AI-declared','nominal-usd',0.000001,1e15],'ai-demand':['AI-declared','constant-definition-task-count',0.000001,1e15],'unemployment':['US-national','SA-quarter-average-percent',0,100],'hy-oas':['US-credit-market','basis-points',-1000,30000],'policy-rate':['US-national','quarter-end-upper-target-bp',0,3000],'ai-growth-expectation':['AI-declared','fixed-horizon-expected-growth-percent',-100,10000]});
const roles=Object.keys(spec);
const rulebook={
 'productivity-price-stability':[['labor-productivity','up'],['ai-processing-price','down'],['core-cpi','decelerating'],['core-pce','decelerating']],
 'ai-inflation-persistence':[['ai-capex','up'],['ai-demand','up'],['core-cpi','accelerating'],['core-pce','accelerating']],
 'credit-employment-deterioration':[['hy-oas','up'],['unemployment','up']],
 'ai-expectation-collapse-candidate':[['ai-growth-expectation','down'],['ai-demand','down']]
};
function source(s,c){let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&(c==='synthetic'?u.hostname==='example.org':u.hostname!=='example.org'),'source declaration')}
export function reviewCompoundMacroScenarios(p,{consent=false,asOf}={}){
 const cutoff=instant(asOf);req(consent===true&&cutoff!==null&&exact(p,['format','classification','design','series','records'])&&p.format==='INVESTLAB_COMPOUND_MACRO_SCENARIOS_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local schema/consent');
 const d=p.design;req(exact(d,['ticker','baseDate','aiScopeId','windows'])&&['NDX','SPX'].includes(d.ticker)&&tok(d.aiScopeId)&&!['US-national','US-credit-market','AI-declared'].includes(d.aiScopeId)&&d.baseDate===new Date(cutoff).toISOString().slice(0,10)&&Array.isArray(d.windows)&&d.windows.length>=1&&d.windows.length<=300,'same outlook anchor and declared scope');
 const horizons=LONG_HORIZONS.map(months=>({ticker:d.ticker,baseDate:d.baseDate,months,targetDate:scenarioTargetDate(d.baseDate,months),scenarioIds:Object.keys(rulebook),probability:null,indexTarget:null,forecastAdjustment:null}));
 req(Array.isArray(p.series)&&p.series.length===roles.length&&Array.isArray(p.records)&&p.records.length<=20000,'bounded declared series');
 const byId=new Map(),byRole=new Map(),groups=new Map(),ids=new Set();
 for(const s of p.series){req(exact(s,['id','role','scopeId','unit','definitionId','providerId','aggregationId'])&&tok(s.id)&&!byId.has(s.id)&&Object.hasOwn(spec,s.role)&&!byRole.has(s.role)&&tok(s.definitionId)&&tok(s.providerId)&&tok(s.aggregationId),'series identity');const [scope,unit]=spec[s.role];req(s.scopeId===(scope==='AI-declared'?d.aiScopeId:scope)&&s.unit===unit,'scope and unit');byId.set(s.id,s);byRole.set(s.role,s)}
 for(const r of p.records){
  req(exact(r,['id','seriesId','quarter','kind','publishedAt','availableAt','value','sourceUrl','sourceVersion'])&&tok(r.id)&&!ids.has(r.id)&&byId.has(r.seriesId)&&qnum(r.quarter)!==null&&['observed','expectation','forecast'].includes(r.kind)&&tok(r.sourceVersion),'record identity');
  const s=byId.get(r.seriesId),q=qnum(r.quarter),t=instant(r.publishedAt),a=r.availableAt===null?null:instant(r.availableAt),[,,min,max]=spec[s.role];
  req(t!==null&&(r.kind==='forecast'||t>=end(q))&&(r.availableAt===null||a!==null&&a>=t)&&(r.value===null||typeof r.value==='number'&&Number.isFinite(r.value)&&r.value>=min&&r.value<=max),'record chronology/value');
  req(r.kind==='forecast'||(s.role==='ai-growth-expectation'?r.kind==='expectation':r.kind==='observed'),'expectation not actual observation');
  source(r.sourceUrl,p.classification);ids.add(r.id);if(r.kind!=='forecast'){const key=s.id+':'+q;if(!groups.has(key))groups.set(key,[]);groups.get(key).push({...r,t,a})}
 }
 function pick(role,q,t){const all=(groups.get(byRole.get(role).id+':'+q)??[]).filter(r=>r.t<=t),v=all.filter(r=>r.a!==null&&r.a<=t);if(!v.length)return {status:all.length?'unavailable':'no-record',id:null,value:null};const latest=Math.max(...v.map(r=>r.t)),top=v.filter(r=>r.t===latest);if(top.length!==1)return {status:'ambiguous',id:null,value:null};return {status:top[0].value===null?'missing':'included',id:top[0].id,value:top[0].value}}
 let prev=-Infinity,prevT=-Infinity;const audit=d.windows.map(w=>{
  req(exact(w,['quarter','anchorAt'])&&qnum(w.quarter)!==null&&instant(w.anchorAt)!==null,'window identity');const q=qnum(w.quarter),t=instant(w.anchorAt);req(q>prev&&t>prevT&&t>=end(q)&&t<end(q+2),'ordered bounded anchors');prev=q;prevT=t;
  const row={quarter:w.quarter,anchorAt:w.anchorAt,status:'pending',measures:[],scenarios:[],policyContext:null};if(t>cutoff)return row;
  row.measures=roles.map(role=>{const inflation=['core-cpi','core-pce'].includes(role),obs=(inflation?[q-2,q-1,q]:[q-1,q]).map(n=>pick(role,n,t)),ok=obs.every(x=>x.status==='included');let value=null,direction=null,unit=inflation?'growth-acceleration-pp':['unemployment','ai-growth-expectation'].includes(role)?'percentage-point-change':['hy-oas','policy-rate'].includes(role)?'basis-point-change':'quarterly-percent-change';
   if(ok){const v=obs.map(x=>x.value);value=inflation?100*(v[2]/v[1]-v[1]/v[0]):unit==='quarterly-percent-change'?100*(v[1]/v[0]-1):v[1]-v[0];direction=value>1e-9?(inflation?'accelerating':'up'):value< -1e-9?(inflation?'decelerating':'down'):'unchanged'}return {role,status:ok?'included':'excluded',observations:obs,value,unit,direction}});
  const by=Object.fromEntries(row.measures.map(m=>[m.role,m]));row.policyContext=by['policy-rate'].direction;
  row.scenarios=Object.entries(rulebook).map(([id,conditions])=>{const checks=conditions.map(([role,expected])=>({role,expected,actual:by[role].direction,match:by[role].status==='included'?by[role].direction===expected:null}));return {id,status:checks.some(c=>c.match===null)?'unavailable':checks.every(c=>c.match)?'pattern-present':'other-observed-pattern',checks}});
  row.status=row.measures.every(m=>m.status==='included')?'common-included':'incomplete';return row
 });
 const observed=audit.filter(r=>r.status!=='pending'),common=audit.filter(r=>r.status==='common-included');
 const summarize=rows=>Object.keys(rulebook).map(id=>{const a=rows.map(r=>r.scenarios.find(s=>s.id===id));return {id,availableCount:a.filter(s=>s.status!=='unavailable').length,presentCount:a.filter(s=>s.status==='pattern-present').length,otherCount:a.filter(s=>s.status==='other-observed-pattern').length,unavailableCount:a.filter(s=>s.status==='unavailable').length}});
 const latest=observed.at(-1);return {creditEmployment:creditEmploymentHistory(observed),format:'INVESTLAB_COMPOUND_MACRO_SCENARIOS_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,ticker:d.ticker,baseDate:d.baseDate,plannedCount:audit.length,commonCount:common.length,allObserved:summarize(observed),commonObserved:summarize(common),multiplePatternsCount:common.filter(r=>r.scenarios.filter(s=>s.status==='pattern-present').length>1).length,latestQuarter:latest?.quarter??null,latestScenarioEvidence:latest?.scenarios??[],horizons,audit,scenariosNonExclusive:true,expectationDeclineNotProofOfCollapse:true,policyDirectionContextOnly:true,forecastExcludedCount:p.records.filter(r=>r.kind==='forecast').length,sourceIdentityVerified:false,firstAvailableVerified:false,definitionEquivalenceVerified:false,empiricalValidityVerified:false,causalEffectVerified:false,probability:null,indexTarget:null,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0}
}


// Only the two declared inputs determine the quarterly sequence. Never bridge gaps
// or call a change of vintage in the shared quarter a fresh lead.
function creditEmploymentHistory(observed){
 const rows=[],counts={};
 const pair=r=>['hy-oas','unemployment'].map(role=>r.measures.find(x=>x.role===role));
 for(const [i,current] of observed.entries()){
  const prev=observed[i-1],now=pair(current);
  const prior=prev?pair(prev):null;
  const available=now.every(m=>m.status==='included');
  const joint=available?now.every(m=>m.direction==='up'):null;
  let state;
  if(!available)state='missing';
  else if(!joint)state='not-joint';
  else if(!prev)state='no-prior';
  else if(qnum(current.quarter)!==qnum(prev.quarter)+1)state='gap';
  else if(prior.some(m=>m.status!=='included'))state='prior-missing';
  else if(now.some((m,j)=>m.observations[0].id!==prior[j].observations[1].id))state='revised';
  else{
   const [credit,labor]=prior.map(m=>m.direction==='up');
   state=credit?(labor?'continuing':'credit-first'):(labor?'labor-first':'together');
  }
  counts[state]=(counts[state]??0)+1;
  const run=joint===true?(state==='continuing'?rows.at(-1).run+1:1):joint===false?0:null;
  rows.push({quarter:current.quarter,priorQuarter:prev?.quarter??null,state,joint,run,
   spreadBp:now[0].value,unemploymentPp:now[1].value,policy:current.policyContext,
   common:current.status==='common-included',
   stability:current.scenarios.find(x=>x.id==='productivity-price-stability').status});
 }
 const jointRows=rows.filter(x=>x.joint);
 return {rows,counts,jointCount:jointRows.length,
  comparableStarts:['credit-first','labor-first','together'].reduce((n,k)=>n+(counts[k]??0),0),
  concurrentStability:jointRows.filter(x=>x.stability==='pattern-present').length,
  stabilityUnknown:jointRows.filter(x=>x.stability==='unavailable').length,
  commonJoint:jointRows.filter(x=>x.common).length};
}

// Compare each hypothesis separately, without carrying a signal across a gap.
export function scenarioTransitions(review){
 const rows=[];
 let prior=null;
 for(const w of review.audit){
  if(w.status==='pending')continue;
  for(const s of w.scenarios){
   const prev=prior?.scenarios.find(x=>x.id===s.id);
   const contiguous=prior&&qnum(w.quarter)===qnum(prior.quarter)+1;
   let state='unknown';
   if(contiguous&&prev&&prev.status!=='unavailable'&&s.status!=='unavailable'){
    const was=prev.status==='pattern-present',now=s.status==='pattern-present';
    state=now?(was?'continued':'entered'):(was?'left':'absent');
   }
   rows.push({quarter:w.quarter,id:s.id,state});
  }
  prior=w;
 }
 return Object.keys(rulebook).map(id=>{
  const own=rows.filter(r=>r.id===id),quarters=state=>own.filter(r=>r.state===state).map(r=>r.quarter);
  return {id,entered:quarters('entered'),left:quarters('left'),continued:quarters('continued'),absent:quarters('absent'),unknown:quarters('unknown')};
 });
}
