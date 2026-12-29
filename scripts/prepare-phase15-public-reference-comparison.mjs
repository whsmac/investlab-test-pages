// Read-only reference comparison for a validated cumulative metadata file.
// This contains no inferred values, actual collection results or account writes.
import {pathToFileURL} from 'node:url';
import {readCollectorJson} from './phase15-local-input.mjs';
import {parsePublicResearchHistory,comparePublicResearchDays} from '../src/market/phase15-public-research-history.mjs';
import {publicResearchReportDate} from '../src/market/phase15-public-research-notes.mjs';
import {isoDay} from '../src/market/phase15-account-daily.mjs';
const kst=x=>new Date(Date.parse(x)+9*3600000).toISOString().slice(0,10);
export function preparePublicReferenceComparison(raw,{day=null,now=Date.now()}={}){
 const h=parsePublicResearchHistory(raw,now);
 day=day??kst(h.knownAt);
 if(!isoDay(day)||day>kst(new Date(now).toISOString()))throw Error('invalid-comparison-day');
 const comparison=comparePublicResearchDays(h,day);
 const references=h.references.filter(r=>r.archiveDays.includes(day)||r.publicDays.includes(day)).map(r=>{
  const d=publicResearchReportDate(r),reportPublishedOn=d&&d<=day.slice(0,d.length)?d:null;
  return {id:r.id,sourceUrl:r.sourceUrl,asOf:r.asOf,reportPublishedOn,kind:r.kind,outcome:r.outcome,reason:r.reason,
   archiveReviewOnDay:r.archiveDays.includes(day),publicCheckOnDay:r.publicDays.includes(day)};
 });
 return {format:'P15_PUBLIC_REFERENCE_COMPARISON_1',comparison,references,publishedDateKnown:references.filter(r=>r.reportPublishedOn!==null).length,
  observationDateKnown:references.filter(r=>r.asOf!==null).length,stored:false,formalOutcome:null,collectionExecuted:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [file,day,...extra]=process.argv.slice(2);
  if(!file||extra.length)throw Error('invalid-arguments');
  console.log(JSON.stringify(preparePublicReferenceComparison(await readCollectorJson(file),{day}),null,2));
 }catch{console.error('공개 참고자료 대조 입력 오류');process.exitCode=1;}
}
