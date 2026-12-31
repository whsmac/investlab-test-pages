// The same public samples used by the charts, never a current snapshot
// carried back to an earlier case. Publication on the cutoff day is ambiguous.
import {reportSamples} from '../src/phase25/report-samples.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

const limits=new Map([
 ['vix','VIX 종가 두 거래일의 동일 출처 이력 미확인'],
 ['hy_spread','동일 ICE BofA HY OAS 관측일 쌍 미확인'],
 ['pension_buying','동일 기관·목표일의 연금 매수 전망판 미확인'],
 ['sp500_growth_margin','동일 전망 연도의 S&P 500 성장률·순이익률 발표판 미확인'],
 ['nasdaq100_growth_margin','동일 전망 연도의 나스닥100 성장률·순이익률 발표판 미확인']
]);

function priorMonthEnds(end){
 const d=new Date(end);
 const back=()=>{d.setUTCDate(0);return d.toISOString().slice(0,10)};
 const to=back();
 return [back(),to];
}

export function caseReports(d,asOf){
 const {id,reference}=d;
 const plot=reportSamples(id,asOf);
 if(!plot)return ()=>({source:reference?.source??d.intake?.source,kind:reference?.kind,
  reason:limits.get(id)??'사례별 비교 이력 미연결',note:'현재 참고값 소급 적용 제외'});
 const {samples,kind,basis}=plot;
 const unit=Object.keys(plot.lines)[0];
 const base={kind,unit,source:[...new Set(samples.map(p=>p.source))].join(' / '),note:basis};
 return ({start,end})=>{
  if(!validDay(start)||!validDay(end)||start>=end||end>asOf)throw Error(id+' 사례 기간 오류');
  const monthly=id==='margin_debt';
  const months=monthly?priorMonthEnds(end):null;
  const candidates=samples.filter(p=>monthly?months.includes(p.date):p.date>=start&&p.date<end);
  const hold=(reason,p)=>({...base,reason,...(p&&{source:p.source,toUrl:p.url,toEdition:p.published})});
  if(!candidates.length)return hold((monthly?'직전 두 월말':'사례 구간')+' 관측 없음 · 보관 표본 '+samples[0].date+'~'+samples.at(-1).date);
  const known=candidates.filter(p=>!p.published||p.published<end);
  if(!known.length)return hold('종료일 전 발표 미확인 · '+candidates[0].published+' 발표·보도',candidates[0]);
  const b=known.at(-1),a=known.at(-2);
  if(b.excludeChange)return hold(b.excludeChange,b);
  if(monthly&&(!a||a.date!==months[0]||b.date!==months[1]))return hold('연속 두 월말 잔액 미확인');
  const description=id==='algo_buying'?basis+' · 미국 주식 횡보 가정 · 실거래 아님':basis;
  const point={...base,source:b.source,to:b.date,toValue:b.value,toUrl:b.url,toEdition:b.published,
   note:description+' · 사후 참고 · 모델 제외'+(!b.published&&!monthly?' · 게시일 미확인':'')};
  // Only compare adjacent weekly wafer quotes and explicitly paired CTA
  // estimates. Different report dates alone do not establish comparability.
  const paired=a&&!a.excludeChange&&(monthly||
   id==='nand_price'&&Date.parse(b.date)-Date.parse(a.date)===7*86400000||
   id==='algo_buying'&&b.estimateChange?.prior===a.date&&b.estimateChange.value===a.value);
  if(!paired)return {...point,status:'참고 단일값'};
  return {...point,source:a.source===b.source?b.source:a.source+' / '+b.source,
   from:a.date,fromValue:a.value,fromUrl:a.url,fromEdition:a.published};
 };
}
