// D6 27-18: descriptive comparison of supplied statements, not market consensus.
import {readInstitutionPacket,inspectInstitutionStatements} from './phase2-institution-outlook.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const median=a=>{const n=a.length,i=Math.floor(n/2);return n%2?a[i]:a[i-1]/2+a[i]/2;};
export function summarizeInstitutionGroups(records,options){
 const rows=readInstitutionPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records},{consent:true});
 const r=inspectInstitutionStatements(rows,options),buckets=new Map();
 const since=options.since==null?null:instant(options.since);if(options.since!=null&&(since===null||since>instant(options.asOf)))throw Error('발표자료 조회기간 오류');
 for(const x of r.latest){
  const v=x.record;if(v.unit==='qualitative')continue;
  const key=JSON.stringify([v.ticker,v.target,v.precision,v.scenario,v.unit,v.unit==='return_pct'?v.baseDate:null,v.unit==='return_pct'?v.baseValue:null]);
  if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(x);
 }
 return [...buckets].map(([key,list])=>{
  const [ticker,target,precision,scenario,unit,baseDate,baseValue]=JSON.parse(key),groups=new Map();
  for(const x of list){const g=x.record.groupId;if(!groups.has(g))groups.set(g,[]);groups.get(g).push(x);}
  const excluded=[],selected=[];
  for(const [g,a] of groups){
   if(a.length!==1||a[0].comparisonStatus==='same-time-review'||unit==='return_pct'&&baseDate===null){excluded.push(g);continue;}
   if(since!==null&&Date.parse(a[0].record.publishedAt)<since){excluded.push(g);continue;}
   selected.push(a[0]);
  }
  const values=selected.map(x=>x.record.value).sort((a,b)=>a-b),changes=selected.map(x=>x.change).filter(Number.isFinite);
  return {ticker,target,precision,scenario,unit,baseDate,baseValue,receivedGroups:groups.size,comparableGroups:values.length,excludedGroups:excluded,median:values.length>=2?median(values):null,min:values.length>=2?values[0]:null,max:values.length>=2?values.at(-1):null,revisionCount:changes.length,up:changes.filter(v=>v>0).length,down:changes.filter(v=>v<0).length,unchanged:changes.filter(v=>v===0).length,verifiedGroups:0,sourceVerified:false,modelEligible:false};
 }).sort((a,b)=>a.target.localeCompare(b.target)||a.scenario.localeCompare(b.scenario));
}
