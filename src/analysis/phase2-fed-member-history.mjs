// Declared local Fed member evidence; no inference from anonymous SEP dots.
// Statements, votes and declared research sentiment are deliberately separate.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const str=(x,n=300)=>typeof x==='string'&&x.length>0&&x.length<=n&&x.trim()===x;
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
const stances=['hawkish','neutral','dovish','unclassified'];
const votes=['support','dissent-tighter','dissent-easier','dissent-other','not-recorded'];
export function source(s,classification){
 req(str(s,2048),'source URL required');let u;try{u=new URL(s)}catch{}req(u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'source URL invalid');
 if(classification==='synthetic')req(u.hostname==='example.org','synthetic evidence must use example.org');
 else req(u.hostname==='federalreserve.gov'||u.hostname.endsWith('.federalreserve.gov')||['www.newyorkfed.org','www.bostonfed.org','www.philadelphiafed.org','www.clevelandfed.org','www.richmondfed.org','www.atlantafed.org','www.chicagofed.org','www.stlouisfed.org','www.minneapolisfed.org','www.kansascityfed.org','www.dallasfed.org','www.frbsf.org'].includes(u.hostname),'declared official Fed domain required');
}
export function reviewFedMemberHistory(p,{consent=false,asOf}={}){
 const cutoff=instant(asOf);
 req(consent===true&&cutoff!==null&&exact(p,['format','classification','records'])&&p.format==='INVESTLAB_FED_MEMBER_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification)&&Array.isArray(p.records)&&p.records.length<=10000,'local evidence schema/consent');
 const ids=new Set(),keys=new Set(),byMember=new Map(),excluded={future:0,unknownAvailability:0,lateAvailability:0},visible=[];
 for(const r of p.records){
  req(exact(r,['id','memberId','memberName','office','votingStatus','kind','publishedAt','availableAt','sourceUrl','sourceVersion','policyContext','stance','strength','rationale','uncertainty','meetingDate','vote'])&&token(r.id)&&!ids.has(r.id)&&token(r.memberId)&&str(r.memberName,160)&&str(r.office,160)&&['voter','nonvoter','unknown'].includes(r.votingStatus)&&['speech','interview','testimony','vote'].includes(r.kind),'record identity');
  const t=instant(r.publishedAt),a=r.availableAt===null?null:instant(r.availableAt);
  req(t!==null&&t>=Date.parse('1990-01-01T00:00:00Z')&&(r.availableAt===null||a!==null&&a>=t),'publication/availability chronology');
  req(str(r.sourceVersion,160)&&str(r.policyContext,1000)&&str(r.rationale,2000)&&str(r.uncertainty,1000),'context and source version required');
  source(r.sourceUrl,p.classification);
  const key=[r.memberId,r.kind,t,r.sourceUrl].join('|');req(!keys.has(key),'duplicate evidence');ids.add(r.id);keys.add(key);
  if(r.kind==='vote'){
   req(r.stance===null&&r.strength===null&&date(r.meetingDate)&&r.meetingDate<=new Date(t).toISOString().slice(0,10)&&votes.includes(r.vote)&&r.votingStatus!=='nonvoter','vote cannot imply stance or nonvoter vote');
   if(r.vote!=='not-recorded')req(r.votingStatus==='voter','recorded vote requires declared voter');
  }else{
   req(r.meetingDate===null&&r.vote===null&&stances.includes(r.stance)&&((r.stance==='unclassified'&&r.strength===null)||(r.stance==='neutral'&&r.strength===0)||(['hawkish','dovish'].includes(r.stance)&&Number.isInteger(r.strength)&&r.strength>=1&&r.strength<=3)),'statement classification only');
  }
  if(t>cutoff){excluded.future++;continue;}
  if(a===null){excluded.unknownAvailability++;continue;}
  if(a>cutoff){excluded.lateAvailability++;continue;}
  visible.push({...r});
 }
 visible.sort((a,b)=>instant(a.publishedAt)-instant(b.publishedAt)||a.id.localeCompare(b.id));
 for(const r of visible){if(!byMember.has(r.memberId))byMember.set(r.memberId,[]);byMember.get(r.memberId).push(r);}
 const members=[];
 for(const [memberId,records] of byMember){
  // Same publication instant may contain conflicting declarations; retain them
  // rather than pick one by ID or assume a change. Votes never enter stance history.
  const statements=records.filter(r=>r.kind!=='vote'),history=[];
  const buckets=new Map();for(const r of statements){const t=instant(r.publishedAt);if(!buckets.has(t))buckets.set(t,[]);buckets.get(t).push(r);}
  let prior=null;
  for(const [t,rs] of buckets){
   const signatures=new Set(rs.map(x=>x.stance+':'+x.strength));
   const valid=signatures.size===1&&rs[0].stance!=='unclassified';
   const current=valid?{stance:rs[0].stance,strength:rs[0].strength}:null;
   history.push({publishedAt:new Date(t).toISOString(),evidenceIds:rs.map(x=>x.id),status:!valid?(signatures.size>1?'conflicting':'unclassified'):'declared',stance:current?.stance??null,strength:current?.strength??null,priorStance:prior?.stance??null,priorStrength:prior?.strength??null,changed:prior&&current?prior.stance!==current.stance||prior.strength!==current.strength:null});
   prior=current;
  }
  members.push({memberId,records,statementCount:statements.length,voteCount:records.length-statements.length,stanceHistory:history});
 }
 return {format:'INVESTLAB_FED_MEMBER_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,declaredCount:p.records.length,visibleCount:visible.length,excluded,members,sourceIdentityVerified:false,firstAvailableVerified:false,votingRosterVerified:false,stanceClassificationVerified:false,individualSepIdentityInferred:false,actualPolicyLeadVerified:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}

// Descriptive intervals between published statements. Votes do not extend a run.
export function fedStanceIntervals(member){
 const available=new Map(member.records.map(r=>[r.id,instant(r.availableAt)]));
 let previous=null,run=null;
 return member.stanceHistory.map(h=>{
  if(h.status!=='declared'){previous=null;run=null;return null;}
  const time=instant(h.publishedAt),score=h.stance==='hawkish'?h.strength:h.stance==='dovish'?-h.strength:0;
  const known=h.evidenceIds.reduce((latest,id)=>Math.max(latest,available.get(id)),time);
  const days=previous?(time-previous.time)/86400000:null;
  const delta=previous?score-previous.score:null;
  if(!previous||previous.stance!==h.stance)run={start:time,count:0,known};
  run.count++;
  run.known=Math.max(run.known,known);
  const result={days,delta,perDay:days?delta/days:null,
   since:new Date(run.start).toISOString(),spanDays:(time-run.start)/86400000,
   observations:run.count,inputsAvailableAt:new Date(Math.max(run.known,previous?.known??known)).toISOString()};
  previous={time,score,known,stance:h.stance};
  return result;
 });
}
