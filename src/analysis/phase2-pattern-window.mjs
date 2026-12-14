// D3 interactive range contract. Observed sessions, not calendar approximations.
export const PATTERN_PERIODS=Object.freeze([5,10,20,60,120,240]);
export const PATTERN_CASE_COUNTS=Object.freeze([3,5,10,20]);
export const PATTERN_COLORS=Object.freeze(['#e9b66e','#61d7a8','#c5a2f5','#f38b9e','#79d8ec','#f2d383','#a5b5d0','#ff9d76','#9bcf65','#b6a0ef','#df8cb6','#7ec5a9','#dfc3a1','#8fb1eb','#d1a8e5','#c6cc8a','#f3b5a1','#83c9d4','#b5c7a1','#ddb3dc']);
const req=(x,m)=>{if(!x)throw Error(m);};
export function patternWindow(rows,{endIndex=rows.length-1,length=20}={}){
 req(Array.isArray(rows)&&Number.isInteger(length)&&length>=3&&length<=240&&Number.isInteger(endIndex)&&endIndex>=length-1&&endIndex<rows.length,'관측 구간 오류 (3~240 관측 거래일)');
 return {startIndex:endIndex-length+1,endIndex,length,start:rows[endIndex-length+1].date,end:rows[endIndex].date,latest:endIndex===rows.length-1};
}
export function patternWindowByDates(rows,start,end){
 const a=rows.findIndex(r=>r.date===start),b=rows.findIndex(r=>r.date===end);
 req(a>=0&&b>=a,'자료에 존재하는 시작·종료 거래일을 지정하세요.');
 return patternWindow(rows,{endIndex:b,length:b-a+1});
}
export function patternSearchFrom(end,years){
 req([5,10,20,40].includes(years),'검색 기간 오류');
 const d=new Date(end+'T00:00:00Z');req(Number.isFinite(+d),'기준일 오류');const month=d.getUTCMonth(),date=d.getUTCDate();d.setUTCDate(1);d.setUTCFullYear(d.getUTCFullYear()-years);const last=new Date(Date.UTC(d.getUTCFullYear(),month+1,0)).getUTCDate();d.setUTCDate(Math.min(date,last));
 return [d.toISOString().slice(0,10),'2000-01-01'].sort().at(-1);
}
export function revealPatternOutcome(rows,result){
 req(result?.queryEnd&&Number.isInteger(result.horizon)&&result.horizon>0&&result.matches?.every(m=>m.outcomeEnd<result.queryStart),'완료된 과거 연구 필요');
 const i=rows.findIndex(r=>r.date===result.queryEnd);req(i>=0,'기준일 미확보');
 const after=rows.slice(i+1,i+1+result.horizon);
 if(after.length!==result.horizon||after.some((r,j)=>!Number.isFinite(r.close)||r.close<=0||Date.parse(r.date)-Date.parse(j?after[j-1].date:rows[i].date)>7*86400000))return null;
 const base=rows[i].close;req(Number.isFinite(base)&&base>0,'기준 종가 오류');
 return [{date:rows[i].date,actual:0},...after.map(r=>({date:r.date,actual:100*(r.close/base-1)}))];
}
export function overlayBounds(rows,series){
 const nums=rows.flatMap(r=>series.map(s=>r[s.key])).filter(Number.isFinite);
 if(!nums.length)return null;const lo=Math.min(...nums),hi=Math.max(...nums),pad=Math.max((hi-lo)*.05,.1);return [lo-pad,hi+pad];
}

// Boundary interaction uses observed indices and never moves the opposite boundary.
export function resizePatternWindow(rows,range,edge,index){
 req(range&&['start','end'].includes(edge)&&Number.isInteger(index),'분석 경계 오류');
 const original=patternWindow(rows,{endIndex:range.endIndex,length:range.length});req(original.start===range.start&&original.end===range.end,'현재 구간 불일치');
 const a=edge==='start'?Math.max(0,original.endIndex-239,Math.min(original.endIndex-2,index)):original.startIndex;
 const b=edge==='end'?Math.min(rows.length-1,original.startIndex+239,Math.max(original.startIndex+2,index)):original.endIndex;
 return patternWindow(rows,{endIndex:b,length:b-a+1});
}
