import {parseCreditNote,chooseCreditNote} from './phase15-credit-note-review.mjs';
import {httpIssueFields} from './phase15-source-gate.mjs';
// Private candidates for the existing curated route. No direct inserts or benchmark closes.
import {isoDay,closeDay} from '../src/market/phase15-account-daily.mjs';
import {curatedEditions,CURATED_REPORT_FOLLOWUPS} from '../src/market/phase15-curated-report-policy.mjs';
import {CURATED_REPORT_RECEIPTS} from '../src/market/phase15-curated-report-receipts.mjs';
import {IRATES_CDX_KEYS as feeds,validIratesCdxRow} from '../src/market/phase15-irates-cdx-policy.mjs';
import {createHash} from 'node:crypto';
import {historySQL} from './prepare-phase15-recurring.mjs';
const valid=x=>Number.isFinite(x)&&x>0;
function check(ok){if(!ok)throw Error('credit-source-review');}
export function median(feed,row,asOf){
 const {family,model}=feeds[feed],index=row?.idx?.[family],q=index?.['5y'];
 if(q==null)return null;
 const level=index.levels?.[q.exp];
 check(validIratesCdxRow(feed,[asOf,String(q.bp),q.exp,q.n,q.model])&&level&&
  Number.isFinite(level.T)&&level.T>=4.3&&level.T<=5.6&&
  Math.abs((Date.parse(q.exp)-Date.parse(asOf))/31557600000-level.T)<0.03&&
  Number.isSafeInteger(q.n)&&q.n>=5&&q.n===level.n&&Number.isSafeInteger(index.n)&&index.n>=q.n&&
  valid(q.bp)&&level.bp===q.bp&&q.price===level.price&&(model!=='price'||valid(q.price)));
 // Use the provider's explicit bucket. A later adjusted maturity can have prints but no spread.
 return {feed,asOf,maturity:q.exp,prints:q.n,model,kind:model==='price'?'추정':'보고',
  unit:'bp',row:[asOf,String(q.bp)],published:null,indexClose:null,version:null,closeTime:null};
}
// At the KST collection hour today's New York tape may be provisional.
// Use the preceding weekday only after the next weekday 07:35 ET.
export function creditBoundary(now){
 const fmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const d=new Date(closeDay(now,0));
 if(fmt.format(now)<'07:35')d.setUTCDate(d.getUTCDate()-1);
 const previous=()=>d.setUTCDate(d.getUTCDate()-1);
 const weekend=()=>[6,0].includes(d.getUTCDay());
 while(weekend())previous();
 do{previous();}while(weekend());
 return d.toISOString().slice(0,10);
}
export async function collectCredit({now=new Date(),reuse=[],load}={}){
 const facts=[],audit=[],pending=new Map(),end=creditBoundary(now);let note=null,targets=[];
 const report=(feed,status,extra={})=>audit.push({feed,status,...extra});
 for(const feed of Object.keys(feeds)){
  if(reuse.includes(feed)){report(feed,'phase1-reuse');continue;}
  let policy;
  try{policy=curatedEditions(feed).at(-1);}catch{report(feed,'definition-review');continue;}
  const receipt=CURATED_REPORT_RECEIPTS.find(r=>r.id===feed&&r.series===policy?.series&&r.last===policy?.observation&&r.count===1);
  const saved=receipt?.last;
  if(!policy||!isoDay(saved)||saved!==policy.observation){report(feed,'receipt-review');continue;}
  if(saved>=end){report(feed,'existing');continue;}
  pending.set(feed,{policy,saved,receipt});
 }
 if(!pending.size)return {audit,facts};
 async function get(url,max){
  const r=await load(url,max);
  check(r.url===url&&r.body.byteLength>0&&r.body.byteLength<=max&&new Date(r.retrievedAt).toISOString()===r.retrievedAt&&creditBoundary(new Date(r.retrievedAt))>=end);
  return {data:new TextDecoder('utf8',{fatal:true}).decode(r.body),at:r.retrievedAt};
 }
 try{
  const {policy:base}=pending.values().next().value;
  check([...pending.values()].every(({policy:p})=>p.url===base.url&&p.original===base.original));
  const page=await get(base.url,1500000);
  const plain=page.data.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
  const dates=[...plain.matchAll(/Series through (\d{4}-\d\d-\d\d)\b/gi)].map(m=>m[1]);
  const [through]=dates;
  check(dates.length===1&&isoDay(through)&&through<=closeDay(now,0));
  const limit=through<end?through:end;
  for(const [feed,{saved}] of pending)if(saved>=limit){
   report(feed,through<saved?'source-behind':'no-new-final',{through});pending.delete(feed);
  }
  if(!pending.size)return {audit,facts};
  targets=[...pending.keys()];
  try{note=parseCreditNote(plain,{retrievedAt:page.at,finalThrough:limit});}catch{/* The typed series remains independent. */}
  const series=await get(base.original,8000000),rows=JSON.parse(series.data);
  check(rows&&typeof rows==='object'&&!Array.isArray(rows)&&Object.hasOwn(rows,through));
  const {_meta:meta,_defs,_schedule_db,...byDay}=rows;
  check(typeof meta?.built==='string'&&isoDay(meta.built.slice(0,10))&&meta.built.slice(0,10)>=through&&
   meta.built.slice(0,10)<=series.at.slice(0,10)&&typeof meta.conventions==='string'&&
   ['Spread-Leg 1','price','R=40%','SOFR','DTCC cap'].every(s=>meta.conventions.includes(s)));
  const days=Object.keys(byDay).sort();check(days.every(isoDay));
  for(const [feed,{policy,saved,receipt}] of pending){
   const staged=[];let checking=saved;
   try{
    const anchor=median(feed,rows[saved],saved);
    check(anchor);
    if(policy.reviewMode==='tracker-public-report')
     check(anchor.maturity===policy.maturity&&anchor.prints===policy.prints);
    // The initial screen receipt is whole bp. Subsequent JSON observations retain decimals.
    const v=curatedEditions(feed)[0].observation===saved?String(Math.round(+anchor.row[1])):anchor.row[1];
    check(createHash('sha256').update(JSON.stringify([[saved,v]])).digest('hex')===receipt.rowsSha);
    const editions=[...CURATED_REPORT_FOLLOWUPS];
    for(const day of days){
     if(day<=saved||day>limit)continue;
     checking=day;
     check(rows[day]?.idx&&typeof rows[day].idx==='object'&&!Array.isArray(rows[day].idx));
     const fact=median(feed,rows[day],day);
     if(!fact)continue;
     check(fact.maturity===anchor.maturity);
     const sourceCheckedOn=new Date(Date.parse(series.at)+9*3600000).toISOString().slice(0,10);
     const followup={...policy,id:feed,observation:day,published:null,rightsCheckedOn:null,sourceCheckedOn,
      reviewMode:'tracker-public-report',kind:fact.kind,maturity:fact.maturity,prints:fact.prints,
      reviewBasis:'irates.today · DTCC 5Y · '+fact.model+' · '+fact.kind+' · 만기별 거래 수와 환산 기준 대조 · 지수 종가 미확인'};
     editions.push(followup);
     curatedEditions(feed,editions);
     staged.push({...fact,followup,source:policy.provider,url:policy.original,series:policy.series,
      definition:policy.alternativeDefinition,retrievedAt:series.at,through});
    }
    facts.push(...staged);
    report(feed,staged.length?'curated-review':'no-eligible-prints',{sourceUrl:policy.original,retrievedAt:series.at,through,limit,count:staged.length,...(staged.length?{latest:staged.at(-1).asOf}:{})});
   }catch{
    // Only the verified prefix can advance. Keep the disputed day and all
    // following rows out so the next run cannot strand an unresolved gap.
    facts.push(...staged);
    report(feed,'definition-review',{through,limit,blockedFrom:checking,count:staged.length});
   }
  }
 }catch(e){for(const feed of pending.keys())report(feed,'source-review',httpIssueFields(e));}
 const publicNote=chooseCreditNote(note,facts,targets);if(publicNote.audit)audit.push(publicNote.audit);
 return {audit,facts,notePending:publicNote.pending};
}

