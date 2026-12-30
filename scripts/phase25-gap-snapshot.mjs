// Convert a previously reviewed 1.5 disposition file. No network or private inputs.
import {readFileSync} from 'node:fs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

const report=JSON.parse(readFileSync(process.argv[2],'utf8'));
const rows=[...report.items,...report.sections],byId=new Map(rows.map(r=>[r.id,r]));
const requireValid=ok=>{if(!ok)throw Error('1.5 제약 기록 확인 필요');};
requireValid(report.format==='P15_GAP_DISPOSITION_1'&&report.tracked===47&&report.items.length===47&&
 rows.length===48&&byId.size===48&&byId.has('inventory')&&trackerDefinitions.every(d=>byId.has(d.id))&&
 validDay(report.checkedOn)&&Number.isFinite(Date.parse(report.preparedAt))&&report.purchaseAuthorized===false);
const items=rows.filter(r=>r.exactGapRecorded||r.sourceConstraints.length||r.confirmedIndicatorUnavailable)
 .map(r=>{
  requireValid(typeof r.confirmedIndicatorUnavailable==='boolean');
  const constraints=r.sourceConstraints.map(c=>{
   const e=c.evidence.at(-1);
   const failedForecast=e.kind==='전망 추정'&&c.condition==='access-failed'&&e.asOf===null&&e.reason==='source-error';
   requireValid(c.scope==='source-only'&&c.purchase===false&&new URL(c.sourceUrl).protocol==='https:'&&
    validDay(e.checkedOn)&&e.checkedOn<=report.checkedOn&&(e.kind==='보고'||failedForecast));
   return {condition:c.condition,url:c.sourceUrl,checkedOn:e.checkedOn,kind:e.kind};
  });
  requireValid([r.required,r.reason].every(v=>typeof v==='string'&&v.trim()));
  return {id:r.id,required:r.required,reason:r.reason,classification:r.classification,unavailable:r.confirmedIndicatorUnavailable,constraints};
 });
requireValid(report.items.filter(r=>r.confirmedIndicatorUnavailable).length===report.confirmedUnavailableCount);
const snapshot={checkedOn:report.checkedOn,preparedAt:report.preparedAt,items};
console.log('// Generated from '+process.argv[2].split('/').at(-1)+' via scripts/phase25-gap-snapshot.mjs');
console.log('export default '+JSON.stringify(snapshot,null,1)+';');
