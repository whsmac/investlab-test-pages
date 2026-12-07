// Fixed research model: compare matched two-index histories on identical dates.
// No probability calibration or live notification. All indicators are causal.
export const INDEX_TICKERS=Object.freeze(['NDX','SPX']);
export const WINDOWS=Object.freeze([5,20]),HORIZONS=Object.freeze([5,10,20]),THRESHOLDS=Object.freeze([3,5,10]);
export const METHODS=Object.freeze(['historical','price','technical','joint']);
const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const median=a=>{const b=a.slice().sort((x,y)=>x-y);return b.length?(b[(b.length-1)>>1]+b[b.length>>1])/2:null;};
const pct=(a,b)=>100*(b/a-1),finite=Number.isFinite;
const dateOk=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&finite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
function checked(rows){let prev='';for(const r of rows){if(!dateOk(r.date)||r.date<=prev||!finite(r.close)||r.close<=0)throw Error('invalid index observations');prev=r.date;}}
export function alignIndexRows(ndx,spx){
 checked(ndx);checked(spx);const rows=[];let i=0,j=0,segment=0,missed=0,prev=null;
 while(i<ndx.length&&j<spx.length){const a=ndx[i],b=spx[j];
  if(a.date!==b.date){if(prev){segment++;missed++;}if(a.date<b.date)i++;else j++;continue;}
  if(prev&&Date.parse(a.date)-Date.parse(prev)>7*86400000)segment++;
  rows.push({date:a.date,NDX:a.close,SPX:b.close,segment});prev=a.date;i++;j++;
 }
 return {rows,missed,latestAligned:!!rows.length&&rows.at(-1).date===ndx.at(-1)?.date&&rows.at(-1).date===spx.at(-1)?.date};
}
export function buildIndexFeatures(rows){
 const sums={NDX:[0],SPX:[0]},out=[];
 for(let i=0;i<rows.length;i++){
  const r=rows[i],v={...r};const same=n=>i>=n&&rows[i-n].segment===r.segment;
  for(const k of INDEX_TICKERS){
   const log=100*Math.log(r[k]);sums[k].push(sums[k].at(-1)+r[k]);
   const ret=n=>same(n)?log-100*Math.log(rows[i-n][k]):null;
   const gap=n=>same(n-1)?100*Math.log(r[k]/((sums[k][i+1]-sums[k][i+1-n])/n)):null;
   const r5=ret(5),r20=ret(20),g20=gap(20),g50=gap(50),g200=gap(200);
   const dd=same(59)?100*Math.log(r[k]/Math.max(...rows.slice(i-59,i+1).map(x=>x[k]))):null;
   const vol=same(20)?Math.sqrt(avg(rows.slice(i-19,i+1).map((x,j)=>(100*Math.log(x[k]/rows[i-20+j][k]))**2))):null;
   const slope20=same(5)&&finite(g20)&&finite(out[i-5]?.[k+'Gap20'])?r5-g20+out[i-5][k+'Gap20']:null;
   v[k+'Log']=log;v[k+'Gap20']=g20;v[k+'R5']=r5;v[k+'R20']=r20;
   v[k+'Trend']=[r5,r20,g20,g50,g200,dd,vol,slope20].every(finite)?[r5,r20,g20,g50,g200,dd,vol,slope20]:null;
  }
  v.relative=[v.NDXR5,v.SPXR5,v.NDXR20,v.SPXR20,v.NDXGap20,v.SPXGap20].every(finite)?[v.NDXR5-v.SPXR5,v.NDXR20-v.SPXR20,v.NDXGap20-v.SPXGap20]:null;
  v.state=!v.relative?'UNKNOWN':v.NDXR20<0&&v.SPXR20<0?'BOTH_WEAK':v.NDXR20>=0&&v.SPXR20>=0?'BOTH_FIRM':v.NDXR20<0?'NDX_ONLY_WEAK':'SPX_ONLY_WEAK';
  out.push(v);
 }
 return out;
}
const pathDistance=(f,a,start,w,k)=>{let p=0,d=0;const key=k+'Log';for(let j=1;j<w;j++){p+=((f[a+j][key]-f[a][key])-(f[start+j][key]-f[start][key]))**2;d+=((f[a+j][key]-f[a+j-1][key])-(f[start+j][key]-f[start+j-1][key]))**2;}return .7*Math.sqrt(p/(w-1))+.3*Math.sqrt(d/(w-1));};
const vectorDistance=(f,a,start,w,key)=>{let s=0,n=0;for(let j=0;j<w;j++){const x=f[a+j][key],y=f[start+j][key];for(let z=0;z<x.length;z++){s+=(x[z]-y[z])**2;n++;}}return Math.sqrt(s/n);};
const eligible=r=>r.NDXTrend&&r.SPXTrend&&r.relative;
export function summarizeIndexPaths(paths){if(paths.length<20)return null;return Object.fromEntries(HORIZONS.map(h=>[h,{n:paths.length,medianPath:Array.from({length:h},(_,i)=>median(paths.map(p=>p[i]))),risk:Object.fromEntries(THRESHOLDS.map(t=>{const hit=paths.map(p=>p.slice(0,h).findIndex(x=>x<=-t)+1).filter(Boolean);return [t,{frequency:hit.length/paths.length,count:hit.length,medianHitDay:median(hit)}];}))}]));}
export function researchIndexConfluence(f,{end=f.length-1,window=20}={}){
 if(!Number.isInteger(end)||end>=f.length||!WINDOWS.includes(window))throw Error('invalid fixed query');
 const start=end-window+1,horizon=20;if(start<0||f[start].segment!==f[end].segment||!f.slice(start,end+1).every(eligible))return null;
 const c=Object.fromEntries(INDEX_TICKERS.map(k=>[k,{price:[],technical:[],joint:[]}]));
 const path=(b,k)=>Array.from({length:20},(_,j)=>pct(f[b][k],f[b+j+1][k]));
 let candidateCount=0;
 for(let a=0;a+window-1+horizon<start;a++){
  const b=a+window-1,out=b+horizon;if(f[a].segment!==f[out].segment||!f.slice(a,b+1).every(eligible))continue;
  candidateCount++;
  const price={},technical={};for(const k of INDEX_TICKERS){price[k]=pathDistance(f,a,start,window,k);technical[k]=.55*price[k]+.45*vectorDistance(f,a,start,window,k+'Trend');}
  const spread=vectorDistance(f,a,start,window,'relative');
  for(const k of INDEX_TICKERS){const peer=k==='NDX'?'SPX':'NDX';const distances={price:price[k],technical:technical[k],joint:.60*technical[k]+.25*technical[peer]+.15*spread};for(const [m,d] of Object.entries(distances))if(d<=8)c[k][m].push({a,b,out,d:Math.round(d*1e9)/1e9});}
 }
 const result={queryStart:f[start].date,queryEnd:f[end].date,state:f[end].state,relative:f[end].relative,candidateCount,notificationsEnabled:false,series:{}};
 for(const k of INDEX_TICKERS){
  const baseline=[];for(let b=start-21;b>=0;b-=20){if(f[b].segment===f[b+20].segment)baseline.push(path(b,k));}
  const models={historical:summarizeIndexPaths(baseline)},matches={};
  for(const [m,list] of Object.entries(c[k])){list.sort((a,b)=>a.d-b.d||b.b-a.b);const picked=[];for(const x of list){if(picked.some(y=>x.a<=y.out&&x.out>=y.a))continue;picked.push(x);if(picked.length===30)break;}
   models[m]=summarizeIndexPaths(picked.map(x=>path(x.b,k)));matches[m]=picked.map(x=>({start:f[x.a].date,end:f[x.b].date,outcomeEnd:f[x.out].date,distance:x.d,state:f[x.b].state}));}
  result.series[k]={models,matches};
 }
 return result;
}
export function evaluateIndexForecast(model,actual,t){const hit=actual.findIndex(v=>v<=-t)+1,event=Number(hit>0),prob=model.risk[t].frequency;return {mae:avg(actual.map((v,i)=>Math.abs(v-model.medianPath[i]))),brier:(prob-event)**2,event,alert:prob>=.3,hitDay:hit||null};}
export function scoreIndexEvaluations(a){let tp=0,fp=0,tn=0,fn=0;const lead=[];for(const x of a){if(x.alert&&x.event){tp++;lead.push(x.hitDay);}else if(x.alert)fp++;else if(x.event)fn++;else tn++;}return {n:a.length,mae:avg(a.map(x=>x.mae)),brier:avg(a.map(x=>x.brier)),events:tp+fn,tp,fp,tn,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,falsePositiveRate:fp+tn?fp/(fp+tn):null,meanLead:avg(lead)};}

