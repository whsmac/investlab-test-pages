import {dashboardReports} from '../src/phase25/dashboard-valuation.mjs';
import {btcDaily} from '../src/phase25/btc-daily.mjs';
// Read only published observations. Never reconstruct a price from a quoted rate.
import {heldContext} from './phase25-held-evidence.mjs';
import {stackReports} from '../src/phase25/chip-references.mjs';
import {publicSnapshot,fsrPrior,hyPrior,hyPriorPct} from '../src/phase25/tracker-references.mjs';
import {ICI_DOMESTIC} from '../src/market/phase15-public-gap-followup.mjs';
import {RETAIL_REPORT,ctaComparablePoints,PENSION_MID_REVISION} from '../src/market/phase15-use-followup.mjs';
import {adjacentPeriods,isBoardBalance} from '../src/phase25/observation-status.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

function priorPoint(id,r,asOf){
 if(id==='sp500_forward_pe')return fsrPrior;
 if(id==='hy_spread'){
  return {date:hyPrior?.asOf,value:hyPriorPct,url:hyPrior?.url};
 }
 if(id==='nasdaq100_forward_pe')return dashboardReports('NDX',asOf).at(-2);
 if(id==='pension_buying')return PENSION_MID_REVISION;
 if(id==='institutional_buying')return ICI_DOMESTIC.points.at(-2);
 if(id==='algo_buying'){
  const prior=ctaComparablePoints().filter(p=>p.date<r.published).at(-1);
  return {...prior,value:prior?.weekly};
 }
 if(r.priorDate)return {date:r.priorDate,value:r.prior};
 return r.points?.at(-2);
}

// A separate, comparable pair can explain a hold, never fill the primary series.
function heldEvidence({id,reference:ref,connection},asOf){
 if(!ref||!validDay(asOf))return;
 const fail=()=>{throw Error(id+' 별도 비교 근거 불일치')};
 if(id==='retail_buying'){
  const {points,published,url}=RETAIL_REPORT;
  if(!validDay(published)||published>asOf)return;
  const [a,b]=points;
  if(points.length!==2||!points.every(p=>validDay(p.date)&&Number.isFinite(p.value))||!a.date.endsWith('-11-30')||!b.date.endsWith('-11-30')||
     Number(b.date.slice(0,4))-Number(a.date.slice(0,4))!==1||b.date>published||a.value<=0)fail();
  const amount=Math.round(100*(b.value-a.value)/a.value);
  if(!ref.comparisons.some(p=>p.url===url&&p.detail.includes('전년 동기 대비 약 '+amount+'%')))fail();
  const point=p=>({...p,url,published,unit:'십억 USD'});
  return {basis:'HKWDB · Vanda 1~11월 누적 추정 · 근삿값 · 원차트 미대조',a:point(a),b:point(b),amount,unit:'%'};
 }
 if(id==='btc'){
  const daily=btcDaily(asOf);
  if(!daily)return;
  const [a,b]=daily.points.map(({date,value,sourceUrl:url})=>({date,value,url,unit:daily.unit}));
  for(const point of [a,b]){
   if(!ref.comparisons.some(c=>c.url===point.url&&c.source===daily.source&&
      c.detail.startsWith(point.date+' 일말 종가 '+point.value.toFixed(2)+' '+point.unit+' 보고')))fail();
  }
  const amount=Number((100*(b.value-a.value)/a.value).toFixed(2));
  if(!ref.note.includes('일말 대비 '+amount.toFixed(2)+'%'))fail();
  return {basis:'StatMuse 일말 보고 · 장중가 제외',a,b,amount,unit:'%'};
 }
 if(id==='hbm_price'){
  const [a,b]=stackReports(asOf);
  if(!b||!ref.comparisons.some(p=>p.url===b.url&&p.detail.includes('직전 보도 추정치 대비')))return;
  const amount=b.value-a.value;
  if(!ref.comparisons.some(p=>p.url===b.url&&p.detail.includes((amount>0?'+':'')+amount+' USD/스택')))fail();
  return {basis:'VLSI Korea Market · HBM3E 36GB 12-Hi 장기 계약가 보도 추정 · 실거래 제외',
   a:{...a,published:a.date},b:{...b,published:b.date},amount,unit:'USD/스택'};
 }
 if((id==='cpi_core'||id==='cpi_headline')&&!ref.lateRelease&&ref.date<=asOf.slice(0,7)){
  const r=publicSnapshot(id,asOf);
  const prior=(Number(ref.date.slice(0,4))-1)+ref.date.slice(4);
  const point=month=>{
   const rows=r.points.filter(p=>p.date.slice(0,7)===month);
   if(rows.length!==1||!Number.isFinite(rows[0].value))fail();
   return {date:month,value:rows[0].value,url:rows[0].sourceUrl??r.url};
  };
  if(!ref.note.includes('1년 전 같은 달 상승률'))return;
  const a=point(prior),b={...point(ref.date),published:connection.release?.published};
  const amount=Number((b.value-a.value).toFixed(1));
  if(!ref.note.includes(prior+' '+a.value.toFixed(1)+'% 대비 '+(amount>0?'+':'')+amount.toFixed(1)+'%p'))fail();
  return {basis:'BLS 보고 · 전년 동월비 상승률의 1년 전 같은 달 대비 차이',a,b,amount,unit:'%p'};
 }
}

