import {verifiedEtfTotals} from './etf-reconciliation.mjs';
import {SOFR_METHOD} from '../market/phase15-nyfed-sofr-policy.mjs';
import {caseReports,caseDifference,earlierCase,caseTiming,mixedTiming,pairTiming} from './case-reports.mjs';
import {caseSupplements,relatedEvidence,heldEvidenceType} from './case-supplements.mjs';
import {scalarSources,nyFedReceipt} from './scalar-reference.mjs';
import {dashboardEditions} from './dashboard-valuation.mjs';
import {fundFlowAt,roundedFlow} from './fund-flow-reference.mjs';
// Read-only date alignment, not a second forecasting or ingestion path.
// A match is not proof that the report was available on that trading day.
import {publicIndexReference,DGS2_ROWS} from '../market/phase15-index-public-history.mjs';
import {FARSIDE_B174,farsideB174Disposition} from '../market/phase15-btc-farside-audit.mjs';
import {CNN_BENZINGA_HISTORY} from '../market/phase15-use-followup.mjs';
import {validDay} from '../market/phase15-model.mjs';
// Separate evidence only when all four archives bracket the same missing
// equity session. Never substitute these dates in the exact-session pair.
const fundingDates=['sofr','srf','on_rrp','us2y'].map(id=>{
 const rows=id==='us2y'?DGS2_ROWS:scalarSources.get(id).rows;
 return {id,dates:new Set(rows.map(p=>p.date))};
});
function commonGap(a,missing,b){
 return validDay(a)&&a<missing&&missing<b&&fundingDates.every(({dates})=>
  dates.has(a)&&dates.has(b)&&!dates.has(missing));
}

// Compare fixed pairs one and two sessions before each cutoff. Never
// search backwards over a missing close or assume a time for a dated story.
function reportCoverage(records,previous,cases,asOf){
 const indexed=new Map(records.map(r=>[r.date,r]));
 const pair=(end,start)=>{
  const b=indexed.get(previous.get(end)),a=indexed.get(previous.get(b?.date));
  if(!end||!a||!b||a.date<start||a.date>=b.date||b.date>=end||b.breakBefore)return;
  if(a.published>end||b.published>end)return;
  return [a,b];
 };
 const matches=[];
 for(const {start,end} of cases){
  const recent=pair(end,start);
  // Require both reports by the prior session date. This is a separate
  // diagnostic, never a substitute for the more recent pair.
  const earlier=pair(previous.get(end),start);
  if(recent||earlier)matches.push({start,end,recent,earlier});
 }
 return {published:matches.filter(m=>m.recent).length,
  beforeDay:matches.filter(m=>m.recent?.every(r=>r.published<m.end)).length,
  lagged:matches.filter(m=>m.earlier).length,matches,current:pair(asOf,'')??[]};
}

// B174 is a retrospective audit of a specific edition, not a daily flow
// series. A date outside the flagged ranges does not verify a total.
function fundWindowReview(previous,cases,asOf){
 const audit=FARSIDE_B174;
 if(!verifiedEtfTotals||!validDay(asOf)||asOf<audit.checkedOn)return null;
 const dayStatus=date=>{
  if(date===audit.latestAllBlankNotInCoinBoss)return 'Farside 공란 · CoinBoss 미수록';
  if(date<audit.first||date>audit.last)return '공통 대조 기간 밖';
  const flag=farsideB174Disposition(date);
  if(flag==='source-unconfirmed')return '원표 공란';
  if(flag==='different-provider-total')return '합계 불일치 구간';
  return '기록상 경고 없음 · 개별 값 미검증';
 };
 const review=(start,end)=>{
  const prior=previous.get(end);
  if(!validDay(prior)||prior>=end||prior<start)return {end,status:'직전 거래일 미확인',days:[]};
  const days=[prior,end].map(date=>({date,status:dayStatus(date)}));
  const status=['Farside 공란 · CoinBoss 미수록','공통 대조 기간 밖','원표 공란','합계 불일치 구간']
   .find(reason=>days.some(d=>d.status===reason))??days[0].status;
  return {end,prior,status,days};
 };
 const windows=cases.filter(c=>validDay(c.start)&&validDay(c.end)&&c.start<c.end&&c.end<=asOf)
  .map(({start,end})=>review(start,end));
 const counts=new Map();
 for(const {status} of windows)counts.set(status,(counts.get(status)??0)+1);
 return {source:'Farside / CoinBoss · B174',url:audit.sourceUrl,kind:'보고 · 사후 대조 기록',asOf:audit.checkedOn,
  cases:windows.length,windows,current:review('',asOf).status,
  limitation:audit.checkedOn+' 대조 · '+audit.first+' ~ '+audit.last+' · 모델 입력 제외 · '+
   [...counts].map(([status,n])=>status+' '+n+'건').join(' / ')};
}

