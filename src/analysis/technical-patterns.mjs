import {confirmedWindowWave} from './wave-research.mjs';
// Experimental, fixed-weight matching. Scores are distances, not probabilities.
// All price/volume features are causal. Outcome windows must end before the
// beginning of the entire current observation, including for partial queries.
export const MA_PERIODS=[5,20,50,120,200];
export const REQUESTED_MA_PERIODS=Object.freeze([5,20,60,120]);
export const RESEARCH_MA_PERIODS=Object.freeze([5,20,50,60,120,200]);
const finite=Number.isFinite,positive=v=>finite(v)&&v>0;
const pct=x=>100*Math.expm1(x);
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const rms=a=>Math.sqrt(mean(a.map(v=>v*v)));
const q=(a,p)=>{const s=a.slice().sort((a,b)=>a-b),i=(s.length-1)*p,j=Math.floor(i);return s[j]+(s[Math.min(j+1,s.length-1)]-s[j])*(i-j);};
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&finite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function buildTechnicalFeatures(rows,{includeVolume=true,maPeriods=MA_PERIODS,sessionIndex=null}={}){
 if(!Array.isArray(maPeriods)||!maPeriods.length||new Set(maPeriods).size!==maPeriods.length||maPeriods.some(n=>!RESEARCH_MA_PERIODS.includes(n)))throw Error('이평선 연구 기간 오류');
 if(sessionIndex!==null&&!(sessionIndex instanceof Map))throw Error('거래일 인덱스 오류');
 let prev='',prevSession=-1;const sum=[0],vol=[0],missing=[0],breaks=[0],result=[];
 for(let i=0;i<rows.length;i++){
  const r=rows[i];if(!day(r.date)||r.date<=prev||!positive(r.close))throw Error('기술적 분석 시세 오류');
  const si=sessionIndex?.get(r.date);if(sessionIndex!==null&&(!Number.isInteger(si)||si<0||si<=prevSession))throw Error('거래일 인덱스 불일치');
  breaks.push(breaks.at(-1)+Number(i>0&&(Date.parse(r.date)-Date.parse(prev)>7*86400000||sessionIndex!==null&&si!==prevSession+1)));prev=r.date;if(sessionIndex!==null)prevSession=si;
  sum.push(sum.at(-1)+r.close);vol.push(vol.at(-1)+(positive(r.volume)?r.volume:0));missing.push(missing.at(-1)+Number(!positive(r.volume)));
  const ma=Object.fromEntries(maPeriods.map(n=>[n,i+1>=n&&breaks[i+1]===breaks[i+2-n]?(sum[i+1]-sum[i+1-n])/n:null]));
  const gap={},slope={};for(const n of maPeriods){gap[n]=positive(ma[n])?100*Math.log(r.close/ma[n]):null;const earlier=result[i-5]?.ma[n];slope[n]=positive(ma[n])&&positive(earlier)&&breaks[i+1]===breaks[i-4]?100*Math.log(ma[n]/earlier):null;}
  const v=includeVolume&&i>=20&&positive(r.volume)&&missing[i]===missing[i-20]&&breaks[i+1]===breaks[i-19]?r.volume/((vol[i]-vol[i-20])/20):null;
  result.push({...r,log:Math.log(r.close),ma,gap,slope,relativeVolume:positive(v)?v:null,segment:breaks[i+1]});
 }
 return result;
}
function patternDistance(history,query,periods,volumeUsed,weights){
 const window=query.length;
  let p=0,d=0;for(let k=1;k<window;k++){p+=((history[k].log-history[0].log)-(query[k].log-query[0].log))**2;d+=((history[k].log-history[k-1].log)-(query[k].log-query[k-1].log))**2;}
  const components={price:100*(.7*Math.sqrt(p/(window-1))+.3*Math.sqrt(d/(window-1))),gap:null,slope:null,order:null,volume:null};
  if(periods.length){components.gap=rms(history.flatMap((r,k)=>periods.map(n=>r.gap[n]-query[k].gap[n])));components.slope=rms(history.flatMap((r,k)=>periods.map(n=>r.slope[n]-query[k].slope[n])));}
  if(periods.length>=2){const order=[];history.forEach((r,k)=>{for(let i=0;i<periods.length;i++)for(let j=i+1;j<periods.length;j++){const x=periods[i],y=periods[j];order.push(Number(Math.sign(r.ma[x]-r.ma[y])!==Math.sign(query[k].ma[x]-query[k].ma[y])));}});components.order=4*mean(order);}
  if(volumeUsed)components.volume=5*rms(history.map((r,k)=>Math.log(r.relativeVolume/query[k].relativeVolume)));
  const distancePct=Math.round(1e9*Object.entries(weights).reduce((s,[k,w])=>s+w*(components[k]??0),0))/1e9;
 return {distancePct,components};
}
// Calendar landmarks inside the inclusive date span only. No trading-day or flow inference.
export function patternCalendarCycle(start,end,evaluationMonth=null){
 if(evaluationMonth!==null&&(!Number.isInteger(evaluationMonth)||evaluationMonth<1||evaluationMonth>12))throw Error('평가월 확인');
 if(!day(start)||!day(end)||start>end||start<'2000-01-01')throw Error('달력 비교 기간 오류');
 const dates=[],kinds=[];
 let year=Number(start.slice(0,4)),month=Number(start.slice(5,7));
 const stop=Date.parse(end);
 for(;year<=9999;){
  const t=Date.UTC(year,month,0);
  if(t>stop)break;
  dates.push(new Date(t).toISOString().slice(0,10));
  kinds.push(month===evaluationMonth?'evaluation':month===12?'year':month%3===0?'quarter':'month');
  if(++month>12){year++;month=1;}
 }
 return {...(evaluationMonth===null?{}:{evaluationMonth}),dates,kinds,key:kinds.join('|'),institutionActivityVerified:false};
}
export function compareTechnicalPatterns(features,{asOf,priceBasis,window=20,horizon=20,queryEnd,excludeFrom,searchFrom,method='technical',maPeriods=MA_PERIODS,maxMatches=30,minMatches=20,maxDistancePct=8,crashThresholdPct=10,selectedFactors,evaluationMonth=null,evidenceFilter=null}={}){
 if(!['index_close','split_adjusted_close'].includes(priceBasis)||!['technical','price'].includes(method)||!day(asOf)||!Number.isInteger(window)||window<3||window>240||!Number.isInteger(horizon)||horizon<1||horizon>240||!Number.isInteger(maxMatches)||!Number.isInteger(minMatches)||minMatches<1||maxMatches<minMatches||maxMatches>100||!positive(maxDistancePct)||!positive(crashThresholdPct)||crashThresholdPct>=100)throw Error('복합 연구 조건 오류');
 if(!Array.isArray(maPeriods)||!maPeriods.length||new Set(maPeriods).size!==maPeriods.length||maPeriods.some(n=>!RESEARCH_MA_PERIODS.includes(n)))throw Error('이평선 연구 기간 오류');
 const strict=selectedFactors!==undefined;
 if(strict&&(!Array.isArray(selectedFactors)||!selectedFactors.length||new Set(selectedFactors).size!==selectedFactors.length||selectedFactors.some(x=>!['price','moving-average','volume','wave','institution-cycle','macro','derivatives','institution-flow'].includes(x))||method!=='technical'))throw Error('고급 비교 조건 오류');
 const end=features.findLastIndex(r=>r.date<=(queryEnd??asOf)&&r.date<=asOf),start=end-window+1,exclude=excludeFrom?features.findIndex(r=>r.date>=excludeFrom):start;
 const base={asOf,observedThrough:features[end]?.date??null,queryStart:features[start]?.date??null,queryEnd:features[end]?.date??null,window,horizon,priceBasis,crashThresholdPct,minMatches,maxDistancePct,method,notificationsEnabled:false};
 const empty=status=>({...base,status,candidateCount:0,matchCount:0,matches:[],statistics:null,weights:{},periods:[],volumeUsed:false});
 if(start<0||exclude<0||exclude>start||exclude<window+horizon)return empty('INSUFFICIENT_HISTORY');
 if(!queryEnd&&Date.parse(asOf)-Date.parse(features[end].date)>7*86400000)return empty('STALE_HISTORY');
 if(features[start].segment!==features[end].segment)return empty('MISSING_QUERY_SESSIONS');
 const query=features.slice(start,end+1),periods=method==='technical'&&(!strict||selectedFactors.includes('moving-average'))?maPeriods.filter(n=>query.every(r=>finite(r.gap[n])&&finite(r.slope[n]))):[];
 const volumeUsed=method==='technical'&&(!strict||selectedFactors.includes('volume'))&&priceBasis!=='index_close'&&query.every(r=>positive(r.relativeVolume));
 if(strict&&((selectedFactors.includes('moving-average')&&periods.length!==maPeriods.length)||(selectedFactors.includes('volume')&&!volumeUsed)))return empty('MISSING_SELECTED_FEATURES');
 const requiresEvidence=strict&&selectedFactors.some(x=>x==='macro'||x==='derivatives'||x==='institution-flow');
 if(requiresEvidence!==(typeof evidenceFilter==='function'))throw Error('시점별 비교 근거 필요');
 const evidence=requiresEvidence?evidenceFilter(query[0].date,query.at(-1).date):null;
 if(evidence?.reason)return {...empty('NO_POINT_IN_TIME_EVIDENCE'),reason:evidence.reason,detail:evidence.detail};
 const excludedEvidence={missing:0,reused:0,asynchronous:0,different:0};
 const waveSelected=strict&&selectedFactors.includes('wave');
 const wave=waveSelected?confirmedWindowWave(query):null;
 if(waveSelected&&!wave)return empty('NO_CONFIRMED_WAVE');
 const cycle=strict&&selectedFactors.includes('institution-cycle')?patternCalendarCycle(query[0].date,query.at(-1).date,evaluationMonth):null;
 let noPivot=0,otherWave=0,otherCycle=0;
 const raw={price:!strict||selectedFactors.includes('price')?40:0,gap:periods.length?20:0,slope:periods.length?15:0,order:periods.length>=2?10:0,volume:volumeUsed?15:0};
 const total=Object.values(raw).reduce((a,b)=>a+b,0),weights=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,total?v/total:0]));
 const candidates=[];let candidateCount=0;
 for(let a=0;a+window-1+horizon<exclude;a++){
  if(searchFrom&&features[a].date<searchFrom)continue;
  const b=a+window-1,out=b+horizon;if(features[a].segment!==features[out].segment)continue;
  const history=features.slice(a,b+1);
  if(periods.some(n=>history.some(r=>!finite(r.gap[n])||!finite(r.slope[n])))||volumeUsed&&history.some(r=>!positive(r.relativeVolume)))continue;
  if(cycle){
   if(history[0].date<'2000-01-01')continue;
   if(patternCalendarCycle(history[0].date,history.at(-1).date,evaluationMonth).key!==cycle.key){otherCycle++;continue;}
  }
  if(wave){
   if(history[0].date<'2000-01-01')continue;
   const shape=confirmedWindowWave(history);
   if(!shape){noPivot++;continue;}
   if(shape.key!==wave.key){otherWave++;continue;}
  }
  if(evidence){
   const x=evidenceFilter(history[0].date,history.at(-1).date);
   if(x.reason){excludedEvidence[x.reason]++;continue;}
   if(x.key!==evidence.key){excludedEvidence.different++;continue;}
  }
  candidateCount++;
  const {distancePct,components}=patternDistance(history,query,periods,volumeUsed,weights);
  if(distancePct<=maxDistancePct)candidates.push({a,b,out,distancePct,components});
 }
 candidates.sort((a,b)=>a.distancePct-b.distancePct||b.b-a.b);const chosen=[];
 let overlap=0;
 for(const c of candidates){
  if(chosen.some(x=>c.a<=x.out&&c.out>=x.a)){overlap++;continue;}
  chosen.push(c);
  if(chosen.length>=maxMatches)break;
 }
 const selectionAudit={outside:candidateCount-candidates.length,overlap,selected:chosen.length,unexamined:candidates.length-overlap-chosen.length};
 const matches=chosen.map(({a,b,out,distancePct,components},i)=>{let peak=0,trough=0,dd=0;const futurePathPct=[];for(let k=b+1;k<=out;k++){const v=features[k].log-features[b].log;peak=Math.max(peak,v);trough=Math.min(trough,v);dd=Math.min(dd,v-peak);futurePathPct.push(pct(v));}
  return {...(evidence?{evidence:evidenceFilter(features[a].date,features[b].date).items}:{}),rank:i+1,queryStart:query[0].date,queryEnd:query.at(-1).date,start:features[a].date,end:features[b].date,outcomeEnd:features[out].date,distancePct,components,historyPathPct:features.slice(a,b+1).map(r=>pct(r.log-features[b].log)),futurePathPct,forwardReturnPct:futurePathPct.at(-1),worstFromStartPct:pct(trough),maxDrawdownPct:pct(dd),crashObserved:pct(trough)<=-crashThresholdPct};});
 const result={...base,...(wave?{wave,noPivot,otherWave,waveOnly:selectedFactors.length===1}:{}),...(cycle?{cycle,otherCycle}:{}),...(evidence?{evidence:evidence.items,excludedEvidence}:{}),...(wave||cycle||evidence?{filterOnly:total===0}:{}),selectionAudit,weights,periods,volumeUsed,candidateCount,matchCount:matches.length,matches,queryPathPct:query.map(r=>pct(r.log-query.at(-1).log)),status:matches.length>=minMatches?'RESEARCH_ONLY':'INSUFFICIENT_MATCHES',statistics:null};
 if(matches.length>=minMatches){const returns=matches.map(m=>m.forwardReturnPct),crashCount=matches.filter(m=>m.crashObserved).length;result.statistics={crashCount,observedCrashFrequencyPct:100*crashCount/matches.length,positiveCount:returns.filter(v=>v>0).length,medianReturnPct:q(returns,.5),p10ReturnPct:q(returns,.1),p90ReturnPct:q(returns,.9),medianWorstFromStartPct:q(matches.map(m=>m.worstFromStartPct),.5),medianPathPct:Array.from({length:horizon},(_,i)=>q(matches.map(m=>m.futurePathPct[i]),.5))};}
 return result;
}
export function partialPatternMatches(features,options,full,partLength=5){
 if(![3,5,10].includes(partLength)||!full.queryStart||!full.queryEnd)return [];
 const a=features.findIndex(r=>r.date===full.queryStart),b=features.findIndex(r=>r.date===full.queryEnd);if(a<0||b-a+1<partLength||b-a+1===partLength)return [];
 // Nonoverlapping groups aligned to the latest session; any shorter leading
 // remainder is explicitly reported by the UI, not silently matched.
 const ranges=[];for(let end=b;end-partLength+1>=a;end-=partLength)ranges.unshift(end);
 return ranges.map((end,i)=>{const r=compareTechnicalPatterns(features,{...options,window:partLength,queryEnd:features[end].date,excludeFrom:full.queryStart,minMatches:1,maxMatches:3});return {id:'P'+(i+1),queryStart:features[end-partLength+1].date,queryEnd:features[end].date,window:partLength,volumeUsed:r.volumeUsed,periods:r.periods,matches:r.matches};});
}

