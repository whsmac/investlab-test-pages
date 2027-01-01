// Public 1.5 excerpts only. A report can describe a different maturity,
// forecast horizon or measure. Never substitute these for v3 observations.
import {roundedFlow} from './fund-flow-reference.mjs';
import {dashboardEditions,dashboardNote} from './dashboard-valuation.mjs';
import {reportSamples} from './report-samples.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {CDX_MATTERFACT_HISTORY as cdx,PENSION_PRIOR_REPORTS,PENSION_NOVEMBER_REPORT,
 NDX_NET_INCOME_Q_REPORT,NDX_Q2_OFFICIAL,NDX_KRUNGSRI_EPS,NDX_QUARTER_REPORT,NDX_SIGNAL_FRESCO_PE,
 CTA_EARLIER_REPORTS,HBM_GB_REPORTS,GPU_PUBLIC_MONTHS,HBM4_CUSTOMER_PRICE_REFERENCE,HBM_SPOT_REPORT,HBM4_INITIAL_LOT_REPORT,BOFA_CLIENT_FLOW,
 NDX_Q3_PRESEASON,NDX_Q2_EARNINGS_RELEASES,NDX_Q3_OFFICIAL_REPORTS} from '../market/phase15-use-followup.mjs';
import {FACTSET_GROWTH_PRIOR_COORDS} from '../market/phase15-factset-growth-prior-local-report.mjs';

const reports=new Map();
const isRange=v=>Number.isFinite(v?.lower)&&Number.isFinite(v?.upper)&&v.lower<=v.upper;
export const evidenceValue=v=>isRange(v)?v.lower+'~'+v.upper:v;

export function evidenceText(points){
 return points?.map(p=>[p.date,p.metric,evidenceValue(p.value),p.unit,p.kind,p.source,p.published,p.vintage,p.timing,p.url,p.scope]
  .filter(x=>x!=null&&x!=='').join(' · ')).join(' | ');
}

function add(id,r,date,metric,value,unit,scope,comparison){
 const {source,url,kind,published=r.publishedOn}=r;
 const publicationMonth=r.publishedMonth;
 const monthOnly=published===undefined&&publicationMonth&&validDay(publicationMonth+'-01')&&date.slice(0,7)<=publicationMonth;
 const monthlyAsk=id==='gpu_price'&&published===null;
 if(!validDay(date)||(!monthOnly&&!monthlyAsk&&(!validDay(published)||date>published))||!source||!url?.startsWith('https://')||
    !kind||value!==null&&!Number.isFinite(value)&&!isRange(value))throw Error(id+' 별도 보관 자료 확인 필요');
 if(!reports.has(id))reports.set(id,[]);
 reports.get(id).push({id,date,metric,value,unit,scope,...(comparison?{comparison}:{}),source,url,kind,published:monthOnly?publicationMonth:published});
}

// Public summaries only. Month end labels the period, not a sale or release.
for(const r of GPU_PUBLIC_MONTHS){
 if(r.estimated!==true)throw Error('GPU 월간 호가 구분 확인 필요');
 add('gpu_price',{source:'GPU Poet · eBay',url:r.sourceUrl,published:null,kind:'추정 · 월간 매물 호가'},
  r.date,'H100 PCIe '+r.date.slice(0,7)+' 월간 호가',r.value,'USD/카드',
  '월말은 집계월 표시 · 게시일 미확인 · 일별 호가 및 실제 체결가와 분리');
}
// Preserve both ends of one reported range. A Gb is not a GB or a stack.
for(const r of HBM_GB_REPORTS){
 add('hbm_price',{...r,published:r.date,kind:'2차 보도 추정'},r.date,'HBM3E 보도 범위',
  {lower:r.low,upper:r.high},'USD/Gb','보도일 기준 · 계약 조건 미확인 · 스택 가격 및 변동 비교 제외');
}
const customer=HBM4_CUSTOMER_PRICE_REFERENCE;
for(const r of customer.rows){
 add('hbm_price',customer,customer.reportDate,customer.vendor+' '+customer.sku+' '+r.buyer+' 공급가',
  r.perGB,customer.unit,'인용 보고서 날짜 기준 · '+customer.basis);
}
for(const r of [HBM_SPOT_REPORT,HBM4_INITIAL_LOT_REPORT]){
 add('hbm_price',r,r.published,r.sku+(r===HBM_SPOT_REPORT?' 현물':' 초도 물량'),r.value,r.unit,
  '보도일 기준 · '+(r.basis??r.note));
}
// The quoted week is inferred. Use publication for eligibility and never
// substitute this client sample for a market-wide series.
for(const r of [BOFA_CLIENT_FLOW,BOFA_CLIENT_FLOW.weekly]){
 for(const [key,label] of [['retail','개인'],['institutional','기관']]){
  add(key+'_buying',{...r,kind:BOFA_CLIENT_FLOW.kind},r.weekEnding,'BofA '+label+' 고객 주간 순매수',
   r[key],BOFA_CLIENT_FLOW.unit,'주 종료일 추정 · 음수는 순매도 · 시장 전체 수급과 분리');
 }
}

