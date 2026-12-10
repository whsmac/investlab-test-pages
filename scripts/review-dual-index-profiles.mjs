// Local descriptive, retrospective comparison. Do not pool index outcomes or select a winning model.
import {isDeepStrictEqual} from 'node:util';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {reviewCalendarBound} from './review-calendar-bound-profiles.mjs';
import {MAX_BYTES} from './audit-index-history.mjs';
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const ratio=(a,b)=>b?a/b:null;
const profiles=['price','legacy','requested'];
const require=(ok,msg)=>{if(!ok)throw Error(msg);};
function metrics(points){
 const eventCount=points.filter(p=>p.event===1).length;
 const flatPathMAE=mean(points.map(p=>p.flatPathMAE));
 return {n:points.length,eventCount,nonEventCount:points.length-eventCount,flatPathMAE,profiles:profiles.map(id=>{
  const a=points.map(p=>({...p.scores.find(s=>s.id===id),event:p.event,flat:p.flatPathMAE}));
  const tp=a.filter(s=>s.alert&&s.event).length,fp=a.filter(s=>s.alert&&!s.event).length;
  const pathMAE=mean(a.map(s=>s.pathMAE));
  return {id,n:a.length,pathMAE,terminalMAE:mean(a.map(s=>s.terminalMAE)),directionAccuracy:mean(a.map(s=>s.directionHit)),pointwiseCoverage:mean(a.map(s=>s.pointCoverage)),brier:mean(a.map(s=>s.brier)),pathImprovementVsFlat:flatPathMAE===null?null:flatPathMAE-pathMAE,relativePathImprovementVsFlat:flatPathMAE>0?1-pathMAE/flatPathMAE:null,tp,fp,fn:eventCount-tp,tn:a.length-eventCount-fp,recall:ratio(tp,eventCount),precision:ratio(tp,tp+fp),falsePositiveRate:ratio(fp,a.length-eventCount)};
 })};
}
export function reviewDualIndex(calendar,inputs,plans,{localResearchConfirmed=false}={}){
 require(plans&&Object.keys(plans).sort().join('|')==='NDX|SPX'&&plans.NDX?.plan?.ticker==='NDX'&&plans.SPX?.plan?.ticker==='SPX','two named index plans required');
 const a=plans.NDX,b=plans.SPX;
 const withoutTicker=x=>Object.fromEntries(Object.entries(x).filter(([k])=>k!=='ticker'));
 require(isDeepStrictEqual(withoutTicker(a.plan),withoutTicker(b.plan))&&a.calendarHash===b.calendarHash&&a.startDate===b.startDate&&a.endDate===b.endDate&&isDeepStrictEqual(a.slots,b.slots),'identical fixed comparison scope required');
 const n=reviewCalendarBound(calendar,inputs,a,{localResearchConfirmed}),s=reviewCalendarBound(calendar,inputs,b,{localResearchConfirmed});
 const ni=new Map(n.review.points.map(p=>[p.date,p])),si=new Map(s.review.points.map(p=>[p.date,p]));
 const dates=a.plan.anchors.map((date,i)=>{
  const np=ni.get(date),sp=si.get(date);
  if(np&&sp)require(np.outcomeEnd===sp.outcomeEnd,'common outcome date mismatch');
  return {date,ndx:n.review.audit[i].status,spx:s.review.audit[i].status,common:!!np&&!!sp};
 });
 const common=dates.filter(d=>d.common).map(d=>d.date);
 const perIndex={NDX:{available:n.review.paired,common:metrics(common.map(d=>ni.get(d))),availableMetrics:n.review.metrics},SPX:{available:s.review.paired,common:metrics(common.map(d=>si.get(d))),availableMetrics:s.review.metrics}};
 // Cross-index outcome coincidence is descriptive; it is NOT another independent sample.
 const joint={bothEvent:0,ndxOnly:0,spxOnly:0,neither:0};
 for(const d of common){const x=ni.get(d).event,y=si.get(d).event;joint[x&&y?'bothEvent':x?'ndxOnly':y?'spxOnly':'neither']++;}
 return {format:'INVESTLAB_DUAL_INDEX_PROFILE_REVIEW_V1',calendarHash:a.calendarHash,planHashes:{NDX:a.planHash,SPX:b.planHash},sourceHashes:n.sourceHashes,scope:withoutTicker(a.plan),startDate:a.startDate,endDate:a.endDate,planned:dates.length,commonCount:common.length,commonCoverage:ratio(common.length,dates.length),ndxOnlyCount:dates.filter(d=>d.ndx==='PAIRED'&&!d.common).length,spxOnlyCount:dates.filter(d=>d.spx==='PAIRED'&&!d.common).length,neitherCount:dates.filter(d=>d.ndx!=='PAIRED'&&d.spx!=='PAIRED').length,dates,perIndex,joint,retrospective:true,calendarVerified:false,rightsVerified:false,preregistrationVerified:false,firstAvailableVerified:false,independentSamplesVerified:false,backtestEligible:false,modelPromotionAllowed:false,publicReleaseAllowed:false,actualAlertsEnabled:false,requests:0,databaseWrites:0};
}
async function read(p){require((await stat(p)).size<=MAX_BYTES,'local file size');return readFile(p,'utf8');}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [c,m,n,s,a,b,o,confirm]=process.argv.slice(2);
 require(c&&m&&n&&s&&a&&b&&o&&confirm==='--confirm-local-research','usage: review-dual-index-profiles.mjs calendar.json metadata.json ndx.csv spx.csv ndx-plan.json spx-plan.json result.json --confirm-local-research');
 const calendar=JSON.parse(await read(c)),metadata=JSON.parse(await read(m));
 require(Object.keys(metadata).sort().join('|')==='NDX|SPX','metadata scope');
 const report=reviewDualIndex(calendar,{NDX:{metadata:metadata.NDX,csv:await read(n)},SPX:{metadata:metadata.SPX,csv:await read(s)}},{NDX:JSON.parse(await read(a)),SPX:JSON.parse(await read(b))},{localResearchConfirmed:true});
 await writeFile(o,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
}
