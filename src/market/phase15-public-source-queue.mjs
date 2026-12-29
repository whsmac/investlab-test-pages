// Read-only daily research handoff: one exact public link per source task.
// Existing reference metadata is not a fetched response or market observation.
import {buildTrackerSourceGapRegister} from './phase15-tracker-source-gap-register.mjs';
import {publicResearchUrl} from './phase15-public-research-notes.mjs';
const collectorLinks=new Set([
 'https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-statistics',
 'https://www.dramexchange.com/',
 'https://irates.today/credit.html',
 'https://irates.today/cds_series.json',
 'https://www.federalreserve.gov/publications/2026-november-financial-stability-report-accessibility-tables.htm#xfig1-4'
]);
export function preparePublicSourceQueue({knownAt,publicHistory=null,publicResearch=null}={}){
 const register=buildTrackerSourceGapRegister({knownAt,publicHistory,publicResearch});
 const history=register.publicHistory,day=register.checkedOn,groups=new Map();
 const base=[...register.items.filter(x=>x.gap),...register.sections];
 for(const r of base)for(const link of r.gap.reference?.links??[]){
  if(!publicResearchUrl(r.id,link.url))continue;
  const rows=history?history.references.filter(n=>n.id===r.id&&n.sourceUrl===link.url):[];
  const notes=r.sourceNotes?.filter(n=>n.sourceUrl===link.url)??[];
  const publicToday=rows.some(n=>n.publicDays.includes(day))||notes.some(n=>n.origin==='public-check');
  const archiveToday=rows.some(n=>n.archiveDays.includes(day))||notes.some(n=>n.origin==='archive-review');
  const paid=link.access?.includes('유료 원표 제외')||rows.some(n=>n.outcome==='payment-required')||notes.some(n=>n.outcome==='payment-required');
  const g=groups.get(link.url)??{sourceUrl:link.url,targets:[]};
  g.targets.push({id:r.id,definition:r.gap.required,reason:r.gap.reason,referenceAsOf:r.gap.reference.asOf,kind:r.gap.reference.kind,
   method:link.method,access:link.access??null,publicToday:!!publicToday,archiveToday:!!archiveToday,paid:!!paid});
  groups.set(link.url,g);
 }
 const tasks=[...groups.values()].map(g=>{
  const paid=g.targets.some(t=>t.paid),publicToday=g.targets.some(t=>t.publicToday),archiveToday=g.targets.some(t=>t.archiveToday);
  const action=paid?'skip-paid-detail':publicToday?'reuse-today-public-evidence-first':collectorLinks.has(g.sourceUrl)?'reuse-collector-output-first':archiveToday?'review-existing-before-new-check':'review-free-public-reference';
  return {...g,action};
 });
 return {format:'P15_PUBLIC_SOURCE_QUEUE_1',checkedOn:day,preparedAt:knownAt,tracked:47,explicitGapCount:register.explicitGapCount,
  targetsWithLinks:new Set(tasks.flatMap(t=>t.targets.map(x=>x.id))).size,uniqueSourceTasks:tasks.length,tasks,
  vix:register.items.find(x=>x.id==='vix').approvedReference,collectionExecuted:false,stored:false,formalOutcome:null};
}