function weeklyFundCoverage(cases,asOf){
 const current=fundFlowAt(asOf);
 const windows=cases.flatMap(({start,end})=>{
  if(!validDay(start)||!validDay(end)||start>=end||end>asOf)return [];
  const pair=fundFlowAt(end);
  if(!pair||pair.prior.date<start)return [];
  return [{end,prior:pair.prior,latest:pair.latest,change:pair.change,conflicts:pair.conflicts}];
 });
 if(!current&&!windows.length)return null;
 const source=current??fundFlowAt(windows.at(-1).end);
 const disputed=windows.filter(w=>w.conflicts.length).length;
 return {source:source.source,url:source.latest.url,kind:source.kind,asOf,observations:current?.observations,
  cases:cases.length,windows,weeklyPair:current,limitation:'사례 종료일 전 보도 · 연속 두 주 '+windows.length+'건 중 후속 보도 불일치 '+
   disputed+'건 · 증감 비교 '+(windows.length-disputed)+'건 · 기관 실거래 및 모델 입력 제외'};
}

function valuationCoverage(id,cases,asOf){
 const editions=dashboardEditions(asOf);
 if(!editions.length)return null;
 const key=id==='sox_forward_pe'?'sox':'ndx';
 const known=editions.filter(e=>e.known);
 const windows=[];
 for(const {start,end} of cases){
  if(!validDay(start)||!validDay(end)||start>=end||end>asOf)continue;
  const edition=known.findLast(e=>e.date>=start&&e.published<end);
  if(edition)windows.push({end,date:edition.date,published:edition.published,url:edition.url,...edition[key]});
 }
 const repeated=windows.filter(w=>w.repeated).length;
 return {source:'Nasdaq Global Markets Dashboard · '+key.toUpperCase(),url:known.at(-1)?.url,
  kind:'보고서의 12개월 선행 P/E 추정',asOf,observations:known.length,cases:cases.length,windows,
  limitation:'공통 평가일 '+editions.length+'건 · 발표일 미확인·기사만 확인·기준일 당일 이후 제외 · 사례 구간 내 평가 및 종료일 전 발표 '+
   windows.length+'건 (직전 표와 같은 배수·평균 '+repeated+'건 포함) · 일별 변동·모델 입력 제외'};
}

