// Local schedule/version join over the existing release comparison; no source attestation.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {reviewScheduledEvents,scheduleLineage} from './shared-scheduled-event-review.mjs';
import {reviewRelease} from './phase2-evidence-crosschecks.mjs';
import {readInstitutionPacket} from './phase2-institution-outlook.mjs';
const req=(x,m)=>{if(!x)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const tok=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const note=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=1000;
const num=x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=1e12;
function source(s,c){let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'source declaration');req(c==='synthetic'?['example.org','example.com'].includes(u.hostname):!['example.org','example.com'].includes(u.hostname),'source classification')}
function chronology(x){const t=instant(x.publishedAt),a=x.availableAt===null?null:instant(x.availableAt);req(t!==null&&(x.availableAt===null||a!==null&&a>=t),'publication chronology');return {t,a}}
export function reviewPreregisteredRelease(p,{consent=false,asOf}={}){
 const now=instant(asOf);req(consent===true&&now!==null&&exact(p,['format','classification','schedule','registration','release','consensusVersions','institution','revisionLinks'])&&p.format==='INVESTLAB_PREREGISTERED_RELEASE_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const reg=p.registration,raw=p.release;
 req(exact(reg,['eventId','scheduleVersion','importance','assumptions','reconsideration','expectedAvailableAt','expectedSourceUrl','reactionWindowMinutes'])&&tok(reg.eventId)&&Number.isSafeInteger(reg.scheduleVersion)&&reg.scheduleVersion>0&&['high','medium','low'].includes(reg.importance)&&note(reg.assumptions)&&note(reg.reconsideration)&&[5,15,30,60,120,1440].includes(reg.reactionWindowMinutes),'preregistration metadata');
 req(raw&&raw.consensus===null&&Array.isArray(raw.releases)&&Array.isArray(raw.reactions)&&Array.isArray(raw.forecastChanges),'consensus editions separately declared');
 const a=raw.plan,registered=instant(a?.registeredAt);req(registered!==null&&registered<=now,'registration cutoff');
 if(a.expected===null)req(reg.expectedAvailableAt===null&&reg.expectedSourceUrl===null,'unknown expected value');else{req(num(a.expected)&&instant(reg.expectedAvailableAt)!==null&&instant(reg.expectedAvailableAt)<=registered,'expectation available at registration');source(reg.expectedSourceUrl,p.classification)}
 reviewScheduledEvents(p.schedule,{consent:true,asOf,days:30});
 p.schedule.records.forEach(r=>source(r.sourceUrl,p.classification));
 const history=p.schedule.records.filter(r=>r.id===reg.eventId).sort((a,b)=>a.version-b.version);
 const at=t=>history.filter(r=>instant(r.recordedAt)<=t).at(-1)??null;
 const original=at(registered);
 req(original&&original.version===reg.scheduleVersion&&original.status==='scheduled'&&original.scheduledAt!==null&&instant(original.scheduledAt)===instant(a.scheduledAt)&&original.category===(a.metric==='FOMC'?'monetary-policy':'economic-release'),'schedule linkage at registration');
 [a,...raw.releases,...raw.reactions,...raw.forecastChanges].forEach(r=>source(r.sourceUrl,p.classification));
 const base=reviewRelease(raw,{consent:true,asOf});
 const first=raw.releases[0],pub=first&&instant(first.publishedAt)<=now?instant(first.publishedAt):null;
 const before=at(pub===null?now:pub-1);
 const state=before?.status==='cancelled'?'cancelled-before-release':pub===null?'pending-release':!before?.scheduledAt?'release-schedule-time-unknown':'declared-release-linked';
 req(Array.isArray(p.consensusVersions)&&p.consensusVersions.length<=100,'consensus bound');
 const ids=new Set(),consensus=p.consensusVersions.map(c=>{req(exact(c,['id','seriesId','period','unit','value','publishedAt','availableAt','sourceUrl','sourceVersion'])&&tok(c.id)&&!ids.has(c.id)&&tok(c.sourceVersion)&&c.seriesId===a.seriesId&&c.period===a.period&&c.unit===a.unit&&num(c.value),'consensus identity');ids.add(c.id);source(c.sourceUrl,p.classification);return {...c,...chronology(c)}});
 function choose(t,inclusive=false){const eligible=consensus.filter(c=>inclusive?c.t<=t:c.t<t),visible=eligible.filter(c=>c.a!==null&&(inclusive?c.a<=t:c.a<t));if(!visible.length)return {status:eligible.length?'unavailable':'not-declared',record:null};const max=Math.max(...visible.map(c=>c.t)),top=visible.filter(c=>c.t===max);if(top.length!==1)return {status:'ambiguous',record:null};return {status:'included',record:{id:top[0].id,value:top[0].value,publishedAt:top[0].publishedAt,availableAt:top[0].availableAt,sourceUrl:top[0].sourceUrl,sourceVersion:top[0].sourceVersion}}}
 const registrationConsensus=choose(registered,true),releaseConsensus=pub===null?{status:'pending',record:null}:choose(pub);
 const canScore=state==='declared-release-linked'&&base.initial!==null;
 const initial=canScore?{...base.initial,vsConsensus:releaseConsensus.record?base.initial.value-releaseConsensus.record.value:null,vsRegistrationConsensus:registrationConsensus.record?base.initial.value-registrationConsensus.record.value:null}:null;
 const revisions=initial?base.revisions.map(r=>({...r,revisionFromInitial:r.value-initial.value,vsConsensus:null,conditionIsRetrospective:true})): [];
 const reactions=initial?base.reactions.filter(r=>pub-instant(r.beforeAt)<=reg.reactionWindowMinutes*60000&&instant(r.afterAt)-pub<=reg.reactionWindowMinutes*60000):[];
 const statements=readInstitutionPacket(p.institution,{consent:true});statements.forEach(s=>source(s.sourceUrl,p.classification));
 const byId=new Map(statements.map(s=>[s.id,s]));
 req(Array.isArray(p.revisionLinks)&&p.revisionLinks.length<=100,'revision links bound');
 const keys=new Set(),pairs=new Set(),links=p.revisionLinks.map(l=>{
  req(exact(l,['id','eventId','beforeId','afterId','beforeAvailableAt','afterAvailableAt','recordedAt','reason','sourceUrl'])&&tok(l.id)&&!keys.has(l.id)&&l.eventId===reg.eventId&&l.beforeId!==l.afterId&&byId.has(l.beforeId)&&byId.has(l.afterId)&&note(l.reason),'revision linkage');keys.add(l.id);source(l.sourceUrl,p.classification);
  const b=byId.get(l.beforeId),c=byId.get(l.afterId),bt=instant(b.publishedAt),ct=instant(c.publishedAt),ba=instant(l.beforeAvailableAt),ca=instant(l.afterAvailableAt),rt=instant(l.recordedAt);
  req(ba!==null&&ca!==null&&rt!==null&&ba>=bt&&ca>=ct&&rt>=ca&&ct>bt,'revision chronology');
  const same=['groupId','institution','ticker','target','precision','scenario','unit','baseDate','baseValue'].every(k=>b[k]===c[k]);
  const ambiguous=statements.some(s=>s.id!==b.id&&s.id!==c.id&&s.groupId===b.groupId&&s.institution===b.institution&&s.ticker===b.ticker&&s.target===b.target&&s.precision===b.precision&&s.scenario===b.scenario&&s.unit===b.unit&&s.baseDate===b.baseDate&&s.baseValue===b.baseValue&&[bt,ct].includes(instant(s.publishedAt)));
  if(!initial||rt>now||ca>now||ba>now)return null;
  const key=JSON.stringify([b.id,c.id]);
  req(!pairs.has(key),'duplicate revision pair');
  pairs.add(key);
  const targetEnd=c.precision==='day'?c.target:c.precision==='year'?c.target+'-12-31':new Date(Date.UTC(Number(c.target.slice(0,4)),Number(c.target.slice(5,7)),0)).toISOString().slice(0,10);
  const reason=!same?'scope':ambiguous?'ambiguous':ba>=pub?'late-before':
   ct<instant(initial.availableAt)?'early-after':new Date(ct).toISOString().slice(0,10)>targetEnd?'after-target':
   c.unit==='return_pct'&&(!c.baseDate||c.baseDate>=new Date(bt).toISOString().slice(0,10))?'base-unavailable':null;
  const eligible=reason===null;
  return {id:l.id,beforeId:b.id,afterId:c.id,status:eligible?'linked-declared-revision':'excluded',
   exclusion:reason,change:eligible&&c.unit!=='qualitative'?c.value-b.value:null,
   unit:c.unit,institution:c.institution,ticker:c.ticker,target:c.target,scenario:c.scenario,
   before:eligible?b.value:null,after:eligible?c.value:null,beforeAvailableAt:l.beforeAvailableAt,
   afterAvailableAt:l.afterAvailableAt,recordedAt:l.recordedAt,declaredReason:l.reason,
   sourceUrl:l.sourceUrl,causalEffectVerified:false};
 }).filter(Boolean);
 // The version just before publication is fixed. A later correction is
 // visible in the agenda only once its own recording time has arrived.
 const agenda={
  asOf,classification:p.classification,eventId:reg.eventId,
  registeredVersion:original.version,preReleaseVersion:pub===null?null:before?.version??null,
  versions:scheduleLineage(history.filter(x=>instant(x.recordedAt)<=now))
 };
 return {agenda,format:'INVESTLAB_PREREGISTERED_RELEASE_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,originalPlan:{...base.plan},registration:{...reg},originalSchedule:{...original},scheduleBeforeRelease:before?{...before}:null,scheduleChanged:before!==null&&before.version!==original.version,status:state,scheduleDeviationMinutes:pub!==null&&before?.scheduledAt?(pub-instant(before.scheduledAt))/60000:null,registrationConsensus,releaseConsensus,initial,revisions,reactions,unmatchedReactionCount:initial?base.reactions.length-reactions.length:0,revisionLinks:links,unlinkedForecastNotes:initial?base.forecastChanges.map(r=>r.id):[],actualFirstReleaseVerified:false,registrationImmutableVerified:false,scheduleAuthenticityVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,marketReactionCausalityVerified:false,actualForecastSkillVerified:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0}
}
