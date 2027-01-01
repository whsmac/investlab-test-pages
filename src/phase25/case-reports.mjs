// The same public samples used by the charts, never a current snapshot
// carried back to an earlier case. Publication on the cutoff day is ambiguous.
import {reportSamples} from './report-samples.mjs';
import {validDay} from '../market/phase15-model.mjs';

import {VIX_B185_SOURCE_AUDIT as vix,VIX_CBOE_HISTORY,VIX_FRED_SERIES} from '../market/phase15-vix-policy.mjs';
import {FARSIDE_B174} from '../market/phase15-btc-farside-audit.mjs';
import {FRED_LOCAL_SOURCES} from '../market/phase15-fred-local-history.mjs';
import {disposition} from './source-gaps.mjs';
import review from './gap-snapshot.mjs';

// Review dates describe source availability, not historical publication dates.
const gaps=disposition(Date.parse(review.preparedAt));
const hyReceipt=FRED_LOCAL_SOURCES.hy_spread.additionalReceipts.find(p=>p.batch==='B194');
export function reviewRange(id){
 if(id==='hy_spread')return [hyReceipt.first,hyReceipt.last];
 if(id==='vix')return [vix.first,vix.commonThrough];
 return [];
}
export function reviewColumns(id){
 if(id==='btc_etf'){
  const a=FARSIDE_B174;
  return [a.checkedOn,'Farside / CoinBoss · B174 보고 합계 대조',
   a.first+'~'+a.last+' · 공통 '+a.commonDateRows+'일 · 표시 합계 불일치 '+a.differentDisplayedTotals+'일 · 일별 값 미보존',a.sourceUrl];
 }
 if(id==='vix')return [vix.reviewedOn,'Cboe / FRED VIXCLS 보고 종가',
  vix.first+'~'+vix.commonThrough+' · '+vix.matchingCloses+'일 일치 기록 · 원자료 미보존',VIX_CBOE_HISTORY+' '+VIX_FRED_SERIES];
 if(id==='hy_spread'){
  const spec=FRED_LOCAL_SOURCES[id],r=hyReceipt;
  return [r.retrievedAt.slice(0,10),spec.label+' · '+spec.symbol+' 보고',
   r.first+'~'+r.last+' · 원본 식별 기록만으로 관측값 복원 불가',spec.url];
 }
 const item=gaps.items.find(p=>p.id===id);
 return item?[gaps.checkedOn,item.required,item.label+' · '+item.reason,
  item.constraints.map(c=>c.checkedOn+' '+c.label+' '+c.url).join(' · ')]:['','','',''];
}

