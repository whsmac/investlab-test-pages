// A display projection of a verified local reference history match, not new discovery.
// Every absolute-date graph gets its own bounded view, so a long overview cannot
// hide a relevant older case or recent technical candidate.
import {filterMarkerEvents} from './phase2-display-range.mjs';
export const MAX_REFERENCE_DISPLAY=100;
export function projectMatchedCandidateReferences(match,visible,{isValid=r=>Number.isFinite(r.close)&&r.close>0,limit=MAX_REFERENCE_DISPLAY,show=true,hidden=new Set()}={}){
 if(!match||!Array.isArray(match.events)||!Array.isArray(visible)||!Number.isInteger(limit)||limit<1||limit>MAX_REFERENCE_DISPLAY)throw Error('참조 표시 범위 오류');
 if(match.status!=='observed-prefix-match'||!visible.length)return {status:match.status,events:[],markers:[],total:0};
 const from=visible[0]?.date,to=visible.at(-1)?.date;
 const exact=new Set(visible.filter(isValid).map(x=>x.date));
 const eligible=match.events.filter(e=>e.date>=from&&e.date<=to).slice().sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 // Most recent observations first in selection; chronological order in the chart.
 const events=eligible.slice(-limit).map((e,i)=>({...e,number:i+1,key:e.ticker+'|'+e.id,exactBar:exact.has(e.date),profileDigest:match.profileDigest}));
 return {status:match.status,events,markers:show?filterMarkerEvents(events.filter(e=>e.exactBar),hidden):[],total:eligible.length};
}
