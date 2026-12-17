// Calendar interval intersection for a date-only retrospective event strip.
// Never interpret the midpoint as a publication or market event timestamp.
const DAY=86400000;
export function publicationEventDaySpan(date,minT,maxT){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(minT)||!Number.isFinite(maxT)||minT>maxT)return null;
 const dayStart=Date.parse(date+'T00:00:00Z');
 if(!Number.isFinite(dayStart)||new Date(dayStart).toISOString().slice(0,10)!==date)return null;
 const dayEnd=dayStart+DAY;
 if(dayEnd<=minT||dayStart>maxT)return null;
 if(minT===maxT)return {startFraction:.5,endFraction:.5,midFraction:.5};
 const startFraction=(Math.max(dayStart,minT)-minT)/(maxT-minT),endFraction=(Math.min(dayEnd,maxT)-minT)/(maxT-minT);
 return {startFraction,endFraction,midFraction:(startFraction+endFraction)/2};
}