// An intervening SOFR effective date bounds the scheduled publication.
// It does not prove when FRED posted a particular edition.
export function earlierComparison(id,pair,start,end,days){
 if(!['sofr','cnn_fear_greed'].includes(id)||!pair?.from||!validDay(start)||!validDay(end)||
    !validDay(pair.from)||!validDay(pair.to)||pair.from<start||pair.to>=end)return;
 const cnn=id==='cnn_fear_greed';
 const delta=caseDifference(id,{...pair,unit:cnn?'점':'%'});
 if(!delta||![pair.fromUrl,pair.toUrl].every(u=>u?.startsWith('https://')))return;
 let basis;
 if(cnn){
  if(!['from','to'].every(k=>validDay(pair[k+'Edition'])&&pair[k+'Edition']>=pair[k]&&pair[k+'Edition']<end))return;
  basis='종료일 전 보도 · '+pair.fromEdition+' / '+pair.toEdition;
 }else{
  const i=days.indexOf(pair.from),next=days[i+2];
  if(i<0||days[i+1]!==pair.to||!validDay(next)||next<=pair.to||next>=end)return;
  basis='다음 영업일 공표 규칙상 '+next+'까지 공표 추정 · 실제 게시 시각 미확인';
 }
 const change=(delta.value>0?'+':'')+delta.value+' '+delta.unit;
 return {change,basis,url:cnn?pair.toUrl:SOFR_METHOD,
  text:pair.from+' → '+pair.to+' · '+change+' · '+basis+' · 사후 참고 · 모델 제외'};
}

