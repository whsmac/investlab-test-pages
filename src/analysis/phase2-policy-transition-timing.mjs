// Declared policy transition timing, not a probability or a confirmed cycle end.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const DAY=86400000;
const kinds=['first-hold-after-hike','first-cut','first-hold'];
const range=x=>Array.isArray(x)&&x.length===2&&x.every(v=>Number.isInteger(v)&&v>=0&&v<=3000)&&x[0]<=x[1];
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
const utcDay=t=>new Date(t).toISOString().slice(0,10);
function direction(a,b){const x=Math.sign(b[0]-a[0]),y=Math.sign(b[1]-a[1]);return x*y<0?'mixed':x+y>0?'hike':x+y<0?'cut':'hold';}
function url(s,classification,official){
 let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'source URL declaration');
 if(classification==='synthetic')req(u.hostname==='example.org','synthetic domain');
 else if(official)req(u.hostname==='www.federalreserve.gov'&&u.pathname.startsWith('/newsevents/pressreleases/monetary'),'declared Fed decision source');
 else req(u.hostname!=='example.org','unverified forecast source');
}
function chronology(r){const t=instant(r.publishedAt),a=r.availableAt===null?null:instant(r.availableAt);req(t!==null&&t>=Date.parse('1990-01-01T00:00:00Z')&&(r.availableAt===null||a!==null&&a>=t),'publication chronology');return {t,a};}
export function reviewPolicyTransitionTiming(p,{consent=false,asOf}={}){
 const cutoff=instant(asOf);
 req(consent===true&&cutoff!==null&&exact(p,['format','classification','design','forecasts','decisions'])&&p.format==='INVESTLAB_POLICY_TRANSITION_TIMING_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local schema/consent');
 const d=p.design;
 req(exact(d,['sources','windows'])&&Array.isArray(d.sources)&&d.sources.length>=1&&d.sources.length<=30&&d.sources.every(token)&&new Set(d.sources).size===d.sources.length&&Array.isArray(d.windows)&&d.windows.length>=1&&d.windows.length<=300,'declared study design');
 const windows=new Map();let last=-Infinity;
 for(const w of d.windows){
  req(exact(w,['id','kind','anchorAt','endAt'])&&token(w.id)&&!windows.has(w.id)&&kinds.includes(w.kind),'window identity');
  const start=instant(w.anchorAt),end=instant(w.endAt);
  req(start!==null&&end!==null&&start>=Date.parse('1990-01-01T00:00:00Z')&&start>=last&&end>start&&end-start<=366*DAY,'ordered disjoint observation windows');last=end;windows.set(w.id,{...w,start,end});
 }
 req(Array.isArray(p.forecasts)&&p.forecasts.length<=10000&&Array.isArray(p.decisions)&&p.decisions.length<=1000&&p.forecasts.length*d.windows.length<=600000,'bounded records');
 const fids=new Set(),forecasts=p.forecasts.map(f=>{
  req(exact(f,['id','sourceId','windowId','publishedAt','availableAt','expectedFrom','expectedTo','sourceUrl','sourceVersion'])&&token(f.id)&&!fids.has(f.id)&&d.sources.includes(f.sourceId)&&windows.has(f.windowId)&&token(f.sourceVersion),'forecast identity');
  const {t,a}=chronology(f),w=windows.get(f.windowId);
  req(day(f.expectedFrom)&&day(f.expectedTo)&&f.expectedFrom<=f.expectedTo&&f.expectedFrom>=utcDay(w.start)&&f.expectedTo<=utcDay(w.end)&&f.expectedFrom>=utcDay(t),'declared forecast date interval');
  url(f.sourceUrl,p.classification,false);fids.add(f.id);return {...f,t,a};
 });
 const ids=new Set(),times=new Set(),decisions=p.decisions.map(v=>{
  req(exact(v,['id','publishedAt','availableAt','priorRangeBp','newRangeBp','sourceUrl','sourceVersion'])&&token(v.id)&&!ids.has(v.id)&&token(v.sourceVersion)&&range(v.priorRangeBp)&&range(v.newRangeBp),'decision identity/range');
  const {t,a}=chronology(v);req(!times.has(t),'duplicate decision instant');url(v.sourceUrl,p.classification,true);ids.add(v.id);times.add(t);
  return {...v,t,a,direction:direction(v.priorRangeBp,v.newRangeBp)};
 }).sort((a,b)=>a.t-b.t);
 const forecastById=new Map(forecasts.map(f=>[f.id,f]));
 const audit=[];
 for(const w of windows.values()){
  const row={windowId:w.id,kind:w.kind,anchorAt:w.anchorAt,endAt:w.endAt,status:'pending',firstDeclaredDecisionId:null,firstDeclaredDate:null,forecasts:[]};audit.push(row);
  if(w.start>cutoff)continue;
  for(const sourceId of d.sources){
   const all=forecasts.filter(f=>f.sourceId===sourceId&&f.windowId===w.id&&f.t<=w.start);
   const visible=all.filter(f=>f.a!==null&&f.a<=w.start).sort((a,b)=>a.t-b.t);
   const top=visible.filter(f=>f.t===visible.at(-1)?.t);
   const first=visible.filter(f=>f.t===visible[0]?.t);
   const chosen=top.length===1?top[0]:null;
   row.forecasts.push({sourceId,status:chosen?'declared':top.length?'ambiguous-latest':all.length?'availability-missing-or-late':'no-declared-forecast',unavailableCount:all.length-visible.length,visibleRevisionCount:visible.length,firstForecastId:first.length===1?first[0].id:null,latestForecastId:chosen?.id??null,expectedFrom:chosen?.expectedFrom??null,expectedTo:chosen?.expectedTo??null,revisionFromDays:chosen&&first.length===1?(Date.parse(chosen.expectedFrom)-Date.parse(first[0].expectedFrom))/DAY:null,revisionToDays:chosen&&first.length===1?(Date.parse(chosen.expectedTo)-Date.parse(first[0].expectedTo))/DAY:null,comparison:'not-evaluated',distanceOutsideIntervalDays:null});
  }
  // Frozen at the forecast anchor, independent of subsequent decisions.
  row.movement=revisionMovement(row.forecasts,forecastById);
  if(w.end>cutoff)continue;
  const inside=decisions.filter(v=>v.t>w.start&&v.t<=w.end);
  const prior=decisions.filter(v=>v.t<=w.start).at(-1);
  if(!inside.length){row.status='no-declared-decision';continue;}
  // No claim of completeness: a missing or late declaration anywhere in the
  // window prevents a timing comparison, even if a later event is visible.
  if(inside.some(v=>v.a===null||v.a>cutoff)){row.status='decision-unavailable';continue;}
  // Never inspect an unavailable prior range for chain consistency.
  if((w.kind==='first-hold-after-hike'&&!prior)||(prior&&(prior.a===null||prior.a>w.start))){row.status='prior-decision-unavailable';continue;}
  const chain=prior?[prior,...inside]:inside;
  if(chain.some((v,i)=>v.direction==='mixed'||(i>0&&v.priorRangeBp.some((x,k)=>x!==chain[i-1].newRangeBp[k])))){row.status='inconsistent-declared-decision-chain';continue;}
  const hit=inside.find((v,i)=>w.kind==='first-cut'?v.direction==='cut':w.kind==='first-hold'?v.direction==='hold':v.direction==='hold'&&(i?inside[i-1]:prior)?.direction==='hike');
  if(!hit){row.status='no-declared-qualifying-transition';continue;}
  row.status='declared-transition-observed';row.firstDeclaredDecisionId=hit.id;row.firstDeclaredDate=utcDay(hit.t);
  for(const f of row.forecasts)if(f.status==='declared'){
   const actual=Date.parse(row.firstDeclaredDate),from=Date.parse(f.expectedFrom),to=Date.parse(f.expectedTo);
   f.comparison=actual<from?'actual-earlier':actual>to?'actual-later':'within-declared-interval';
   f.distanceOutsideIntervalDays=actual<from?(actual-from)/DAY:actual>to?(actual-to)/DAY:0;
  }
 }
 const coverage={};for(const w of audit)coverage[w.status]=(coverage[w.status]??0)+1;
 return {format:'INVESTLAB_POLICY_TRANSITION_TIMING_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,plannedCount:audit.length,coverage,audit,firstDeclaredNotFirstActual:true,holdAfterHikeIsNotConfirmedCycleEnd:true,meetingProbabilityInferred:false,yearEndRateConverted:false,decisionHistoryCompleteVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,actualForecastSkillVerified:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}

// Compare endpoint shifts, not the direction of the policy rate itself.
// Count at most one release per source in a window, and only exact publication ties.
function revisionMovement(forecasts,byId){
 const pairs=[],times=new Map();
 for(const f of forecasts){
  if(f.status!=='declared'||!f.firstForecastId||f.firstForecastId===f.latestForecastId)continue;
  const first=byId.get(f.firstForecastId),last=byId.get(f.latestForecastId);
  const from=f.revisionFromDays,to=f.revisionToDays;
  const direction=from*to<0?'mixed':from+to<0?'earlier':from+to>0?'later':'unchanged';
  const elapsed=(last.t-first.t)/DAY;
  const item={sourceId:f.sourceId,direction,from,to,elapsedDays:elapsed,
   midpointDaysPerDay:(from+to)/(2*elapsed),latestAt:new Date(last.t).toISOString()};
  pairs.push(item);
  if(direction==='unchanged')continue;
  if(!times.has(last.t))times.set(last.t,[]);
  times.get(last.t).push(item);
 }
 const simultaneous=[];
 for(const [time,items] of [...times].sort(([a],[b])=>a-b)){
  if(items.length<2)continue;
  const sources=items.map(x=>x.sourceId).sort();
  const direction=items.every(x=>x.direction===items[0].direction)?items[0].direction:'mixed';
  simultaneous.push({at:new Date(time).toISOString(),sources,direction});
 }
 return {pairs,excluded:forecasts.length-pairs.length,simultaneous};
}