for(const key of ['ig','hy']){
 const group=cdx[key];
 for(const series of group.series)for(const p of series.points){
  const period=p.date===series.narrativeDate?'본문 일별':'주간 마지막 거래일';
  add('cdx_'+key,cdx,p.date,series.maturity+' 만기 · '+period+' 거래 중앙값',p.value,group.unit,
   '딜러 원호가·공식 종가 아님 · 만기 간 비교 제외');
 }
}
// A second article quoting the same memo is not another projection.
for(const r of [...Object.values(PENSION_PRIOR_REPORTS),PENSION_NOVEMBER_REPORT]){
 add('pension_buying',r,r.memoDate??r.publishedOn,r.target+' 대상 미국 연기금 주식 매매 전망',r.value,
  '십억 USD',(r.memoDate?'메모일':'보도일 기준 · 원모델 기준일 미확인')+' · 음수는 매도 전망 · 실거래 아님');
}
const ndx='nasdaq100_growth_margin';
// Quarterly net income is neither EPS nor margin. Date a forecast by
// its snapshot, not by the end of the quarter it describes.
const income=NDX_NET_INCOME_Q_REPORT;
for(const p of income.points){
 const basis=p.forecast?income.asOf:p.date;
 const period=p.date.slice(0,4)+'-Q'+Number(p.date.slice(5,7))/3;
 add(ndx,{...income,kind:p.forecast?'추정 · 당시 전망':'보고 · 분기 실적'},basis,
  period+' 순이익 전년비',p.value,'%',
  '2쪽 · '+income.asOf+' 기준 자료 · 발간 월만 확인 · EPS·순이익률과 구분');
}
const fundamentals=NDX_Q2_OFFICIAL;
add(ndx,{...fundamentals,kind:'보고 · 근삿값'},fundamentals.priorQuarterEnd,
 '직전 분기 순이익률(약)',fundamentals.priorMarginApprox,'%',
 '후속 분기 자료에서 인용 · 연간 전망과 구분');
add(ndx,{...fundamentals,kind:'보고'},fundamentals.asOf,'분기 말 순이익률',fundamentals.profitMargin,'%',
 '발간 월만 확인 · 연간 전망과 구분');
// Keep historical EPS forecasts and trailing growth distinct. The report
// does not date its margin observation, so do not attach it to quarter end.
for(const p of NDX_KRUNGSRI_EPS.points){
 add(ndx,NDX_KRUNGSRI_EPS,NDX_KRUNGSRI_EPS.asOf,p.year+'년 EPS 성장률 전망',p.value,'%',
  '17쪽 그래프 · 발표 월만 확인 · 순이익률과 구분');
}
const quarter=NDX_QUARTER_REPORT;
for(const [label,value] of [['EPS',quarter.ltmEpsGrowth],['주당 매출',quarter.ltmSalesPerShareGrowth]]){
 add(ndx,{...quarter,kind:'보고 · 직전 12개월'},quarter.ltmAsOf,label+' 성장률(직전 12개월)',value,'%',
  '발표 월만 확인 · 연간 전망 및 기준일 미상 순이익률 제외');
}
const pe=NDX_SIGNAL_FRESCO_PE;
add('nasdaq100_forward_pe',{...pe,kind:pe.kind+' · 선행 추정'},pe.asOf,'나스닥100 선행 P/E',pe.value,'배',pe.basis);
add(ndx,NDX_Q3_PRESEASON,NDX_Q3_PRESEASON.published,'2026-Q3 발표 전 EPS 성장률 전망(약)',
 NDX_Q3_PRESEASON.epsGrowthApprox,'%','보도일 기준 · 산정일 미확인 · 순이익률 아님');
