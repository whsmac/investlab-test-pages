// Reuse existing structural discovery on declared point-in-time snapshots, never live alerts.
import {discoverStructuralRisk} from './phase2-structural-risk-discovery.mjs';
import {structuralResearchIdentity} from './phase2-structural-research-identity.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const tok=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
function source(s,c){let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=1000&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&(c==='synthetic'?u.hostname==='example.org':u.hostname!=='example.org'),'source declaration')}
export async function replayStructuralVintages(p,{consent=false,asOf}={}){
 const now=instant(asOf);req(consent===true&&now!==null&&exact(p,['format','classification','design','sessions','records','cutoffs'])&&p.format==='INVESTLAB_STRUCTURAL_VINTAGE_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const d=p.design;req(exact(d,['ticker','from','calendarId','providerId','sourceUrl','windowSessions','minFamilies'])&&['NDX','SPX'].includes(d.ticker)&&day(d.from)&&d.from>='2000-01-01'&&tok(d.calendarId)&&tok(d.providerId)&&Number.isInteger(d.windowSessions)&&d.windowSessions>=1&&d.windowSessions<=20&&[2,3].includes(d.minFamilies),'fixed design');source(d.sourceUrl,p.classification);
 req(Array.isArray(p.sessions)&&p.sessions.length>=1&&p.sessions.length<=12000&&Array.isArray(p.records)&&p.records.length<=48000&&Array.isArray(p.cutoffs)&&p.cutoffs.length>=1&&p.cutoffs.length<=12,'bounded replay');
 let last=-Infinity,prevDate='';const sessions=p.sessions.map(s=>{const t=instant(s.closeAt);req(exact(s,['date','closeAt'])&&day(s.date)&&t!==null&&new Date(t).toISOString().slice(0,10)===s.date&&s.date>prevDate&&t>last,'declared calendar');prevDate=s.date;last=t;return {...s,t}});
 const byDate=new Map(sessions.map(s=>[s.date,s])),records=new Map(),ids=new Set();
 for(const r of p.records){const s=byDate.get(r.date),t=instant(r.publishedAt),a=instant(r.availableAt);req(exact(r,['id','date','providerId','basis','close','publishedAt','availableAt','sourceVersion'])&&tok(r.id)&&!ids.has(r.id)&&s&&r.providerId===d.providerId&&r.basis==='price-index-close'&&tok(r.sourceVersion)&&t!==null&&t>=s.t&&(r.availableAt===null||a!==null&&a>=t)&&(r.close===null||typeof r.close==='number'&&Number.isFinite(r.close)&&r.close>0&&r.close<=1e12),'vintage identity and time');ids.add(r.id);const group=records.get(r.date)??[];group.push({...r,t,a});records.set(r.date,group)}
 const snapshots=[];let cutoffLast=-Infinity,previous=new Map();
 for(const cutoff of p.cutoffs){const t=instant(cutoff);req(t!==null&&t>cutoffLast&&t<=now,'ordered replay cutoffs');cutoffLast=t;
  const visible=sessions.filter(s=>s.t<=t);
  const selected=visible.map(s=>{const published=(records.get(s.date)??[]).filter(r=>r.t<=t),eligible=published.filter(r=>r.a!==null&&r.a<=t);
   if(!eligible.length)return {date:s.date,close:null,recordId:null,status:published.length?'unavailable':'missing'};
   const latest=Math.max(...eligible.map(r=>r.t)),top=eligible.filter(r=>r.t===latest);if(top.length!==1)return {date:s.date,close:null,recordId:null,status:'ambiguous'};
   return {date:s.date,close:top[0].close,recordId:top[0].id,status:top[0].close===null?'explicit-missing':'included'}});
  const through=visible.at(-1)?.date??null,rows=selected.map(({date,close})=>({date,close})),candidates=[];
  if(through&&through>=d.from){const found=discoverStructuralRisk(rows,{ticker:d.ticker,from:d.from,to:through,windowSessions:d.windowSessions,minFamilies:d.minFamilies});
   req(found.candidates.length<=2000,'candidate bound');
   for(const c of found.candidates){const identity=await structuralResearchIdentity(rows,c,{sourceMode:'local-input',source:d.providerId+' '+d.sourceUrl,calendar:d.calendarId,priceBasis:'declared-index-close'});
    candidates.push({candidateId:c.id,identityId:identity.id,sha256:identity.sha256,firstObservationDate:c.firstObservationDate,qualificationDate:c.qualificationDate,qualificationClose:c.qualificationClose,families:c.families,memberCount:c.memberCount,follow:c.follow})}
  }
  const current=new Map(candidates.map(c=>[c.candidateId,c])),changes=[];
  for(const c of candidates){const old=previous.get(c.candidateId);changes.push({candidateId:c.candidateId,identityId:c.identityId,priorIdentityId:old?.identityId??null,status:!old?'newly-observed':old.identityId===c.identityId?'same-identity':'revised-input-identity'})}
  for(const c of previous.values())if(!current.has(c.candidateId))changes.push({candidateId:c.candidateId,identityId:null,priorIdentityId:c.identityId,status:'not-observed-in-current-snapshot'});
  snapshots.push({cutoff,through,selected,counts:Object.fromEntries(['included','missing','unavailable','ambiguous','explicit-missing'].map(k=>[k,selected.filter(r=>r.status===k).length])),candidates,changes});previous=current
 }
 return {format:'INVESTLAB_STRUCTURAL_VINTAGE_REPLAY_V1',classification:p.classification,visibility:'private-local-only',asOf,ticker:d.ticker,snapshots,missingBreaksHistory:true,observedDateNotAuthenticatedFirstAvailability:true,absenceNotDisproof:true,contentIdentityNotVintageAuthentication:true,calendarVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,actualPerformanceVerified:false,automaticResearchCreated:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0}
}
