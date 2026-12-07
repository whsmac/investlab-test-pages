// Market environment research only. Macro observations lag one equity session.
import {INDEX_TICKERS,HORIZONS,THRESHOLDS,WINDOWS,summarizeIndexPaths} from './index-confluence-research.mjs';
export const ENV_METHODS=Object.freeze(['historical','technical','joint','jointMacro','regimeBaseline']);
const finite=Number.isFinite,avg=a=>a.reduce((s,x)=>s+x,0)/a.length,pct=(a,b)=>100*(b/a-1);
export function attachMacroEnvironment(features,macro){
 const map=(rows,max)=>{const m=new Map();let prev='';for(const r of rows){if(typeof r.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!finite(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date||r.date<=prev||!finite(r.close)||r.close<=0||r.close>max)throw Error('invalid macro observation');m.set(r.date,r.close);prev=r.date;}return m;};
 const vix=map(macro.VIX,200),tnx=map(macro.TNX,20);
 return features.map((r,i)=>{
  const ix=[1,6,21].map(n=>i-n);
  if(ix.some(j=>j<0||features[j].segment!==r.segment))return {...r,macro:null,macroDate:null,environment:null};
  const dates=ix.map(j=>features[j].date),v=dates.map(d=>vix.get(d)),y=dates.map(d=>tnx.get(d));
  if([...v,...y].some(x=>!finite(x)))return {...r,macro:null,macroDate:null,environment:null};
  // Explicit, fixed scaling. Yield is percent, so 0.25 percentage points = 25 bp.
  const env=v[0]<20?'LOW':v[0]<30?'MID':'HIGH';
  return {...r,macroDate:dates[0],vix:v[0],yieldPct:y[0],yield5bp:100*(y[0]-y[1]),yield20bp:100*(y[0]-y[2]),environment:env,
   macro:[5*Math.log(v[0]/20),5*Math.log(v[0]/v[1]),5*Math.log(v[0]/v[2]),2*y[0],4*(y[0]-y[1]),4*(y[0]-y[2])]};
 });
}
const eligible=r=>r.NDXTrend&&r.SPXTrend&&r.relative&&r.macro;
const vec=(f,a,s,w,k)=>{let sum=0,n=0;for(let j=0;j<w;j++){const x=f[a+j][k],y=f[s+j][k];for(let z=0;z<x.length;z++){sum+=(x[z]-y[z])**2;n++;}}return Math.sqrt(sum/n);};
const price=(f,a,s,w,k)=>{let p=0,d=0;const key=k+'Log';for(let j=1;j<w;j++){p+=((f[a+j][key]-f[a][key])-(f[s+j][key]-f[s][key]))**2;d+=((f[a+j][key]-f[a+j-1][key])-(f[s+j][key]-f[s+j-1][key]))**2;}return .7*Math.sqrt(p/(w-1))+.3*Math.sqrt(d/(w-1));};
export function researchMarketEnvironment(f,{end=f.length-1,window=20}={}){
 if(!Number.isInteger(end)||end>=f.length||!WINDOWS.includes(window))throw Error('invalid market query');
 const start=end-window+1;if(start<0||f[start].segment!==f[end].segment||!f.slice(start,end+1).every(eligible))return null;
 const candidates=Object.fromEntries(INDEX_TICKERS.map(k=>[k,{technical:[],joint:[],jointMacro:[]}]));
 const path=(b,k)=>Array.from({length:20},(_,j)=>pct(f[b][k],f[b+j+1][k]));
 let candidateCount=0;
 for(let a=0;a+window-1+20<start;a++){
  const b=a+window-1,out=b+20;if(f[a].segment!==f[out].segment||!f.slice(a,b+1).every(eligible))continue;
  candidateCount++;
  const tech=Object.fromEntries(INDEX_TICKERS.map(k=>[k,.55*price(f,a,start,window,k)+.45*vec(f,a,start,window,k+'Trend')]));
  const spread=vec(f,a,start,window,'relative'),md=vec(f,a,start,window,'macro');
  for(const k of INDEX_TICKERS){const peer=k==='NDX'?'SPX':'NDX',joint=.6*tech[k]+.25*tech[peer]+.15*spread;
   for(const [m,d] of Object.entries({technical:tech[k],joint,jointMacro:.75*joint+.25*md}))if(d<=8)candidates[k][m].push({a,b,out,d:Math.round(d*1e9)/1e9});}
 }
 const r={queryStart:f[start].date,queryEnd:f[end].date,macroDate:f[end].macroDate,environment:f[end].environment,vix:f[end].vix,yieldPct:f[end].yieldPct,yield5bp:f[end].yield5bp,yield20bp:f[end].yield20bp,candidateCount,notificationsEnabled:false,series:{}};
 for(const k of INDEX_TICKERS){
  const baseline=[],regime=[];
  for(let b=start-21;b>=0;b-=20){if(f[b].segment!==f[b+20].segment)continue;const p=path(b,k);baseline.push(p);if(f[b].environment===r.environment)regime.push(p);}
  const models={historical:summarizeIndexPaths(baseline),regimeBaseline:summarizeIndexPaths(regime)},matches={};
  for(const [m,list] of Object.entries(candidates[k])){list.sort((a,b)=>a.d-b.d||b.b-a.b);const picked=[];for(const x of list){if(picked.some(y=>x.a<=y.out&&x.out>=y.a))continue;picked.push(x);if(picked.length===30)break;}
   models[m]=summarizeIndexPaths(picked.map(x=>path(x.b,k)));matches[m]=picked.map(x=>({start:f[x.a].date,end:f[x.b].date,through:f[x.out].date,macroDate:f[x.b].macroDate,distance:x.d}));}
  r.series[k]={models,matches};
 }
 return r;
}
