// Retrospective follow-up marker scope. Return values only decide if a real plotted
// point exists; the anchor validator always receives the corresponding raw close.
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function followupObservedScope(prices,plotted,{baseDate,cutoff}={}){
 if(!Array.isArray(prices)||!Array.isArray(plotted)||!day(baseDate)||!day(cutoff)||baseDate<'2000-01-01'||cutoff<=baseDate)return [];
 const wanted=new Set(plotted.filter(r=>day(r?.date)&&r.date>baseDate&&r.date<=cutoff&&Number.isFinite(r.actual)).map(r=>r.date));
 const matches=new Map(),duplicates=new Set();
 for(const r of prices){if(!wanted.has(r?.date))continue;if(matches.has(r.date))duplicates.add(r.date);
  matches.set(r.date,Number.isFinite(r.close)&&r.close>0?{date:r.date,close:r.close}:null);}
 return [...matches].filter(([date,row])=>row&&!duplicates.has(date)).map(([,row])=>row).sort((a,b)=>a.date.localeCompare(b.date));
}
