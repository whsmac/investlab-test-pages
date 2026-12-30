import {pendingReason} from './observation-status.mjs';
// Fixed windows retain ten observations. The ongoing regime uses all common dates.
// An index holiday must not shift the endpoints of the rate
// comparison. A stock-only trading day may fall between two such dates.
export function policyIndex(common,indices,ongoing=false){
 if(!common||common.length<2||(!ongoing&&common.length!==10)||!indices?.get)return null;
 const dates=common.map(r=>r.date);
 if(dates.some((d,i)=>!Number.isFinite(Date.parse(d))||i&&!(d>dates[i-1]&&Date.parse(d)-Date.parse(dates[i-1])<=4*86400000)))return null;
 const paths=['NDX','SPX'].map(key=>indices.get(key)?.filter(r=>r.date>=dates[0]&&r.date<=dates.at(-1)));
 if(paths.some(rows=>!rows?.length||rows.some((r,i)=>r.breakBefore||r.estimated||pendingReason(r)||!Number.isFinite(r.close)||r.close<=0||
     i&&!(r.date>rows[i-1].date&&Date.parse(r.date)-Date.parse(rows[i-1].date)<=4*86400000))))return null;
 if(paths[0].length!==paths[1].length||paths[0].some((r,i)=>r.date!==paths[1][i].date))return null;
 const paired=paths.map(rows=>rows.filter(r=>dates.includes(r.date)));
 if(paired.some(rows=>rows.length!==dates.length))return null;
 const [ndx,spx]=paired.map(rows=>100*(rows.at(-1).close/rows[0].close-1));
 const result={ndx,spx,bothUp:0,bothDown:0,mixed:0};
 for(let i=1;i<dates.length;i++){
  const changes=paired.map(rows=>rows[i].close-rows[i-1].close);
  result[changes.every(n=>n>0)?'bothUp':changes.every(n=>n<0)?'bothDown':'mixed']++;
 }
 return result;
}