for(const r of NDX_Q2_EARNINGS_RELEASES){
 add(ndx,r,r.asOf??r.published,r.quarter+' 이익 성장률',r.growth,'%',r.basis);
}
for(const r of NDX_Q3_OFFICIAL_REPORTS){
 for(const [field,label] of [['eps','EPS'],['revenue','매출']]){
  const growth=r[field+'Growth'],consensus=r[field+'Consensus'];
  if(!Number.isFinite(growth))continue;
  const metric=r.quarter+' '+label+' 성장률';
  const gap=Number.isFinite(consensus)?Math.round((growth-consensus)*100)/100:null;
  const comparison=gap===null?'':'인용 예상치 '+consensus+'% 대비 '+(gap>0?'+':'')+gap+'%p (계산)';
  add(ndx,r,r.asOf,metric,growth,'%',['발표 진행 중 · 연간 순이익률 아님',comparison].filter(Boolean).join(' · '),comparison);
  if(Number.isFinite(consensus))add(ndx,{...r,kind:'추정 · 보고서 인용 예상치'},r.asOf,
   metric+' 예상치',consensus,'%','실적 집계 기준일 · 예상치 산정일 미확인 · 당시 발표 수치와 구분');
 }
}
// Only public page coordinates. No private FactSet values are read or inferred.
for(const r of FACTSET_GROWTH_PRIOR_COORDS){
 if(r.basis!=='report-date'||r.metric!=='earnings'||r.target!=='CY2027')continue;
 add('sp500_growth_margin',{source:'FactSet Earnings Insight',url:r.url+'#page='+r.page,
  kind:'추정 자료 위치만 확인',published:r.reportDate},r.asOf,'CY2027 이익 성장률 전망',null,'',
  '공개 문서 위치 · 개인 보관 수치 제외 · 순이익률 미확인');
}

// Only carry over observations that the dated chart could not use at
// case close. Do not count a later citation as another market observation.
function laterCitations(id,start,end,asOf){
 if(!['sp500_forward_pe','retail_buying'].includes(id))return [];
 const plot=reportSamples(id,asOf);
 if(!plot)return [];
 return plot.samples.filter(p=>p.date>=start&&p.date<end&&p.published>=end&&p.published<=asOf)
  .map(p=>({id,date:p.date,metric:plot.basis,value:p.value,unit:Object.keys(plot.lines)[0],
   scope:'공통 인용판 · 당시 공개 근거로 사용하지 않음',source:p.source,url:p.url,kind:plot.kind,published:p.published}));
}

// Only attach unmatched editions. The primary valuation window still requires
// publication strictly before the case close.
function otherEditions(id,start,end,asOf){
 if(id==='algo_buying'){
  return CTA_EARLIER_REPORTS.filter(r=>r.date>=start&&r.date<end&&r.basis?.includes('불일치'))
   .map(r=>({id,date:r.date,metric:'CTA 미국 주식 1주 매수 전망',value:r.weekly,unit:'십억 USD',
    kind:r.kind,source:r.source,url:r.url,published:null,disputed:true,scope:r.basis+' · 실거래 및 증감 제외'}));
 }
 const key=id==='nasdaq100_forward_pe'?'ndx':id==='sox_forward_pe'?'sox':null;
 if(!key)return [];
 return dashboardEditions(asOf).filter(r=>start<=r.date&&r.date<=end&&!r.article&&
  (r.published===null||validDay(r.published)&&r.published>=r.date&&r.published>=end&&r.published<=asOf))
  .map(r=>({id,date:r.date,metric:key.toUpperCase()+' 12개월 선행 P/E',value:r[key].value,unit:'배',
   kind:'보고서의 선행 추정',source:'Nasdaq Global Markets Dashboard',url:r.url,published:r.published,
   scope:dashboardNote(r[key],key.toUpperCase())+(r[key].repeated?' · 직전 판과 배수·평균 동일':'')+
    ' · 당일 이용 근거 및 일별 증감 제외'}));
}

function timing(p,end){
 if(p.disputed)return '보도 날짜 불일치 · 사후 참고';
 const date=p.published;
 if(!date)return '게시일 미확인 · 사후 참고';
 if(date.length===7&&date===end.slice(0,7))return '종료월 공개 · 발표일 미확인';
 if(date>end)return '종료일 이후 공개';
 return date===end?'종료일 공개 · 마감 전 여부 미확인':'종료일 전 공개';
}

