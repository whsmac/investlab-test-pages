// Fixed-date evaluation; no network, writes, live use or model promotion.
import {isDeepStrictEqual} from 'node:util';
import {createHash} from 'node:crypto';
import {planAnchors} from './plan-short-profile-anchors.mjs';
import {planLongWaveAnchors} from './plan-long-wave-anchors.mjs';
import {auditIndexHistory,parseIndexCsv} from './audit-index-history.mjs';
import {prepareFactorialFeatures,FACTORIAL_POLICY} from '../src/analysis/wave-factorial.mjs';
import {scoreFixedFactorial} from '../src/analysis/fixed-factorial-score.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export function reviewWaveFactorial(calendar,inputs,envelope,{daily,m2,localResearchConfirmed=false}={}){
 if(!envelope?.plan)throw Error('factorial plan required');
 const {ticker,window,horizon,thresholdPct,alertThresholdPct}=envelope.plan;
 const makePlan=envelope.format==='INVESTLAB_LONG_WAVE_PLAN_CANDIDATE_V1'?planLongWaveAnchors:planAnchors;
 if(!isDeepStrictEqual(envelope,makePlan(calendar,{ticker,window,horizon,thresholdPct,alertThresholdPct,startDate:envelope.startDate,endDate:envelope.endDate})))throw Error('factorial plan mismatch');
 const coverage=auditIndexHistory(calendar,inputs,{localResearchConfirmed});
 if(coverage.series.NDX.extra.length||coverage.series.SPX.extra.length)throw Error('price dates outside calendar');
 if(!Array.isArray(daily)||!Array.isArray(m2))throw Error('factorial macro arrays required');
 const map=parseIndexCsv(inputs[ticker].csv),sessions=calendar.sessions,rows=sessions.map(date=>({date,close:map.get(date)??null}));
 const features=prepareFactorialFeatures({ticker,calendarSessions:sessions,rows,asOf:sessions.at(-1)},daily,m2);
 const scores=scoreFixedFactorial({ticker,window,horizon,thresholdPct,alertThresholdPct,slots:envelope.slots,rows,features});
 return {format:'INVESTLAB_WAVE_FACTORIAL_REVIEW_V1',ticker,window,horizon,thresholdPct,alertThresholdPct,planFormat:envelope.format,calendarHash:envelope.calendarHash,planHash:envelope.planHash,sourceHashes:coverage.sourceHashes,environmentHash:hash({daily,m2}),policy:FACTORIAL_POLICY,...scores,calendarVerified:false,rightsVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,preregistrationVerified:false,prospectiveVerified:false,backtestEligible:false,modelPromotionAllowed:false,publicReleaseAllowed:false,actualAlertsEnabled:false,requests:0,databaseWrites:0};
}