// Re-score an original case even if absent from the latest top-N search. Descriptive only.
export function fixedPatternDistances(features,result,originalCases){
 if(!['RESEARCH_ONLY','INSUFFICIENT_MATCHES'].includes(result?.status)||!Array.isArray(originalCases))throw Error('완료된 분석과 최초 사례 필요');
 if(result.evidence)throw Error('근거 연결 사례는 시점별 재검색 필요');
 const start=features.findIndex(x=>x.date===result.queryStart),end=features.findIndex(x=>x.date===result.queryEnd),{window,horizon,periods,volumeUsed,weights}=result;
 if(start<0||end-start+1!==window||features[start].segment!==features[end].segment)throw Error('현재 관측 구간 불일치');
 const query=features.slice(start,end+1),valid=xs=>xs.every(r=>finite(r.log)&&periods.every(n=>finite(r.gap[n])&&finite(r.slope[n]))&&(!volumeUsed||positive(r.relativeVolume)));
 if(!valid(query))throw Error('현재 분석 특징 누락');
 return originalCases.map(m=>{
  const missing=reason=>({start:m.start,end:m.end,baselineRank:m.rank,baselineDistance:m.distancePct,currentDistance:null,distanceChange:null,status:reason});
  const a=features.findIndex(x=>x.date===m.start),b=features.findIndex(x=>x.date===m.end),out=b+horizon;
  if(a<0||b-a+1!==window||out>=start||features[out]?.date!==m.outcomeEnd||features[a].segment!==features[out].segment)return missing('missing-or-ineligible');
  const history=features.slice(a,b+1);
  if(!valid(history))return missing('missing-features');
  if(result.cycle&&patternCalendarCycle(m.start,m.end,result.cycle.evaluationMonth).key!==result.cycle.key)return missing('cycle-mismatch');
  if(result.wave&&(confirmedWindowWave(history)?.key!==result.wave.key||confirmedWindowWave(query)?.key!==result.wave.key))return missing('wave-mismatch');
  if(!Array.isArray(m.historyPathPct)||m.historyPathPct.length!==window||history.some((x,i)=>!finite(m.historyPathPct[i])||Math.abs(pct(x.log-history.at(-1).log)-m.historyPathPct[i])>1e-7))return missing('source-path-changed');
  if(!Array.isArray(m.futurePathPct)||m.futurePathPct.length!==horizon||
   m.futurePathPct.some((v,i)=>!finite(v)||!finite(features[b+i+1].log)||Math.abs(pct(features[b+i+1].log-features[b].log)-v)>1e-7))
   return missing('outcome-path-changed');
  const {distancePct}=patternDistance(history,query,periods,volumeUsed,weights);
  return {start:m.start,end:m.end,baselineRank:m.rank,baselineDistance:m.distancePct,currentDistance:distancePct,distanceChange:distancePct-m.distancePct,status:'rescored'};
 });
}