export function referenceCoverage(id,previous,cases,asOf){
 if(id==='nasdaq100_forward_pe'||id==='sox_forward_pe')return valuationCoverage(id,cases,asOf);
 if(id==='institutional_buying')return weeklyFundCoverage(cases,asOf);
 if(id==='btc_etf')return fundWindowReview(previous,cases,asOf);
 const cnn=id==='cnn_fear_greed';
 // Daily 1.5 display editions only. Never carry a weekly balance forward.
 const scalar=['on_rrp','srf','sofr','fear_greed'].includes(id)?scalarSources.get(id):null;
 if(!scalar&&!cnn&&!['us2y','btc','nasdaq100_futures','dow','nasdaq','sox'].includes(id))return null;
 const ref=scalar??(cnn?CNN_BENZINGA_HISTORY:publicIndexReference(id,'3y'));
 const rates=id==='us2y';
 // Use FRED alone. Do not splice in the later Treasury observation.
 const records=rates?DGS2_ROWS:scalar?.rows??ref.points;
 const indexed=new Map(),dates=new Set();
 for(const p of records){
  if(!validDay(p.date)||!Number.isFinite(p.value)||dates.has(p.date))throw Error(id+' 공개 참고 이력 오류');
  if(scalar&&(p.estimated!==false||p.sourceUrl!==scalar.url||p.source!==scalar.source||!p.kind.startsWith('보고')))
   throw Error(id+' 참고 판본 확인 필요');
  if(cnn&&(!validDay(p.published)||p.published<p.date||!p.url))throw Error(id+' 보도일·출처 오류');
  if(p.date<=asOf){dates.add(p.date);indexed.set(p.date,p)}
 }
 const pair=(from,to)=>from<to&&to<=asOf&&dates.has(from)&&dates.has(to);
 const eligible=cases.filter(c=>validDay(c.end)&&validDay(c.start)&&c.start<c.end&&c.end<=asOf);
 // Retain exact date matches as a calendar diagnostic. A break can still
 // prevent comparing the two values even when both dates are present.
 const sorted=[...dates].sort(),first=sorted[0],last=sorted.at(-1);
 const breaks=new Set(records.filter(p=>p.breakBefore).map(p=>p.date));
 const gaps={session:0,outside:0,missing:0},missingDates=new Set();
 let count=0,disconnected=0;
 const url=p=>rates?'https://fred.stlouisfed.org/data/DGS2':cnn?p.url:p.sourceUrl;
 const daily=eligible.map(({start,end})=>{
  const from=previous.get(end),a=indexed.get(from),b=indexed.get(end);
  const hold=reason=>{
   const w={end,from,to:end,reason};
   if(!validDay(from)||from<start||from>=end||!!a===!!b)return w;
   const side=a?'from':'to',p=a??b;
   if(!url(p)?.startsWith('https://')||p.published>asOf)return w;
   w.singleDay=side;
   w.unit=cnn?'점':ref.unit;
   w[side+'Value']=p.value;
   w[side+'Url']=url(p);
   w[side+'Edition']=p.published;
   return w;
  };
  if(!validDay(from)||from<start||from>=end){
   gaps.session++;
   return hold('직전 거래일 미확인 또는 구간 밖');
  }
  if(!first||from<first||end>last){
   gaps.outside++;
   return hold('보관 기간 밖');
  }
  if(!a||!b){
   gaps.missing++;
   const absent=[from,end].filter(day=>!dates.has(day));
   for(const day of absent)missingDates.add(day);
   const w=hold(absent.join(', ')+' 관측 누락');
   const prior=previous.get(from);
   if(!a&&b&&!b.breakBefore&&fundingDates.some(r=>r.id===id)&&prior>=start&&commonGap(prior,from,end)
      &&!sorted.some(day=>prior<day&&day<end)){
    const p=indexed.get(prior);
    w.unit=ref.unit;
    w.alternateSession={unit:w.unit,nextBusinessDay:id==='sofr',from:prior,to:end,fromValue:p.value,toValue:b.value,fromUrl:url(p),toUrl:url(b),
     note:from+' 4개 시계열 공동 미관측 · 휴무 여부 미확인 · 별도 기간 보고값 · 모델 제외'+(id==='sofr'?' · 종료일분 다음 영업일 공표':'')};
   }
   return w;
  }
  count++;
  if(breaks.has(end)){
   disconnected++;
   return hold('시계열 단절');
  }
  return {end,from,to:end,fromValue:a.value,toValue:b.value,fromUrl:url(a),toUrl:url(b),
   fromEdition:a.published,toEdition:b.published,unit:cnn?'점':ref.unit};
 });
 if(cnn||id==='sofr')daily.forEach((w,i)=>{
  w.earlier=earlierCase(id,eligible[i],previous,indexed);
  if(w.earlier.from){
   w.unit=cnn?'점':ref.unit;
   w.lead=earlierComparison(id,w.earlier,eligible[i].start,w.end,sorted);
   if(w.lead)w.earlier.note=w.lead.text;
  }
 });
 // Preserve isolated close reports on verified trading dates, without
 // promoting them to a matching pair or inferring their release dates.
 if(['dow','nasdaq','sox','nasdaq100_futures'].includes(id))daily.forEach((w,i)=>{
  if(!w.reason)return;
  const {start,end}=eligible[i];
  w.samples=records.filter(r=>start<=r.date&&r.date<end&&previous.has(r.date)&&r.sourceUrl?.startsWith('https://'))
   .map(r=>({date:r.date,value:r.value,url:r.sourceUrl}));
  if(w.samples.length)w.unit=ref.unit;
 });
 const alignment=[first?first+' ~ '+last:'기준일까지 관측 없음',
  '사례 '+eligible.length+'건 중 직전 거래일 미확인·구간 밖 '+gaps.session+'건',
  '관측 기간 밖 '+gaps.outside+'건','기간 내 관측 누락 '+gaps.missing+'건',
  missingDates.size>0&&'보관본에 없는 날짜 '+[...missingDates].sort().join(', '),
  '날짜 일치 '+count+'건 (그중 시계열 단절 '+disconnected+'건)',
  breaks.has(asOf)&&pair(previous.get(asOf),asOf)&&'현재 두 날짜 사이 시계열 단절'].filter(Boolean).join(' · ');
 // A calendar match alone does not establish availability by the close.
 // Retain both public citations even when a change must be withheld.
 const prior=previous.get(asOf);
 const currentPair=pair(prior,asOf);
 const sessionRows=currentPair?[prior,asOf].map(date=>{
  const p=records.find(row=>row.date===date);
  return {date,value:p.value,unit:cnn?'점':ref.unit,published:cnn?p.published:undefined,
   url:rates?'https://fred.stlouisfed.org/data/DGS2':cnn?p.url:p.sourceUrl};
 }):[];
 const scope=scalar&&[scalar.basis,id==='srf'&&'정규 SRF 사용액으로 해석 금지',
  id==='sofr'&&'금리 적용일과 발표일 구분 · 당일 관측분은 다음 영업일 공표 · 사후 참고 전용','종가 시점 공개 미확인 · 모델 제외'].filter(Boolean).join(' · ');
 const pairBasis=!currentPair?'두 거래일 관측 미충족':
  breaks.has(asOf)?'시계열 단절 · 비교 제외':
  scalar?[scope,...sessionRows.map(p=>nyFedReceipt(id,p.date,asOf)?.note)].filter(Boolean).join(' · '):
  cnn?sessionRows.some(p=>p.published>asOf)?'기준일 이후 보도 포함 · 사후 참고 전용':'2차 보도 · 마감 전 이용 미확인':
  rates?'FRED DGS2 보고 · 최초 발표판 미확인':
  id==='btc'?'일말 종가 보고 · 장중가와 별도':
  id==='nasdaq100_futures'?'정규장 마감 보고 · 정산가 미확인':'종가 보고 · 원문별 대조';
 const reports=cnn?reportCoverage(records.filter(p=>p.date<=asOf),previous,eligible,asOf):null;
 return {source:rates?'Federal Reserve H.15 · FRED DGS2':ref.source,
  url:rates?'https://fred.stlouisfed.org/data/DGS2':cnn?reports.current.at(-1)?.url:records.findLast(p=>p.date<=asOf)?.sourceUrl,
  kind:scalar?records[0].kind+' · 날짜 대조 전용':cnn?ref.kind+' · 날짜 대조 전용':'보고 · 날짜 대조 전용',reports,asOf,observations:dates.size,
  daily,currentPair,sessionRows,pairBasis,matchedPairs:count,cases:eligible.length,gaps,disconnected,alignment,
  limitation:scalar?scope:cnn?'공식 종가 미확인 · 출처별 불일치 · 당일 보도 시각 미확인 시 장중 이용 가정 금지 · 모델 제외':rates?'2026-12-30 공개판 · 과거 최초 발표판 미확인':
   id==='nasdaq100_futures'?'월물·정산 기준 미확인':id==='btc'?'일말 종가와 장중 보도 분리':'공개 종가 표본 · 연속 이력 미확인'};
}

