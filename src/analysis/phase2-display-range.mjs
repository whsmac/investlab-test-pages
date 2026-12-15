// Local display-range state only: never changes research population, anchors or data.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function rangeByDates(rows,start,end){
 if(!Array.isArray(rows)||!rows.length||typeof start!=='string'||typeof end!=='string'||start>end)return null;
 const a=rows.findIndex(r=>r.date>=start);let z=rows.length-1;while(z>=0&&rows[z].date>end)z--;
 return a>=0&&a<=z?[a,z]:null;
}
export function shiftRange(n,range,delta){
 if(!Number.isInteger(n)||n<1||!Array.isArray(range)||range.length!==2||!range.every(Number.isInteger)||range[0]<0||range[1]>=n||range[0]>range[1]||!Number.isFinite(delta))throw Error('조회 구간 오류');
 const span=range[1]-range[0],a=clamp(range[0]+Math.round(delta),0,n-1-span);return [a,a+span];
}
export function zoomRange(n,range,factor,anchor=.5){
 shiftRange(n,range,0);if(!Number.isFinite(factor)||factor<=0||!Number.isFinite(anchor))throw Error('확대 조건 오류');
 const span=range[1]-range[0],p=clamp(anchor,0,1),next=clamp(Math.round((span+1)*factor),Math.min(5,n),n)-1;
 const a=clamp(Math.round(range[0]+p*(span-next)),0,n-1-next);return [a,a+next];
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

// Display-only grouping, never merges underlying research events or dates.
export function groupVisibleMarkers(markers,rows,position,minGap=44){
 if(!Number.isFinite(minGap)||minGap<=0)throw Error('표시 간격 오류');
 const index=new Map(rows.map((r,i)=>[r.date,i]));
 const visible=markers.filter(m=>index.has(m.date)).map(m=>({m,x:position(index.get(m.date))})).sort((a,b)=>a.x-b.x);
 const groups=[];for(const item of visible){const previous=groups.at(-1);if(previous&&item.x-previous.x<minGap){previous.members.push(item.m);}else groups.push({x:item.x,members:[item.m]});}
 return groups.map(({members})=>members.length===1?members[0]:{date:members[0].date,label:members.length+'개 관측일 묶음',groupedMarkers:members});
}
