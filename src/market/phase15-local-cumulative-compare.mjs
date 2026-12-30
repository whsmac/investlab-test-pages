import {trackerCumulativeWorklist} from './phase15-tracker-cumulative-worklist.mjs';
import {compareLocalReportEditions} from './phase15-local-report-compare.mjs';
import {automaticHistory} from './phase15-automatic-history.mjs';
import {compareLocalHistory,LOCAL_HISTORY_SPECS} from './phase15-local-history-compare.mjs';
// Only prior verified limited evidence restored in the authenticated current tab.
// This is not an import path into InvestLab's displayed official series.
import {isVerifiedTrackerFact} from './phase15-tracker-facts.mjs';
import {limitedSourceLabel} from './phase15-limited-source.mjs';
import {TRACKER_FACT_SPECS} from './phase15-tracker-fact-policy.mjs';
import {curatedReport} from './phase15-curated-report-policy.mjs';
import {compareCumulativeReportFacts} from './phase15-report-timelines.mjs';
import {cumulativeCoverage} from './phase15-cumulative-coverage.mjs';
import {validDay} from './phase15-model.mjs';
export const CUMULATIVE_COMPARE_FORMAT='INVESTLAB_PHASE15_CUMULATIVE_COMPARISON_V1';
const curatedKinds=Object.freeze({dow:'reported-close',nasdaq:'reported-close',sox:'reported-close',cnn_fear_greed:'reported-index',btc_etf:'reported-flow',sp500_forward_pe:'reported-estimate',hbm_price:'reported-estimate',gpu_price:'reported-estimate'});
const trackerKinds=Object.freeze({'reported-close':'reported-close','user-reported':'user-reported',scenario:'scenario-estimate',forecast:'forecast-estimate','user-forecast':'user-forecast'});
export const CUMULATIVE_PRIORITY_IDS=Object.freeze([...Object.keys(curatedKinds),...Object.keys(TRACKER_FACT_SPECS)]);
// Stable field labels and provider series IDs are explicit. Do not alias unknown
// tracker definitions; differing definitions intentionally remain unmatched.
export function normalizedExistingLimitedFacts(items,supplemental=[]){
 const facts=[];
 for(const id of CUMULATIVE_PRIORITY_IDS){
  const item=items.get(id);if(!item?.private)continue;
  if(isVerifiedTrackerFact(item)){
   const spec=TRACKER_FACT_SPECS[id],kind=trackerKinds[spec?.kind];
   if(!kind||item.reportKind!==spec.kind||item.lastAsOf!==spec.asOf||item.sourcePublishedOn!==spec.publishedOn||item.reportTarget!==(spec.target||null)||item.binding?.source!==spec.source||item.binding?.sourceUrl!==spec.sourceUrl)continue;
   for(const field of spec.fields){
    // NQ comparison is an independent cross-check, not the tracker observation.
    if(field.key==='comparison')continue;
    const v=item.reportedFields?.find(r=>r.key===field.key);
    if(!v||v.label!==field.label||v.unit!==field.unit||!Number.isFinite(v.value))continue;
    facts.push({id,label:field.label,source:spec.source,unit:field.unit,kind,target:spec.target||null,asOf:spec.asOf,sourceDate:spec.publishedOn,dateKind:spec.publishedOn?'보도일':'발표일 미확인',url:spec.sourceUrl,values:[v.value]});
   }
  }else if(Object.hasOwn(curatedKinds,id)&&limitedSourceLabel(item)){
   for(const row of item.rows||[]){
    const report=curatedReport(id,row.date);
    if(!report||row.source!==report.provider||row.sourceUrl!==report.url||row.sourcePublishedOn!==report.published||item.unit!==report.unit||!Number.isFinite(row.value))continue;
    // The EPS release is a material basis for each independent P/E estimate.
    const label=report.series+(report.estimateReleaseOn?'@EPS:'+report.estimateReleaseOn:'');
    facts.push({id,label,source:report.provider,unit:report.unit,kind:curatedKinds[id],target:report.estimateReleaseOn?'NTM':null,asOf:report.observation,sourceDate:report.published,dateKind:report.published?'보도일':'발표일 미확인',url:report.url,values:[row.value]});
   }
  }
 }
 // Supplemental facts are already verified by the exact-key/owner/readback
 // projector in the current private archive result, never supplied by the file.
 return [...facts,...supplemental.map(f=>({...f,values:f.values.slice()}))];
}
// An identical evidence row repeated within or across daily files is not a new
// observation. Keep different values, links and report editions distinct.
const rowFields=['id','label','source','unit','kind','target','asOf','sourceDate','dateKind','url'];
function evidenceIdentity(row){
 if(!row||typeof row!=='object'||!rowFields.every(k=>Object.hasOwn(row,k)&&(row[k]===null||typeof row[k]==='string'))||
  !Array.isArray(row.values)||row.values.length>2||!row.values.every(v=>v===null||Number.isFinite(v)))return null;
 return JSON.stringify([...rowFields.map(k=>row[k]),row.values]);
}
export function createLocalCumulativeCompare({getExisting,onChange=()=>{},now=()=>new Date()}={}){
 let counter=0,state={status:'idle',message:'형님 트래커 누적 대조 파일 미선택',result:null};
 const publish=next=>{state=next;onChange();};
 const clear=({notify=true}={})=>{counter++;const changed=state.status!=='idle';state={status:'idle',message:'누적 대조 파일 및 결과 해제',result:null};if(changed&&notify)onChange();};
 async function open(file){return openMany([file]);}
 async function openMany(files){
  const request=++counter,{ready,epoch}=getExisting()||{};
  if(!ready){publish({status:'error',message:'먼저 본인 저장 지표를 열어 주세요.',result:null});return;}
  if(!Array.isArray(files)||!files.length||files.length>40||files.some(file=>!file||typeof file.text!=='function'||!Number.isSafeInteger(file.size)||file.size<1)||files.reduce((n,f)=>n+f.size,0)>20_000_000){publish({status:'error',message:'정규화된 누적 JSON 파일을 선택해 주세요 (최대 40개, 합계 20 MB 이하).',result:null});return;}
  publish({status:'loading',message:'장치 파일 읽기 및 동일 기준 대조 중…',result:null});
  try{
   const selected=[],seen=new Set();let totalRows=0,duplicateRows=0,totalChars=0;
   for(const file of files){
    const raw=await file.text();
    if(request!==counter)return;
    const current=getExisting();
    if(!current?.ready||current.epoch!==epoch){clear();return;}
    if(typeof raw!=='string'||(totalChars+=raw.length)>20_000_000)throw Error('파일 크기');
    const p=JSON.parse(raw);
    if(p?.format!==CUMULATIVE_COMPARE_FORMAT||!Array.isArray(p.rows)||!p.rows.length||(totalRows+=p.rows.length)>100_000)throw Error('형식');
    for(const row of p.rows){
     const identity=evidenceIdentity(row);
     if(identity!==null&&seen.has(identity)){duplicateRows++;continue;}
     if(identity!==null)seen.add(identity);
     selected.push(row);
    }
   }
   const current=getExisting(),knownAt=now().getTime(),day=new Date(knownAt+9*3600000).toISOString().slice(0,10);
   if(!current?.ready||current.epoch!==epoch){clear();return;}
   // Reject future dates before comparisons, don't convert them to today's day.
   const rows=selected.map(f=>f&&((validDay(f.asOf)&&f.asOf>day)||(validDay(f.sourceDate)&&f.sourceDate>day))?{...f,asOf:null,sourceDate:null}:f);
   const existing=normalizedExistingLimitedFacts(current.items,current.supplemental);
   const result=compareCumulativeReportFacts(rows,existing),coverage=cumulativeCoverage(rows,existing,CUMULATIVE_PRIORITY_IDS);
   const localHistory=compareLocalHistory(rows,current.localHistory?.()||[],
    current.phaseOne||current.releases?automaticHistory(current.phaseOne,current.releases||[],LOCAL_HISTORY_SPECS,day,knownAt):null);
   const localReports=compareLocalReportEditions(rows,current.localReports?.()||{});
   const worklist=trackerCumulativeWorklist(rows,{checkedOn:day,reportComparison:result,historyComparison:localHistory,localReportComparison:localReports});
   // Keep only result metadata; raw tracker records and private values are not retained.
   if(request!==counter)return;
   const final=getExisting();
   if(!final?.ready||final.epoch!==epoch){clear();return;}
   publish({status:'ready',message:'동일 정의·날짜·출처의 누적 대조 완료 (부분 근거, 정식 수용 아님)',result:{...result,coverage,localHistory,localReports,worklist,trackerTotal:rows.length,existingTotal:existing.length,selectedFiles:files.length,rawTrackerRows:totalRows,duplicateTrackerRows:duplicateRows}});
  }catch{
   if(request!==counter)return;
   const current=getExisting();
   if(!current?.ready||current.epoch!==epoch){clear();return;}
   publish({status:'error',message:'누적 JSON 파일 형식 또는 대조 실패. 저장/전송 없음.',result:null});
  }
 }
 return {open,openMany,clear,view:()=>state};
}
