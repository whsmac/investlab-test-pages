import {fixedResearchOptions} from './local-comparison.mjs';
// Browser-compatible chronological candidate review, using the existing scoring engine.
import {readResearchBundle} from './local-research-bundle.mjs';
import {scoreFixedFactorial} from './fixed-factorial-score.mjs';
export const REVIEW_PROFILES=Object.freeze({
 short:Object.freeze({window:20,horizon:20,thresholdPct:10,alertThresholdPct:30}),
 long:Object.freeze({window:60,horizon:63,thresholdPct:15,alertThresholdPct:30}),
 half:Object.freeze({window:120,horizon:126,thresholdPct:20,alertThresholdPct:30}),
 year:Object.freeze({window:252,horizon:252,thresholdPct:30,alertThresholdPct:30})});
export function evaluateLocalBundle(bundle,options={}){
 const {consent=false,profile='short',startDate='2010-01-01'}=fixedResearchOptions(options,['consent', 'profile', 'startDate']);
 if(typeof profile!=='string'||!Object.hasOwn(REVIEW_PROFILES,profile)||typeof startDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(startDate)||!Number.isFinite(Date.parse(startDate))||new Date(startDate).toISOString().slice(0,10)!==startDate||startDate<'2010-01-01')throw Error('review scope');
 const {packet,prepared,regime}=readResearchBundle(bundle,{consent}),cfg=REVIEW_PROFILES[profile],dates=packet.rows.map(r=>r.date);
 const start=regime==='post_break'&&startDate<'2026-07-28'?'2026-07-28':startDate;
 // Select fixed dates from supplied expected sessions, before reading outcomes. No substitution.
 const slots=[];const first=dates.findIndex(d=>d>=start);
 if(first>=0)for(let i=first;i<dates.length;i+=cfg.horizon+1)slots.push({anchor:dates[i],expectedOutcomeSessions:dates.slice(i+1,i+1+cfg.horizon),pendingCalendarTail:i+cfg.horizon>=dates.length});
 if(slots.length>500)throw Error('too many anchors');
 const scores=scoreFixedFactorial({ticker:packet.ticker,...cfg,slots,rows:packet.rows,features:prepared.features});
 const reasons={};for(const a of scores.audit)reasons[a.status]=(reasons[a.status]??0)+1;
 return {ticker:packet.ticker,asOf:packet.asOf,regime,profile,startDate:start,...cfg,planned:scores.planned,paired:scores.paired,events:scores.events,coverage:scores.coverage,flatPathMAE:scores.flatPathMAE,metrics:scores.metrics,contrasts:scores.contrasts,reasons,modelEligible:false,actualAlertsEnabled:false,calendarVerified:false,firstAvailableVerified:false,rightsVerified:false,preregistrationVerified:false};
}
