import {validDay} from '../market/phase15-model.mjs';
import {DGS2_ROWS} from '../market/phase15-index-public-history.mjs';
import {treasuryCompatible,treasurySource,treasuryEdition} from './treasury-editions.mjs';
import cryptoMood from './reviewed-crypto.mjs';
import {PUBLIC_GAP_REFS} from '../market/phase15-public-gap-followup.mjs';
import {SOFR_SOURCE} from '../market/phase15-nyfed-sofr-policy.mjs';
import {isBoardBalance,matchesWeeklyAverage,boardCompatible,boardEdition,pendingReason,publicationDay} from './observation-status.mjs';

export const operationBasis=Object.freeze({
 on_rrp:'국채 역레포 낙찰 합계 · 시험 거래 포함 · 잔액과 구분',
 srf:'공개 국채 담보 집계와 보관된 전체 담보 낙찰 합계의 범위가 다름 · 정규 SRF 사용액 미확인'
});

// Exact observation days only. Do not backfill a release date from a
// public match, or export the owner's values to any shared output.
export function rateEditions(item){
 const id=item?.id;
 const weekly=isBoardBalance(id),money=id==='m2';
 if((!weekly&&!money&&!['on_rrp','srf','sofr','us2y'].includes(id))||item.private!==true||item.modelEligible!==false||
    item.estimated!==false||!item.rows?.length)return null;
 const ref=PUBLIC_GAP_REFS[id];
 const source=money?'Federal Reserve Board H.6':weekly?'Federal Reserve Board':id==='us2y'?treasurySource:SOFR_SOURCE;
 // The H.6 register and dashboard reverse the order of currency and scale.
 if((money?item.unit!=='USD 십억'||ref.unit!=='십억 USD':item.unit!==ref.unit)||ref.kind!=='보고')return null;
 const publicDays=new Set(ref.points.map(p=>p.date));
 const byDay=new Map();
 for(const row of item.rows){
  if(!publicDays.has(row.date))continue;
  if(byDay.has(row.date))return null;
  byDay.set(row.date,row);
 }
 const result={source:ref.source,url:ref.url,kind:ref.kind,first:ref.points[0].date,last:ref.asOf,
  metric:money?'계절조정 M2':weekly?'수요일 잔액':'금리',averageDates:[],
  basis:operationBasis[id],overlap:0,matched:0,undated:0,missing:[],differences:[],held:[]};
 for(const p of ref.points){
  const row=byDay.get(p.date);
  if(!row){result.missing.push(p.date);continue;}
  if(row.source!==source||(id==='us2y'&&!treasuryCompatible(row))||(weekly&&!boardCompatible(id,row))||row.estimated||pendingReason(row)||(row.unit??item.unit)!==item.unit||
     (!result.basis&&(item.alternativeDefinition||!Number.isFinite(row.value)))){
   result.held.push(p.date);continue;
  }
  if(weekly||money){
   const edition=weekly?boardEdition(id,source,row.date):{url:ref.url,date:item.sourcePublishedOn};
   if(!edition?.date||publicationDay(row)!==edition.date||row.sourceUrl!==edition.url||
      (money&&edition.url!=='https://www.federalreserve.gov/releases/h6/'+edition.date.replaceAll('-','')+'/')){
    result.held.push(p.date);continue;
   }
   if(weekly&&matchesWeeklyAverage(id,row))result.averageDates.push(p.date);
  }
  result.overlap++;
  if(!publicationDay(row))result.undated++;
  if(result.basis)continue;
  if(row.value===p.value)result.matched++;
  else result.differences.push(p.date);
 }
 return result;
}

// Compare one public endpoint with the matching private observation. The
// FOMC announcement is not the observation date of the effective range.
export function endpointReview(item){
 if(!item?.private||item.modelEligible!==false||item.estimated!==false||!item.rows?.length)return null;
 const policy=item.id==='fed_target_range';
 if(!policy&&item.id!=='fear_greed')return null;
 const ref=policy?PUBLIC_GAP_REFS.fed_target_range:cryptoMood;
 const date=policy?ref.asOf:ref.priorCommittedThrough;
 const rows=item.rows.filter(r=>r.date===date);
 if(rows.length!==1)return null;
 const [r]=rows;
 if(r.estimated||pendingReason(r)||r.source!==(policy?'Federal Reserve Board':ref.source))return null;
 let matches;
 if(policy){
  const bounds=/^(\d+\.\d+)~(\d+\.\d+)%$/.exec(ref.display);
  if(!bounds||item.unit!=='%'||r.effectiveDate!==date||!Number.isFinite(r.value?.lower)||
     !Number.isFinite(r.value?.upper)||r.value.lower>r.value.upper)return null;
  matches=r.value.lower===Number(bounds[1])&&r.value.upper===Number(bounds[2]);
 }else{
  if(item.unit!=='포인트'||!Number.isInteger(r.value)||r.value<0||r.value>100)return null;
  matches=r.value===ref.priorProviderReported;
 }
 return ref.source+' · '+date+(policy?' 효력일 목표범위 상·하한':' UTC 관측일 · '+ref.asOf+' 보고판 전일값')+
  (matches?' 일치':' 불일치 · 대조 필요')+' · 최초 가용 시각과 별도';
}

// Compare only matching dates. This later H.15 release must never backfill
// an owner row, an earlier vintage or a model input. Return counts only.
export function treasuryCrosscheck(item){
 if(item?.id!=='us2y'||item.private!==true||item.modelEligible!==false||
    item.unit!=='%'||item.estimated!==false||item.alternativeDefinition||!item.rows?.length)return null;
 const first=DGS2_ROWS[0].date,last=DGS2_ROWS.at(-1).date;
 const byDate=new Map();
 for(const r of item.rows){
  if(!validDay(r?.date)||r.date<first||r.date>last)continue;
  byDate.set(r.date,byDate.has(r.date)?null:r);
 }
 const counts={first,last,matched:0,different:0,held:0,missing:0};
 for(const p of DGS2_ROWS){
  if(!byDate.has(p.date)){counts.missing++;continue;}
  const row=byDate.get(p.date);
  if(!treasuryEdition(row)||!Number.isFinite(row.value)||pendingReason(row)){counts.held++;continue;}
  if(row.value===p.value)counts.matched++;
  else counts.different++;
 }
 return counts;
}
