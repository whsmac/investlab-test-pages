import {MEMORY_SPOT_MAX_PRIOR_REPORTS,memorySpotRowsKey} from './phase15-memory-spot-conflicts.mjs';
import {FNG_MAX_PRIOR_REPORTS} from './phase15-fng-conflicts.mjs';
import {FNG_PUBLIC} from './phase15-fng-public-reference.mjs';
import {fngSourceLimit} from './phase15-fng-policy.mjs';
import {CDX_PUBLIC_DAILY as CDX} from './phase15-cdx-public-daily.mjs';
// Browser preview of private staged review. Not authenticated evidence or an account restore.
import {FINRA_MAX_PRIOR_REPORTS,FINRA_MAX_OLDER_REPORTS,finraEditionKey,finraLatestMonth} from './phase15-finra-conflicts.mjs';
import {FINRA_REFERENCE as F,finraClosedMonth} from './phase15-finra-reference.mjs';
import {MEMORY_SPOT as M} from './phase15-memory-spot-reference.mjs';
const fail=()=>{throw Error('후보 파일 형식·기준 불일치');};
const check=x=>{if(!x)fail();};
const month=x=>typeof x==='string'&&/^20\d\d-(0[1-9]|1[0-2])$/.test(x);
const ordinal=m=>+m.slice(0,4)*12+ +m.slice(5);
const amount=x=>Number.isSafeInteger(x)&&x>0;
const sourceTime=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
export function parseReviewPreview(p,feed,now=Date.now()){
 check(['finra','memory-spot','cdx-note','fng-source'].includes(feed)&&p&&p.stored===false&&p.kind==='보고'&&sourceTime(p.retrievedAt)&&Date.parse(p.retrievedAt)<=now);
 if(feed==='finra'){
  check(p.format==='P15_FINRA_REVIEW_1'&&p.source===F.url&&p.unit===F.unit&&p.publication===null&&typeof p.gap==='boolean');
  function normalize(r,gap=false,bound=Date.parse(p.retrievedAt)){
   check(r&&sourceTime(r.retrievedAt)&&Date.parse(r.retrievedAt)<=bound&&Array.isArray(r.additions)&&Array.isArray(r.revisions)&&r.additions.length<=25&&r.revisions.length<=13);
   const known=new Map(F.rows),latest=F.rows[0][0],seen=new Set(),limit=finraClosedMonth(r.retrievedAt);
   check(!gap||r.additions.length===0);
   const additions=r.additions.map((v,i,a)=>{check(Array.isArray(v)&&v.length===2&&month(v[0])&&v[0]>latest&&v[0]<=limit&&amount(v[1])&&!seen.has(v[0])&&(!i||ordinal(a[i-1][0])-ordinal(v[0])===1));seen.add(v[0]);return [...v];});
   check(!additions.length||ordinal(additions.at(-1)[0])-ordinal(latest)===1);
   const revisions=r.revisions.map(v=>{check(v&&month(v.month)&&v.month<=limit&&known.get(v.month)===v.previous&&amount(v.reported)&&v.reported!==v.previous&&!seen.has(v.month));seen.add(v.month);return {month:v.month,previous:v.previous,reported:v.reported};});
   check(gap||additions.length||revisions.length);
   return {retrievedAt:r.retrievedAt,additions,revisions};
  }
  const current=normalize(p,p.gap),history=p.previousReports??[],seen=new Set([finraEditionKey(current)]);
  check(Array.isArray(history)&&history.length<=FINRA_MAX_PRIOR_REPORTS&&(!p.gap||!history.length)&&
   (p.conflictOverflow===undefined||p.conflictOverflow===true&&!p.gap&&!history.length));
  let previousAt='';
  const previousReports=history.map(r=>{
   const report=normalize(r),key=finraEditionKey(report);
   check(report.retrievedAt>=previousAt&&!seen.has(key));seen.add(key);previousAt=report.retrievedAt;return report;
  });
  const older=p.olderReports??[];
  check(Array.isArray(older)&&older.length<=FINRA_MAX_OLDER_REPORTS&&(!older.length||!p.gap&&current.additions.length>0)&&
   (p.olderConflictOverflow===undefined||p.olderConflictOverflow===true&&!p.gap&&!older.length&&!history.length)&&!(p.olderConflictOverflow&&p.conflictOverflow));
  let olderAt='';
  const olderReports=older.map(r=>{
   const report=normalize(r,false,now),key=finraEditionKey(report),latest=finraLatestMonth(report);
   check(report.retrievedAt>=olderAt&&!seen.has(key)&&(latest===null||latest<finraLatestMonth(current)));
   seen.add(key);olderAt=report.retrievedAt;return report;
  });
  return {...current,gap:p.gap,previousReports,olderReports,conflictOverflow:p.conflictOverflow===true,olderConflictOverflow:p.olderConflictOverflow===true};
 }
 if(feed==='fng-source'){
  const rowOk=(rows)=>Array.isArray(rows)&&rows.length===1&&Array.isArray(rows[0])&&rows[0].length===4&&rows[0][0]===p.asOf&&typeof rows[0][1]==='string'&&/^(?:0|[1-9]\d?|100)$/.test(rows[0][1])&&typeof rows[0][2]==='string'&&/^\d{10}$/.test(rows[0][2])&&new Date(Number(rows[0][2])*1000).toISOString()===p.asOf+'T00:00:00.000Z'&&['Extreme Fear','Fear','Neutral','Greed','Extreme Greed'].includes(rows[0][3]);
  check(p.format==='P15_FNG_SOURCE_REVIEW_1'&&fngSourceLimit(p.source)===1&&p.asOf>=FNG_PUBLIC.asOf&&p.asOf<=p.retrievedAt.slice(0,10)&&['candidate-ready','gap-review','same-date-conflict'].includes(p.status)&&rowOk(p.rows)&&Number.isSafeInteger(p.missingDays)&&p.missingDays>=0);
  check(p.status!=='same-date-conflict'||rowOk(p.previousRows));
  const validPrior=(source,at)=>(source===null||fngSourceLimit(source)===1)&&(at===null||sourceTime(at)&&Date.parse(at)<=now&&at.slice(0,10)>=p.asOf);
  if(p.previousSource!==undefined)check(p.status==='same-date-conflict'&&validPrior(p.previousSource,p.previousRetrievedAt));
  const extra=p.additionalReports??[];
  check(Array.isArray(extra)&&extra.length<=FNG_MAX_PRIOR_REPORTS-1&&(!extra.length||p.status==='same-date-conflict'));
  const seen=new Set([JSON.stringify(p.rows)]);
  if(p.previousRows){check(p.status==='same-date-conflict'&&!seen.has(JSON.stringify(p.previousRows)));seen.add(JSON.stringify(p.previousRows));}
  const additionalReports=extra.map(r=>{
   check(r&&rowOk(r.rows)&&validPrior(r.source,r.retrievedAt)&&!seen.has(JSON.stringify(r.rows)));
   seen.add(JSON.stringify(r.rows));return {rows:r.rows.map(x=>[...x]),source:r.source,retrievedAt:r.retrievedAt};
  });
  return {retrievedAt:p.retrievedAt,source:p.source,asOf:p.asOf,status:p.status,rows:p.rows.map(r=>[...r]),missingDays:p.missingDays,previousRows:p.previousRows?.map(r=>[...r]),previousSource:p.previousSource,previousRetrievedAt:p.previousRetrievedAt,additionalReports};

 }
 if(feed==='cdx-note'){
  const day=x=>typeof x==='string'&&/^20\d\d-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
  check(p.format==='P15_CDX_NOTE_REVIEW_1'&&p.source===CDX.url&&day(p.asOf)&&p.asOf>=CDX.asOf&&p.asOf<=p.retrievedAt.slice(0,10)&&p.publication===null&&['candidate-review','revision-review'].includes(p.status)&&Array.isArray(p.rows)&&p.rows.length===2);
  function normalize(rows){
   check(Array.isArray(rows)&&rows.length===2);
   const ig=rows.find(r=>r?.id==='cdx_ig'),hy=rows.find(r=>r?.id==='cdx_hy'),positive=x=>Number.isFinite(x)&&x>0;
   check(ig&&hy&&ig.unit==='bp'&&ig.kind==='보고'&&positive(ig.value)&&hy.unit==='가격 포인트'&&hy.kind==='보고'&&positive(hy.value)&&positive(hy.equivalentSpread)&&hy.spreadUnit==='bp'&&hy.spreadKind==='환산 추정');
   return [{id:'cdx_ig',value:ig.value,unit:ig.unit,kind:ig.kind},{id:'cdx_hy',value:hy.value,unit:hy.unit,kind:hy.kind,equivalentSpread:hy.equivalentSpread,spreadUnit:hy.spreadUnit,spreadKind:hy.spreadKind}];
  }
  const lanes=x=>Array.isArray(x)&&x.length<=2&&new Set(x).size===x.length&&x.every(id=>['cdx_ig','cdx_hy'].includes(id));
  check(lanes(p.uncovered)&&lanes(p.mismatch));
  const rows=normalize(p.rows),seen=new Set([JSON.stringify(rows)]);
  const history=p.previousReports??[];
  check(Array.isArray(history)&&history.length<=16&&(!history.length||p.status==='revision-review'));
  let previousAt='';
  const previousReports=history.map(r=>{
   check(r&&sourceTime(r.retrievedAt)&&r.retrievedAt>=previousAt&&r.retrievedAt<=p.retrievedAt&&r.retrievedAt.slice(0,10)>=p.asOf);
   previousAt=r.retrievedAt;
   const rows=normalize(r.rows),key=JSON.stringify(rows);
   check(!seen.has(key));seen.add(key);
   return {retrievedAt:r.retrievedAt,rows};
  });
  return {retrievedAt:p.retrievedAt,asOf:p.asOf,status:p.status,rows,uncovered:[...p.uncovered],mismatch:[...p.mismatch],previousReports};
 }
 check(p.format==='P15_MEMORY_SPOT_REVIEW_1'&&p.source===M.url&&p.unit===M.unit&&Array.isArray(p.groups)&&p.groups.length>=1&&p.groups.length<=3);
 const seen=new Set(),groups=p.groups.map(g=>{
  const base=M.groups.find(b=>b.id===g?.id&&b.board===g.board);
  check(base&&!seen.has(g.board)&&typeof g.asOf==='string'&&/^20\d\d-\d\d-\d\dT\d\d:\d\d:00\+08:00$/.test(g.asOf)&&Number.isFinite(Date.parse(g.asOf))&&new Date(Date.parse(g.asOf)+8*3600000).toISOString().slice(0,19)===g.asOf.slice(0,19)&&Date.parse(g.asOf)<=Date.parse(p.retrievedAt)&&Date.parse(g.asOf)>=Date.parse(base.asOf)&&Array.isArray(g.rows));
  const retrievedAt=g.reviewRetrievedAt??p.retrievedAt;
  check(sourceTime(retrievedAt)&&Date.parse(g.asOf)<=Date.parse(retrievedAt)&&Date.parse(retrievedAt)<=Date.parse(p.retrievedAt));
  seen.add(g.board);
  const isNew=g.asOf!==base.asOf;
  check(g.status===(isNew?'candidate-review':'revision-review'));
  function normalize(raw){
   const keys=new Set();
   check(Array.isArray(raw)&&raw.length>=1&&raw.length<=base.rows.length&&(!isNew||raw.length===base.rows.length));
   return raw.map(r=>{const original=base.rows.find(x=>x[0]===r?.[0]);check(Array.isArray(r)&&r.length===3&&original&&!keys.has(r[0])&&Number.isFinite(r[1])&&r[1]>0&&Number.isFinite(r[2])&&(isNew||r[1]!==original[1]||r[2]!==original[2]));keys.add(r[0]);return [...r];});
  }
  const rows=normalize(g.rows),history=g.previousReports??[],distinct=new Set([memorySpotRowsKey(rows)]);
  check(Array.isArray(history)&&history.length<=MEMORY_SPOT_MAX_PRIOR_REPORTS&&(g.conflictOverflow===undefined||g.conflictOverflow===true&&!history.length));
  let previousAt='';
  const previousReports=history.map(r=>{
   check(r&&sourceTime(r.retrievedAt)&&r.retrievedAt>=previousAt&&r.retrievedAt<=retrievedAt&&Date.parse(r.retrievedAt)>=Date.parse(g.asOf));
   previousAt=r.retrievedAt;
   const rows=normalize(r.rows),key=memorySpotRowsKey(rows);
   check(!distinct.has(key));distinct.add(key);return {retrievedAt:r.retrievedAt,rows};
  });
  return {id:g.id,board:g.board,asOf:g.asOf,retrievedAt,status:g.status,rows,previousReports,conflictOverflow:g.conflictOverflow===true};
 });
 return {retrievedAt:p.retrievedAt,groups};
}
export function createReviewPreview({clock=Date.now,onChange=()=>{}}={}){
 const states=new Map(),generations=new Map();
 const feeds=['finra','memory-spot','cdx-note','fng-source'];
 const view=feed=>states.get(feed)||{status:'idle',data:null};
 async function open(feed,file){
  const g=(generations.get(feed)||0)+1;generations.set(feed,g);
  const started=new Map(feeds.map(k=>[k,generations.get(k)||0]));
  const prior=view(feed).data;
  states.set(feed,{status:'loading',data:prior});onChange();
  try{
   const rolling=file?.name==='review-replay-state.json';
   check(file&&(rolling||file.name===feed+'-pending.json')&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=(rolling?524288:262144));
   const bytes=await file.arrayBuffer();check(bytes.byteLength===file.size);
   const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
   if(g!==generations.get(feed))return;
   if(rolling){
    check(raw?.format==='P15_REVIEW_REPLAY_STATE_1'&&raw.stored===false&&sourceTime(raw.asOf)&&Date.parse(raw.asOf)<=clock()&&raw.items&&typeof raw.items==='object'&&!Array.isArray(raw.items));
    const entries=Object.entries(raw.items);check(entries.length>=1&&entries.length<=4);
    const parsed=entries.map(([key,p])=>{check(sourceTime(p?.retrievedAt)&&Date.parse(p.retrievedAt)<=Date.parse(raw.asOf));return [key,parseReviewPreview(p,key,Date.parse(raw.asOf))];});
    // One intentionally selected rolling checkpoint may restore both previews; no reads from disk outside this file.
    for(const [key,data] of parsed){
     if((generations.get(key)||0)!==started.get(key))continue;
     if(key!==feed)generations.set(key,(generations.get(key)||0)+1);states.set(key,{status:'ready',data});
    }
    if(!parsed.some(([key])=>key===feed))states.set(feed,{status:'idle',data:prior});
   }else states.set(feed,{status:'ready',data:parseReviewPreview(raw,feed,clock())});
  }catch{if(g!==generations.get(feed))return;states.set(feed,{status:'error',data:prior});}
  onChange();
 }
 function clear(feed){generations.set(feed,(generations.get(feed)||0)+1);states.delete(feed);onChange();}
 function clearAll({notify=true}={}){for(const feed of feeds){generations.set(feed,(generations.get(feed)||0)+1);states.delete(feed);}if(notify)onChange();}
 return {view,open,clear,clearAll};
}