// Display only actual same-session returns; this is not an estimate or warning.
export function currentIndexSnapshot(ndx,spx,period=20){
 if(!WINDOWS.includes(period))throw Error('invalid display period');const a=alignIndexRows(ndx,spx),tail=a.rows.slice(-21);
 if(!a.latestAligned||tail.length<21||tail[0].segment!==tail.at(-1).segment)return null;
 const last=tail.at(-1),returns={};for(const n of WINDOWS){const prev=tail[tail.length-1-n];const NDX=pct(prev.NDX,last.NDX),SPX=pct(prev.SPX,last.SPX);returns[n]={NDX,SPX,spread:NDX-SPX};}
 const r=returns[20],state=r.NDX<0&&r.SPX<0?'BOTH_WEAK':r.NDX>=0&&r.SPX>=0?'BOTH_FIRM':r.NDX<0?'NDX_ONLY_WEAK':'SPX_ONLY_WEAK';
 const rows=tail.slice(-period-1),first=rows[0];return {from:first.date,through:last.date,period,returns,state,rows:rows.map(x=>({date:x.date,NDX:pct(first.NDX,x.NDX),SPX:pct(first.SPX,x.SPX),spread:pct(first.NDX,x.NDX)-pct(first.SPX,x.SPX)}))};
}
