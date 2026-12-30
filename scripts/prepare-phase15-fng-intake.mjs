// Build the existing recurring writer's exact input from one already retrieved
// public response. No network, database connection, receipt or write is performed.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {FNG_DEFAULT,fngSourceLimit} from '../src/market/phase15-fng-policy.mjs';
import {fngConflictFields} from '../src/market/phase15-fng-conflicts.mjs';
import {FNG_PUBLIC} from '../src/market/phase15-fng-public-reference.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
import {parseFngCurrent} from '../src/market/phase15-fng-public-reader.mjs';
import {historySQL} from './prepare-phase15-recurring.mjs';
import {sharedResponseLoader} from './phase15-shared-response.mjs';
const digest=x=>createHash('sha256').update(x).digest('hex');
const utc=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const check=x=>{if(!x)throw Error('fng-source-handoff-invalid');};
const day=t=>new Date(t).toISOString().slice(0,10);
const base=()=>RECURRING_RECEIPTS.filter(r=>r.id==='fear_greed'&&r.variant==='primary').map(r=>r.last).sort().at(-1);
export function prepareFngIntake(input,{now=new Date(),knownThrough=base()}={}){
 const audit={feed:'crypto-fng',id:'fear_greed',source:FNG_DEFAULT,kind:'보고',stored:false};
 check(typeof knownThrough==='string'&&/^20\d\d-\d\d-\d\d$/.test(knownThrough)&&Number.isFinite(Date.parse(knownThrough))&&day(Date.parse(knownThrough))===knownThrough);
 if(!input){
  // B250 is an already collected normalized observation, not an exact
  // timed response or account receipt. Do not invent collectedAt or re-fetch.
  return {...audit,status:FNG_PUBLIC.asOf>knownThrough?'saved-reference-review':'saved-reference-covered',asOf:FNG_PUBLIC.asOf,checkedOn:FNG_PUBLIC.checkedOn,rows:FNG_PUBLIC.rows,historyQuery:historySQL('fear_greed','primary',FNG_PUBLIC.asOf,FNG_PUBLIC.asOf),writeInput:null};
 }
 check(input.schemaVersion===1&&fngSourceLimit(input.url)===1&&utc(input.retrievedAt)&&Date.parse(input.retrievedAt)<=+now&&input.status===200&&input.free===true&&typeof input.bodyBase64==='string'&&input.bodyBase64.length<=16384);
 const bytes=Buffer.from(input.bodyBase64,'base64');
 check(bytes.length>0&&bytes.length<=8192&&bytes.toString('base64')===input.bodyBase64&&digest(bytes)===input.sha256);
 const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),current=parseFngCurrent(raw,Date.parse(input.retrievedAt));
 const row=[current.asOf,String(current.value),raw.data[0].timestamp,current.classification];
 const result={...audit,source:input.url,asOf:current.asOf,checkedOn:day(Date.parse(input.retrievedAt)+9*3600000),retrievedAt:input.retrievedAt,rows:[row],historyQuery:historySQL('fear_greed','primary',current.asOf,current.asOf)};
 if(current.asOf===FNG_PUBLIC.asOf&&JSON.stringify(row)!==JSON.stringify(FNG_PUBLIC.rows[0]))return {...result,status:'same-date-conflict',writeInput:null};
 if(current.asOf<=knownThrough)return {...result,status:'existing-coordinate-review',writeInput:null};
 const missingDays=Math.round((Date.parse(current.asOf)-Date.parse(knownThrough))/86400000)-1;
 return {...result,status:missingDays>0?'gap-review':'candidate-ready',missingDays,writeInput:missingDays>0?null:{
  id:'fear_greed',variant:'primary',rows:[row],sourceUrl:input.url,sourcePublishedOn:null,releaseId:current.asOf,collectedAt:input.retrievedAt,retrievedOn:result.checkedOn,
  sourceSha256:input.sha256,sourceHashKind:'original-response-bytes',officialReportConfirmed:true,intakeMode:'tracker'
 }};
}
// Use the same private shared-response envelope as the other collectors.
// The loader's fallback is deliberately disabled: absence is not permission
// to fetch the same source a second time in a different pipeline.
export async function prepareSharedFngIntake(bundle,{now=new Date(),knownThrough=base(),cached,authorize}={}){
 const shared=cached?null:sharedResponseLoader(bundle,async()=>{throw Error('no-shared-response');},now);
 const found=[],problems=[];
 for(const url of [FNG_DEFAULT,FNG_DEFAULT+'?limit=1']){
  let retrievedAt=null,reason='shared-response-invalid';
  try{
   const response=await (cached?cached(url,8192):shared.cached(url,8192));
   if(!response)continue;
   check(response.url===url);
   if(utc(response.retrievedAt)&&Date.parse(response.retrievedAt)<=+now)retrievedAt=response.retrievedAt;
   reason='source-gate-mismatch';
   if(authorize&&authorize(url)!==url)throw Error('source-gate-mismatch');
   reason='shared-response-invalid';
   found.push(prepareFngIntake({schemaVersion:1,url,status:200,free:true,retrievedAt:response.retrievedAt,bodyBase64:response.body.toString('base64'),sha256:digest(response.body)},{now,knownThrough}));
  }catch(e){if(e.message!=='no-shared-response')problems.push({url,reason,...(retrievedAt?{retrievedAt}:{})});}
 }
 if(problems.length)return {feed:'crypto-fng',status:'shared-response-review',stored:false,writeInput:null,sources:problems.map(p=>p.url),sourceIssues:problems,
  // A valid companion response remains withheld until the other is reviewed.
  // Keep its exact coordinates, without exporting values or a write candidate.
  checkedSources:found.map(({source,asOf,retrievedAt})=>({source,asOf,retrievedAt}))};
 if(!found.length)return prepareFngIntake(null,{now,knownThrough});
 if(found.some(p=>p.status==='same-date-conflict')||found.length===2&&found[0].asOf===found[1].asOf&&JSON.stringify(found[0].rows)!==JSON.stringify(found[1].rows))return {feed:'crypto-fng',status:'same-date-conflict',stored:false,writeInput:null,observations:found.map(({source,asOf,rows,retrievedAt})=>({source,asOf,rows,retrievedAt}))};
 found.sort((a,b)=>b.asOf.localeCompare(a.asOf)||a.retrievedAt.localeCompare(b.retrievedAt));
 return {...found[0],sharedReuse:true,sourceCount:found.length};
}
export async function dailyFngHandoff({now=new Date(),reuse=[],cached,authorize,knownThrough=base()}={}){
 const feed='crypto-fng';
 if(reuse.includes(feed))return {audit:{feed,status:'existing-recurring-route-reuse',stored:false},pending:null};
 const r=await prepareSharedFngIntake(undefined,{now,knownThrough,cached,authorize});
 const audit={feed,status:r.status,stored:false,...(r.asOf?{asOf:r.asOf}:{}),...(r.sharedReuse&&r.retrievedAt?{source:r.source,retrievedAt:r.retrievedAt}:{}),...(r.sharedReuse?{sharedReuse:true}:{}),...(r.missingDays?{missingDays:r.missingDays}:{})};
 if(r.sourceIssues)audit.sourceIssues=r.sourceIssues;
 if(r.checkedSources?.length)audit.checkedSources=r.checkedSources;
 if(r.status==='same-date-conflict'){
  audit.observations=r.observations;
  const observations=r.observations??[];
  // A shared response that disagrees with B250 or with another response must
  // survive in the same private checkpoint used for all other pending reviews.
  // Use only actual values and dates; B250's exact retrieval time is unknown.
  const differing=(a,b)=>a.asOf===b.asOf&&JSON.stringify(a.rows)!==JSON.stringify(b.rows);
  const old={asOf:FNG_PUBLIC.asOf,rows:FNG_PUBLIC.rows,source:FNG_PUBLIC.url,retrievedAt:null};
  const current=observations.find(x=>differing(x,old))??observations.find(x=>observations.some(y=>differing(x,y)));
  if(!current)return {audit,pending:null};
  const alternatives=[old,...observations].filter(r=>differing(current,r));
  if(!alternatives.length)return {audit,pending:null};
  return {audit,pending:{format:'P15_FNG_SOURCE_REVIEW_1',feed,id:'fear_greed',kind:'보고',status:'same-date-conflict',stored:false,
   asOf:current.asOf,source:current.source,retrievedAt:current.retrievedAt,rows:current.rows,...fngConflictFields(current,alternatives),missingDays:Math.max(0,Math.round((Date.parse(current.asOf)-Date.parse(knownThrough))/86400000)-1),writeInput:null}};
 }
 if(!r.sharedReuse||!['candidate-ready','gap-review'].includes(r.status))return {audit,pending:null};
 return {audit,pending:{format:'P15_FNG_SOURCE_REVIEW_1',...r}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length>3||process.argv[2]&&!['--saved','--shared'].includes(process.argv[2]))throw Error();
  const input=process.argv[2]==='--saved'?null:JSON.parse(readFileSync(0,'utf8'));
  const result=process.argv[2]==='--shared'?await prepareSharedFngIntake(input):prepareFngIntake(input);
  console.log(JSON.stringify(result,null,2));
 }catch{console.error('Alternative.me 기존 응답 인계 확인 필요');process.exitCode=1;}
}
