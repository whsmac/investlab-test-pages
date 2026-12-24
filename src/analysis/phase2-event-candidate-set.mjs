// One candidate producer for the focused and independent historical searches.
// Inputs are existing supplied observations; no acquisition or persistent writes.
import {discoverMoves,movingAverageEvents,monthlyFiveMA,MA_CONFIRMATION_WINDOWS,eventPeriodStart,describeEventResearchCoverage,RESEARCH_START} from './phase2-event-discovery.mjs';
import {discoverMAStructure,MA_STRUCTURE_KINDS} from './phase2-ma-structure-events.mjs';
import {discoverPeakRebound} from './phase2-peak-rebound.mjs';
import {groupCompoundEvents} from './phase2-compound-events.mjs';

export function eventCandidateSet(rows,{ticker,from,to,asOf,kind,dir,windows,thresholds,thresholdProfile,periods,pairs,chosen=[],sequenceSessions,failureSessions,compoundWindow}){
 const compoundSelected=kind==='compound',structureSelected=kind==='structure'||MA_STRUCTURE_KINDS.includes(kind),peakSelected=kind==='peak-rebound';
 const selected=new Set(chosen),chosenStructure=MA_STRUCTURE_KINDS.filter(k=>selected.has(k)),base={ticker,from,to,asOf};
 const move=kind==='all'||kind==='move'||compoundSelected&&selected.has('move')?discoverMoves(rows,{...base,windows,thresholds,thresholdProfile,direction:dir}):null;
 const ma=kind==='all'||kind==='daily-ma'||compoundSelected&&selected.has('daily-ma')?movingAverageEvents(rows,{...base,periods,confirmationWindows:compoundSelected?[1,3,5]:MA_CONFIRMATION_WINDOWS}):null;
 const monthly=kind==='all'||kind==='monthly-ma'||compoundSelected&&selected.has('monthly-ma')?monthlyFiveMA(rows,base):null;
 const structure=structureSelected||compoundSelected&&chosenStructure.length?discoverMAStructure(rows,{ticker,from,to,periods,pairs,sequenceSessions,failureSessions,kinds:compoundSelected?chosenStructure:kind==='structure'?MA_STRUCTURE_KINDS:[kind]}):null;
 const peak=peakSelected||compoundSelected&&selected.has('peak-rebound')?discoverPeakRebound(rows,{ticker,from,to}):null;
 const individual=[...(peak?.events??[]),...(structure?.events??[]),...(ma?.events??[]).filter(e=>e.date>=from),...(monthly?.events??[])];
 const compound=compoundSelected?groupCompoundEvents(rows,{ticker,from,to,windowSessions:compoundWindow,events:individual,moveHits:move?.hits??[]}):null;
 const items=(compound?compound.clusters.filter(e=>e.distinctKindCount>=2):[...individual,...(move?.events??[])]).filter(e=>dir==='both'||e.direction===dir);
 return {move,ma,monthly,structure,peak,compound,items};
}

// Reuse the exact same condition preset, but not the focused/list/chart dates.
// The event's first observation determines its research lane. A crossing event
// retains its original last observation and outcome; no causal independence claim.
export function historicalEventCandidates(rows,{through,...conditions}){
 const boundary=eventPeriodStart(through,36);
 const historicalTo=boundary===RESEARCH_START?null:new Date(Date.parse(boundary+'T00:00:00Z')-86400000).toISOString().slice(0,10);
 const coverage=historicalTo?describeEventResearchCoverage(rows,{from:RESEARCH_START,to:historicalTo}):null;
 const flags={calendarVerified:false,sourceVerified:false,permanentStorage:false,causalityVerified:false,modelEligible:false};
 if(!coverage?.observations)return {from:RESEARCH_START,to:historicalTo,boundary,through,coverage,items:[],crossingCount:0,...flags};
 const result=eventCandidateSet(rows,{...conditions,from:RESEARCH_START,to:through,asOf:through});
 const items=result.items.filter(e=>e.date>=RESEARCH_START&&e.date<boundary);
 return {from:RESEARCH_START,to:historicalTo,boundary,through,coverage,items,crossingCount:items.filter(e=>(e.lastDate??e.confirmationDate??e.date)>=boundary).length,...flags};
}
