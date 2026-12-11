// 2D local fixture protocol. Not a live issuance store or authoritative timestamp service.
import {createHash} from 'node:crypto';
const GENESIS='0'.repeat(64),HEX=/^[0-9a-f]{64}$/,COMMIT=/^[0-9a-f]{40}$/;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const utc=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===keys.slice().sort().join('|');
function canonical(x){if(x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return JSON.stringify(x);if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';if(x&&typeof x==='object')return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';throw Error('noncanonical value');}
export const hash=x=>createHash('sha256').update(canonical(x)).digest('hex');
function require(ok,msg){if(!ok)throw Error(msg);}
const issueFields=['ticker','modelVersion','modelCommit','parametersHash','inputHash','calendarHash','observedThrough','referenceClose','observationCloseAt','issuedAt','firstOutcomeOpenAt','lastOutcomeCloseAt','horizon','expectedSessions','prediction','mode'];
export function validateIssue(x){
 require(exact(x,issueFields)&&x.mode==='SYNTHETIC_PROTOCOL_ONLY','fixture mode only');
 require(['NDX','SPX'].includes(x.ticker)&&typeof x.modelVersion==='string'&&/^[A-Za-z0-9._-]{1,64}$/.test(x.modelVersion)&&COMMIT.test(x.modelCommit),'scope/model');
 require([x.parametersHash,x.inputHash,x.calendarHash].every(v=>typeof v==='string'&&HEX.test(v)),'source hashes');
 require(day(x.observedThrough)&&utc(x.issuedAt)&&Number.isFinite(x.referenceClose)&&x.referenceClose>0,'observation');
 require([5,10,20,63].includes(x.horizon)&&Array.isArray(x.expectedSessions)&&x.expectedSessions.length===x.horizon,'horizon');
 let prev=x.observedThrough;for(const d of x.expectedSessions){require(day(d)&&d>prev,'session order');prev=d;}
 // Fixture-only timestamps for US index sessions, not a trusted exchange calendar or issuance receipt.
 require([x.observationCloseAt,x.firstOutcomeOpenAt,x.lastOutcomeCloseAt].every(utc),'session times');
 require(x.observationCloseAt.slice(0,10)===x.observedThrough&&x.firstOutcomeOpenAt.slice(0,10)===x.expectedSessions[0]&&x.lastOutcomeCloseAt.slice(0,10)===x.expectedSessions.at(-1),'session time date mismatch');
 require(x.observationCloseAt<x.issuedAt&&x.issuedAt<x.firstOutcomeOpenAt&&x.firstOutcomeOpenAt<x.lastOutcomeCloseAt,'issue outside observed-close to next-open interval');
 const p=x.prediction;require(exact(p,['event','thresholdPct','probability','returnMedianPct','returnLowPct','returnHighPct'])&&p.event==='close_below_reference_within_horizon'&&Number.isFinite(p.thresholdPct)&&p.thresholdPct>0&&p.thresholdPct<100,'target definition');
 require(Number.isFinite(p.probability)&&p.probability>=0&&p.probability<=1&&[p.returnMedianPct,p.returnLowPct,p.returnHighPct].every(v=>Number.isFinite(v)&&v>=-100)&&p.returnLowPct<=p.returnMedianPct&&p.returnMedianPct<=p.returnHighPct,'prediction bounds');
 return x;
}
export function deriveOutcome(issue,observations,{evaluatedAt,referenceClose,inputHash,calendarHash}){
 validateIssue(issue);require(utc(evaluatedAt)&&evaluatedAt>issue.issuedAt,'evaluation time');
 if(referenceClose!==issue.referenceClose||inputHash!==issue.inputHash||calendarHash!==issue.calendarHash)return {status:'SOURCE_OR_CALENDAR_REVISION'};
 require(Array.isArray(observations)&&observations.length<=issue.horizon,'observation count');
 for(let i=0;i<observations.length;i++){const r=observations[i];if(!exact(r,['date','close'])||r.date!==issue.expectedSessions[i]||!Number.isFinite(r.close)||r.close<=0)return {status:'MISSING_OR_MISMATCHED_SESSION'};}
 if(observations.length<issue.horizon)return {status:'PENDING',observedSessions:observations.length};
 if(evaluatedAt<=issue.lastOutcomeCloseAt)return {status:'PENDING',observedSessions:observations.length};
 const returns=observations.map(r=>100*(r.close/issue.referenceClose-1)),first=returns.findIndex(v=>v<=-issue.prediction.thresholdPct+1e-10),actual=Number(first>=0),final=returns.at(-1);
 return {status:'MATURED',evaluatedAt,observations:structuredClone(observations),referenceClose,inputHash,calendarHash,actual,firstHitSession:first<0?null:first+1,worstFromReferencePct:Math.min(0,...returns),finalReturnPct:final,brier:(issue.prediction.probability-actual)**2,absoluteMedianErrorPct:Math.abs(final-issue.prediction.returnMedianPct),intervalHit:final>=issue.prediction.returnLowPct&&final<=issue.prediction.returnHighPct};
}
function key(x){return hash([x.ticker,x.modelVersion,x.modelCommit,x.parametersHash,x.observedThrough,x.horizon,x.prediction.event,x.prediction.thresholdPct]);}
function replay(records,expectedHead){
 require(Array.isArray(records)&&records.length<=30000,'record bound');const issues=new Map(),keys=new Set(),outcomes=new Set();let head=GENESIS;
 for(let i=0;i<records.length;i++){
  const r=records[i];require(exact(r,['seq','previous','kind','payload','hash'])&&r.seq===i+1&&r.previous===head,'chain sequence');
  require(r.hash===hash({seq:r.seq,previous:r.previous,kind:r.kind,payload:r.payload}),'record hash');
  if(r.kind==='ISSUE'){
   validateIssue(r.payload);const k=key(r.payload);require(!keys.has(k),'duplicate or replacement issuance');keys.add(k);issues.set(r.hash,r.payload);
  }else if(r.kind==='OUTCOME'){
   const p=r.payload;require(exact(p,['issueHash','result'])&&issues.has(p.issueHash)&&!outcomes.has(p.issueHash),'orphan or replaced outcome');
   const result=p.result;require(result?.status==='MATURED','mature outcome only');
   const computed=deriveOutcome(issues.get(p.issueHash),result.observations,result);
   require(computed.status==='MATURED'&&hash(computed)===hash(result),'outcome evidence mismatch');outcomes.add(p.issueHash);
  }else throw Error('record type');
  head=r.hash;
 }
 if(expectedHead!==undefined)require(typeof expectedHead==='string'&&HEX.test(expectedHead)&&head===expectedHead,'trusted head mismatch');
 return {head,issueCount:issues.size,maturedCount:outcomes.size,issues,outcomes};
}
export function verifyLedger(records,expectedHead){const r=replay(records,expectedHead);return {head:r.head,issueCount:r.issueCount,maturedCount:r.maturedCount,pendingCount:r.issueCount-r.maturedCount,mode:'SYNTHETIC_PROTOCOL_ONLY',externalCheckpointVerified:expectedHead!==undefined,actualForecasts:0,actualAlertsEnabled:false};}
export function appendRecord(records,kind,payload,{expectedHead}){
 require(expectedHead!==undefined,'explicit checkpoint required');const state=replay(records,expectedHead);
 const body={seq:records.length+1,previous:state.head,kind,payload:structuredClone(payload)},next=[...structuredClone(records),{...body,hash:hash(body)}];replay(next);return next;
}
