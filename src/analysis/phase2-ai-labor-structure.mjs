// Private descriptive labor structure comparison; no causal attribution.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(x,m)=>{if(!x)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const qnum=q=>typeof q==='string'&&/^(19[9][0-9]|20[0-9][0-9]|2100)-Q[1-4]$/.test(q)?Number(q.slice(0,4))*4+Number(q.slice(-1))-1:null;
const end=q=>Date.UTC(Math.floor(q/4),((q%4)+1)*3,1);
const sectorRoles={'adoption':['percent-of-declared-population','pp'],'employment':['quarter-average-jobs','pct'],'openings':['quarter-average-openings','pct'],'wages':['nominal-usd-per-hour','pct'],'productivity':['output-per-hour-index','pct']};
const nationalRoles={'unemployment':['quarter-average-percent','pp'],'initial-claims':['quarter-average-weekly-claims','pct'],'gdp':['real-gdp-index','pct']};
const roles={...sectorRoles,...nationalRoles};
const direction=x=>x>0?'up':x<0?'down':'unchanged';
function source(s,classification,role){
 let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'declared source URL');
 if(classification==='synthetic')req(u.hostname==='example.org','synthetic source');
 else if(role==='gdp')req(['www.bea.gov','apps.bea.gov'].includes(u.hostname),'declared GDP source');
 else if(role==='initial-claims')req(['www.dol.gov','oui.doleta.gov','www.oui.doleta.gov'].includes(u.hostname),'declared claims source');
 else if(['unemployment','employment','openings','wages','productivity'].includes(role))req(['www.bls.gov','data.bls.gov'].includes(u.hostname),'declared BLS source');
 else req(u.hostname!=='example.org','declared adoption source');
}
export function reviewAiLaborStructure(p,{consent=false,asOf}={}){
 const cutoff=instant(asOf);
 req(consent===true&&cutoff!==null&&exact(p,['format','classification','series','records','design'])&&p.format==='INVESTLAB_AI_LABOR_STRUCTURE_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const d=p.design;
 req(exact(d,['sectorIds','windows','lags'])&&Array.isArray(d.sectorIds)&&d.sectorIds.length>=2&&d.sectorIds.length<=12&&d.sectorIds.every(x=>token(x)&&x!=='US-national')&&new Set(d.sectorIds).size===d.sectorIds.length&&Array.isArray(d.windows)&&d.windows.length>=1&&d.windows.length<=300&&Array.isArray(d.lags)&&d.lags.length>=1&&d.lags.length<=5&&d.lags.every(x=>Number.isInteger(x)&&x>=0&&x<=4)&&new Set(d.lags).size===d.lags.length,'fixed sectors/windows/lags');
 req(Array.isArray(p.series)&&p.series.length===d.sectorIds.length*5+3,'complete declared roster');
 const byId=new Map(),byKey=new Map();
 for(const s of p.series){
  req(exact(s,['id','role','scopeId','definitionId','unit','seasonalAdjustment','aggregationId'])&&token(s.id)&&!byId.has(s.id)&&Object.hasOwn(roles,s.role)&&s.unit===roles[s.role][0]&&token(s.definitionId)&&token(s.aggregationId)&&['SA','NSA'].includes(s.seasonalAdjustment),'series definition');
  req(Object.hasOwn(nationalRoles,s.role)?s.scopeId==='US-national':d.sectorIds.includes(s.scopeId),'sector vs national scope');
  req(s.role==='adoption'||s.seasonalAdjustment==='SA','seasonally adjusted labor and macro input');
  const key=s.scopeId+':'+s.role;req(!byKey.has(key),'duplicate scope/role');byKey.set(key,s);byId.set(s.id,s);
 }
 for(const id of d.sectorIds)req(Object.keys(sectorRoles).every(k=>byKey.has(id+':'+k)),'missing sector role');
 req(Object.keys(nationalRoles).every(k=>byKey.has('US-national:'+k)),'missing national role');
 req(Array.isArray(p.records)&&p.records.length<=20000&&p.records.length*d.windows.length*d.lags.length<=1200000,'bounded workload');
 const ids=new Set(),groups=new Map();
 for(const r of p.records){
  req(exact(r,['id','seriesId','quarter','publishedAt','availableAt','value','sourceUrl','sourceVersion','observationType'])&&token(r.id)&&!ids.has(r.id)&&byId.has(r.seriesId)&&qnum(r.quarter)!==null&&token(r.sourceVersion)&&['observed-declared','forecast-declared'].includes(r.observationType),'record identity');
  const s=byId.get(r.seriesId),q=qnum(r.quarter),t=instant(r.publishedAt),a=r.availableAt===null?null:instant(r.availableAt);
  req(t!==null&&(r.observationType!=='observed-declared'||t>=end(q))&&(r.availableAt===null||a!==null&&a>=t),'publication chronology');
  req(r.value===null||typeof r.value==='number'&&Number.isFinite(r.value)&&(roles[s.role][1]==='pp'?r.value>=0&&r.value<=100:r.value>=0.000001&&r.value<=1e12),'value range');
  source(r.sourceUrl,p.classification,s.role);ids.add(r.id);const key=s.id+':'+q;if(!groups.has(key))groups.set(key,[]);groups.get(key).push({...r,t,a});
 }
 function select(s,q,t){
  const all=(groups.get(s.id+':'+q)??[]).filter(r=>r.t<=t),obs=all.filter(r=>r.observationType==='observed-declared'),visible=obs.filter(r=>r.a!==null&&r.a<=t);
  const base={status:'no-declared-observation',id:null,value:null};
  if(!visible.length)return {...base,status:obs.length?'availability-missing-or-late':all.some(r=>r.observationType==='forecast-declared'&&r.a!==null&&r.a<=t)?'forecast-only':'no-declared-observation'};
  const latest=Math.max(...visible.map(r=>r.t)),top=visible.filter(r=>r.t===latest);
  if(top.length!==1)return {...base,status:'ambiguous-latest'};
  return {status:top[0].value===null?'explicit-missing':'included',id:top[0].id,value:top[0].value};
 }
 function change(scope,role,q,t){
  const s=byKey.get(scope+':'+role),prior=select(s,q-1,t),current=select(s,q,t),ok=prior.status==='included'&&current.status==='included',pp=roles[role][1]==='pp';
  const value=ok?(pp?current.value-prior.value:100*(current.value/prior.value-1)):null;
  return {role,status:ok?'included':'excluded',unit:pp?'percentage-point-change':'quarter-over-quarter-nonannualized-percent',prior,current,value,direction:ok?direction(value):null};
 }
 let prev=-Infinity,prevT=-Infinity;
 const audit=d.windows.map(w=>{
  req(exact(w,['quarter','anchorAt'])&&qnum(w.quarter)!==null&&instant(w.anchorAt)!==null,'window identity');
  const q=qnum(w.quarter),t=instant(w.anchorAt);req(q>prev&&t>prevT&&t>=end(q)&&t<end(q+2),'ordered quarters and bounded anchor');prev=q;prevT=t;
  const row={quarter:w.quarter,anchorAt:w.anchorAt,status:'pending',national:[],lags:[]};if(t>cutoff)return row;
  row.national=Object.keys(nationalRoles).map(role=>change('US-national',role,q,t));
  const contextComplete=row.national.every(x=>x.status==='included');
  row.lags=d.lags.map(lag=>{
   const sectors=d.sectorIds.map(sectorId=>{
    const measures=Object.keys(sectorRoles).map(role=>change(sectorId,role,role==='adoption'?q-lag:q,t)),get=k=>measures.find(x=>x.role===k);
    const a=get('adoption'),e=get('employment'),p=get('productivity');
    const pattern=[a,e,p].some(x=>x.status!=='included')?'unavailable':a.value<=0?'adoption-not-increasing':p.value>0&&e.value<0?'adoption-up-productivity-up-employment-down':p.value>0&&e.value>0?'adoption-up-productivity-up-employment-up':'other-observed-pattern';
    return {sectorId,status:contextComplete&&measures.every(x=>x.status==='included')?'included':'excluded',measures,pattern};
   });
   return {lag,status:sectors.every(s=>s.status==='included')?'common-included':sectors.some(s=>s.status==='included')?'partial':'excluded',sectors};
  });
  row.status=row.lags.every(l=>l.status==='common-included')?'common-included':row.lags.some(l=>l.status!=='excluded')?'partial':'excluded';return row;
 });
 const results=d.lags.map(lag=>{
  const common=audit.filter(r=>r.lags.some(l=>l.lag===lag&&l.status==='common-included'));
  return {lag,commonCount:common.length,sectors:d.sectorIds.map(sectorId=>{
   const summary=rows=>{const included=rows.flatMap(r=>r.lags.filter(l=>l.lag===lag).flatMap(l=>l.sectors.filter(s=>s.sectorId===sectorId&&s.status==='included').map(s=>({s,r}))));
    const patterns={};for(const {s} of included)patterns[s.pattern]=(patterns[s.pattern]??0)+1;
    return {count:included.length,patterns,positiveGdpCount:included.filter(({r})=>r.national.find(x=>x.role==='gdp').value>0).length,nonPositiveGdpCount:included.filter(({r})=>r.national.find(x=>x.role==='gdp').value<=0).length};
   };
   return {sectorId,allIncluded:summary(audit),commonIncluded:summary(common)};
  })};
 });
 const coverage={};for(const row of audit)coverage[row.status]=(coverage[row.status]??0)+1;
 return {format:'INVESTLAB_AI_LABOR_STRUCTURE_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,plannedCount:audit.length,coverage,audit,results,nationalIndicatorsAreContextOnly:true,employmentNetChangeIsNotGrossJobsCreatedOrLost:true,nominalWagesAreNotRealWages:true,gdpDirectionIsNotRecessionClassification:true,definitionEquivalenceVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,independentSampleVerified:false,causalEffectVerified:false,jobDisplacementVerified:false,optimalLagSelected:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}

export function laborDivergence(review){
 const common=review.audit.filter(w=>w.status==='common-included');
 return review.results.map(({lag})=>{
  const rows=common.map(w=>{
   const sectors=w.lags.find(x=>x.lag===lag).sectors;
   const growing=[],shrinking=[],flat=[];
   for(const s of sectors){
    const value=role=>s.measures.find(m=>m.role===role).value;
    if(value('adoption')<=0||value('productivity')<=0)continue;
    const jobs=value('employment');
    (jobs>0?growing:jobs<0?shrinking:flat).push({sector:s.sectorId,jobs,openings:value('openings'),wages:value('wages')});
   }
   return {quarter:w.quarter,growing,shrinking,flat,split:growing.length>0&&shrinking.length>0};
  });
  return {lag,rows,splitCount:rows.filter(w=>w.split).length};
 });
}
