// A daily preparation record from past actual ledger + separate metadata.
// It is not appended to DAILY_REVIEW_LOG and never creates a receipt.
import {dailyReviewHistory,dailyReviewWorklist} from './phase15-daily-review.mjs';
import {parsePublicResearchHistory,mergePublicResearchHistory,publicResearchHistoryDayStatus} from './phase15-public-research-history.mjs';
import {parsePublicResearchNotes} from './phase15-public-research-notes.mjs';
const utc=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const kst=x=>new Date(Date.parse(x)+9*3600000).toISOString().slice(0,10);
const last=(r,entry)=>entry?{checkedOn:r.checkedOn,completedAt:r.completedAt,outcome:entry.outcome,observedOn:entry.observedOn,sourceUrl:entry.sourceUrl}:null;
export function prepareDailyPrecheck({preparedAt,publicResearch=null,publicHistory=null}={}){
 if(publicHistory!==null){
  if(!utc(preparedAt))throw Error('invalid-cumulative-precheck');
  const note=publicResearch===null?null:parsePublicResearchNotes(publicResearch,Date.parse(preparedAt));
  if(note&&note.checkedOn!==kst(preparedAt))throw Error('invalid-precheck-day');
  const cumulative=note?mergePublicResearchHistory([publicHistory,note],{knownAt:preparedAt}):parsePublicResearchHistory(publicHistory,Date.parse(preparedAt));
  const base=prepareDailyPrecheck({preparedAt});
  const summary=id=>publicResearchHistoryDayStatus(cumulative,id,base.checkedOn);
  return {...base,format:'P15_DAILY_PRECHECK_2',publicHistory:cumulative,items:base.items.map(r=>({...r,
   publicHistoryStatus:summary(r.id),preparation:r.mode==='offline'?'offline-only':r.preparation})),sectionHistoryStatus:summary('inventory')};
 }
 if(!utc(preparedAt))throw Error('invalid-precheck');
 const checkedOn=kst(preparedAt),p=publicResearch===null?null:parsePublicResearchNotes(publicResearch,Date.parse(preparedAt));
 if(p&&p.checkedOn!==checkedOn)throw Error('invalid-precheck-day');
 const history=dailyReviewHistory({knownAt:preparedAt});
 const today=history.find(r=>r.checkedOn===checkedOn),previous=history.find(r=>r.checkedOn<checkedOn);
 const work=dailyReviewWorklist(),known=new Set(work.map(w=>w.id)),notesById=new Map();
 for(const n of p?.items??[]){const a=notesById.get(n.id)??[];a.push(n);notesById.set(n.id,a);}
 const items=work.map(w=>{
  const current=last(today,today?.items.get(w.id)),prior=last(previous,previous?.items.get(w.id)),notes=notesById.get(w.id)??[];
  return {id:w.id,label:w.label,mode:w.mode,route:w.route,todayRecorded:current,previousRecorded:prior,
   publicNotes:notes,preparation:w.mode==='reuse'?'reuse-existing-first':notes.length?'review-separate-references':w.mode==='recurring'?'check-existing-recurring-route':'check-public-route'};
 });
 return {format:'P15_DAILY_PRECHECK_1',checkedOn,preparedAt,stored:false,formalOutcome:null,executionPerformedByPrecheck:false,
  latestActualRun:history[0]?.completedAt??null,actualRunToday:today?.completedAt??null,items,sectionPublicNotes:(p?.items??[]).filter(n=>!known.has(n.id))};
}

// The selected file is merely a snapshot. Rebuild every prior/current ledger
// claim from the repository's historical ledger at the snapshot time.
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export function parseDailyPrecheck(raw,now=Date.now()){
 const check=x=>{if(!x)throw Error('invalid-precheck-preview');};
 if(raw?.format==='P15_DAILY_PRECHECK_2'){
  check(utc(raw.preparedAt)&&Date.parse(raw.preparedAt)<=now);
  const rebuilt=prepareDailyPrecheck({preparedAt:raw.preparedAt,publicHistory:raw.publicHistory});
  check(JSON.stringify(canonical(raw))===JSON.stringify(canonical(rebuilt)));
  return rebuilt;
 }
 check(raw?.format==='P15_DAILY_PRECHECK_1'&&utc(raw.preparedAt)&&Date.parse(raw.preparedAt)<=now&&Array.isArray(raw.items)&&raw.items.length===47&&Array.isArray(raw.sectionPublicNotes));
 check(raw.items.every(r=>Array.isArray(r?.publicNotes)));
 const notes=[...raw.items.flatMap(r=>r.publicNotes),...raw.sectionPublicNotes];
 check(notes.length<=100);
 const publicResearch={format:'P15_PUBLIC_REVIEW_NOTES_1',completedAt:raw.preparedAt,checkedOn:raw.checkedOn,stored:false,formalOutcome:null,items:notes};
 const rebuilt=prepareDailyPrecheck({preparedAt:raw.preparedAt,publicResearch});
 check(JSON.stringify(canonical(raw))===JSON.stringify(canonical(rebuilt)));
 return rebuilt;
}
