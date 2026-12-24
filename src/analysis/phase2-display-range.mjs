// Local display-range state only: never changes research population, anchors or data.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function rangeByDates(rows,start,end){
 if(!Array.isArray(rows)||!rows.length||typeof start!=='string'||typeof end!=='string'||start>end)return null;
 const a=rows.findIndex(r=>r.date>=start);let z=rows.length-1;while(z>=0&&rows[z].date>end)z--;
 return a>=0&&a<=z?[a,z]:null;
}
// Exact labels in input order: calendar observations followed by non-date D+n scenario positions.
export function rangeByCoordinates(rows,start,end){
 if(!Array.isArray(rows)||!rows.length||typeof start!=='string'||typeof end!=='string')return null;
 const labels=rows.map(r=>r?.date);if(labels.some(x=>typeof x!=='string'||!x)||new Set(labels).size!==labels.length)return null;
 const a=labels.indexOf(start),z=labels.indexOf(end);return a>=0&&z>=a?[a,z]:null;
}
export function shiftRange(n,range,delta){
 if(!Number.isInteger(n)||n<1||!Array.isArray(range)||range.length!==2||!range.every(Number.isInteger)||range[0]<0||range[1]>=n||range[0]>range[1]||!Number.isFinite(delta))throw Error('조회 구간 오류');
 const span=range[1]-range[0],a=clamp(range[0]+Math.round(delta),0,n-1-span);return [a,a+span];
}
export function zoomRange(n,range,factor,anchor=.5){
 shiftRange(n,range,0);if(!Number.isFinite(factor)||factor<=0||!Number.isFinite(anchor))throw Error('확대 조건 오류');
 // A manually selected short interval must never widen on zoom-in or a stationary pinch.
 if(factor<=1&&range[1]-range[0]<5)return [...range];
 const span=range[1]-range[0],p=clamp(anchor,0,1),next=clamp(Math.round((span+1)*factor),Math.min(5,n),n)-1;
 const a=clamp(Math.round(range[0]+p*(span-next)),0,n-1-next);return [a,a+next];
}

// Each mounted chart owns its display history. A null entry is an empty initial period.
export function displayRangeHistory(initial){
 const copy=value=>value?[...value]:null;
 const equal=(a,b)=>a?.[0]===b?.[0]&&a?.[1]===b?.[1];
 const entries=[copy(initial)];
 let index=0,sliding=false;
 return {
  get canUndo(){return index>0;},
  get canRedo(){return index<entries.length-1;},
  finish(){sliding=false;},
  apply(next,slider=false){
   if(!equal(entries[index],next)){
    if(slider&&sliding){
     if(equal(entries[index-1],next)){entries.pop();index--;sliding=false;}
     else entries[index]=copy(next);
    }else{
     entries.splice(index+1,Infinity,copy(next));
     if(entries.length>31)entries.shift();else index++;
     sliding=slider;
    }
   }
   if(!slider)sliding=false;
   return copy(entries[index]);
  },
  move(delta){
   sliding=false;
   index=clamp(index+delta,0,entries.length-1);
   return copy(entries[index]);
  }
 };
}

// Confirmed 23-41 initial research screening bands; not risk scores.
// Do not classify multi-session returns against one-session bands.
export function dailyMoveImportance(ticker,values){
 if(!['NDX','SPX'].includes(ticker)||!Array.isArray(values))throw Error('연구 중요도 조건 오류');
 const valid=values.filter(Number.isFinite).map(Math.abs);if(!valid.length)return {label:'미확인',magnitude:null};
 const magnitude=Math.max(...valid),limits=ticker==='NDX'?[2,3,5,7]:[1.5,2,3,5];
 const i=limits.filter(v=>magnitude+1e-9>=v).length;
 return {label:['일반 기준 미만','일반 연구','주요 연구','심층 연구','특별 연구'][i],magnitude};
}

