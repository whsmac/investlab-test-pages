// Compare within declared identical quality, unit, scope and cost basis only.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const qnum=q=>typeof q==='string'&&/^(19[9][0-9]|20[0-9][0-9]|2100)-Q[1-4]$/.test(q)?Number(q.slice(0,4))*4+Number(q.slice(-1))-1:null;
const end=q=>Date.UTC(Math.floor(q/4),((q%4)+1)*3,1);
const roles={
 'inference-price':['usd-per-million-input-tokens','usd-per-million-output-tokens','usd-per-task'],
 'inference-production-cost':['usd-per-million-input-tokens','usd-per-million-output-tokens','usd-per-task'],
 'training-price':['usd-per-training-run'],
 'training-production-cost':['usd-per-training-run'],
 'enterprise-unit-production-cost':['usd-per-output-unit'],
 'unit-labor-cost':['unit-labor-cost-index']
};
function url(s,classification,role){
 let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'declared source URL');
 if(classification==='synthetic')req(u.hostname==='example.org','synthetic domain');
 else if(role==='unit-labor-cost')req(['www.bls.gov','data.bls.gov'].includes(u.hostname),'declared BLS source');
 else req(u.hostname!=='example.org','declared source');
}
export function reviewAiUnitCosts(p,{consent=false,asOf}={}){
 const cutoff=instant(asOf);
 req(consent===true&&cutoff!==null&&exact(p,['format','classification','series','records','design'])&&p.format==='INVESTLAB_AI_UNIT_COST_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const d=p.design;
 req(exact(d,['seriesIds','windows'])&&Array.isArray(d.seriesIds)&&d.seriesIds.length>=1&&d.seriesIds.length<=30&&d.seriesIds.every(token)&&new Set(d.seriesIds).size===d.seriesIds.length&&Array.isArray(d.windows)&&d.windows.length>=1&&d.windows.length<=300,'declared design');
 req(Array.isArray(p.series)&&p.series.length===d.seriesIds.length,'declared series count');
 const series=new Map();
 for(const s of p.series){
  req(exact(s,['id','role','scopeId','definitionId','qualityProtocolId','unit','costBasis','currencyBasis','seasonalAdjustment'])&&d.seriesIds.includes(s.id)&&!series.has(s.id)&&Object.hasOwn(roles,s.role)&&roles[s.role].includes(s.unit)&&[s.scopeId,s.definitionId,s.qualityProtocolId].every(token),'series definition');
  req(s.costBasis===(s.role.endsWith('-price')?'supplier-price':s.role==='unit-labor-cost'?'labor-cost-per-output-index':'declared-production-cost')&&s.currencyBasis===(s.role==='unit-labor-cost'?'index':'nominal-usd')&&['SA','NSA','not-applicable'].includes(s.seasonalAdjustment),'basis mismatch');
  req(s.role!=='unit-labor-cost'||s.seasonalAdjustment==='SA','SA labor cost index required');
  series.set(s.id,s);
 }
 req(Array.isArray(p.records)&&p.records.length<=10000&&p.records.length*d.windows.length<=600000,'bounded workload');
 const ids=new Set(),groups=new Map();
 for(const r of p.records){
  req(exact(r,['id','seriesId','quarter','publishedAt','availableAt','value','observationType','qualityProtocolId','sourceUrl','sourceVersion'])&&token(r.id)&&!ids.has(r.id)&&series.has(r.seriesId)&&qnum(r.quarter)!==null&&token(r.sourceVersion)&&['observed-declared','forecast-declared'].includes(r.observationType),'record identity');
  const s=series.get(r.seriesId),q=qnum(r.quarter),t=instant(r.publishedAt),a=r.availableAt===null?null:instant(r.availableAt);
  req(t!==null&&(r.observationType!=='observed-declared'||t>=end(q))&&(r.availableAt===null||a!==null&&a>=t),'publication chronology');
  req(token(r.qualityProtocolId)&&(r.value===null||typeof r.value==='number'&&Number.isFinite(r.value)&&r.value>=0.000001&&r.value<=1e12),'quality/value declaration');
  url(r.sourceUrl,p.classification,s.role);ids.add(r.id);const key=s.id+':'+q;if(!groups.has(key))groups.set(key,[]);groups.get(key).push({...r,t,a});
 }
 function select(s,q,t){
  const all=(groups.get(s.id+':'+q)??[]).filter(r=>r.t<=t);
  const forecasts=all.filter(r=>r.observationType==='forecast-declared'&&r.a!==null&&r.a<=t).length;
  const observations=all.filter(r=>r.observationType==='observed-declared'),visible=observations.filter(r=>r.a!==null&&r.a<=t);
  const out={status:'no-declared-observation',recordId:null,value:null,availableForecastCount:forecasts};
  if(!visible.length)return {...out,status:observations.length?'availability-missing-or-late':forecasts?'forecast-only':'no-declared-observation'};
  const latest=Math.max(...visible.map(r=>r.t)),top=visible.filter(r=>r.t===latest);
  if(top.length!==1)return {...out,status:'ambiguous-latest'};
  const r=top[0];return {...out,recordId:r.id,status:r.qualityProtocolId!==s.qualityProtocolId?'quality-mismatch':r.value===null?'explicit-missing':'included',value:r.qualityProtocolId===s.qualityProtocolId?r.value:null};
 }
 let last=-Infinity,lastAnchor=-Infinity;
 const audit=d.windows.map(w=>{
  req(exact(w,['quarter','anchorAt'])&&qnum(w.quarter)!==null&&instant(w.anchorAt)!==null,'window identity');
  const q=qnum(w.quarter),t=instant(w.anchorAt);
  req(q>last&&t>lastAnchor&&t>=end(q)&&t<end(q+2),'ordered distinct quarters/anchor');last=q;lastAnchor=t;
  const row={quarter:w.quarter,anchorAt:w.anchorAt,status:'pending',series:[]};
  if(t>cutoff)return row;
  row.series=d.seriesIds.map(id=>{const s=series.get(id),prior=select(s,q-1,t),current=select(s,q,t),ok=prior.status==='included'&&current.status==='included';return {seriesId:id,role:s.role,unit:s.unit,status:ok?'included':'excluded',prior,current,changePct:ok?100*(current.value/prior.value-1):null};});
  row.status=row.series.every(x=>x.status==='included')?'common-included':row.series.some(x=>x.status==='included')?'partial':'excluded';
  return row;
 });
 const common=audit.filter(x=>x.status==='common-included');
 const summary=rows=>({count:rows.length,declineCount:rows.filter(x=>x.changePct<0).length,increaseCount:rows.filter(x=>x.changePct>0).length,unchangedCount:rows.filter(x=>x.changePct===0).length,meanQuarterlyChangePct:rows.length?rows.reduce((s,x)=>s+x.changePct,0)/rows.length:null});
 const results=d.seriesIds.map(id=>{const all=audit.flatMap(x=>x.series.filter(y=>y.seriesId===id&&y.status==='included')),paired=common.flatMap(x=>x.series.filter(y=>y.seriesId===id));return {definition:{...series.get(id)},allIncluded:summary(all),commonIncluded:summary(paired)};});
 const coverage={};for(const r of audit)coverage[r.status]=(coverage[r.status]??0)+1;
 return {format:'INVESTLAB_AI_UNIT_COST_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,plannedCount:audit.length,commonCount:common.length,coverage,audit,results,changeUnit:'quarter-over-quarter-nonannualized-percent',absoluteCrossUnitComparisonAllowed:false,supplierPriceIsProductionCost:false,forecastUsedAsObservation:false,nominalUsdNotRealCost:true,qualityEquivalenceVerified:false,scopeEquivalenceVerified:false,costAccountingVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,actualCostDeclineVerified:false,causalEffectVerified:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}

// Only compare price and production cost under the same stated measurement protocol.
export function pairedCostDirections(review){
 const pairs=[];
 const definitions=review.results.map(x=>x.definition);
 for(const price of definitions.filter(x=>x.role.endsWith('-price'))){
  for(const cost of definitions){
   if(cost.role!==price.role.replace(/-price$/,'-production-cost')||
      !['scopeId','qualityProtocolId','unit','currencyBasis','seasonalAdjustment'].every(k=>price[k]===cost[k]))continue;
   const rows=[];
   for(const w of review.audit){
    const a=w.series.find(x=>x.seriesId===price.id),b=w.series.find(x=>x.seriesId===cost.id);
    if(a?.status!=='included'||b?.status!=='included')continue;
    rows.push({quarter:w.quarter,price:a.changePct,cost:b.changePct,
     gapPp:a.changePct-b.changePct,opposite:a.changePct*b.changePct<0});
   }
   pairs.push({priceId:price.id,costId:cost.id,rows,oppositeCount:rows.filter(x=>x.opposite).length});
  }
 }
 return pairs;
}
