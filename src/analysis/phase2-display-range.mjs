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