// Single source of evidence for list, marker picker and detail; selected daily hits only.
export function eventImportanceEvidence(event){
 if(event?.kind!=='move')return {label:'해당 없음',magnitude:null,date:null};
 const hits=(event.hits??[]).filter(h=>h.window===1&&Number.isFinite(h.returnPct)&&typeof h.date==='string');
 const result=dailyMoveImportance(event.ticker,hits.map(h=>h.returnPct));
 const dates=hits.filter(h=>Math.abs(h.returnPct)===result.magnitude).map(h=>h.date).sort();
 return {...result,date:dates[0]??null};
}
// Display-only grouping, never merges underlying research events or dates.
export function groupVisibleMarkers(markers,rows,position,minGap=44){
 if(!Number.isFinite(minGap)||minGap<=0)throw Error('표시 간격 오류');
 const index=new Map(rows.map((r,i)=>[r.date,i]));
 const visible=markers.filter(m=>index.has(m.date)).map(m=>({m,x:position(index.get(m.date))})).sort((a,b)=>a.x-b.x);
 const groups=[];for(const item of visible){const previous=groups.at(-1);if(previous&&item.x-previous.x<minGap){previous.members.push(item.m);}else groups.push({x:item.x,members:[item.m]});}
 return groups.map(({members})=>members.length===1?members[0]:{date:members[0].date,label:members.length+'개 관측일 묶음',groupedMarkers:members});
}

// Display categories, not risk ratings. Symbols remain distinguishable without color.
export const EVENT_MARKER_STYLES=Object.freeze({
 move:Object.freeze({symbol:'◆',color:'#f4bf70',label:'변동폭 (방향 미분류)'}),
 'move-down':Object.freeze({symbol:'↓',color:'#ff778b',label:'급락·하락 변동'}),
 'move-up':Object.freeze({symbol:'↑',color:'#68d69b',label:'급등·상승 변동'}),
 'manual-event':Object.freeze({symbol:'●',color:'#f1a6ed',label:'사용자 지정 사건'}),
 'structural-risk':Object.freeze({symbol:'▣',color:'#f9a35d',label:'구조적 위험 관측 후보'}),
 'daily-ma':Object.freeze({symbol:'▲',color:'#81c7ff',label:'일봉 이평 교차'}),
 'monthly-ma':Object.freeze({symbol:'■',color:'#c5a5ff',label:'월봉 이평 교차'}),
 structure:Object.freeze({symbol:'＋',color:'#80e1c1',label:'이평 구조'}),
 peak:Object.freeze({symbol:'▼',color:'#f6a5bb',label:'고점·반등'}),
 compound:Object.freeze({symbol:'✦',color:'#f1e298',label:'복합 후보'}),
 mixed:Object.freeze({symbol:'◎',color:'#d5dbe5',label:'복수 유형·표시 묶음'}),
 unknown:Object.freeze({symbol:'?',color:'#c1c9d5',label:'미분류'})
});
export function eventMarkerFamily(kind,direction){
 if(kind==='decline'||kind==='move'&&direction==='down')return 'move-down';
 if(kind==='surge'||kind==='move'&&direction==='up')return 'move-up';
 if(kind==='manual-event')return 'manual-event';
 if(kind==='structural-risk-candidate')return 'structural-risk';
 if(typeof kind==='string'&&kind.startsWith('weekly_'))return 'structure';
 if(['move','daily-ma','monthly-ma','compound'].includes(kind))return kind;
 if(['ma-pair','ma-sequence','ma-failure','ma-slope','ma-order','ma-gap'].includes(kind))return 'structure';
 if(['first-decline','rebound-observed','near-peak-deceleration','rebound-failure-candidate','prior-low-broken','peak-recovered','rolling-breakout','observation-expired'].includes(kind))return 'peak';
 return 'unknown';
}
export function eventMarkerStyle(events){
 const families=new Set(events.map(e=>eventMarkerFamily(e.kind,e.direction)));
 const family=families.size>1?'mixed':([...families][0]??'unknown');
 return {family,...EVENT_MARKER_STYLES[family]};
}

// Independent visual choices: filter individual members before recomputing a mixed marker.
export function filterMarkerEvents(events,hidden){return events.filter(e=>!hidden.has(eventMarkerFamily(e.kind,e.direction)));}
export function markerParts(events,label){return events.map(e=>({...eventMarkerStyle([e]),label:label(e),eventKeys:[e.key??e.id]}));}
export function combineMarkerParts(date,parts){
 if(!parts.length)return null;
 const families=new Set(parts.map(p=>p.family)),family=families.size>1?'mixed':parts[0].family;
 return {date,...EVENT_MARKER_STYLES[family],family,label:parts.map(p=>p.label).join(' / '),eventKeys:parts.flatMap(p=>p.eventKeys),parts};
}
export function filterDisplayMarkers(markers,hidden){return markers.flatMap(m=>{
 if(m.parts){const result=combineMarkerParts(m.date,m.parts.filter(p=>!hidden.has(p.family)));return result?[result]:[];}
 return m.family&&hidden.has(m.family)?[]:[m];
});}
