import {PREDICTION_TICKERS,isPrimaryPredictionTicker} from '../src/analysis/prediction-scope.mjs';
// New prospective archive, independent of existing V2/V3 daily research.
// No live notification, orders, accounts, holdings, or database access.
import {createHash} from 'node:crypto';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {buildTechnicalFeatures,compareTechnicalPatterns} from '../src/analysis/technical-patterns.mjs';
import {buildRegimeFeatures,researchRegimePatterns} from '../src/analysis/regime-pattern-research.mjs';
export const TICKERS=PREDICTION_TICKERS,HORIZONS=[5,10,20],WINDOWS=[5,20],METHODS=['historical','price','technical','balanced'];
const finite=Number.isFinite,day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&finite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const digest=rows=>createHash('sha256').update(JSON.stringify(rows.map(r=>[r.date,r.close]))).digest('hex');
const inputDigest=rows=>createHash('sha256').update(JSON.stringify(rows.map(r=>[r.date,r.close,r.open??null,r.high??null,r.low??null,r.volume??null]))).digest('hex');
const pct=(a,b)=>100*(b/a-1),avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const median=a=>{const b=a.slice().sort((x,y)=>x-y);return b.length?(b[(b.length-1)>>1]+b[b.length>>1])/2:null;};
const ny=t=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));return {day:p.year+'-'+p.month+'-'+p.day,time:p.hour+':'+p.minute};};
export function validateObservationInput(input,{modelCommit,runId,recordedAt}){
 const d=validateResearchDataset(input);
 if(!/^[a-f0-9]{40}$/.test(modelCommit??'')||!Number.isSafeInteger(runId)||runId<=0||!finite(Date.parse(recordedAt))||!day(d.nextSession))throw Error('prospective provenance invalid');
 const stamp=ny(recordedAt),session=d.series.NDX?.last;
 if(!day(session)||d.asOf<session||d.asOf>=d.nextSession||stamp.day<=session||stamp.day>d.nextSession||(stamp.day===d.nextSession&&stamp.time>='09:30'))throw Error('prospective observation outside pre-open window');
 for(const k of TICKERS)if(isPrimaryPredictionTicker(k)&&(d.series[k]?.status!=='ok'||d.series[k].last!==session))throw Error('aligned public session required: '+k);
 return {d,session};
}
export function summarizePaths(paths){
 if(paths.length<20)return null;
 if(paths.some(p=>p.length!==20||p.some(v=>!finite(v))))throw Error('invalid historical path');
 return Object.fromEntries(HORIZONS.map(h=>{
  const risk=Object.fromEntries([5,10].map(t=>{const hits=paths.map(p=>p.slice(0,h).findIndex(v=>v<=-t)+1).filter(Boolean);return [t,{frequency:hits.length/paths.length,medianHitDay:median(hits)}];}));
  return [h,{n:paths.length,medianPath:Array.from({length:h},(_,i)=>median(paths.map(p=>p[i]))),risk,medianTroughDay:median(paths.map(p=>p.slice(0,h).indexOf(Math.min(...p.slice(0,h)))+1))}];
 }));
}
export function freezePatternRecord(input,options){
 const {d,session}=validateObservationInput(input,options);
 const out={format:'INVESTLAB_PATTERN_FORWARD_V1',session,nextSession:d.nextSession,recordedAt:options.recordedAt,sourceRun:options.runId,modelCommit:options.modelCommit,notificationsEnabled:false,series:{}};
 for(const ticker of TICKERS){
  const s=d.series[ticker];if(s?.status!=='ok'||s.last!==session)continue;const rows=s.rows,tail=rows.slice(-240),includeVolume=s.priceBasis!=='index_close',features=buildTechnicalFeatures(rows,{includeVolume}),regime=buildRegimeFeatures(rows,{includeVolume}),forecasts={};
  const path=b=>rows.slice(b+1,b+21).map(r=>pct(rows[b].close,r.close)),dates=new Map(rows.map((r,i)=>[r.date,i]));
  for(const window of WINDOWS){
   const opts={asOf:session,priceBasis:s.priceBasis,window,horizon:20},p=compareTechnicalPatterns(features,{...opts,method:'price'}),t=compareTechnicalPatterns(features,{...opts,method:'technical'}),b=researchRegimePatterns(regime,{window});
   const baseline=[];for(let end=rows.length-window-21;end>=0;end-=20)if(features[end].segment===features[end+20].segment)baseline.push(path(end));
   const forecastsForWindow={historical:summarizePaths(baseline),price:p.statistics?summarizePaths(p.matches.map(m=>m.futurePathPct)):null,technical:t.statistics?summarizePaths(t.matches.map(m=>m.futurePathPct)):null,balanced:b?.models.balanced?summarizePaths(b.models.balanced.dates.map(m=>path(dates.get(m.end)))):null};
   forecasts[window]={...forecastsForWindow,technicalVolumeUsed:t.volumeUsed,balancedFeatures:b?.available??null,regime:regime.at(-1).label};
  }
  out.series[ticker]={priceBasis:s.priceBasis,referenceClose:rows.at(-1).close,tailStart:tail[0].date,tailCount:tail.length,tailDigest:digest(tail),inputDigest:inputDigest(rows),forecasts};
 }
 return out;
}
export function maturePatternRecord(record,input,horizon){
 const d=validateResearchDataset(input);
 if(record?.format!=='INVESTLAB_PATTERN_FORWARD_V1'||record.notificationsEnabled!==false||!day(record.session)||!HORIZONS.includes(horizon)||d.asOf<record.session)throw Error('invalid frozen prospective record');
 const result={format:'INVESTLAB_PATTERN_FORWARD_OUTCOME_V1',session:record.session,horizon,modelCommit:record.modelCommit,notificationsEnabled:false,series:{}};
 for(const k of TICKERS){
  const r=record.series[k],s=d.series[k];if(!r||s?.status!=='ok'){if(isPrimaryPredictionTicker(k))return null;continue;}
  const tail=s.rows.filter(x=>x.date>=r.tailStart&&x.date<=record.session);
  if(s.priceBasis!==r.priceBasis||tail.length!==r.tailCount||digest(tail)!==r.tailDigest||tail.at(-1)?.close!==r.referenceClose){if(isPrimaryPredictionTicker(k))return null;continue;}
  const future=s.rows.filter(x=>x.date>record.session);if(future.length<horizon){if(isPrimaryPredictionTicker(k))return null;continue;}
  const actual=future.slice(0,horizon).map(x=>pct(r.referenceClose,x.close)),scores={};
  for(const window of WINDOWS){scores[window]={};for(const method of METHODS){const m=r.forecasts[window][method]?.[horizon];if(!m)continue;if(m.medianPath.length!==horizon||m.medianPath.some(v=>!finite(v)))throw Error('invalid frozen path');
   const risk={};for(const t of [5,10]){const hit=actual.findIndex(v=>v<=-t)+1,prob=m.risk[t].frequency;if(!finite(prob)||prob<0||prob>1)throw Error('invalid frozen frequency');risk[t]={prob,event:Number(hit>0),brier:(prob-Number(hit>0))**2,hitDay:hit||null,estimatedHitDay:m.risk[t].medianHitDay,experimentalAlert:prob>=.3};}
   scores[window][method]={mae:avg(actual.map((v,i)=>Math.abs(v-m.medianPath[i]))),troughDayError:Math.abs(actual.indexOf(Math.min(...actual))+1-m.medianTroughDay),risk};
  }}
  result.series[k]={outcomeEnd:future[horizon-1].date,actualPath:actual,scores};
 }
 return result;
}
export function summarizeProgress(records,outcomes){
 const dates=Object.keys(records).sort(),result={format:'INVESTLAB_PATTERN_FORWARD_PROGRESS_V1',notificationsEnabled:false,recordCount:dates.length,latestSession:dates.at(-1)??null,horizons:{}};
 for(const h of HORIZONS){
  const eligible=dates.map(d=>outcomes[d+'-'+h]).filter(Boolean),nonoverlap=[];let end='';
  for(const o of eligible){if(o.session<end)continue;const through=Object.values(o.series).map(s=>s.outcomeEnd).sort().at(-1);if(!through)continue;nonoverlap.push(o);end=through;}
  result.horizons[h]={matured:eligible.length,nonoverlapping:nonoverlap.length,byTicker:{}};
  for(const k of TICKERS){const byWindow={};for(const w of WINDOWS){const paired=nonoverlap.filter(o=>METHODS.every(m=>o.series[k]?.scores[w]?.[m]));const score={};for(const m of METHODS){const a=paired.map(o=>o.series[k].scores[w][m]);score[m]={mae:avg(a.map(x=>x.mae)),brier5:avg(a.map(x=>x.risk[5].brier)),brier10:avg(a.map(x=>x.risk[10].brier))};}byWindow[w]={paired:paired.length,score};}result.horizons[h].byTicker[k]=byWindow;}
 }
 return result;
}
export function advancePatternArchive(archive,input,options){
 const {session}=validateObservationInput(input,options),records={...archive.records},outcomes={...archive.outcomes},last=Object.keys(records).sort().at(-1);
 if(last&&session<last)throw Error('out-of-order prospective session');
 if(!Object.hasOwn(records,session))records[session]=freezePatternRecord(input,options);
 for(const [date,record] of Object.entries(records))for(const h of HORIZONS){const key=date+'-'+h;if(Object.hasOwn(outcomes,key))continue;const m=maturePatternRecord(record,input,h);if(m)outcomes[key]={...m,scoredAt:options.recordedAt,scoredRun:options.runId};}
 return {records,outcomes,progress:summarizeProgress(records,outcomes)};
}
