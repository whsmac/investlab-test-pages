// Explicitly comparable year-end target midpoint estimates. No futures conversion.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const kinds={sep:'appropriate-policy-median',institution:'institution-point-forecast',market:'market-implied-midpoint'};
const DAY=86400000;
function validateUrl(s,classification,kind){
 let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'declared source URL');
 if(classification==='synthetic')req(u.hostname==='example.org','synthetic source domain');
 else if(kind==='sep')req(u.hostname==='www.federalreserve.gov'&&u.pathname.startsWith('/monetarypolicy/fomcprojtabl'),'SEP declared official table');
 else req(u.hostname!=='example.org','unverified source declaration');
}
export function reviewPolicyRateSourceComparison(p,{consent=false,asOf}={}){
 const cutoff=instant(asOf);
 req(consent===true&&cutoff!==null&&exact(p,['format','classification','design','records'])&&p.format==='INVESTLAB_POLICY_RATE_SOURCE_COMPARISON_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const d=p.design;
 req(exact(d,['sources','windows','maxAgeDays'])&&Array.isArray(d.sources)&&d.sources.length>=3&&d.sources.length<=30&&Array.isArray(d.windows)&&d.windows.length>=1&&d.windows.length<=300&&integer(d.maxAgeDays,1,730),'declared design');
 const roster=new Map();
 for(const s of d.sources){req(exact(s,['sourceId','kind'])&&token(s.sourceId)&&!roster.has(s.sourceId)&&Object.hasOwn(kinds,s.kind),'source identity');roster.set(s.sourceId,s.kind);}
 req([...roster.values()].filter(k=>k==='sep').length===1&&['institution','market'].every(k=>[...roster.values()].includes(k)),'one SEP and declared institution/market sources');
 req(Array.isArray(p.records)&&p.records.length<=10000&&p.records.length*d.windows.length<=600000,'bounded records');
 const ids=new Set(),records=[];
 for(const r of p.records){
  req(exact(r,['id','sourceId','targetYear','publishedAt','availableAt','measure','estimateType','valueBp','precisionBp','scenario','sourceUrl','sourceVersion'])&&token(r.id)&&!ids.has(r.id)&&roster.has(r.sourceId)&&integer(r.targetYear,1990,2100)&&token(r.sourceVersion),'record identity');
  const kind=roster.get(r.sourceId),t=instant(r.publishedAt),a=r.availableAt===null?null:instant(r.availableAt);
  req(t!==null&&t>=Date.parse('1990-01-01T00:00:00Z')&&t<Date.parse((r.targetYear+1)+'-01-01T00:00:00Z')&&(r.availableAt===null||a!==null&&a>=t),'publication chronology');
  // No conversion from EFFR, futures contract price, meeting probability, range
  // endpoint, or alternate scenarios. Only explicitly declared same measure.
  req(r.measure==='year-end-target-midpoint'&&r.estimateType===kinds[kind]&&r.scenario===(kind==='institution'?'base':'not-applicable')&&integer(r.valueBp,0,3000)&&[1,5,10,25].includes(r.precisionBp)&&r.valueBp%r.precisionBp===0&&(kind!=='sep'||r.precisionBp===10),'comparable measure/precision declaration');
  validateUrl(r.sourceUrl,p.classification,kind);ids.add(r.id);records.push({...r,t,a});
 }
 const priorByYear=new Map(),seen=new Set(),audit=[];let last=-Infinity;
 for(const w of d.windows){
  req(exact(w,['anchorAt','targetYear'])&&instant(w.anchorAt)!==null&&integer(w.targetYear,1990,2100),'window schema');
  const t=instant(w.anchorAt),key=t+':'+w.targetYear;
  req(t>=last&&!seen.has(key)&&t>=Date.parse('1990-01-01T00:00:00Z')&&t<Date.parse((w.targetYear+1)+'-01-01T00:00:00Z'),'ordered unique anchor and future target');seen.add(key);last=t;
  const row={anchorAt:w.anchorAt,targetYear:w.targetYear,status:'pending',sources:[],comparisons:[]};audit.push(row);
  if(t>cutoff)continue;
  for(const [sourceId,kind] of roster){
   const candidates=records.filter(r=>r.sourceId===sourceId&&r.targetYear===w.targetYear&&r.t<=t);
   const visible=candidates.filter(r=>r.a!==null&&r.a<=t);
   const latest=visible.length?Math.max(...visible.map(r=>r.t)):null;
   const top=visible.filter(r=>r.t===latest);
   let status='no-declared-record';let selected=null;
   if(candidates.length&&!visible.length)status='availability-missing-or-late';
   else if(top.length>1)status='ambiguous-latest-record';
   else if(top.length===1&&t-top[0].t>d.maxAgeDays*DAY)status='stale-record';
   else if(top.length===1){status='included';selected=top[0];}
   row.sources.push({sourceId,kind,estimateType:kinds[kind],status,recordId:selected?.id??null,publishedAt:selected?.publishedAt??null,availableAt:selected?.availableAt??null,valueBp:selected?.valueBp??null,precisionBp:selected?.precisionBp??null,ageDays:selected?(t-selected.t)/DAY:null,unavailableCount:candidates.length-visible.length});
  }
  const prior=priorByYear.get(w.targetYear);
  if(prior)row.institutionChanges=compareInstitutions(prior,row);
  priorByYear.set(w.targetYear,row);
  const sep=row.sources.find(x=>x.kind==='sep');
  for(const other of row.sources.filter(x=>x.kind!=='sep')){
   const both=sep.status==='included'&&other.status==='included';
   const precision=both?Math.max(sep.precisionBp,other.precisionBp):null;
   // Report difference rounded to coarser declared resolution, not extra precision.
   const diff=both?other.valueBp-sep.valueBp:null;
   row.comparisons.push({sourceId:other.sourceId,kind:other.kind,status:both?'comparable-declared':'unavailable',differenceBp:both?Math.sign(diff)*Math.round(Math.abs(diff)/precision)*precision:null,comparisonPrecisionBp:precision,exactSamePublicationInstant:both?instant(sep.publishedAt)===instant(other.publishedAt):null});
  }
  if(prior)row.marketGapChanges=marketGapChanges(prior,row);
  row.status=row.comparisons.every(x=>x.status==='comparable-declared')?'all-sources-comparable':row.comparisons.some(x=>x.status==='comparable-declared')?'partial-comparison':'no-comparison';
 }
 const coverage={};for(const row of audit)coverage[row.status]=(coverage[row.status]??0)+1;
 return {format:'INVESTLAB_POLICY_RATE_SOURCE_COMPARISON_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,plannedCount:audit.length,coverage,audit,measure:'year-end-target-midpoint',unit:'basis-points',sepIsAppropriatePolicyNotCommitment:true,marketImpliedIsNotMeetingProbability:true,marketConversionVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,rightsVerified:false,historyCompleteVerified:false,forecastSkillVerified:false,pooledConsensusComputed:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}

// Never bridge a missing snapshot. Retaining the same record is not a new forecast.
function compareInstitutions(prior,current){
 const previous=new Map(prior.sources.map(x=>[x.sourceId,x]));
 const releases=new Map();
 const rows=current.sources.filter(x=>x.kind==='institution').map(x=>{
  const old=previous.get(x.sourceId);
  const base={sourceId:x.sourceId,fromId:old.recordId,toId:x.recordId,
   changeBp:null,elapsedDays:null,bpPerDay:null};
  if(x.status!=='included'||old.status!=='included')return {...base,status:'gap'};
  if(x.recordId===old.recordId)return {...base,status:'reused'};
  if(x.precisionBp!==old.precisionBp)return {...base,status:'precision-changed'};
  const t=instant(x.publishedAt),elapsedDays=(t-instant(old.publishedAt))/DAY;
  req(elapsedDays>0,'institution chronology');
  const changeBp=x.valueBp-old.valueBp;
  const status=changeBp>0?'up':changeBp<0?'down':'unchanged';
  if(changeBp!==0){
   if(!releases.has(t))releases.set(t,[]);
   releases.get(t).push({sourceId:x.sourceId,status});
  }
  return {...base,status,changeBp,elapsedDays,bpPerDay:changeBp/elapsedDays};
 });
 const simultaneous=[];
 for(const [time,members] of [...releases].sort(([a],[b])=>a-b)){
  if(members.length<2)continue;
  simultaneous.push({at:new Date(time).toISOString(),sources:members.map(x=>x.sourceId).sort(),
   direction:members.every(x=>x.status===members[0].status)?members[0].status:'mixed'});
 }
 return {fromAnchor:prior.anchorAt,rows,simultaneous};
}

// Use differences at the displayed resolution, never the hidden raw spread.
function marketGapChanges(prior,current){
 const previous=new Map(prior.sources.map(s=>[s.sourceId,s]));
 const prevGaps=new Map(prior.comparisons.map(c=>[c.sourceId,c]));
 const sep=current.sources.find(s=>s.kind==='sep'),oldSep=previous.get(sep.sourceId);
 const markets=new Map(current.sources.filter(s=>s.kind==='market').map(s=>[s.sourceId,s]));
 return current.comparisons.filter(c=>c.kind==='market').map(c=>{
  const old=prevGaps.get(c.sourceId),a=previous.get(c.sourceId),b=markets.get(c.sourceId);
  const base={sourceId:c.sourceId,fromAnchor:prior.anchorAt};
  if(old.differenceBp===null||c.differenceBp===null)return {...base,status:'gap'};
  if(oldSep.precisionBp!==sep.precisionBp||a.precisionBp!==b.precisionBp)return {...base,status:'precision-changed'};
  const marketUpdated=a.recordId!==b.recordId,sepUpdated=oldSep.recordId!==sep.recordId;
  if(!marketUpdated&&!sepUpdated)return {...base,status:'reused'};
  const before=old.differenceBp,after=c.differenceBp;
  return {...base,status:'compared',marketUpdated,sepUpdated,before,after,
   absoluteChangeBp:Math.abs(after)-Math.abs(before),crossed:before*after<0};
 });
}
