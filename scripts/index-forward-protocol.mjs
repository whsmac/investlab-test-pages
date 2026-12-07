import {createHash} from 'node:crypto';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {validateObservationInput} from './pattern-forward-protocol.mjs';
import {validateMacroData} from '../src/analysis/macro-risk-research.mjs';
import {alignIndexRows,buildIndexFeatures,researchIndexConfluence,evaluateIndexForecast,scoreIndexEvaluations} from '../src/analysis/index-confluence-research.mjs';
import {attachMacroEnvironment,researchMarketEnvironment} from '../src/analysis/index-market-environment.mjs';
import {INDEXES,WINDOWS,HORIZONS,THRESHOLDS,METHODS,validDay,validateIndexForwardSummary} from '../src/analysis/index-forward-summary.mjs';
const hash=rows=>createHash('sha256').update(JSON.stringify(rows.map(r=>[r.date,r.close]))).digest('hex');
const finite=Number.isFinite;
export function freezeIndexRecord(input,raw,options){
 const {d,session}=validateObservationInput(input,options);
 const a=alignIndexRows(d.series.NDX.rows,d.series.SPX.rows);if(!a.latestAligned||a.rows.at(-1).date!==session)throw Error('unaligned index data');
 const f=buildIndexFeatures(a.rows);let macro=null,macroStatus='SOURCE_UNAVAILABLE',macroDigest=null;
 if(raw?.series?.VIX?.status==='ok'&&raw?.series?.TNX?.status==='ok'){
  const m=validateMacroData(raw,d.asOf);macro=attachMacroEnvironment(f,{VIX:m.series.VIX.rows,TNX:m.series.TNX.rows});macroStatus='AVAILABLE';macroDigest=Object.fromEntries(['VIX','TNX'].map(k=>[k,hash(m.series[k].rows)]));
 }
 const series={};for(const k of INDEXES){const rows=d.series[k].rows,tail=rows.slice(-240);series[k]={referenceClose:rows.at(-1).close,tailStart:tail[0].date,tailCount:tail.length,tailDigest:hash(tail),inputDigest:hash(rows),forecasts:{}};}
 for(const w of WINDOWS){const base=researchIndexConfluence(f,{window:w}),env=macro?researchMarketEnvironment(macro,{window:w}):null;
 for(const k of INDEXES){const b=base?.series[k].models,e=env?.series[k].models;series[k].forecasts[w]={historical:b?.historical??null,price:b?.price??null,technical:b?.technical??null,joint:b?.joint??null,jointRestricted:e?.joint??null,jointMacro:e?.jointMacro??null};}}
 return {format:'INVESTLAB_INDEX_FORWARD_V1',session,nextSession:d.nextSession,recordedAt:options.recordedAt,sourceRun:options.runId,modelCommit:options.modelCommit,notificationsEnabled:false,macroStatus,macroDigest,series};
}
export function matureIndexRecord(record,input,h){
 const d=validateResearchDataset(input);if(record.format!=='INVESTLAB_INDEX_FORWARD_V1'||record.notificationsEnabled!==false||!validDay(record.session)||!HORIZONS.includes(h))throw Error('invalid frozen record');
 const series={};let end=null;
 for(const k of INDEXES){const r=record.series[k],s=d.series[k];if(s?.status!=='ok'||!r)return null;
  const tail=s.rows.filter(x=>x.date>=r.tailStart&&x.date<=record.session);if(tail.length!==r.tailCount||hash(tail)!==r.tailDigest||tail.at(-1)?.close!==r.referenceClose)return null;
  const future=s.rows.filter(x=>x.date>record.session).slice(0,h);if(future.length!==h||future[0].date!==record.nextSession)return null;
  const dates=future.map(x=>x.date).join('|');if(end!==null&&end!==dates)return null;end=dates;
  const actual=future.map(x=>100*(x.close/r.referenceClose-1)),scores={};
  for(const w of WINDOWS){scores[w]={};for(const method of METHODS){const m=r.forecasts[w][method]?.[h];if(!m)continue;if(m.medianPath.length!==h||m.medianPath.some(v=>!finite(v))||THRESHOLDS.some(t=>!finite(m.risk[t]?.frequency)||m.risk[t].frequency<0||m.risk[t].frequency>1))throw Error('invalid frozen forecast');
   scores[w][method]=Object.fromEntries(THRESHOLDS.map(t=>[t,evaluateIndexForecast(m,actual,t)]));}}
  series[k]={outcomeEnd:future.at(-1).date,actualPath:actual,scores};
 }
 return {format:'INVESTLAB_INDEX_FORWARD_OUTCOME_V1',session:record.session,horizon:h,modelCommit:record.modelCommit,notificationsEnabled:false,series};
}
export function summarizeIndexForward(records,outcomes){
 const dates=Object.keys(records).sort(),d={format:'INVESTLAB_INDEX_FORWARD_SUMMARY_V1',notificationsEnabled:false,recordCount:dates.length,latestSession:dates.at(-1)??null,horizons:{}};
 for(const h of HORIZONS){const matured=dates.map(x=>outcomes[x+'-'+h]).filter(Boolean),disjoint=[];let end='';
  for(const o of matured){if(o.session<end)continue;if(o.series.NDX.outcomeEnd!==o.series.SPX.outcomeEnd)throw Error('mismatched outcomes');disjoint.push(o);end=o.series.NDX.outcomeEnd;}
  const series={};for(const k of INDEXES){series[k]={};for(const w of WINDOWS){const common=disjoint.filter(o=>METHODS.slice(0,4).every(m=>o.series[k].scores[w]?.[m])),macro=common.filter(o=>METHODS.every(m=>o.series[k].scores[w]?.[m]));
   const score=(a,methods)=>Object.fromEntries(methods.map(m=>{const result=Object.fromEntries(THRESHOLDS.map(t=>{const r=scoreIndexEvaluations(a.map(o=>o.series[k].scores[w][m][t]));return [t,{brier:r.brier,tp:r.tp,fp:r.fp,tn:r.tn,fn:r.fn}];}));return [m,{mae:scoreIndexEvaluations(a.map(o=>o.series[k].scores[w][m][3])).mae,risk:result}];}));
   series[k][w]={paired:common.length,macroPaired:macro.length,models:score(common,METHODS.slice(0,4)),macroModels:score(macro,METHODS)};
  }}
  d.horizons[h]={matured:matured.length,nonoverlap:disjoint.length,series};
 }
 return validateIndexForwardSummary(d);
}
export function advanceIndexForward(archive,input,macro,options){
 const {session}=validateObservationInput(input,options),records={...archive.records},outcomes={...archive.outcomes},latest=Object.keys(records).sort().at(-1);
 if(latest&&session<latest)throw Error('retroactive observation');
 if(!Object.hasOwn(records,session))records[session]=freezeIndexRecord(input,macro,options);
 for(const [date,r] of Object.entries(records))for(const h of HORIZONS){const key=date+'-'+h;if(Object.hasOwn(outcomes,key))continue;const o=matureIndexRecord(r,input,h);if(o)outcomes[key]={...o,scoredAt:options.recordedAt,scoredRun:options.runId};}
 return {records,outcomes,summary:summarizeIndexForward(records,outcomes)};
}
