import {dramSessionCheck} from '../src/phase25/chip-references.mjs';
import {dashboardReports} from '../src/phase25/dashboard-valuation.mjs';
import {policyMove} from '../src/phase25/public-history-reference.mjs';
import {releaseBoundary} from '../src/phase25/receipt-calendar.mjs';
// Align with the forecast's two dates, not necessarily the last two points
// in a later release. Never infer a prior observation from a published change.
export function changeReview(d,card,{dashboard,follow,gap,spot,sessions,chip,history},asOf){
 if(d.comparison.hold)return Array(10).fill('');
 const {id,observation,reference,changeAudit:a}=d;
 const fail=()=>{throw Error(id+' 1.5 변화 근거·단위 불일치')};
 const published=id==='fed_target_range'||id==='dram_price';
 const date=published?reference.date:a.period;
 const late=[date,reference?.published,d.connection?.release?.published].some(day=>day?.slice(0,10)>asOf);
 const timing=late?'기준일 이후 · 참고 전용':reference?.lateRelease?'기준일 장 마감 후 · 참고 전용':
  releaseBoundary(d.connection?.release,asOf)||'기준일 이내 관측';
 const output=status=>[status,a.old,a.before,date,a.after,a.valueUnit,a.amount,a.unit,a.priorUrl,timing];
 if(id==='fed_target_range'){
  const ref=dashboard.dashboardReference({id},'1Y');
  if(ref.asOf!==date||ref.url!==reference.url||a.unit!=='bp'||Number(ref.note.match(/([+-]\d+)bp/)?.[1])!==a.amount)fail();
  const pair=policyMove(ref,asOf,history?.PUBLIC_RATE_ROWS);
  if(!pair||pair.amount!==a.amount||reference.display!==ref.display)fail();
  return ['FOMC 공표 변동폭 및 상·하한 일치',pair.a.date,pair.before,date,pair.after,'%',a.amount,a.unit,
   pair.a.sourceUrl+' '+pair.a.upperUrl,timing];
 }
 if(id==='dram_price'){
  const session=sessions.find(s=>s.asOf===date);
  if(session){
   if(session.url!==reference.url||session.value!==parseFloat(reference.display)||
      session.change!==a.amount||a.unit!=='%')fail();
   const proof=dramSessionCheck(session);
   if(!proof)fail();
   return output('동일 규격·세션 공표 변동률 일치 · '+proof);
  }
  const rows=spot.groups.filter(g=>g.id===id&&g.asOf===date).flatMap(g=>g.rows)
   .filter(r=>r[0]==='DDR5 16Gb (2Gx8) 4800/5600');
  if(spot.url!==reference.url||rows.length!==1||rows[0][1]!==parseFloat(reference.display)||rows[0][2]!==a.amount||a.unit!=='%')fail();
  return output('동일 규격·세션 공표 변동률 일치');
 }
 const inflation=/^(ppi|pce)_/.test(id);
 const monthly=inflation||id==='m2'||id==='margin_debt';
 const percent=['dow','nasdaq','sox','gpu_price','margin_debt','nand_price'].includes(id);
 const bp=['sofr','hy_spread','us2y','us10y'].includes(id);
 const unit=bp?'bp':percent?'%':inflation?'%p':a.valueUnit;
 if(!a.old||a.old>=date||a.unit!==unit||![a.before,a.after,a.amount].every(Number.isFinite))fail();
 const delta=percent?100*(a.after-a.before)/a.before:(a.after-a.before)*(bp?100:1);
 const digits=inflation||id==='us10y'?1:percent||observation?2:3;
 if(Number(delta.toFixed(digits))!==a.amount)fail();
 if(id==='hy_spread'||id==='sp500_forward_pe'){
  if(card.date!==date||card.value!==a.after||card.unit!==a.valueUnit)fail();
  return output('이후 값 일치 · 이전 값은 2.5 보관 근거로 검산');
 }
 let points=card.points,valueUnit=card.unit;
 if(id==='vix'||id==='fear_greed'){
  const s=follow.SENTIMENT_PUBLIC[id];
  points=[{date:s.priorDate,value:s.prior},s];
 }else if(id==='nasdaq100_forward_pe'){
  points=dashboardReports('NDX',asOf,follow).slice(-2);
  if(points.length!==2||points[0].date!==a.old||points[1].date!==date)fail();
 }else if(id==='algo_buying'){
  points=follow.ctaComparablePoints().map(p=>({...p,value:p.weekly}));
 }else if(id==='pension_buying'){
  points=[follow.PENSION_MID_REVISION,follow.PENSION_REVISION_REFERENCE];
 }else if(id==='institutional_buying'){
  points=gap.ICI_DOMESTIC.points;
 }else if(id==='gpu_price'||id==='nand_price'){
  if(id==='gpu_price'&&chip.unit!=='USD/카드')fail();
  if(id==='nand_price'&&(chip.unit!=='USD/wafer 게시 단가'||chip.reportedChange!==a.amount))fail();
  points=chip.points;
  valueUnit=id==='gpu_price'?'USD/card':'USD/wafer';
 }else if(!points){
  const ref=dashboard.dashboardReference({id},'1Y');
  points=ref.points;
  valueUnit=ref.unit;
 }
 if(a.valueUnit!==valueUnit||!points)fail();
 for(const [day,value] of [[a.old,a.before],[date,a.after]]){
  const found=points.filter(p=>(monthly?p.date.slice(0,7):p.date)===day);
  if(found.length!==1||!Number.isFinite(found[0].value))fail();
  if(card.hosted&&day===a.old&&found[0].sourceUrl!==a.priorUrl)fail();
  const raw=found[0].value;
  if(day===a.old&&['nasdaq100_forward_pe','algo_buying','nand_price'].includes(id)&&found[0].url!==a.priorUrl)fail();
  if((inflation?Number(raw.toFixed(1)):raw)!==value)fail();
 }
 return output('두 관측값·변화량 일치');
}
