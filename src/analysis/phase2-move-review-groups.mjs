import {initialIndexWindowThreshold} from './phase2-event-discovery.mjs';

// One review per return interval, even when it meets multiple thresholds.
// No inferred identity across dates, tickers or different search results.
export function createMoveReview(inputs){
 const intervals=new Map(),conditions=new Map(),groups=new Map(),owners=new Map();
 let sequence=0;
 const key=h=>[h.ticker,h.window,h.threshold,h.direction].join('|');
 for(const {ticker,move,windows,thresholds,thresholdProfile,direction} of inputs){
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
  groups.set(number,{number,evidence,ids:[...ids]});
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
 function report(){
  const rows=Array.from(conditions.values(),({members,...r})=>({...r,...count(members,r.observed)}));
  return {rows,total:count(new Set(intervals.keys()),rows.every(r=>r.observed>0)&&rows.length>0),
   groups:Array.from(groups.values(),g=>({...g,ids:[...g.ids]})),independentEvents:null,causalityVerified:false,modelEligible:false};
 }
 return {assign,remove,report,owner:id=>owners.get(id),items:Array.from(intervals.values()).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id))};
}
