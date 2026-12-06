// Experimental model family, isolated from the deployed matcher and shadow alerts.
// Each feature uses only information through the observation day.
import {buildTechnicalFeatures,MA_PERIODS} from './technical-patterns.mjs';
const ok=Number.isFinite,positive=v=>ok(v)&&v>0;
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
const pct=(a,b)=>100*Math.expm1(Math.log(b/a));
const logpct=(a,b)=>100*Math.log(b/a);
export const PROFILES=Object.freeze({
 price:[1,0,0,0,0],trend:[.55,.45,0,0,0],
 balanced:[.40,.25,.15,.10,.10],
 regime:[.30,.20,.40,.05,.05],
 candle:[.45,.15,.10,.25,.05]
});
export function buildRegimeFeatures(rows,{includeVolume=true}={}){
 const f=buildTechnicalFeatures(rows,{includeVolume});
 return f.map((r,i)=>{
  const same=j=>j>=0&&f[j].segment===r.segment;
  const trail=n=>same(i-n)?f.slice(i-n,i+1):null;
  const t20=trail(20),t60=trail(60);
  const r5=same(i-5)?logpct(f[i-5].close,r.close):null,r20=t20?logpct(t20[0].close,r.close):null;
  const dd=t60?logpct(Math.max(...t60.map(x=>x.close)),r.close):null;
  const volatility=t20?Math.sqrt(avg(t20.slice(1).map((x,j)=>(100*(x.log-t20[j].log))**2))):null;
  const regime=[r5,r20,dd,volatility].every(ok)?[r5,r20,dd,volatility]:null;
  const label=!regime?'미확인':dd<=-10&&r5>=3?'급락 후 반등':r5<=-5?'단기 급락':r20>=5?'상승 추세':r20<=-5?'하락 추세':'횡보·혼조';
  const trend=MA_PERIODS.every(n=>ok(r.gap[n])&&ok(r.slope[n]))?[...MA_PERIODS.map(n=>r.gap[n]),...MA_PERIODS.map(n=>r.slope[n]),...MA_PERIODS.map(n=>r.gap[n]>=0?2:-2),...MA_PERIODS.map(n=>same(i-1)&&ok(f[i-1].gap[n])&&Math.sign(r.gap[n])!==Math.sign(f[i-1].gap[n])?Math.sign(r.gap[n])*2:0)]:null;
  const candle=same(i-1)&&[r.open,r.high,r.low,r.close].every(positive)&&r.low<=Math.min(r.open,r.close)&&r.high>=Math.max(r.open,r.close)?[logpct(f[i-1].close,r.open),logpct(r.open,r.close),logpct(Math.max(r.open,r.close),r.high),logpct(r.low,Math.min(r.open,r.close))]:null;
  return {...r,regime,label,trend,candle,vol:positive(r.relativeVolume)?5*Math.log(r.relativeVolume):null};
 });
}
const median=a=>{const b=a.slice().sort((x,y)=>x-y);return (b[(b.length-1)>>1]+b[b.length>>1])/2;};
function summarize(paths,horizon,thresholds){
 if(paths.length<20)return null;
 const medianPath=Array.from({length:horizon},(_,j)=>median(paths.map(p=>p[j])));
 const risk=Object.fromEntries(thresholds.map(t=>{const hits=paths.map(p=>p.findIndex(v=>v<=-t)+1).filter(Boolean);return [t,{frequency:hits.length/paths.length,medianHitDay:hits.length?median(hits):null,hitCount:hits.length}]}));
 const troughDay=median(paths.map(p=>p.indexOf(Math.min(...p))+1));
 return {n:paths.length,medianPath,risk,medianTroughDay:troughDay};
}
// All profiles use the same eligible candidate pool, even price-only, so the
// comparison isolates scoring rather than the coverage differences. The
// independent unconditional baseline has no technical-data requirement.
export function researchRegimePatterns(f,{end=f.length-1,window=20,horizon=20,thresholds=[5,10],maxDistance=8}={}){
 if(!Number.isInteger(end)||end>=f.length||![5,20].includes(window)||horizon!==20)throw Error('fixed research parameters');
 const start=end-window+1;if(start<0||start<window+horizon||f[start].segment!==f[end].segment)return null;
 const query=f.slice(start,end+1);
 const groups=['trend','regime','candle','vol'];
 const available=[true,...groups.map(k=>query.every(r=>k==='vol'?ok(r[k]):Array.isArray(r[k])&&r[k].every(ok)))];
 const profiles=Object.fromEntries(Object.entries(PROFILES).map(([name,w])=>{const a=w.map((v,i)=>available[i]?v:0),s=a.reduce((x,y)=>x+y,0);return [name,a.map(v=>v/s)];}));
 const candidates=Object.fromEntries(Object.keys(profiles).map(k=>[k,[]]));
 const future=b=>Array.from({length:horizon},(_,j)=>pct(f[b].close,f[b+j+1].close));
 const baseline=[];for(let b=start-horizon-1;b>=0;b-=horizon){if(f[b].segment===f[b+horizon].segment)baseline.push(future(b));}
 const distance=(a,k)=>{let s=0,n=0;for(let j=0;j<window;j++){const x=f[a+j][k],y=query[j][k];if(k==='vol'){s+=(x-y)**2;n++;}else for(let z=0;z<x.length;z++){s+=(x[z]-y[z])**2;n++;}}return Math.sqrt(s/n);};
 let eligible=0;
 for(let a=0;a+window-1+horizon<start;a++){
  const b=a+window-1,out=b+horizon;if(f[a].segment!==f[out].segment)continue;
  let good=true;for(let j=0;j<window&&good;j++)for(let g=0;g<groups.length;g++)if(available[g+1]&&(groups[g]==='vol'?!ok(f[a+j].vol):!Array.isArray(f[a+j][groups[g]]))){good=false;break;}
  if(!good)continue;eligible++;
  let p=0,d=0;for(let j=1;j<window;j++){p+=((f[a+j].log-f[a].log)-(query[j].log-query[0].log))**2;d+=((f[a+j].log-f[a+j-1].log)-(query[j].log-query[j-1].log))**2;}
  const v=[100*(.7*Math.sqrt(p/(window-1))+.3*Math.sqrt(d/(window-1))),...groups.map((k,i)=>available[i+1]?distance(a,k):0)];
  for(const [name,w] of Object.entries(profiles)){const score=Math.round(1e9*w.reduce((s,x,i)=>s+x*v[i],0))/1e9;if(score<=maxDistance)candidates[name].push({a,b,out,score});}
 }
 const models={};for(const [name,c] of Object.entries(candidates)){
  c.sort((a,b)=>a.score-b.score||b.b-a.b);const picked=[];
  for(const m of c){if(picked.some(x=>m.a<=x.out&&m.out>=x.a))continue;picked.push(m);if(picked.length===30)break;}
  models[name]=summarize(picked.map(m=>future(m.b)),horizon,thresholds);
  if(models[name])models[name].dates=picked.map(m=>({start:f[m.a].date,end:f[m.b].date,through:f[m.out].date,distance:m.score,regime:f[m.b].label}));
 }
 return {queryStart:f[start].date,queryEnd:f[end].date,regime:f[end].label,available,eligible,profiles,models,baseline:summarize(baseline,horizon,thresholds),notificationsEnabled:false};
}
export function evaluateForecast(model,actual,threshold=10){
 const hit=actual.findIndex(v=>v<=-threshold)+1,event=Number(hit>0),prob=model.risk[threshold].frequency;
 return {mae:avg(actual.map((v,i)=>Math.abs(v-model.medianPath[i]))),brier:(prob-event)**2,prob,event,hitDay:hit||null,estimatedHitDay:model.risk[threshold].medianHitDay,estimatedTroughDay:model.medianTroughDay,actualTroughDay:actual.indexOf(Math.min(...actual))+1,alert:prob>=.3};
}
export function scorePoints(points,key){
 const a=points.map(p=>p[key]);if(!a.length)return {n:0,mae:null,brier:null};
 let tp=0,fp=0,tn=0,fn=0;const leads=[],timing=[];
 for(const x of a){if(x.alert&&x.event){tp++;leads.push(x.hitDay);if(ok(x.estimatedHitDay))timing.push(Math.abs(x.hitDay-x.estimatedHitDay));}else if(x.alert)fp++;else if(x.event)fn++;else tn++;}
 return {n:a.length,mae:avg(a.map(x=>x.mae)),brier:avg(a.map(x=>x.brier)),tp,fp,tn,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,falsePositiveRate:fp+tn?fp/(fp+tn):null,meanLead:leads.length?avg(leads):null,hitDayMAE:timing.length?avg(timing):null,troughDayMAE:avg(a.map(x=>Math.abs(x.estimatedTroughDay-x.actualTroughDay)))};
}
// Selection must receive development-period observations only. The caller
// locks the selection before calculating validation metrics.
export function selectProfiles(points){
 const base=scorePoints(points,'baseline'),price=scorePoints(points,'price');
 if(points.length<30||!positive(base.mae)||!positive(base.brier))return {path:'price',risk:'price',reason:'development sample insufficient'};
 const keys=Object.keys(PROFILES),best=(metric)=>keys.map(k=>({k,value:scorePoints(points,k)[metric]})).sort((a,b)=>a.value-b.value||keys.indexOf(a.k)-keys.indexOf(b.k))[0];
 const path=best('mae'),risk=best('brier');
 // Require material improvement in development, not just rank.
 return {path:path.value<=.98*Math.min(base.mae,price.mae)?path.k:'price',risk:risk.value<=.95*Math.min(base.brier,price.brier)?risk.k:'price',reason:'fixed development-only selection'};
}
