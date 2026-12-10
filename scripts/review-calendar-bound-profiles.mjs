// Strict offline candidate-calendar binding. No real calendar, rights, or forecast approval.
import {isDeepStrictEqual} from 'node:util';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {auditIndexHistory,parseIndexCsv,MAX_BYTES} from './audit-index-history.mjs';
import {planAnchors} from './plan-short-profile-anchors.mjs';
import {reviewShortProfiles} from '../src/analysis/short-pattern-profile-review.mjs';
export function reviewCalendarBound(calendar,inputs,envelope,{localResearchConfirmed=false}={}){
 if(!envelope||!envelope.plan)throw Error('calendar plan required');
 const {ticker,window,horizon,thresholdPct,alertThresholdPct}=envelope.plan;
 const expected=planAnchors(calendar,{ticker,window,horizon,thresholdPct,alertThresholdPct,startDate:envelope.startDate,endDate:envelope.endDate});
 if(!isDeepStrictEqual(expected,envelope))throw Error('calendar plan or checkpoint mismatch');
 const coverage=auditIndexHistory(calendar,inputs,{localResearchConfirmed});
 if(coverage.series.NDX.extra.length||coverage.series.SPX.extra.length)throw Error('price dates outside supplied session sequence; reconcile before review');
 const prices=parseIndexCsv(inputs[ticker].csv),rows=calendar.sessions.filter(d=>prices.get(d)>0).map(date=>({date,close:prices.get(date)}));
 const review=reviewShortProfiles(rows,envelope.plan,{calendarSessions:calendar.sessions});
 if(review.audit.length!==envelope.slots.length||review.audit.some((a,i)=>a.date!==envelope.slots[i].anchor))throw Error('fixed cohort audit mismatch');
 for(const point of review.points){const slot=envelope.slots.find(s=>s.anchor===point.date);if(slot.pendingCalendarTail||point.outcomeEnd!==slot.expectedOutcomeSessions.at(-1))throw Error('outcome sequence mismatch');}
 return {format:'INVESTLAB_CALENDAR_BOUND_PROFILE_REVIEW_V1',calendarHash:envelope.calendarHash,planHash:envelope.planHash,sourceHashes:coverage.sourceHashes,coverage,review,retrospective:true,calendarVerified:false,rightsVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,preregistrationVerified:false,backtestEligible:false,modelPromotionAllowed:false,publicReleaseAllowed:false,actualAlertsEnabled:false,requests:0,databaseWrites:0};
}
async function readBounded(p){if((await stat(p)).size>MAX_BYTES)throw Error('local file size');return readFile(p,'utf8');}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [c,m,n,s,p,o,confirm]=process.argv.slice(2);
 if(!c||!m||!n||!s||!p||!o||confirm!=='--confirm-local-research')throw Error('usage: review-calendar-bound-profiles.mjs calendar.json metadata.json ndx.csv spx.csv plan.json result.json --confirm-local-research');
 const calendar=JSON.parse(await readBounded(c)),metadata=JSON.parse(await readBounded(m));
 const r=reviewCalendarBound(calendar,{NDX:{metadata:metadata.NDX,csv:await readBounded(n)},SPX:{metadata:metadata.SPX,csv:await readBounded(s)}},JSON.parse(await readBounded(p)),{localResearchConfirmed:true});
 await writeFile(o,JSON.stringify(r,null,2)+'\n',{flag:'wx'});
}