// Keep the new edition local until the private store has been read back.
// The SQL is read-only, and the write plan still needs the actual history row.
export function creditHandoff(fact){
 const {feed:id,asOf:d,followup:e,row,retrievedAt:collectedAt}=fact;
 const retrievedOn=new Date(Date.parse(collectedAt)+9*3600000).toISOString().slice(0,10);
 check(Object.hasOwn(feeds,id)&&e?.id===id&&e.observation===d&&isoDay(d)&&
  e.sourceCheckedOn===retrievedOn&&new Date(collectedAt).toISOString()===collectedAt&&
  e.maturity===fact.maturity&&e.prints===fact.prints&&e.kind===fact.kind&&fact.model===feeds[id].model&&
  e.series===fact.series&&e.provider===fact.source&&e.original===fact.url&&fact.unit==='bp'&&
  fact.indexClose===null&&fact.version===null&&fact.closeTime===null&&fact.published===null&&
  e.published===null&&isoDay(fact.through)&&d<=fact.through&&d<=creditBoundary(new Date(collectedAt))&&
  Array.isArray(row)&&row.length===2&&row[0]===d&&validIratesCdxRow(id,[...row,e.maturity,e.prints,fact.model]));
 const rows=[row],variant='primary';
 const input={id,variant,rows,intakeMode:'tracker',followup:e,sourceUrl:e.url,sourcePublishedOn:null,
  releaseId:d,collectedAt,retrievedOn,sourceHashKind:'normalized-selected-rows',
  sourceSha256:createHash('sha256').update(JSON.stringify(rows)).digest('hex'),reportFactConfirmed:true};
 return {...fact,historySQL:historySQL(id,variant,d,d,e),input};
}

// An invalid credit plan must not prevent a different feed or Yahoo receipt
// from reaching disk. Sort before cutting off the failed feed's suffix.
export function creditHandoffs(facts){
 const plans=[],audit=[],blocked=new Set();
 for(const fact of [...facts].sort((a,b)=>String(a.asOf).localeCompare(String(b.asOf)))){
  if(blocked.has(fact.feed))continue;
  try{plans.push(creditHandoff(fact));}
  catch{
   blocked.add(fact.feed);
   audit.push({feed:fact.feed,status:'handoff-review',blockedFrom:fact.asOf});
  }
 }
 return {plans,audit};
}
