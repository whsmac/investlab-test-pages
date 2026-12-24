import {initialIndexWindowThreshold} from './phase2-event-discovery.mjs';

// One review per return interval, even when it meets multiple thresholds.
// No inferred identity across dates, tickers or different search results.
const format='INVESTLAB_EVENT_GROUPS_LOCAL_V1';
const uniqueId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function createMoveReview(inputs){
 const intervals=new Map(),conditions=new Map(),groups=new Map(),owners=new Map();
 let sequence=0;
 const key=h=>[h.ticker,h.window,h.threshold,h.direction].join('|');
 for(const {ticker,move,windows,thresholds,thresholdProfile,direction,compound} of inputs){
  if(compound){
   if(compound.ticker!==ticker)throw Error('복합 지수 불일치');
   for(const c of compound.clusters)for(const m of c.members){
    if(m.kind==='move'||(direction!=='both'&&m.direction!==direction))continue;
    const id=JSON.stringify([ticker,m.kind,m.id]);
    if(intervals.has(id))throw Error('복합 신호 중복');
    const condition={ticker,kind:m.kind,direction:m.direction,period:m.period,longPeriod:m.longPeriod};
    const criteria={};
    if(m.kind==='ma-gap'&&Number.isFinite(m.threshold))criteria.threshold=m.threshold;
    if(['ma-sequence','ma-order'].includes(m.kind)&&Array.isArray(m.periods))criteria.periods=[...m.periods];
    const k=JSON.stringify({...condition,...criteria});
    if(!conditions.has(k))conditions.set(k,{...condition,...criteria,observed:null,members:new Set()});
    conditions.get(k).members.add(id);
    intervals.set(id,{id,...condition,...criteria,signalId:m.id,date:m.availableDate,observationDate:m.observationDate,value:m.value});
   }
  }
  if(!move)continue;
  for(const window of windows){
   for(const threshold of thresholdProfile?[initialIndexWindowThreshold(ticker,window)]:thresholds){
    for(const side of direction==='both'?['up','down']:[direction]){
     const row={ticker,window,threshold,direction:side,observed:move.coverage.completeWindowCounts[window],members:new Set()};
     conditions.set(key(row),row);
    }
   }
  }
  for(const h of move.hits){
   const id=[ticker,h.baseDate,h.date,h.direction,h.window].join('|');
   const row=conditions.get(key(h));
   if(h.ticker!==ticker||!row||row.members.has(id))throw Error('변동 조건 또는 지수 중복 확인 필요');
   row.members.add(id);
   if(!intervals.has(id))intervals.set(id,{id,ticker,date:h.date,baseDate:h.baseDate,window:h.window,direction:h.direction,returnPct:h.returnPct,thresholds:[]});
   intervals.get(id).thresholds.push(h.threshold);
  }
 }
 function assign(ids,reason){
  const evidence=typeof reason==='string'?reason.trim():'';
  if(!evidence||evidence.length>500||!ids.length||new Set(ids).size!==ids.length||
     ids.some(id=>!intervals.has(id)||owners.has(id)))throw Error('미분류 구간과 판단 근거를 확인해 주세요.');
  const number=++sequence;
  groups.set(number,{number,eventId:uniqueId(),evidence,ids:[...ids]});
  for(const id of ids)owners.set(id,number);
  return number;
 }
 function remove(number){
  const group=groups.get(number);
  if(!group)return false;
  for(const id of group.ids)owners.delete(id);
  return groups.delete(number);
 }
 function count(members,observed){
  const distinct=new Set();
  let pending=0;
  for(const id of members){
   if(owners.has(id))distinct.add(owners.get(id));
   else pending++;
  }
  return {hits:members.size,pending,reviewedGroups:distinct.size,declaredEvents:pending||!observed?null:distinct.size};
 }
 function compareConditions(leftIndex,rightIndex){
  const all=Array.from(conditions.values());
  if(leftIndex===rightIndex||![leftIndex,rightIndex].every(i=>Number.isInteger(i)&&i>=0&&i<all.length))
   throw Error('서로 다른 두 조건을 선택하세요.');
  const left=all[leftIndex],right=all[rightIndex];
  const unique=new Set([...left.members,...right.members]);
  const coverage=[left,right].every(x=>x.kind||x.observed>0);
  const totals=count(unique,coverage);
  const sharedIntervals=[...left.members].filter(id=>right.members.has(id)).length;
  const result={...totals,coverage,sharedIntervals,partition:null,independentEvents:null};
  // A pending member may join an existing group on either side.
  if(totals.declaredEvents===null)return result;
  const numbers=row=>new Set([...row.members].map(id=>owners.get(id)));
  const a=numbers(left),b=numbers(right);
  result.partition={both:[...a].filter(n=>b.has(n)),leftOnly:[...a].filter(n=>!b.has(n)),rightOnly:[...b].filter(n=>!a.has(n))};
  return result;
 }
 // Count a group once per selected condition, even if it owns several intervals.
 function summarizeConditions(indices){
  const all=Array.from(conditions.values());
  if(!Array.isArray(indices)||!indices.length||new Set(indices).size!==indices.length||
     !indices.every(i=>Number.isInteger(i)&&i>=0&&i<all.length))throw Error('선택 조건 확인 필요');
  const members=new Set(),frequencies=new Map();
  let hits=0,unavailable=0;
  for(const index of indices){
   const row=all[index],numbers=new Set();
   if(!row.kind&&!(row.observed>0))unavailable++;
   hits+=row.members.size;
   for(const id of row.members){
    members.add(id);
    if(owners.has(id))numbers.add(owners.get(id));
   }
   for(const n of numbers)frequencies.set(n,(frequencies.get(n)??0)+1);
  }
  const totals=count(members,!unavailable);
  const distribution=totals.declaredEvents===null?null:Array(indices.length).fill(0);
  if(distribution)for(const n of frequencies.values())distribution[n-1]++;
  return {conditionHits:hits,unavailable,...totals,distribution,independentEvents:null};
 }
 function conditionMembers(indices){
  const all=Array.from(conditions.values());
  const ids=new Set();
  for(const i of indices){
   if(!Number.isInteger(i)||!all[i])throw Error('선택 조건 확인 필요');
   for(const id of all[i].members)ids.add(id);
  }
  return ids;
 }
 // Compare two sampling rules across all selected tickers and directions.
 // Earliest finish leaves the largest possible suffix under either rule.
 function sampleWindows(indices,{explain=false}={}){
  const ids=conditionMembers(indices),all=Array.from(conditions.values());
  if(!indices.length||indices.some(i=>all[i].kind||!(all[i].observed>0)))return null;
  const ordered=Array.from(ids,id=>intervals.get(id));
  if(ordered.some(h=>!h.baseDate||!(h.baseDate<h.date)))return null;
  ordered.sort((a,b)=>a.date.localeCompare(b.date)||a.baseDate.localeCompare(b.baseDate)||a.id.localeCompare(b.id));
  return selectOrderedIntervals(ordered,explain);
 }
 // Connected return intervals (base, end]. Sharing only the base close
 // never joins two components. User declarations do not alter the sweep.
 function reviewOverlaps(indices){
  const ids=conditionMembers(indices),all=Array.from(conditions.values());
  if(!indices.length||indices.some(i=>all[i].kind||!(all[i].observed>0)))return null;
  const sorted=Array.from(ids,id=>intervals.get(id));
  if(sorted.some(h=>!h.baseDate||!(h.baseDate<h.date)))return null;
  sorted.sort((a,b)=>a.baseDate.localeCompare(b.baseDate)||a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
  const blocks=[],locations=new Map();
  for(const h of sorted){
   let b=blocks.at(-1);
   if(!b||h.baseDate>=b.end){
    b={start:h.baseDate,end:h.date,ids:[],events:new Set(),pending:0};
    blocks.push(b);
   }
   if(h.date>b.end)b.end=h.date;
   b.ids.push(h.id);
   const n=owners.get(h.id);
   if(!n){b.pending++;continue;}
   if(!b.events.has(n)){
    b.events.add(n);
    locations.set(n,(locations.get(n)??0)+1);
   }
  }
  for(const b of blocks){
   b.events=[...b.events].sort((a,b)=>a-b);
   b.repeated=b.events.filter(n=>locations.get(n)>1);
  }
  return {blocks,multiple:blocks.filter(b=>b.events.length>1).length,
   repeated:[...locations.values()].filter(n=>n>1).length,independentEvents:null};
 }
 function report(){
  const rows=Array.from(conditions.values(),({members,...r})=>({...r,...count(members,r.kind||r.observed)}));
  return {rows,total:count(new Set(intervals.keys()),rows.every(r=>r.kind||r.observed>0)&&rows.length>0),
   groups:Array.from(groups.values(),g=>({...g,ids:[...g.ids]})),independentEvents:null,causalityVerified:false,modelEligible:false};
 }
 // Generated MAS ids already encode the criterion. Retain the V1 member shape
 // only when the complete criterion can be recovered from that exact id.
 function fileMember(id){
  const item=intervals.get(id);
  if(!item?.periods&&item?.threshold===undefined)return item;
  const {threshold,periods,...base}=item;
  const keyPart=periods?.join('/')??item.period+'/'+threshold;
  const canonical=['MAS',item.ticker,item.kind,keyPart,item.observationDate,item.direction].join('-');
  return item.signalId===canonical?base:item;
 }
 function snapshot(){
  return {format,events:Array.from(groups.values(),g=>({eventId:g.eventId,evidence:g.evidence,
   members:g.ids.map(id=>structuredClone(fileMember(id)))}))};
 }
 function restore(raw){
  if(!exact(raw,['format','events'])||raw.format!==format||!Array.isArray(raw.events)||!raw.events.length||raw.events.length>intervals.size)throw Error('사건 파일 형식 및 현재 탐색 범위를 확인하세요.');
  const known=new Map(Array.from(groups.values(),g=>[g.eventId,g]));
  const proposed=[],seen=new Set(),claimed=new Set();
  for(const g of raw.events){
   if(!exact(g,['eventId','evidence','members'])||typeof g.eventId!=='string'||!/^[0-9a-f]{32}$/.test(g.eventId)||seen.has(g.eventId)||
    typeof g.evidence!=='string'||!g.evidence||g.evidence!==g.evidence.trim()||g.evidence.length>500||!Array.isArray(g.members)||!g.members.length)throw Error('사건 식별자·근거·구성 오류');
   seen.add(g.eventId);
   const prior=known.get(g.eventId);
   const ids=g.members.map(m=>{
    const original=fileMember(m?.id);
    if(!original||!exact(m,Object.keys(original))||Object.keys(original).some(k=>JSON.stringify(m[k])!==JSON.stringify(original[k])))throw Error('현재 탐색에 없거나 값이 다른 관측입니다.');
    if(claimed.has(m.id)||owners.get(m.id)!==prior?.number)throw Error('이미 다른 사건에 분류된 관측이거나 중복된 관측입니다.');
    claimed.add(m.id);
    return m.id;
   });
   if(prior){
    if(prior.evidence!==g.evidence||prior.ids.length!==ids.length)throw Error('같은 식별자의 사건 내용이 다릅니다.');
   }else proposed.push({eventId:g.eventId,evidence:g.evidence,ids});
  }
  // Commit only after every record matches. Never import counts, verification flags or display numbers.
  for(const g of proposed){
   const number=++sequence;
   groups.set(number,{...g,number});
   for(const id of g.ids)owners.set(id,number);
  }
  return proposed.length;
 }
 return {reviewOverlaps,sampleWindows,assign,remove,compareConditions,summarizeConditions,conditionMembers,report,snapshot,restore,owner:id=>owners.get(id),items:Array.from(intervals.values()).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id))};
}

// Caller orders by earliest finish, breaking ties before looking at any outcomes.
export function selectOrderedIntervals(ordered,explain=false){
  const result={intervals:ordered.length};
  function select(strict,key){
   const chosen=[],excluded=[];
   let last='';
   for(const h of ordered){
    if(h.baseDate<last||(strict&&h.baseDate===last)){
     if(explain)excluded.push({id:h.id,blockedBy:chosen.at(-1),reason:h.baseDate===last?'shared-close':'return-overlap'});
     continue;
    }
    chosen.push(h.id);
    last=h.date;
   }
   result[key]=chosen;
   if(explain)result[key+'Excluded']=excluded;
  }
  select(false,'disjointReturns');
  select(true,'disjointPrices');
  return result;
}
