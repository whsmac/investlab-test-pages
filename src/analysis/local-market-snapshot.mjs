import {fixedResearchOptions} from './local-comparison.mjs';
import {createOverviewCaseCollector} from './overview-case-detail.mjs';
import {summarizeOverviewCases} from './overview-case-statistics.mjs';
// Integrated market research snapshot; not an alert or forecast approval.
import {readResearchBundle,eventEnvironment} from './local-research-bundle.mjs';
import {matchFactorial,FACTORIAL_POLICY} from './wave-factorial.mjs';
import {compareTechnicalPatterns,buildTechnicalFeatures,REQUESTED_MA_PERIODS} from './technical-patterns.mjs';
import {analyzeWaves} from './wave-research.mjs';
import {REVIEW_PROFILES} from './local-factorial-review.mjs';
import {describeLegacyMarketEvidence} from './phase2-core-indicators.mjs';
import {describeLocalModelCoverage} from './phase2-model-definitions.mjs';
const pct=(a,b)=>100*(a/b-1);
const finite=Number.isFinite;
export function buildLocalMarketSnapshot(raw,options={}){
 const {consent=false}=fixedResearchOptions(options,['consent']);
 const b=readResearchBundle(raw,{consent}),{packet,prepared}=b,rows=packet.rows,last=rows.at(-1),features=prepared.features,latest=features.at(-1);
 const prior=n=>rows.at(-1-n),changes={};
 for(const n of [1,5,20,60,120,252]){
  const p=prior(n);changes[n]=p&&rows.slice(-n-1).every(r=>finite(r.close))?pct(last.close,p.close):null;
 }
 const wave=analyzeWaves({...packet,thresholdPct:5}).active;
 const context=eventEnvironment(b,packet.asOf),macro=context.at(-1)??null;
 const previous=context.length>20?context.at(-21):null;
 const delta=(a,b)=>finite(a)&&finite(b)?a-b:null;
 const recent=rows.slice(-252);
 const drawdown=recent.length===252&&recent.every(r=>finite(r.close))?pct(last.close,Math.max(...recent.map(r=>r.close))):null;
 const evidence=[
  {label:'최근 20거래일 주가 변화',value:changes[20],unit:'%',date:packet.asOf,change:null},
  {label:'252거래일 최고 종가 대비',value:drawdown,unit:'%',date:packet.asOf,change:null},
  {label:'120일 이동평균 이격도 (로그)',value:latest?.gap?.[120]??null,unit:'%',date:packet.asOf,change:null},
  {label:'VIX',value:macro?.vix??null,unit:'',date:macro?.dailyDate??null,change:delta(macro?.vix,previous?.vix)},
  {label:'미국 10년물 금리',value:macro?.yieldPct??null,unit:'%',date:macro?.dailyDate??null,change:delta(macro?.yieldPct,previous?.yieldPct)},
  {label:'M2 전년 동월 증가율',value:macro?.m2YoyPct??null,unit:'%',date:macro?.m2DocumentDate??null,change:delta(macro?.m2YoyPct,previous?.m2YoyPct)}
 ];
 const caseCollector=createOverviewCaseCollector(features,rows);
 const periods=Object.entries(REVIEW_PROFILES).map(([id,cfg])=>{
  const r=matchFactorial(features,{ticker:packet.ticker,asOf:packet.asOf,...cfg});
  return {id,...cfg,caseWindow:caseCollector.collect(r),status:r.status,candidateCount:r.candidateCount,capacity:r.maxNonoverlapCandidates,models:['A','B','C','D'].map(id=>({id,count:r.models?.[id]?.matchCount??null,terminal:r.models?.[id]?.medianPath?.at(-1)??null,frequency:r.models?.[id]?.observedEventFrequency??null,medianPath:r.models?.[id]?.medianPath??null,statistics:r.models?.[id]?summarizeOverviewCases(r.models[id].matches,{horizon:cfg.horizon,thresholdPct:cfg.thresholdPct}):null}))};
 });
 // Separate technical-only short research, not comparable to the factorial cohort.
 const ci=new Map(packet.calendarSessions.map((d,i)=>[d,i]));
 const technical=buildTechnicalFeatures(rows.filter(r=>r.close!==null),{includeVolume:false,maPeriods:REQUESTED_MA_PERIODS,sessionIndex:ci});
 const fallback=compareTechnicalPatterns(technical,{asOf:packet.asOf,priceBasis:'index_close',window:20,horizon:20,maPeriods:REQUESTED_MA_PERIODS,crashThresholdPct:10});
 return {ticker:packet.ticker,asOf:packet.asOf,regime:b.regime,close:last.close,changes,recent,evidence,macro,missingPrices:prepared.missingPrices,caseEvidence:caseCollector.evidence(),wave:wave?{direction:wave.direction,lastConfirmed:wave.pivots.at(-1)?.confirmedDate??null}:null,periods,coreIndicatorInventory:describeLegacyMarketEvidence(macro),researchModelInventory:describeLocalModelCoverage(FACTORIAL_POLICY),technical:{status:fallback.status,count:fallback.matchCount,terminal:fallback.statistics?.medianReturnPct??null,frequency:fallback.statistics?fallback.statistics.observedCrashFrequencyPct/100:null},modelEligible:false,actualAlertsEnabled:false,riskScore:null};
}
