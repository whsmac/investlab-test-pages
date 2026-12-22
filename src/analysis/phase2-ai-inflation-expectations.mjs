// Separate rolling-horizon survey expectations and market inflation compensation.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {reviewAiProductivityAssociation} from './phase2-ai-productivity-association.mjs';
import {reviewFedMemberHistory} from './phase2-fed-member-history.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const qnum=q=>typeof q==='string'&&/^(19[9][0-9]|20[0-9][0-9]|2100)-Q[1-4]$/.test(q)?Number(q.slice(0,4))*4+Number(q.slice(-1))-1:null;
const end=q=>Date.UTC(Math.floor(q/4),((q%4)+1)*3,1);
const roles=['market-compensation','survey-expectation','cpi'];
const sign=x=>x>1e-10?'up':x< -1e-10?'down':'unchanged';
function source(s,classification,role){
 let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'declared URL');
 req(classification==='synthetic'?u.hostname==='example.org':role==='cpi'?['www.bls.gov','data.bls.gov'].includes(u.hostname):u.hostname!=='example.org','source domain');
}
export function reviewAiInflationExpectations(p,{consent=false,asOf}={}){
 const cutoff=instant(asOf);
 req(consent===true&&cutoff!==null&&exact(p,['format','productivity','policyEvidence','expectations'])&&p.format==='INVESTLAB_AI_INFLATION_EXPECTATIONS_LOCAL_V1','local consent/schema');
 const a=reviewAiProductivityAssociation(p.productivity,{consent:true,asOf});
 const fed=reviewFedMemberHistory(p.policyEvidence,{consent:true,asOf});
 req(fed.classification===a.classification&&p.productivity.design.lags.includes(0)&&p.policyEvidence.records.length*a.audit.length<=600000,'matching classification and bounded study');
 const c=p.expectations;
 req(exact(c,['series','records'])&&Array.isArray(c.series)&&c.series.length===3&&Array.isArray(c.records)&&c.records.length<=10000&&c.records.length*a.audit.length<=600000,'declared series');
 const byId=new Map(),byRole=new Map(),ids=new Set(),groups=new Map();
 for(const s of c.series){
  req(exact(s,['id','role','definitionId','scopeId','measure','unit','horizonQuarters','aggregation'])&&token(s.id)&&!byId.has(s.id)&&roles.includes(s.role)&&!byRole.has(s.role)&&token(s.definitionId)&&s.scopeId==='US-national'&&s.measure==='all-items-cpi-u','definition');
  req(s.role==='cpi'?s.unit==='price-index'&&s.horizonQuarters===0&&s.aggregation==='quarterly-average-nsa-declared':s.unit==='percent'&&s.horizonQuarters===4&&s.aggregation==='quarter-end-origin-declared','horizon/unit distinction');
  byId.set(s.id,s);byRole.set(s.role,s);
 }
 for(const r of c.records){
  req(exact(r,['id','seriesId','quarter','publishedAt','availableAt','value','sourceUrl','sourceVersion'])&&token(r.id)&&!ids.has(r.id)&&byId.has(r.seriesId)&&qnum(r.quarter)!==null&&token(r.sourceVersion),'record identity');
  const s=byId.get(r.seriesId),q=qnum(r.quarter),t=instant(r.publishedAt),v=r.availableAt===null?null:instant(r.availableAt);
  req(t!==null&&t>=end(q)&&(r.availableAt===null||v!==null&&v>=t)&&(r.value===null||typeof r.value==='number'&&Number.isFinite(r.value)&&(s.role==='cpi'?r.value>=0.000001&&r.value<=1e12:r.value>=-100&&r.value<=100)),'publication chronology/value');
  source(r.sourceUrl,a.classification,s.role);ids.add(r.id);const key=r.seriesId+':'+q;if(!groups.has(key))groups.set(key,[]);groups.get(key).push({...r,t,v});
 }
 function select(role,q,t){
  const s=byRole.get(role),all=(groups.get(s.id+':'+q)??[]).filter(r=>r.t<=t),vis=all.filter(r=>r.v!==null&&r.v<=t);
  const out={status:'no-declared-record',id:null,value:null};
  if(!vis.length)return {...out,status:all.length?'availability-missing-or-late':'no-declared-record'};
  const latest=Math.max(...vis.map(r=>r.t)),top=vis.filter(r=>r.t===latest);
  if(top.length!==1)return {...out,status:'ambiguous-latest'};
  return {status:top[0].value===null?'explicit-missing':'included',id:top[0].id,value:top[0].value};
 }
 function actual(q,t){
  const base=select('cpi',q-4,t),current=select('cpi',q,t),ok=base.status==='included'&&current.status==='included';
  return {status:ok?'included':'excluded',base,current,value:ok?100*(current.value/base.value-1):null};
 }
 const audit=a.audit.map(w=>{
  const q=qnum(w.quarter),t=instant(w.anchorAt);
  const row={quarter:w.quarter,anchorAt:w.anchorAt,status:'pending-anchor',productivityGrowthPct:null,adoptionChangePp:null,policyContext:null,knownInflation:null,outcome:null,expectations:[]};
  if(t>cutoff)return row;
  const l=w.lags.find(v=>v.lag===0);
  row.productivityGrowthPct=w.productivity.value;row.adoptionChangePp=l.adoptionChangePp;
  row.knownInflation=actual(q,t);
  // Same-quarter policy statements available at the anchor; latest per member.
  // Votes and conflicting/unclassified latest statements remain separate.
  const h=reviewFedMemberHistory(p.policyEvidence,{consent:true,asOf:w.anchorAt});
  const counts={hawkish:0,neutral:0,dovish:0,unclassifiedOrConflicting:0};
  for(const m of h.members){
   const last=m.stanceHistory.filter(s=>instant(s.publishedAt)>=end(q-1)&&instant(s.publishedAt)<end(q)).at(-1);
   if(last)counts[last.status==='declared'?last.stance:'unclassifiedOrConflicting']++;
  }
  row.policyContext={status:Object.values(counts).some(Boolean)?'declared-statements':'no-declared-statements',counts,declaredVotes:h.members.reduce((s,m)=>s+m.records.filter(r=>r.kind==='vote'&&instant(r.publishedAt)>=end(q-1)&&instant(r.publishedAt)<end(q)).length,0)};
  const outcome=end(q+4)>cutoff?{status:'pending-target',value:null}:actual(q+4,cutoff);
  row.outcome=outcome;
  for(const role of roles.slice(0,2)){
   const prior=select(role,q-1,t),current=select(role,q,t),ok=prior.status==='included'&&current.status==='included';
   const delta=ok?current.value-prior.value:null;
   const eligible=ok&&row.knownInflation.status==='included'&&outcome.status==='included'&&row.productivityGrowthPct!==null&&row.adoptionChangePp!==null;
   const actualDelta=eligible?outcome.value-row.knownInflation.value:null;
   row.expectations.push({role,status:eligible?'included':outcome.status==='pending-target'?'pending-target':'excluded',prior,current,rollingExpectationChangePp:delta,futureInflationChangePp:actualDelta,directionAgreement:eligible?sign(delta)===sign(actualDelta):null,oppositeDirection:eligible?sign(delta)!=='unchanged'&&sign(actualDelta)!=='unchanged'&&sign(delta)!==sign(actualDelta):null,levelGapPp:eligible?current.value-outcome.value:null,marketRiskLiquidityPremiumUnresolved:role==='market-compensation'});
  }
  row.status=row.expectations.every(x=>x.status==='included')?'common-included':row.expectations.some(x=>x.status==='included')?'partial':outcome.status==='pending-target'?'pending-target':'excluded';
  return row;
 });
 const common=audit.filter(r=>r.status==='common-included');
 const results=roles.slice(0,2).map(role=>{
  const summary=rows=>{const x=rows.flatMap(r=>r.expectations.filter(e=>e.role===role&&e.status==='included').map(e=>({e,r})));
   return {count:x.length,agreementCount:x.filter(({e})=>e.directionAgreement).length,oppositeCount:x.filter(({e})=>e.oppositeDirection).length,productivityUpAdoptionUpExpectationDownCount:x.filter(({e,r})=>r.productivityGrowthPct>0&&r.adoptionChangePp>0&&e.rollingExpectationChangePp<0).length};};
  return {role,allIncluded:summary(audit),commonIncluded:summary(common)};
 });
 const coverage={};for(const w of audit)coverage[w.status]=(coverage[w.status]??0)+1;
 return {format:'INVESTLAB_AI_INFLATION_EXPECTATIONS_REVIEW_V1',classification:a.classification,visibility:'private-local-only',asOf,plannedCount:audit.length,commonCount:common.length,coverage,audit,results,rollingHorizonQuarters:4,marketCompensationIsNotPureExpectation:true,marketPremiumAdjustmentApplied:false,realizedVintageAtReviewCutoff:true,overlappingTargetsAreNotIndependent:true,policyStatementIsNotDecision:true,policyEffectVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,horizonEquivalenceVerified:false,causalEffectVerified:false,forecastSkillVerified:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}

// Reserve planned forward windows before looking at completeness or errors.
export function expectationPairs(review){
 let until=-Infinity,owner=null;
 const audit=review.audit.map(w=>{
  const start=qnum(w.quarter);
  if(w.status==='pending-anchor')return {quarter:w.quarter,status:w.status};
  if(start<until)return {quarter:w.quarter,status:'overlap',owner};
  until=start+4;owner=w.quarter;
  if(w.status!=='common-included')return {quarter:w.quarter,status:w.status};
  const [market,survey]=roles.slice(0,2).map(role=>w.expectations.find(e=>e.role===role));
  return {quarter:w.quarter,status:'included',market:Math.abs(market.levelGapPp),
   survey:Math.abs(survey.levelGapPp),marketHit:market.directionAgreement,surveyHit:survey.directionAgreement};
 });
 const included=audit.filter(w=>w.status==='included');
 const mae=key=>included.length?included.reduce((s,w)=>s+w[key]/included.length,0):null;
 return {audit,n:included.length,overlap:audit.filter(w=>w.status==='overlap').length,
  marketMae:mae('market'),surveyMae:mae('survey'),
  marketOnly:included.filter(w=>w.marketHit&&!w.surveyHit).length,
  surveyOnly:included.filter(w=>!w.marketHit&&w.surveyHit).length,
  both:included.filter(w=>w.marketHit&&w.surveyHit).length,
  neither:included.filter(w=>!w.marketHit&&!w.surveyHit).length};
}
