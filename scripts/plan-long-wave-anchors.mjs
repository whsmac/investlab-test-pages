// Separate fixed long-horizon research plan, never changes the short profile plan.
import {validateCalendar} from './audit-index-history.mjs';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function planLongWaveAnchors(calendar,{ticker,window,horizon,startDate,endDate,thresholdPct=15,alertThresholdPct=30}={}){
 const c=validateCalendar(calendar);
 if(!['NDX','SPX'].includes(ticker)||![60,120,252].includes(window)||![63,126,252].includes(horizon)||![10,15,20,30,40].includes(thresholdPct)||!Number.isFinite(alertThresholdPct)||alertThresholdPct<0||alertThresholdPct>100||!day(startDate)||!day(endDate)||startDate<c.start||endDate>c.end||endDate<startDate)throw Error('fixed long wave plan scope');
 const slots=[];let i=c.sessions.findIndex(d=>d>=startDate);
 if(i<0)throw Error('no candidate sessions');
 for(;i<c.sessions.length&&c.sessions[i]<=endDate;i+=horizon+1)slots.push({anchor:c.sessions[i],expectedOutcomeSessions:c.sessions.slice(i+1,i+1+horizon),pendingCalendarTail:i+horizon>=c.sessions.length});
 if(!slots.length||slots.length>500)throw Error('select fixed long evaluation span with 1–500 anchors');
 const plan={ticker,window,horizon,anchors:slots.map(s=>s.anchor),thresholdPct,alertThresholdPct};
 return {format:'INVESTLAB_LONG_WAVE_PLAN_CANDIDATE_V1',calendarHash:hash(c),planHash:hash(plan),plan,startDate,endDate,slots,calendarVerified:false,preregistrationVerified:false,backtestEligible:false,modelPromotionAllowed:false,actualAlertsEnabled:false};
}
