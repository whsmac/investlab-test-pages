// Descriptive review of declared pattern presence, not automatic chart recognition.
import {TOP_PATTERNS} from './phase2-pattern-claims.mjs';
import {reviewWarningCohort,warningMetrics} from './phase2-warning-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const tok=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const mean=x=>x.length?x.reduce((a,b)=>a+b,0)/x.length:null;
const patterns=TOP_PATTERNS.map(x=>x[0]);
function source(s,c){let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&(c==='synthetic'?u.hostname==='example.org':u.hostname!=='example.org'),'source declaration')}
export function reviewTopPatternCohort(p,{consent=false,asOf}={}){
 const now=instant(asOf);req(consent===true&&now!==null&&exact(p,['format','classification','plan','observations','signals'])&&p.format==='INVESTLAB_TOP_PATTERN_COHORT_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const q=p.plan;req(exact(q,['ticker','horizon','dropPct','windows','definitionHashes','sourceRef','lockedAt'])&&exact(q.definitionHashes,patterns)&&patterns.every(k=>hash(q.definitionHashes[k]))&&tok(q.sourceRef)&&instant(q.lockedAt)!==null&&instant(q.lockedAt)<=now&&Array.isArray(q.windows)&&q.windows.length>=1&&q.windows.length<=2000,'fixed plan');
 const windows=new Map(q.windows.map(w=>[w.anchor,w]));req(windows.size===q.windows.length&&q.windows.every(w=>instant(w.issuedAt)!==null&&instant(q.lockedAt)<instant(w.inputAvailableThrough)&&instant(w.inputAvailableThrough)<=instant(w.issuedAt)),'declared plan before inputs');
 req(Array.isArray(p.observations)&&p.observations.every(o=>o.sourceRef===q.sourceRef)&&Array.isArray(p.signals)&&p.signals.length<=14000,'fixed source and bounded signals');
 const signals=new Map(),ids=new Set();
 for(const s of p.signals){req(exact(s,['id','anchor','pattern','definitionHash','state','publishedAt','availableAt','sourceUrl','sourceVersion','evidenceHash'])&&tok(s.id)&&!ids.has(s.id)&&windows.has(s.anchor)&&patterns.includes(s.pattern)&&s.definitionHash===q.definitionHashes[s.pattern]&&[true,false,null].includes(s.state)&&tok(s.sourceVersion),'pattern identity');
  const key=s.anchor+'|'+s.pattern;req(!signals.has(key),'duplicate pattern declaration');ids.add(s.id);
  const t=instant(s.publishedAt),a=instant(s.availableAt);
  if(s.state===null)req(s.publishedAt===null&&s.availableAt===null&&s.sourceUrl===null&&s.evidenceHash===null,'explicit missing');
  else{req(t!==null&&(s.availableAt===null||a!==null&&a>=t)&&hash(s.evidenceHash),'signal time/evidence');source(s.sourceUrl,p.classification)}
  signals.set(key,{...s,t,a});
 }
 // Reuse the existing common warning outcome engine in two fixed dummy variants.
 // Dummy issues are internal adapters, never claimed forecasts; real pattern metrics below.
 const models=[{id:'adapter-a',version:'v1',parametersHash:'a'.repeat(64)},{id:'adapter-b',version:'v1',parametersHash:'b'.repeat(64)}];
 const obs=new Map(p.observations.map(o=>[o.date,o]));
 const issues=q.windows.flatMap(w=>{const base=obs.get(w.anchor);return base?models.map(m=>({anchor:w.anchor,modelId:m.id,modelVersion:m.version,parametersHash:m.parametersHash,inputHash:m.parametersHash,issuedAt:w.issuedAt,recordedAt:w.issuedAt,inputAvailableThrough:w.inputAvailableThrough,referenceClose:base.close,probability:0})):[]});
 const outcome=reviewWarningCohort({format:'INVESTLAB_WARNING_LOCAL_V1',plan:{ticker:q.ticker,mode:'historical-simulation',horizon:q.horizon,dropPct:q.dropPct,decisionThreshold:.5,models,windows:q.windows},observations:p.observations,issues},{consent:true,asOf});
 const audit=[],common=[];
 for(const r of outcome.audit){
  const w=windows.get(r.anchor),cut=instant(w.inputAvailableThrough);
  const evidence=patterns.map(pattern=>{const s=signals.get(r.anchor+'|'+pattern);const status=!s||s.state===null?'missing':s.a===null?'availability-unknown':s.t>cut||s.a>cut?'after-cutoff':'included';return {pattern,status,state:status==='included'?s.state:null,id:status==='included'?s.id:null}});
  const row={anchor:r.anchor,end:r.end,status:r.status,patterns:evidence,actualDownside:null,returnPct:null,maxDrawdownPct:null,firstDownsideDate:null,leadSessions:null,leadCalendarDays:null,preDropPeakDate:null,peakLeadSessions:null,lastPeakLeadSessions:null,lastPeakDate:null,peakCount:null};
  if(r.status==='paired'){
   if(evidence.some(x=>x.status!=='included'))row.status='pattern-input-incomplete';
   else{
    row.status='common-included';row.actualDownside=r.actual;row.firstDownsideDate=r.firstHitDate;row.leadSessions=r.firstHitSession;
    const base=obs.get(r.anchor).close,closes=[base,...w.sessions.map(d=>obs.get(d).close)];let peak=base,mdd=0;for(const v of closes){peak=Math.max(peak,v);mdd=Math.min(mdd,100*(v/peak-1))}
    row.returnPct=100*(closes.at(-1)/base-1);row.maxDrawdownPct=mdd;
    if(r.actual){
     row.leadCalendarDays=(Date.parse(r.firstHitDate)-Date.parse(r.anchor))/86400000;
     const pre=closes.slice(0,r.firstHitSession),highest=Math.max(...pre);
     const dates=[r.anchor,...w.sessions];
     row.peakLeadSessions=pre.indexOf(highest);
     row.lastPeakLeadSessions=pre.lastIndexOf(highest);
     row.preDropPeakDate=dates[row.peakLeadSessions];
     row.lastPeakDate=dates[row.lastPeakLeadSessions];
     row.peakCount=pre.filter(x=>x===highest).length;
    }
    common.push(row)
   }
  }
  audit.push(row)
 }
 const paired=common.map(r=>({actual:r.actualDownside,firstHitSession:r.leadSessions,models:r.patterns.map(s=>({modelId:s.pattern,probability:Number(s.state),warning:s.state}))}));
 const metrics=warningMetrics(patterns.map(id=>({id,version:'declared-pattern'})),paired);
 const summaries=metrics.map(m=>{const yes=common.filter(r=>r.patterns.find(s=>s.pattern===m.modelId).state),no=common.filter(r=>!r.patterns.find(s=>s.pattern===m.modelId).state),hits=yes.filter(r=>r.actualDownside);return {pattern:m.modelId,n:m.n,tp:m.tp,fp:m.fp,tn:m.tn,fn:m.fn,precision:m.precision,recall:m.recall,falsePositiveRate:m.falsePositiveRate,falseDiscoveryRate:m.falseDiscoveryRate,missRate:m.missRate,meanLeadSessions:m.meanLeadSessions,meanLeadCalendarDays:mean(hits.map(r=>r.leadCalendarDays)),meanPeakLeadSessions:mean(hits.map(r=>r.peakLeadSessions)),meanLastPeakLeadSessions:mean(hits.map(r=>r.lastPeakLeadSessions)),tiedHits:hits.filter(r=>r.peakCount>1).length,groups:[yes,no].map((rows,i)=>({state:i===0,count:rows.length,meanReturnPct:mean(rows.map(r=>r.returnPct)),meanMaxDrawdownPct:mean(rows.map(r=>r.maxDrawdownPct))})),counterexamples:[...yes.filter(r=>!r.actualDownside),...no.filter(r=>r.actualDownside)].map(r=>r.anchor)}});
 return {format:'INVESTLAB_TOP_PATTERN_COHORT_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,ticker:q.ticker,horizonSessions:q.horizon,dropPct:q.dropPct,plannedCount:audit.length,commonCount:common.length,eventCount:common.filter(r=>r.actualDownside).length,minimumSampleMet:common.length>=50&&common.filter(r=>r.actualDownside).length>=10&&common.filter(r=>!r.actualDownside).length>=10&&common.length===audit.length,summaries,audit,peakDefinition:'maximum-declared-close-before-first-anchor-relative-drop',peakIsRetrospectiveProxy:true,patternRecognitionVerified:false,planLockVerified:false,calendarVerified:false,firstAvailableVerified:false,sourceIdentityVerified:false,actualEvaluatedWindows:0,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0}
}