export function referenceCase(id,session,e,h,readReport){
 const {end}=session;
 if(e){
  const w=e.windows.find(p=>p.end===end)??e.missing.find(p=>p.end===end);
  if(!w)throw Error(id+' 참고 구간 누락 '+end);
  return {...w,unit:e.unit,kind:e.kind,source:e.source,fromUrl:w.fromUrl??(w.reason?undefined:e.url),toUrl:w.toUrl??(w.reason?undefined:e.url),
   upperUrl:w.reason?undefined:e.upperUrl,note:(w.partial?'한 달만 확인 · 증감 제외 · ':'')+'사후 판본 · 당시 공개 여부 미확인'};
 }
 if(!h)return readReport(session);
 const base={source:h.source,kind:h.kind};
 if(h.daily){
  const w=h.daily.find(p=>p.end===end);
  const note=id==='cnn_fear_greed'&&(w.fromEdition>end||w.toEdition>end)?
   '종료일 이후 보도 · 사후 대조 전용':h.limitation;
  return {...base,...w,note:(w.singleDay?'하루만 확인 · 증감 제외 · ':'')+note};
 }
 const w=h.windows.find(p=>p.end===end);
 if(id==='btc_etf'){
  const checks=w?.days?.map(d=>d.date+' '+d.status).join(' / ');
  return {...base,reason:w?.status??'합계 미확인',note:[h.asOf+' 보관판 점검 기록 · 일별 수치 아님',checks].filter(Boolean).join(' · '),
   checks,toUrl:h.url};
 }
 if(id==='institutional_buying'){
  if(!w)return {...base,reason:'구간 내 종료일 전 보도된 유효한 연속 두 주 미확인'};
  const {prior:a,latest:b,conflicts}=w;
  return {...base,from:a.date,to:b.date,fromValue:a.value,toValue:b.value,unit:'십억 USD',
   fromUrl:a.url,toUrl:b.url,fromEdition:a.published,toEdition:b.published,
   conflicts,reason:conflicts.length?'후속 보도 불일치 · 증감 보류':'',
   note:'미국 주식형 펀드 순유입 · 기관 실거래와 구분 '+conflicts.map(p=>p.date+' '+(roundedFlow(p)?'약 ':'')+p.value+' ('+p.published+' 보도) '+p.url).join(' · ')};
 }
 if(!w)return {...base,reason:'구간 내 평가 및 종료일 전 발표판 미확인'};
 return {...base,to:w.date,toValue:w.value,toUrl:w.url,toEdition:w.published,unit:'배',
  status:'참고 단일값',note:'12개월 선행 추정 · 일간 변화 아님'+(w.repeated?' · 직전 판과 동일':'')};
}