export function caseSupplements(id,{start,end},asOf){
 if(!validDay(start)||!validDay(end)||!validDay(asOf)||start>=end||end>asOf)return [];
 const items=(reports.get(id)??[]).filter(p=>p.date>=start&&p.date<=end&&
  (p.published===null||(p.published.length===7?p.published<asOf.slice(0,7):p.published<=asOf)));
 return items.concat(laterCitations(id,start,end,asOf),otherEditions(id,start,end,asOf)).map(p=>{
  const label=timing(p,end);
  return {...p,unconfirmed:p.value!==null&&label!=='종료일 전 공개',timing:label};
 });
}

// Preserve each observation's own date, edition and measure. Do not combine
// samples, other tenors or partial windows into the requested closing pair.
export function relatedEvidence(r,extras,end){
 const points=[];
 function point(metric,record,side,scope){
  const date=record[side],value=record[side+'Value'];
  if(!date||value==null)return;
  points.push({metric,date,value,scope,unit:r.unit,source:r.source,kind:r.kind,
   ...(record.nextBusinessDay&&side==='to'?{nextBusinessDay:true}:{}),
   published:record[side+'Edition'],vintage:record[side+'Vintage'],url:record[side+'Url']});
 }
 if(r.reason){
  if(r.conflicts?.length){
   const scope='미국 주식형 펀드 순유입 · 기관 실거래 아님 · 보도 불일치로 증감 제외';
   for(const side of ['from','to']){
    point('주간 보도',r,side,scope);
    const reported=points.at(-1);
    for(const p of r.conflicts.filter(p=>p.date===r[side])){
     if(reported?.date===p.date)reported.conflict=true;
     points.push({metric:'후속 보도',conflict:true,date:p.date,value:p.value,unit:r.unit,source:r.source,
      published:p.published,url:p.url,approximate:roundedFlow(p),kind:r.kind+(roundedFlow(p)?' · 근삿값':''),scope});
    }
   }
  }
  const side=r.partial||r.singleDay;
  if(side&&r[side]!==r.alternateSession?.to)point(r.partial?'확인된 월':'확인된 거래일',r,side,'한 시점만 확인 · 증감 제외');
  for(const p of r.samples??[])points.push({metric:'구간 내 관측',date:p.date,value:p.value,
   unit:r.unit,source:r.source,kind:r.kind,url:p.url,scope:'종료일 비교 제외'});
 }
 for(const [other,label] of [[r.alternateSession,'별도 기간'],[r.earlier,'선행 거래일']]){
  if(!other?.from||!other.to)continue;
  for(const side of ['from','to'])point(label,other,side,other.note);
 }
 // A previous session can also start the alternate window after a holiday.
 // Only merge roles from the same series. Extras can have different tenors.
 const unique=new Map();
 for(const p of points){
  const key=JSON.stringify([p.date,p.url,p.published,p.vintage,p.unit,p.source,p.kind]);
  const existing=unique.get(key);
  if(!existing){unique.set(key,p);continue;}
  if(existing.value!==p.value)throw Error(p.date+' 동일 관측의 별도 근거 충돌');
  existing.metric=[...new Set([existing.metric,p.metric])].join(' / ');
  existing.scope=[...new Set([existing.scope,p.scope].filter(Boolean))].join(' · ');
 }
 // Edition labels can be prose. Only an explicit day or month establishes
 // timing, and a later edition does not date the first release.
 if(validDay(end))for(const p of unique.values()){
  const date=p.vintage??p.published;
  const dated=validDay(date)||validDay(date+'-01');
  // SOFR is released the next business day. Do not invent a calendar date.
  const label=p.nextBusinessDay&&p.date===end?'종료일 이후 공표 · 다음 영업일':timing({published:dated?date:null},end);
  p.unconfirmed=label!=='종료일 전 공개';
  p.timing=p.vintage?'인용판 기준 · '+label:label;
 }
 return [...unique.values(),...extras];
}


export function heldEvidenceType(points){
 if(points.some(p=>Number.isFinite(p.value)||isRange(p.value)))return 'evidence';
 return points.length?'documents':'unmatched';
}

