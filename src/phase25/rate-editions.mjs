import {PUBLIC_GAP_REFS} from '../market/phase15-public-gap-followup.mjs';
import {SOFR_SOURCE} from '../market/phase15-nyfed-sofr-policy.mjs';
import {pendingReason,publicationDay} from './observation-status.mjs';

export const operationBasis=Object.freeze({
 on_rrp:'국채 역레포 낙찰 합계 · 시험 거래 포함 · 잔액과 구분',
 srf:'공개 국채 담보 집계와 보관된 전체 담보 낙찰 합계의 범위가 다름 · 정규 SRF 사용액 미확인'
});

// Exact observation days only. Do not backfill a release date from a
// public match, or export the owner's values to any shared output.
export function rateEditions(item){
 const id=item?.id;
 if(!['on_rrp','srf','sofr','us2y'].includes(id)||item.private!==true||item.modelEligible!==false||
    item.estimated!==false||!item.rows?.length)return null;
 const ref=PUBLIC_GAP_REFS[id],source=id==='us2y'?'U.S. Department of the Treasury':SOFR_SOURCE;
 if(item.unit!==ref.unit||ref.kind!=='보고')return null;
 const publicDays=new Set(ref.points.map(p=>p.date));
 const byDay=new Map();
 for(const row of item.rows){
  if(!publicDays.has(row.date))continue;
  if(byDay.has(row.date))return null;
  byDay.set(row.date,row);
 }
 const result={source:ref.source,url:ref.url,kind:ref.kind,first:ref.points[0].date,last:ref.asOf,
  basis:operationBasis[id],overlap:0,matched:0,undated:0,missing:[],differences:[],held:[]};
 for(const p of ref.points){
  const row=byDay.get(p.date);
  if(!row){result.missing.push(p.date);continue;}
  if(row.source!==source||row.estimated||pendingReason(row)||(row.unit??item.unit)!==ref.unit||
     (!result.basis&&(item.alternativeDefinition||!Number.isFinite(row.value)))){
   result.held.push(p.date);continue;
  }
  result.overlap++;
  if(!publicationDay(row))result.undated++;
  if(result.basis)continue;
  if(row.value===p.value)result.matched++;
  else result.differences.push(p.date);
 }
 return result;
}
