// Quarterly descriptive association of declared AI adoption and output per hour.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const quarter=q=>typeof q==='string'&&/^(19[9][0-9]|20[0-9][0-9]|2100)-Q[1-4]$/.test(q)?Number(q.slice(0,4))*4+Number(q.slice(-1))-1:null;
const end=q=>Date.UTC(Math.floor(q/4),((q%4)+1)*3,1);
const specs={adoption:['percent-of-declared-population'],productivity:['output-per-hour-index'],gdp:['real-gdp-index','real-gdp-chained-level']};
function url(s,classification,role){
 let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'source URL declaration');
 if(classification==='synthetic')req(u.hostname==='example.org','synthetic source');
 else if(role==='gdp')req(['www.bea.gov','apps.bea.gov'].includes(u.hostname),'declared BEA source');
 else if(role==='productivity')req(['www.bls.gov','data.bls.gov'].includes(u.hostname),'declared BLS source');
 else req(u.hostname!=='example.org','declared adoption source');
}
function correlation(rows,field){
 if(rows.length<3)return null;
 const x=rows.map(r=>r.adoptionChangePp),y=rows.map(r=>r[field]),n=x.length;
 const a=x.reduce((s,v)=>s+v,0)/n,b=y.reduce((s,v)=>s+v,0)/n;
 const xx=x.reduce((s,v)=>s+(v-a)**2,0),yy=y.reduce((s,v)=>s+(v-b)**2,0);
 if(!xx||!yy)return null;
 return Math.max(-1,Math.min(1,x.reduce((s,v,i)=>s+(v-a)*(y[i]-b),0)/Math.sqrt(xx*yy)));
}
const summarize=rows=>({count:rows.length,adoptionProductivityCorrelation:correlation(rows,'productivityGrowthPct'),adoptionGdpCorrelation:correlation(rows,'gdpGrowthPct'),positiveGdpCount:rows.filter(r=>r.gdpGrowthPct>0).length,nonPositiveGdpCount:rows.filter(r=>r.gdpGrowthPct<=0).length});
export function reviewAiProductivityAssociation(p,{consent=false,asOf}={}){
 const cutoff=instant(asOf);
 req(consent===true&&cutoff!==null&&exact(p,['format','classification','design','series','records'])&&p.format==='INVESTLAB_AI_PRODUCTIVITY_ASSOCIATION_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const d=p.design;
 req(exact(d,['scopeId','lags','windows'])&&token(d.scopeId)&&Array.isArray(d.lags)&&d.lags.length>=1&&d.lags.length<=5&&d.lags.every(v=>Number.isInteger(v)&&v>=0&&v<=4)&&new Set(d.lags).size===d.lags.length&&Array.isArray(d.windows)&&d.windows.length>=1&&d.windows.length<=300,'fixed scope and lag design');
 req(Array.isArray(p.series)&&p.series.length===3,'one series for each role');
 const byRole=new Map(),byId=new Map();
 for(const s of p.series){
  req(exact(s,['id','role','scopeId','definitionId','unit','seasonalAdjustment'])&&token(s.id)&&!byId.has(s.id)&&Object.hasOwn(specs,s.role)&&!byRole.has(s.role)&&specs[s.role].includes(s.unit)&&token(s.definitionId)&&['SA','NSA'].includes(s.seasonalAdjustment),'series definition');
  req(s.scopeId===(s.role==='gdp'?'US-national':d.scopeId),'scope identity');
  req(s.role==='adoption'||s.seasonalAdjustment==='SA','quarterly macro SA required');
  byRole.set(s.role,s);byId.set(s.id,s);
 }
 const ids=new Set(),groups=new Map();
 req(Array.isArray(p.records)&&p.records.length<=10000&&p.records.length*d.windows.length*d.lags.length<=600000,'bounded workload');
 for(const r of p.records){
  req(exact(r,['id','seriesId','quarter','publishedAt','availableAt','value','sourceUrl','sourceVersion'])&&token(r.id)&&!ids.has(r.id)&&byId.has(r.seriesId)&&quarter(r.quarter)!==null&&token(r.sourceVersion),'record identity');
  const s=byId.get(r.seriesId),q=quarter(r.quarter),t=instant(r.publishedAt),a=r.availableAt===null?null:instant(r.availableAt);
  req(t!==null&&t>=end(q)&&(r.availableAt===null||a!==null&&a>=t),'quarter publication chronology');
  req(r.value===null||typeof r.value==='number'&&Number.isFinite(r.value)&&(s.role==='adoption'?r.value>=0&&r.value<=100:r.value>=0.000001&&r.value<=1e12),'value range');
  url(r.sourceUrl,p.classification,s.role);ids.add(r.id);const key=s.id+':'+q;if(!groups.has(key))groups.set(key,[]);groups.get(key).push({...r,t,a});
 }
 function value(role,q,t){
  const s=byRole.get(role),all=(groups.get(s.id+':'+q)??[]).filter(r=>r.t<=t),visible=all.filter(r=>r.a!==null&&r.a<=t);
  if(!visible.length)return {status:all.length?'availability-missing-or-late':'no-declared-record',id:null,value:null};
  const latest=Math.max(...visible.map(r=>r.t)),top=visible.filter(r=>r.t===latest);
  if(top.length!==1)return {status:'ambiguous-latest',id:null,value:null};
  return {status:top[0].value===null?'explicit-missing':'included',id:top[0].id,value:top[0].value};
 }
 function change(role,q,t){
  const a=value(role,q-1,t),b=value(role,q,t);
  return {status:a.status==='included'&&b.status==='included'?'included':'excluded',priorStatus:a.status,currentStatus:b.status,evidenceIds:[a.id,b.id].filter(Boolean),value:a.status==='included'&&b.status==='included'?(role==='adoption'?b.value-a.value:100*(b.value/a.value-1)):null};
 }
 const windows=[];let previous=-Infinity,previousAnchor=-Infinity;
 for(const w of d.windows){
  req(exact(w,['quarter','anchorAt'])&&quarter(w.quarter)!==null&&instant(w.anchorAt)!==null,'window schema');
  const q=quarter(w.quarter),t=instant(w.anchorAt);
  req(q>previous&&t>previousAnchor&&t>=end(q)&&t<end(q+2),'ordered distinct quarters and bounded anchor');previous=q;previousAnchor=t;windows.push({...w,q,t});
 }
 const audit=windows.map(w=>{
  const row={quarter:w.quarter,anchorAt:w.anchorAt,status:'pending',productivity:null,gdp:null,lags:[]};
  if(w.t>cutoff)return row;
  row.productivity=change('productivity',w.q,w.t);row.gdp=change('gdp',w.q,w.t);
  row.lags=d.lags.map(lag=>{const adoption=change('adoption',w.q-lag,w.t);return {lag,status:row.productivity.status==='included'&&row.gdp.status==='included'&&adoption.status==='included'?'included':'excluded',adoption,adoptionChangePp:adoption.value,productivityGrowthPct:row.productivity.value,gdpGrowthPct:row.gdp.value};});
  row.status=row.lags.every(v=>v.status==='included')?'common-included':row.lags.some(v=>v.status==='included')?'partial':'excluded';return row;
 });
 const common=audit.filter(r=>r.status==='common-included');
 const results=d.lags.map(lag=>{
  const rows=audit.flatMap(r=>r.lags.filter(x=>x.lag===lag&&x.status==='included')),paired=common.flatMap(r=>r.lags.filter(x=>x.lag===lag));
  return {lag,allIncluded:summarize(rows),commonIncluded:summarize(paired),commonByGdpDirection:{positive:summarize(paired.filter(x=>x.gdpGrowthPct>0)),nonPositive:summarize(paired.filter(x=>x.gdpGrowthPct<=0))}};
 });
 const coverage={};for(const r of audit)coverage[r.status]=(coverage[r.status]??0)+1;
 return {format:'INVESTLAB_AI_PRODUCTIVITY_ASSOCIATION_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,scopeId:d.scopeId,plannedCount:audit.length,commonCount:common.length,coverage,audit,results,adoptionChangeUnit:'percentage-points',growthUnit:'quarter-over-quarter-nonannualized-percent',gdpIsNationalContextNotScopeMatched:true,gdpDirectionIsNotRecessionClassification:true,minimumCorrelationCount:3,minimumNotStatisticalAdequacy:true,definitionEquivalenceVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,independentSampleVerified:false,confoundersControlled:false,causalEffectVerified:false,optimalLagSelected:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}

// Hold the quarter set fixed across lags. Do not pick a lag from these comparisons.
export function productivitySensitivity(review){
 const common=review.audit.filter(r=>r.status==='common-included');
 return review.results.map(result=>{
  const rows=common.map(r=>r.lags.find(v=>v.lag===result.lag));
  const full=result.commonIncluded.adoptionProductivityCorrelation;
  const dropped=rows.map((_,i)=>({quarter:common[i].quarter,
   correlation:correlation(rows.filter((_,j)=>i!==j),'productivityGrowthPct')}));
  const valid=dropped.filter(d=>d.correlation!==null);
  const values=valid.map(d=>d.correlation);
  return {lag:result.lag,count:rows.length,valid:valid.length,
   min:values.length?Math.min(...values):null,max:values.length?Math.max(...values):null,
   reversed:full===null?[]:valid.filter(d=>d.correlation*full<0).map(d=>d.quarter)};
 });
}