// Count distinct supporting values separately from the case comparisons.
// Document locations have no numeric observation, including when dated.
export function evidencePeriod(p,end){
 if(!Number.isFinite(p.value)&&!isRange(p.value))return 'documents';
 const date=p.vintage??p.published;
 if(!validDay(end)||p.disputed)return 'unknown';
 if(p.nextBusinessDay&&p.date===end)return 'after';
 if(!validDay(date)&&!validDay(date+'-01'))return 'unknown';
 if(date===end)return 'same';
 if(date>end)return 'after';
 if(date===end.slice(0,7)||p.unconfirmed)return 'unknown';
 return 'before';
}

export function evidenceTiming(points,end){
 const counts={before:0,same:0,after:0,unknown:0};
 for(const p of points??[]){
  const period=evidencePeriod(p,end);
  if(period!=='documents')counts[period]++;
 }
 return counts;
}

// Filter individual uses before exporting or counting observations. A shared
// report may precede one case close and coincide with another.
export function filterEvidence(index,period){
 if(period==='all')return index;
 const result=new Map();
 for(const [key,row] of index){
  const uses=new Map([...row.uses].filter(([,use])=>use.category===period));
  if(uses.size)result.set(key,{...row,uses});
 }
 return result;
}

// A public observation may support several cases. Keep timing per use.
export function indexEvidence(unique,symbol,asOf,end,d,p){
 // One source can quote multiple maturities or customer prices on the same day.
 const key=JSON.stringify([d.id,p.metric,p.date,p.published,p.vintage,p.url]);
 const fields=[d.id,d.label,p.metric,p.date,p.published||'발표일 미확인',evidenceValue(p.value),p.unit,p.kind,p.source,p.url];
 if(!unique.has(key))unique.set(key,{id:d.id,label:d.label,point:p,fields,vintage:p.vintage,uses:new Map()});
 const row=unique.get(key);
 if(!fields.every((v,i)=>v===row.fields[i]))throw Error(d.id+' 별도 근거 불일치 '+p.date);
 const ref=symbol+' '+asOf+' / '+end;
 const text=[ref,p.timing,p.scope].filter(Boolean).join(' · ');
 if(row.uses.has(ref)&&row.uses.get(ref).text!==text)throw Error(d.id+' 사례별 근거 불일치 '+ref);
 const category=p.conflict?'conflict':evidencePeriod(p,end);
 row.uses.set(ref,{symbol,end,timing:p.timing,text,scope:p.scope,conflict:p.conflict,category});
}

// Group observations, never case references. A different tenor or measure
// is not a revision. A discrepancy requires an explicit source review.
export function parallelEvidence(unique){
 const dates=new Map();
 for(const entry of unique.values()){
  const {id,point:p}=entry;
  if(!Number.isFinite(p.value)&&!isRange(p.value))continue;
  const key=id+'|'+p.date;
  if(!dates.has(key))dates.set(key,[]);
  dates.get(key).push(entry);
 }
 const groups=new Map();
 for(const [key,items] of dates){
  if(items.length<2)continue;
  const conflict=items.some(r=>[...r.uses.values()].some(u=>u.conflict));
  const measures=new Set(items.map(r=>r.point.metric));
  const label=conflict?'후속 보도 불일치 · 증감 제외':
   measures.size>1?'서로 다른 항목 · 별도 비교':'복수 출처·판본 · 별도 확인';
  items.sort((a,b)=>(a.point.published??'').localeCompare(b.point.published??''));
  groups.set(key,{items,label,conflict});
 }
 return groups;
}

export function indexedEvidenceRows(unique,symbols){
 const groups=parallelEvidence(unique);
 return [['지표 ID','지표','자료 구분','관측 기준일','발표·보도 또는 판본','값','단위','보고·추정','출처','원문',
  '참조 사례 수','지수·전망 기준일 / 사례 종료일·참고 범위(모델 제외)','인용판','참조 지수 수','공개 시점 판정 차이',
  ...symbols.map(s=>s+' 사례 종료일 · 공개 시점'),'동일 기준일 수치 구분','동일 지표·기준일 수치 수'],
  ...Array.from(unique.values(),({id,point,fields,vintage,uses})=>{
   const group=point.value==null?null:groups.get(id+'|'+point.date);
   const list=[...uses.values()];
   return [...fields,list.length,list.map(u=>u.text).join(' | '),vintage,new Set(list.map(u=>u.symbol)).size,
    new Set(list.map(u=>u.timing)).size>1?'판정 다름':'',
    ...symbols.map(s=>list.filter(u=>u.symbol===s).map(u=>u.end+' · '+u.timing).join(' | ')),group?.label,group?.items.length];
  })];
}
