// Read-only candidate window alignment. Announcement date != first affected close or finalized D-Day.
const req=(v,m)=>{if(!v)throw Error(m);};
const RESEARCH_START='2000-01-01';
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function reviewShockAnchorWindows(history,cases){
 req(history?.format==='INVESTLAB_PATTERN_RESEARCH_V1'&&Array.isArray(cases)&&cases.length>0&&cases.length<=100,'history or cases');
 const dates={};
 for(const [ticker,symbol] of [['NDX','^NDX'],['SPX','^GSPC']]){
  const s=history.series?.[ticker];req(s?.status==='ok'&&s.ticker===ticker&&s.source_symbol===symbol&&s.priceBasis==='index_close'&&Array.isArray(s.rows)&&s.rows.length>0&&s.rows.length<=12000&&s.count===s.rows.length,'index identity or scope');
  let prev='';dates[ticker]=s.rows.map(r=>{req(day(r.date)&&r.date>prev&&Number.isFinite(r.close)&&r.close>0,'date order or missing price');prev=r.date;return r.date;}).filter(d=>d>=RESEARCH_START);
 }
 const ids=new Set();
 const rows=cases.map(c=>{req(typeof c.id==='string'&&c.id.length>0&&!ids.has(c.id)&&day(c.periodStart)&&day(c.periodEnd)&&c.periodStart>=RESEARCH_START&&c.periodStart<=c.periodEnd,'case identity or period');ids.add(c.id);
  const a=c.anchor;
  if(a===null)return {id:c.id,status:'anchor-unconfirmed',windows:null,pairedWindows:null};
  req(a&&['official-announcement-candidate','retrospective-event-candidate'].includes(a.kind)&&day(a.date)&&a.date>=c.periodStart&&a.date<=c.periodEnd&&typeof a.sourceUrl==='string'&&a.sourceUrl.startsWith('https://'),'anchor metadata');
  req(a.kind==='official-announcement-candidate'?a.publicationDate===a.date:(a.publicationDate===null||day(a.publicationDate)&&a.publicationDate>=a.date),'anchor evidence chronology');
  if(a.kind==='retrospective-event-candidate')req(a.preEventEvidenceEligible===false&&!a.publicationInstantVerified,'retrospective source cannot attest pre-event availability');
  const windows=Object.fromEntries(Object.entries(dates).map(([t,ds])=>{
   const idx=ds.indexOf(a.date);
   if(idx<0)return [t,{status:!ds.length||a.date<ds[0]||a.date>ds.at(-1)?'outside-history':'anchor-not-observed',previousObservedDate:null,anchorObservedDate:null,nextObservedDate:null,afterAnchorObservedDates:{5:null,20:null,60:null}}];
   return [t,{status:'candidate-observed',previousObservedDate:ds[idx-1]??null,anchorObservedDate:ds[idx],nextObservedDate:ds[idx+1]??null,afterAnchorObservedDates:Object.fromEntries([5,20,60].map(n=>[n,ds[idx+n]??null]))}];
  }));
  // A matching endpoint alone does not establish equal observation counts or matching interior dates.
  // Only compare exact date sequences; never shift an absent anchor to a neighboring date.
  const idx=Object.fromEntries(Object.entries(dates).map(([t,ds])=>[t,ds.indexOf(a.date)]));
  const pairedWindows=Object.fromEntries([5,20,60].map(n=>{
   const pairs=Object.entries(dates).map(([t,ds])=>{
    const i=idx[t];return [t,i>=n&&i+n<ds.length?ds.slice(i-n,i+n+1):null];
   });
   const [left,right]=pairs.map(([,ds])=>ds);
   const state=Object.values(idx).some(i=>i<0)?'anchor-unavailable':!left||!right?'window-incomplete':left.every((d,j)=>d===right[j])?'observed-dates-match':'observed-dates-differ';
   return [n,{status:state,datesCompared:state==='observed-dates-match'||state==='observed-dates-differ'?2*n+1:0,calendarVerified:false}];
  }));
  return {id:c.id,status:'candidate-only',anchorKind:a.kind,preEventEvidenceEligible:false,windows,pairedWindows};
 });
 return {rows,calendarVerified:false,firstAffectedSessionVerified:false,finalDdayVerified:false,firstAvailableVerified:false,modelEligible:false,actualAlertsEnabled:false};
}
