// Browser preview of private staged review. Not authenticated evidence or an account restore.
import {FINRA_REFERENCE as F} from './phase15-finra-reference.mjs';
import {MEMORY_SPOT as M} from './phase15-memory-spot-reference.mjs';
const fail=()=>{throw Error('후보 파일 형식·기준 불일치');};
const check=x=>{if(!x)fail();};
const month=x=>typeof x==='string'&&/^20\d\d-(0[1-9]|1[0-2])$/.test(x);
const ordinal=m=>+m.slice(0,4)*12+ +m.slice(5);
const amount=x=>Number.isSafeInteger(x)&&x>0;
const sourceTime=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
export function parseReviewPreview(p,feed,now=Date.now()){
 check(['finra','memory-spot'].includes(feed)&&p&&p.stored===false&&p.kind==='보고'&&sourceTime(p.retrievedAt)&&Date.parse(p.retrievedAt)<=now);
 if(feed==='finra'){
  check(p.format==='P15_FINRA_REVIEW_1'&&p.source===F.url&&p.unit===F.unit&&p.publication===null&&typeof p.gap==='boolean'&&Array.isArray(p.additions)&&Array.isArray(p.revisions)&&p.additions.length<=25&&p.revisions.length<=13);
  const known=new Map(F.rows),latest=F.rows[0][0],seen=new Set(),limit=p.retrievedAt.slice(0,7);
  check(!p.gap||p.additions.length===0);
  const additions=p.additions.map((r,i,a)=>{check(Array.isArray(r)&&r.length===2&&month(r[0])&&r[0]>latest&&r[0]<limit&&amount(r[1])&&!seen.has(r[0])&&(!i||ordinal(a[i-1][0])-ordinal(r[0])===1));seen.add(r[0]);return [...r];});
  check(!additions.length||ordinal(additions.at(-1)[0])-ordinal(latest)===1);
  const revisions=p.revisions.map(r=>{check(r&&month(r.month)&&known.get(r.month)===r.previous&&amount(r.reported)&&r.reported!==r.previous&&!seen.has(r.month));seen.add(r.month);return {month:r.month,previous:r.previous,reported:r.reported};});
  check(p.gap||additions.length||revisions.length);
  return {retrievedAt:p.retrievedAt,additions,revisions,gap:p.gap};
 }
 check(p.format==='P15_MEMORY_SPOT_REVIEW_1'&&p.source===M.url&&p.unit===M.unit&&Array.isArray(p.groups)&&p.groups.length>=1&&p.groups.length<=3);
 const seen=new Set(),groups=p.groups.map(g=>{
  const base=M.groups.find(b=>b.id===g?.id&&b.board===g.board);
  check(base&&!seen.has(g.board)&&typeof g.asOf==='string'&&/^20\d\d-\d\d-\d\dT\d\d:\d\d:00\+08:00$/.test(g.asOf)&&Number.isFinite(Date.parse(g.asOf))&&new Date(Date.parse(g.asOf)+8*3600000).toISOString().slice(0,19)===g.asOf.slice(0,19)&&Date.parse(g.asOf)<=Date.parse(p.retrievedAt)&&Date.parse(g.asOf)>=Date.parse(base.asOf)&&Array.isArray(g.rows));
  const retrievedAt=g.reviewRetrievedAt??p.retrievedAt;
  check(sourceTime(retrievedAt)&&Date.parse(g.asOf)<=Date.parse(retrievedAt)&&Date.parse(retrievedAt)<=Date.parse(p.retrievedAt));
  seen.add(g.board);
  const isNew=g.asOf!==base.asOf,keys=new Set();
  check(g.status===(isNew?'candidate-review':'revision-review')&&g.rows.length>=1&&g.rows.length<=base.rows.length&&(!isNew||g.rows.length===base.rows.length));
  const rows=g.rows.map(r=>{const original=base.rows.find(x=>x[0]===r?.[0]);check(Array.isArray(r)&&r.length===3&&original&&!keys.has(r[0])&&Number.isFinite(r[1])&&r[1]>0&&Number.isFinite(r[2])&&(isNew||r[1]!==original[1]||r[2]!==original[2]));keys.add(r[0]);return [...r];});
  return {id:g.id,board:g.board,asOf:g.asOf,retrievedAt,status:g.status,rows};
 });
 return {retrievedAt:p.retrievedAt,groups};
}
export function createReviewPreview({clock=Date.now,onChange=()=>{}}={}){
 const states=new Map(),generations=new Map();
 const view=feed=>states.get(feed)||{status:'idle',data:null};
 async function open(feed,file){
  const g=(generations.get(feed)||0)+1;generations.set(feed,g);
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
    const entries=Object.entries(raw.items);check(entries.length>=1&&entries.length<=2);
    const parsed=entries.map(([key,p])=>{check(sourceTime(p?.retrievedAt)&&Date.parse(p.retrievedAt)<=Date.parse(raw.asOf));return [key,parseReviewPreview(p,key,clock())];});
    // One intentionally selected rolling checkpoint may restore both previews; no reads from disk outside this file.
    for(const [key,data] of parsed){if(key!==feed)generations.set(key,(generations.get(key)||0)+1);states.set(key,{status:'ready',data});}
    if(!parsed.some(([key])=>key===feed))states.set(feed,{status:'idle',data:prior});
   }else states.set(feed,{status:'ready',data:parseReviewPreview(raw,feed,clock())});
  }catch{if(g!==generations.get(feed))return;states.set(feed,{status:'error',data:prior});}
  onChange();
 }
 function clear(feed){generations.set(feed,(generations.get(feed)||0)+1);states.delete(feed);onChange();}
 function clearAll({notify=true}={}){for(const feed of ['finra','memory-spot']){generations.set(feed,(generations.get(feed)||0)+1);states.delete(feed);}if(notify)onChange();}
 return {view,open,clear,clearAll};
}
