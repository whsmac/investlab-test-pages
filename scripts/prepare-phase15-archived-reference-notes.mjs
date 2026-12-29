// Reuse explicit, fixed Phase 1.5 private reference files already supplied.
// Verify the original receipt and parse; output source metadata only, not values.
import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {SOX_PE_REPORT_RECEIPT,parseSoxPublicPeReference} from '../src/market/phase15-sox-public-pe-reference.mjs';
import {CTA_PRIOR_RECEIPT,parseCtaPriorReport} from '../src/market/phase15-cta-prior-editions-local-report.mjs';
import {CTA_MONTHLY_PRIOR_RECEIPT,parseCtaMonthlyPriorReport} from '../src/market/phase15-cta-monthly-local-report.mjs';
import {HBM_SKU_RECEIPT,HBM_SKU_PAGE,parseHbmSkuAudit} from '../src/market/phase15-hbm-sku-local-report.mjs';
import {SSD_POSTQUARTER_RECEIPT,parseSsdPostquarterReport} from '../src/market/phase15-ssd-postquarter-local-report.mjs';
import {trackerSourceGap} from '../src/market/phase15-tracker-source-gap-register.mjs';
import {preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
import {parsePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
import {isoDay} from '../src/market/phase15-account-daily.mjs';
import {readCollectorJson} from './phase15-local-input.mjs';
const key=r=>JSON.stringify([r.id,r.sourceUrl,r.asOf,r.kind,r.outcome,r.reason]);
async function verified(dir,name,receipt,parse){
 const handle=await open(join(dir,name),constants.O_RDONLY|constants.O_NONBLOCK|(constants.O_NOFOLLOW??0));
 try{
  const s=await handle.stat();
  if(!s.isFile()||s.size!==receipt.bytes)throw Error('archive-size-mismatch');
  const b=Buffer.alloc(s.size+1);let n=0;
  while(n<b.length){const {bytesRead}=await handle.read(b,n,b.length-n,n);if(!bytesRead)break;n+=bytesRead;}
  if(n!==s.size||createHash('sha256').update(b.subarray(0,n)).digest('hex')!==receipt.sha)throw Error('archive-digest-mismatch');
  return parse(new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(0,n)));
 }finally{await handle.close();}
}
export async function prepareArchivedReferenceNotes({dir,completedAt,publicHistory=null}={}){
 const rows=[],files=[];
 const push=(id,sourceUrl,asOf,kind,outcome,reason)=>rows.push({id,sourceUrl,checkedAt:completedAt,asOf,kind,outcome,reason,origin:'archive-review'});
 const load=async(name,receipt,parse,project)=>{
  try{const data=await verified(dir,name,receipt,parse);project(data);files.push({name,status:'verified-existing'});}
  catch{files.push({name,status:'missing-or-invalid'});}
 };
 for(const id of ['margin_debt','dram_price','nand_price']){
  const {reference}=trackerSourceGap(id);
  push(id,reference.links[0].url,reference.asOf,reference.kind,'existing-reference','prior-edition');
 }
 await load('SOX_forward_PE_public_reports_20261229.json',SOX_PE_REPORT_RECEIPT,parseSoxPublicPeReference,data=>{
  for(const r of data)if(r.kind==='point')push('sox_forward_pe',r.url,isoDay(r.period)||/^20\d\d-(0[1-9]|1[0-2])$/.test(r.period)?r.period:null,'보고/추정','public-reference','candidate-reference');
 });
 const cta=data=>{for(const r of data)push('algo_buying',r.url,r.modelAsOfDate??null,'전망 추정','different-definition','wrong-period');};
 await load('Goldman_CTA_US_weekly_prior_reports_20261229.json',CTA_PRIOR_RECEIPT,parseCtaPriorReport,cta);
 await load('Goldman_CTA_US_monthly_prior_reports_20261229.json',CTA_MONTHLY_PRIOR_RECEIPT,parseCtaMonthlyPriorReport,cta);
 await load('HBM3E_SEMIX_SKU_display_audit_20261229.json',HBM_SKU_RECEIPT,parseHbmSkuAudit,data=>{
  push('hbm_price',HBM_SKU_PAGE,null,'보고','different-definition','wrong-unit');
  for(const r of data.dailyStatus)push('hbm_price',r.url,null,'보고','no-public-value','missing-time');
 });
 await load('TrendForce_enterprise_SSD_postquarter_20261229.json',SSD_POSTQUARTER_RECEIPT,parseSsdPostquarterReport,data=>{
  for(const r of data)push('inventory',r.url,null,'보고','different-definition','wrong-metric');
 });
 const day=new Date(Date.parse(completedAt)+9*3600000).toISOString().slice(0,10);
 const h=publicHistory===null?null:parsePublicResearchHistory(publicHistory,Date.parse(completedAt));
 const existing=new Set(h?.references.filter(r=>r.archiveDays.includes(day)).map(key)??[]);
 const distinct=[...new Map(rows.map(r=>[key(r),r])).values()];
 const items=distinct.filter(r=>!existing.has(key(r)));
 return {notes:preparePublicResearchNotes({completedAt,items}),files,duplicateReferences:rows.length-distinct.length,sameDayAlreadyRecorded:distinct.length-items.length,collectionExecuted:false,stored:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [dir,historyPath]=process.argv.slice(2);if(!dir)throw Error('missing archive directory');
  const result=await prepareArchivedReferenceNotes({dir,completedAt:new Date().toISOString(),publicHistory:historyPath?await readCollectorJson(historyPath):null});
  console.log(JSON.stringify(result,null,2));
 }catch{console.error('기존 보관 자료 점검 오류');process.exitCode=1;}
}
