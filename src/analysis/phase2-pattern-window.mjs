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

// Residual 89: descriptive observed calendar boundaries, never institutional intent or verified exchange sessions.
const calendarDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const gapDays=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const calendarMean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const calendarMedian=a=>{if(!a.length)return null;const s=[...a].sort((a,b)=>a-b),i=Math.floor(s.length/2);return s.length%2?s[i]:(s[i-1]+s[i])/2;};
export function reviewPatternCalendar(rows,{ticker,start,end,searchFrom}={}){
 req(['NDX','SPX'].includes(ticker)&&[start,end,searchFrom].every(calendarDay)&&searchFrom<=start&&start<=end&&Array.isArray(rows)&&rows.length<=12000,'경영주기 연구 기준 오류');
 const history=rows.filter(r=>r.date<=end);
 let prev='';for(const r of history){req(calendarDay(r.date)&&r.date>prev&&Number.isFinite(r.close)&&r.close>0,'관측 날짜/종가 오류');prev=r.date;}
 req(history.some(r=>r.date===start)&&history.at(-1)?.date===end,'선택 구간 자료 미확보');
 const groups=[['month-start','월초'],['month-end','월말'],['quarter-end','분기말'],['year-end','연말']];
 const classify=(input,from,to)=>{
  const a=[];let excluded=0;
  for(let i=0;i<input.length;i++){
   const r=input[i];if(r.date<from||r.date>to)continue;
   const p=input[i-1],n=input[i+1];
   // Need both neighboring observations in this as-of slice; no future row used to confirm period end.
   if(!p||!n||gapDays(p.date,r.date)>7||gapDays(r.date,n.date)>7){excluded++;continue;}
   const m=r.date.slice(0,7),mo=Number(r.date.slice(5,7)),flags=[];
   const monthIndex=s=>Number(s.slice(0,4))*12+Number(s.slice(5,7));
   if(monthIndex(m)-monthIndex(p.date)===1)flags.push('month-start');
   if(monthIndex(n.date)-monthIndex(m)===1){flags.push('month-end');if(mo%3===0)flags.push('quarter-end');if(mo===12)flags.push('year-end');}
   const ret=100*(r.close/p.close-1);if(!Number.isFinite(ret)){excluded++;continue;}
   a.push({date:r.date,returnPct:ret,flags});
  }
  return {a,excluded};
 };
 // Reference data stops strictly before current window, including boundary confirmation.
 const past=history.filter(r=>r.date<start),ref=classify(past,searchFrom,start),cur=classify(history,start,end);
 const ordinary=ref.a.filter(x=>!x.flags.length),stats=a=>({count:a.length,meanPct:calendarMean(a.map(x=>x.returnPct)),medianPct:calendarMedian(a.map(x=>x.returnPct)),upCount:a.filter(x=>x.returnPct>0).length});
 const base=stats(ordinary);
 return {ticker,start,end,searchFrom,referenceEnd:past.at(-1)?.date??null,referenceCount:ref.a.length,referenceExcluded:ref.excluded,currentCount:cur.a.length,currentExcluded:cur.excluded,ordinary:base,groups:groups.map(([id,label])=>{const s=stats(ref.a.filter(x=>x.flags.includes(id))),c=stats(cur.a.filter(x=>x.flags.includes(id)));return {id,label,reference:s,current:c,medianDifferencePctPoints:s.count>=10&&base.count>=10?s.medianPct-base.medianPct:null};}),currentBoundaries:cur.a.filter(x=>x.flags.length),overlappingGroups:true,calendarVerified:false,firstAvailableVerified:false,institutionalIntentVerified:false,causality:null,modelEligible:false};
}