export function checkChange(d,asOf){
 const {id,comparison,observation:o,reference:ref}=d;
 const fail=()=>{throw Error(id+' 비교 기준·변화량 불일치')};
 if(comparison.hold){
  if(comparison.change||(!o&&ref&&(ref.comparisonHold&&ref.comparisonHold!==comparison.hold||
     ref.changeLabel&&ref.changeLabel!==comparison.hold)))fail();
  const supplement=o?undefined:heldEvidence(d,asOf);
  return {basis:'비교 보류',supplement,context:o||supplement?undefined:heldContext(d,asOf)};
 }
 const r=o?null:publicSnapshot(id,asOf);
 if(!o&&(!r||r.url!==ref?.url||ref.date!==r.asOf&&ref.date!==r.asOf?.slice(0,7)))fail();
 if(!comparison.change)fail();
 const check=(amount,unit)=>{
  const match=comparison.change?.match(/([+-]?\d+(?:\.\d+)?)\s*([^\d]*)$/);
  if(!Number.isFinite(amount)||!match||Number(match[1])!==amount||match[2]!==unit)fail();
 };
 if(id==='nand_price'&&r.wafer&&r.report.published<=asOf){
  const {prior}=r.wafer;
  const amount=Number(((r.value-prior.value)/prior.value*100).toFixed(2));
  if(amount!==r.change||Number.parseFloat(ref.display)!==r.value||ref.report?.url!==r.report.url)fail();
  check(amount,'%');
  return {basis:'동일 규격 주간 호가 변동률',old:prior.date,period:r.asOf.slice(0,10),
   before:prior.value,after:r.value,valueUnit:'USD/wafer',priorUrl:prior.url,amount,unit:'%'};
 }
 if(id==='dram_price'||id==='nand_price'||id==='fed_target_range'){
  const policy=id==='fed_target_range';
  const amount=policy?Number(r.note.match(/([+-]\d+)bp/)?.[1]):r.change;
  const unit=policy?'bp':'%';
  check(amount,unit);
  return {basis:policy?'결정문 변동폭':'게시 호가 변동률',amount,unit};
 }
 const prev=o?{date:o.previousDate,value:o.publishedPair.previousValue,url:o.url}:priorPoint(id,r,asOf);
 const date=o?.date??(id==='algo_buying'?r.published:r.asOf);
 const inflation=/^(ppi|pce|cpi)_/.test(id);
 const monthly=inflation||id==='m2'||id==='margin_debt';
 const period=monthly?date.slice(0,7):date;
 const old=monthly?prev?.date?.slice(0,7):prev?.date;
 const raw=o?o.values[0]:r.value;
 if(!validDay(prev?.date)||!validDay(monthly?period+'-01':period)||old>=period||![prev.value,raw].every(Number.isFinite)||
    (!o&&id!=='algo_buying'&&ref.date!==period))fail();
 if(monthly&&!adjacentPeriods('월간',prev,{date:period+'-01'}))fail();
 if((isBoardBalance(id)||id==='institutional_buying')&&!adjacentPeriods('주간',prev,{date}))fail();
 if(/^\d{4}-\d{2}-\d{2} 대비 /.test(comparison.change)&&!comparison.change.startsWith(old+' 대비 '))fail();
 const pair=d.connection.separateHistory?.sessionRows;
 if(pair?.length&&date===asOf&&(pair[0].date!==prev.date||pair[0].value!==prev.value||
    pair[1].date!==date||pair[1].value!==raw))fail();
 const before=inflation?Number(prev.value.toFixed(1)):prev.value;
 const after=inflation?Number(raw.toFixed(1)):raw;
 if(!o&&id!=='gpu_price'&&Number.parseFloat(ref.display)!==after)fail();
 const percent=['dow','nasdaq','sox','margin_debt','gpu_price'].includes(id);
 const bp=['us10y','us2y','sofr','hy_spread'].includes(id);
 const unit=percent?'%':bp?'bp':inflation?'%p':o?.unit??r.unit;
 const delta=percent?100*(after-before)/before:(after-before)*(bp?100:1);
 const digits=inflation||id==='us10y'?1:percent||o?2:3;
 const amount=Number(delta.toFixed(digits));
 if(o&&amount===0&&delta!==0){
  if(comparison.change!==old+' 대비 '+(delta>0?'상승':'하락')+' (반올림 전)')fail();
 }else check(amount,unit);
 return {basis:percent?'변동률':bp?'금리·스프레드 차이':inflation?'표시 상승률 차이':id==='algo_buying'?'보도일별 추정 차이':'관측값 차이',
  old,period,before,after,valueUnit:id==='gpu_price'?'USD/card':o?.unit??r.unit,
  priorUrl:prev.sourceUrl??prev.url??ref?.url,amount,unit};
}