// Use the same partitions as the case ledger. A standalone observation
// never completes a pair. Supplementary citations can overlap a held case.
export function referenceCounts(id,cases,asOf,reference,e,h){
 const readReport=!e&&!h?caseReports({id,reference},asOf):null;
 let pairs=0,mixed=0,singles=0,held=0,documentHolds=0,supportedHolds=0,sampled=0,extra=0,singleDay=0,partial=0,unconfirmed=0,alternate=0,late=0;
 const reasons=new Map(),publication={before:0,after:0,unknown:0};
 for(const session of cases){
  const w=referenceCase(id,session,e,h,readReport);
  if(w.partial)partial++;
  if(w.singleDay)singleDay++;
  if(w.alternateSession)alternate++;
  if(caseTiming(id,w,session.end).startsWith('종료일 이후'))late++;
  if(w.reason){
   held++;
   const reason=w.reason.endsWith(' 관측 누락')?'관측 누락':w.reason;
   reasons.set(reason,(reasons.get(reason)??0)+1);
  }
  else if(w.status==='참고 단일값')singles++;
  else{
   pairs++;
   if(mixedTiming(id,w,session.end))mixed++;
   publication[pairTiming(id,w,session.end)??'unknown']++;
  }
  if(w.samples?.length)sampled++;
  const extraRows=caseSupplements(id,session,asOf);
  const points=relatedEvidence(w,extraRows,session.end);
  if(w.reason){
   const type=heldEvidenceType(points);
   if(type==='evidence')supportedHolds++;
   if(type==='documents')documentHolds++;
  }
  const evidence=extraRows.filter(p=>p.value!==null);
  if(evidence.length)extra++;
  if(points.some(p=>p.unconfirmed))unconfirmed++;
 }
 const detail=['과거 '+cases.length+'건 · 사후 참고(모델 제외)','두 값 대조 '+pairs+'건',
  singles&&'단일값 '+singles+'건','보류 '+held+'건',sampled&&'보류 중 구간 표본 '+sampled+'건',
  extra&&'별도 자료 '+extra+'건(중복 합산 제외)'].filter(Boolean).join(' · ');
 const top=[...reasons].sort((a,b)=>b[1]-a[1])[0];
 const caution=[top&&'주요 보류 사유 '+top[0]+' '+top[1]+'건',
  singleDay&&'보류 중 하루만 확인 '+singleDay+'건(증감 제외)',
  partial&&'보류 중 한 달만 확인 '+partial+'건(증감 제외)',
  unconfirmed&&'별도 자료 중 종료일 전 공개 미확인 '+unconfirmed+'건',
  alternate&&'보류 중 다른 거래일 참고 '+alternate+'건',
  late&&'종료일 이후 발표·보도 또는 인용판 포함 '+late+'건'].filter(Boolean).join(' · ');
 return {pairs,mixed,singles,held,publication,supportedHolds,documentHolds,unmatched:held-supportedHolds-documentHolds,topReason:top?.[0],topCount:top?.[1],sampled,extra,singleDay,partial,unconfirmed,alternate,late,detail,caution};
}
