// Read only published observations. Never reconstruct a price from a quoted rate.
import {publicSnapshot,fsrPrior,hyPrior,hyPriorPct} from '../src/phase25/tracker-references.mjs';
import {ICI_DOMESTIC} from '../src/market/phase15-public-gap-followup.mjs';
import {NASDAQ_NTM,ctaComparablePoints,PENSION_MID_REVISION} from '../src/market/phase15-use-followup.mjs';
import {adjacentPeriods,isBoardBalance} from '../src/phase25/observation-status.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

function priorPoint(id,r){
 if(id==='sp500_forward_pe')return fsrPrior;
 if(id==='hy_spread'){
  return {date:hyPrior?.asOf,value:hyPriorPct,url:hyPrior?.url};
 }
 if(id==='nasdaq100_forward_pe')return NASDAQ_NTM.at(-2);
 if(id==='pension_buying')return PENSION_MID_REVISION;
 if(id==='institutional_buying')return ICI_DOMESTIC.points.at(-2);
 if(id==='algo_buying'){
  const prior=ctaComparablePoints().filter(p=>p.date<r.published).at(-1);
  return {...prior,value:prior?.weekly};
 }
 if(r.priorDate)return {date:r.priorDate,value:r.prior};
 return r.points?.at(-2);
}

export function checkChange(d,asOf){
 const {id,comparison,observation:o,reference:ref}=d;
 const fail=()=>{throw Error(id+' 비교 기준·변화량 불일치')};
 if(comparison.hold){
  if(comparison.change)fail();
  return {basis:'비교 보류'};
 }
 const r=o?null:publicSnapshot(id,asOf);
 if(!o&&(!r||r.url!==ref?.url||ref.date!==r.asOf&&ref.date!==r.asOf?.slice(0,7)))fail();
 if(!comparison.change)fail();
 const check=(amount,unit)=>{
  const match=comparison.change?.match(/([+-]?\d+(?:\.\d+)?)\s*([^\d]*)$/);
  if(!Number.isFinite(amount)||!match||Number(match[1])!==amount||match[2]!==unit)fail();
 };
 if(id==='dram_price'||id==='nand_price'||id==='fed_target_range'){
  const policy=id==='fed_target_range';
  const amount=policy?Number(r.note.match(/([+-]\d+)bp/)?.[1]):r.change;
  const unit=policy?'bp':'%';
  check(amount,unit);
  return {basis:policy?'결정문 변동폭':'게시 호가 변동률',amount,unit};
 }
 const prev=o?{date:o.previousDate,value:o.publishedPair.previousValue,url:o.url}:priorPoint(id,r);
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
