// Local report reference preview. Never inserts private evidence into a shared report.
import {readSharedReport} from './shared-report-demo.mjs';
import {reviewExternalOutlookHistory} from './phase2-external-outlook-history.mjs';
import {kstAlertDay} from './phase2-alert-policy.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,160}$/.test(x);
export function reviewExternalReportReferences(p,{consent=false,asOf}={}){
 const now=instant(asOf);
 req(consent===true&&now!==null&&exact(p,['format','report','reportRef','outlook','forecastIds'])&&p.format==='INVESTLAB_EXTERNAL_REPORT_REFERENCE_LOCAL_V1','local schema and consent');
 req(new TextEncoder().encode(JSON.stringify(p)).length<=18000000,'packet bound');
 const report=readSharedReport(p.report,{consent});
 req(['daily','weekly'].includes(report.kind)&&instant(report.asOf)<=now&&exact(p.reportRef,['id','version','asOf'])&&p.reportRef.id===report.id&&p.reportRef.version===report.version&&p.reportRef.asOf===report.asOf,'exact report version and cutoff');
 req(Array.isArray(p.forecastIds)&&p.forecastIds.length<=50&&p.forecastIds.every(token)&&new Set(p.forecastIds).size===p.forecastIds.length,'explicit unique selections');
 const endTime=instant(report.end+'T14:59:59.999Z');
 req(endTime!==null,'KST end');
 const cutoff=new Date(Math.min(instant(report.asOf),endTime)).toISOString();
 // Validate original declarations first at the caller time. No future windows may
 // be silently used in the historical report reconstruction.
 reviewExternalOutlookHistory(p.outlook,{consent,asOf});
 const raw=structuredClone(p.outlook);
 raw.macro.windows=raw.macro.windows.filter(w=>instant(w.cutoffAt)<=instant(cutoff));
 const h=reviewExternalOutlookHistory(raw,{consent,asOf:cutoff});
 const byId=new Map(h.histories.flatMap(g=>g.entries.map(e=>[e.forecastId,{g,e}])));
 const references=p.forecastIds.map(id=>{
  const x=byId.get(id);req(x,'missing or future forecast');
  const {g,e}=x;
  const publishedDay=kstAlertDay(e.publishedAt);
  // Known availability is the report inclusion anchor; unknown/future availability
  // can only be shown as a withheld discovery reference in its publication period.
  const known=instant(e.availableAt)!==null&&instant(e.availableAt)<=instant(cutoff);
  const anchor=known?kstAlertDay(e.availableAt):publishedDay;
  req(anchor>=report.start&&anchor<=report.end,'outside report period');
  const reviewReasons=[...e.reviewReasons];
  const status=e.status;
  const comparisons=h.comparisons.filter(c=>c.forecastId===id&&c.status==='local-comparison-only');
  return {forecastId:id,sourceId:g.sourceId,seriesId:g.seriesId,period:g.period,scenario:g.scenario,unit:g.unit,publishedDay,availableDay:known?anchor:null,role:e.role,status,reviewReasons,kind:'external-outlook-reference',researchComparisonCount:status==='local-declaration'?comparisons.length:0,sourceVerified:false,confirmedSignal:false,publicationAllowed:false};
 });
 return {format:'INVESTLAB_EXTERNAL_REPORT_REFERENCE_REVIEW_V1',visibility:'private-local-only',classification:h.classification,reportRef:{id:report.id,version:report.version,kind:report.kind,start:report.start,end:report.end,asOf:report.asOf},cutoff,references,referenceCount:references.length,confirmedSignalCount:0,reportUnchanged:true,actualDelivery:false,actualAlertsEnabled:false,sendEmail:false,sharedPublicationAllowed:false,modelEligible:false,requests:0,databaseWrites:0};
}
