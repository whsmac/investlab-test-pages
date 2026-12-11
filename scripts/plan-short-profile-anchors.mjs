// Predetermined date plan from supplied calendar only, no price or outcome access.
import {validateCalendar} from './audit-index-history.mjs';
import {createHash} from 'node:crypto';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function planAnchors(calendar,{ticker,window,horizon,startDate,endDate,thresholdPct=10,alertThresholdPct=30}={}){
 const c=validateCalendar(calendar);
 if(!['NDX','SPX'].includes(ticker)||![5,20].includes(window)||![5,10,20].includes(horizon)||!day(startDate)||!day(endDate)||startDate<c.start||endDate>c.end||endDate<startDate||![3,5,10,15,20].includes(thresholdPct)||!Number.isFinite(alertThresholdPct)||alertThresholdPct<0||alertThresholdPct>100)throw Error('fixed date plan scope');
 const slots=[];let i=c.sessions.findIndex(d=>d>=startDate);
 if(i<0)throw Error('no calendar candidate sessions');
 // Keep even the unresolved final horizon. No skipped dates based on missing prices.
 for(;i<c.sessions.length&&c.sessions[i]<=endDate;i+=horizon+1)slots.push({anchor:c.sessions[i],expectedOutcomeSessions:c.sessions.slice(i+1,i+1+horizon),pendingCalendarTail:i+horizon>=c.sessions.length});
 if(!slots.length||slots.length>500)throw Error('select fixed evaluation span with 1–500 anchors');
 const plan={ticker,window,horizon,anchors:slots.map(s=>s.anchor),thresholdPct,alertThresholdPct};
 return {format:'INVESTLAB_SHORT_PROFILE_PLAN_CANDIDATE_V1',calendarHash:hash(c),planHash:hash(plan),plan,startDate,endDate,slots,calendarVerified:false,preregistrationVerified:false,backtestEligible:false,modelPromotionAllowed:false,actualAlertsEnabled:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [calendarPath,configPath,output]=process.argv.slice(2);
 if(!calendarPath||!configPath||!output)throw Error('usage: plan-short-profile-anchors.mjs calendar.json config.json output.json');
 for(const p of [calendarPath,configPath])if((await stat(p)).size>4_000_000)throw Error('local file size');
 const c=JSON.parse(await readFile(calendarPath,'utf8')),config=JSON.parse(await readFile(configPath,'utf8'));
 await writeFile(output,JSON.stringify(planAnchors(c,config),null,2)+'\n',{flag:'wx'});
}