const limits=new Map([
 ['vix','VIX 종가 대조 기록만 보존 · 사례별 종가 미확인'],
 ['hy_spread','ICE BofA HY OAS 원본 식별 기록 · 사례별 수치 미확인'],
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
  if(!candidates.length&&monthly)return {...hold('직전 두 월말 관측 없음 · '+months.join(' / ')+
   ' · 보관 표본 '+samples[0].date+'~'+samples.at(-1).date),from:months[0],to:months[1],
   missingMonths:{url:samples[0].url,first:samples[0].date,last:samples.at(-1).date}};
  if(!candidates.length)return hold('사례 구간 관측 없음 · 보관 표본 '+samples[0].date+'~'+samples.at(-1).date);
  const known=candidates.filter(p=>!p.published||p.published<end);
  if(!known.length)return hold('종료일 전 발표 미확인 · '+candidates[0].published+' 발표·보도',candidates[0]);
  const b=known.at(-1),a=known.at(-2);
  if(b.excludeChange)return hold(b.excludeChange,b.excludeChange==='보도 날짜 불일치'?{...b,published:undefined}:b);
  if(monthly&&(!a||a.date!==months[0]||b.date!==months[1])){
   const missing=months.filter(day=>!known.some(p=>p.date===day));
   const gaps=missing.map(day=>day+' '+(candidates.some(p=>p.date===day)?'종료일 전 발표 미확인':
    day<samples[0].date?'보관 시작일 이전':day>samples.at(-1).date?'보관 종료일 이후':'보관판 잔액 미확인'));
   const held={...hold(['연속 두 월말 잔액 미확인',...gaps].join(' · ')),from:months[0],to:months[1]};
   if(known.length!==1)return held;
   const side=b.date===months[0]?'from':'to';
   return {...held,partial:side,source:b.source,[side]:b.date,[side+'Value']:b.value,
    [side+'Url']:b.url,[side+'Edition']:b.published};
  }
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

// These flags describe the evidence, not the date a revised value first existed.
export function caseTiming(id,w,end){
 if(w.reason)return '비교 보류';
 if(id==='sofr'&&w.to===end)return '종료일 이후 공표 · 다음 영업일';
 const sides=['from','to'].map(side=>observationTiming(id,w,end,side)).filter(Boolean);
 if(sides.some(s=>s.invalid))return '관측 기준과 날짜 불일치 · 사후 참고';
 if(sides.some(s=>s.key==='after')&&!w.fromVintage&&!w.toVintage)return '종료일 이후 발표·보도';
 if(w.fromVintage||w.toVintage){
  const editions=[w.fromVintage,w.toVintage];
  if(editions.some(date=>date>end))return '종료일 이후 인용판 포함 · 최초 발표와 별도';
  if(editions.includes(end))return '종료일 인용판 · 마감 전 여부 미확인';
  if(editions.every(validDay)){
   if([w.fromFirst,w.toFirst].every(day=>validDay(day)&&day<end))return '종료일 전 최초 발표판 두 건 확인';
   return '종료일 전 인용판 · 최초 발표일 별도';
  }
  return '인용판 일자 미확인 · 사후 참고';
 }
 const dates=[w.fromEdition,w.toEdition].filter(validDay);
 if(dates.some(day=>day>end))return '종료일 이후 발표·보도';
 if(dates.includes(end))return '종료일 발표·보도 · 마감 전 여부 미확인';
 if(dates.length===(w.from?2:1))return '종료일 전 발표·보도';
 if(w.status==='v3 비교')return '기존 v3 관측일 대조 · 최초 게시 시각 미확인';
 return '사후 참고 · 당시 공개 여부 미확인';
}

// A publication date belongs to one observation. Never infer its partner's
// date, substitute a first release for a later vintage, or date a rolling URL.
export function observationTiming(id,w,end,side){
 const date=w[side];
 // A held comparison may still retain one documented observation.
 if(w.reason&&w.singleDay!==side&&w.partial!==side)return;
 if(!date||w[side+'Value']==null)return;
 const unknown={key:'unknown',label:'공개 시점 미확인'};
 if(!validDay(end)||w.direct)return unknown;
 if(id==='sofr'&&date===end)return {key:'after',label:'종료일 이후 · 다음 영업일 공표'};
 const vintage=w.fromVintage||w.toVintage;
 const day=w[side+(vintage?'Vintage':'Edition')];
 const basis=vintage?'인용판':'발표·보도';
 const month=typeof day==='string'&&validDay(day+'-01');
 if(!validDay(day)&&!month)return unknown;
 if(day<(month?date.slice(0,7):date))return {key:'unknown',invalid:true,label:'관측 기준과 날짜 불일치'};
 if(month&&day<=end.slice(0,7))return {key:'unknown',label:day+' '+basis+' · 일자 미확인'};
 const key=day>end?'after':day===end?'same':'before';
 return {key,label:day+' '+basis+' · '+({after:'종료일 이후',same:'당일 마감 전 여부 미확인',before:'종료일 전'})[key]};
}

// This overlaps the three publication categories and is never added to them.
export function mixedTiming(id,w,end){
 if(w.direct||w.reason||w.status==='참고 단일값')return;
 const [a,b]=['from','to'].map(side=>observationTiming(id,w,end,side));
 if(a&&b&&a.key!==b.key)return [a,b];
}

export function pairTiming(id,w,end){
 if(w.reason||w.status==='참고 단일값'||!w.from||!w.to||w.fromValue==null||w.toValue==null)return;
 const keys=['from','to'].map(side=>observationTiming(id,w,end,side).key);
 if(keys.includes('after'))return 'after';
 return keys.every(k=>k==='before')?'before':'unknown';
}

// Fixed third and second preceding trading dates only. Do not search
// backwards for a favorable pair or substitute for the original observations.
export function earlierCase(id,session,previous,records){
 const {start,end}=session;
 const prior=previous.get(end),to=previous.get(prior),from=previous.get(to);
 if(![from,to,prior].every(validDay)||from<start||!(from<to&&to<prior&&prior<end))
  return {note:'선행 거래일 미확인'};
 const a=records.get(from),b=records.get(to);
 if(!a||!b||b.breakBefore)return {note:'선행 관측 누락 또는 단절'};
 const cnn=id==='cnn_fear_greed';
 if(cnn&&[a,b].some(p=>!validDay(p.published)||p.published>=end))
  return {note:'종료일 전 보도 미확인'};
 return {from,to,fromValue:a.value,toValue:b.value,fromUrl:cnn?a.url:a.sourceUrl,
  toUrl:cnn?b.url:b.sourceUrl,fromEdition:a.published,toEdition:b.published,
  note:cnn?'종료일 전 보도 · 2차 자료':'선행 적용일 · 실제 공표 시각 미확인'};
}

// Differences are in observation units, never returns or model signals.
export function caseDifference(id,w){
 if(w.reason||!w.from||!w.to||w.from>=w.to||!w.unit||w.status==='참고 단일값')return;
 const {fromValue:a,toValue:b}=w;
 const bp=w.unit==='%'&&['us2y','us10y','sofr','fed_target_range'].includes(id);
 const unit=bp?'bp':w.unit==='%'?'%p':w.unit;
 const diff=(x,y)=>Number(((y-x)*(bp?100:1)).toFixed(6));
 if(Number.isFinite(a)&&Number.isFinite(b))return {value:diff(a,b),unit};
 if(id==='fed_target_range'&&[a,b].every(v=>Number.isFinite(v?.lower)&&Number.isFinite(v?.upper)&&v.lower<=v.upper))
  return {value:diff(a.lower,b.lower),upper:diff(a.upper,b.upper),unit};
}
