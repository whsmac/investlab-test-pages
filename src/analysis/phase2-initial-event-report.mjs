import {researchIndexLabel} from './phase2-research-labels.mjs';
import {CORE_INDICATORS,RISK_DOMAINS} from './phase2-core-indicators.mjs';
const isDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d&&d>='2000-01-01';
const volumeStates={'missing-price-date':'관측일 미확보','missing-event-volume':'당일 거래량 미확보','insufficient-history':'직전 20점 부족','missing-baseline':'평균 구간 결측','zero-baseline':'평균 0 · 비율 보류','unusable-ratio':'비율 계산 불가','available':'입력 관측 비교'};
const fmt=n=>Number.isFinite(n)?n.toFixed(2):'미확인';
const price=r=>Number.isFinite(r?.close)&&r.close>0;
const change=(a,b)=>{const n=100*(a/b-1);return Number.isFinite(n)?n:null;};
function maxDate(e){
 const ends=[e.lastDate,e.confirmationDate,e.qualificationDate,e.to].filter(x=>x!=null);
 if(ends.some(x=>!isDay(x)||x<e.date))return null;
 if(e.kind==='monthly-ma'&&(!isDay(e.confirmationDate)||e.confirmationDate<=e.date))return null;
 return [e.date,...ends].sort().at(-1);
}
// Only use identity and identification dates. Follow-up performance and
// later persistence cannot qualify a historical candidate.
function priorScope(event,candidates){
 const unique=new Map(),conflicts=new Set();
 for(const x of candidates){
  if(!x||typeof x.id!=='string'||!x.id.trim()||x.id===event.id||x.ticker!==event.ticker||
    x.kind!==event.kind||x.direction!==event.direction||!isDay(x.date)||x.date>=event.date)continue;
  const through=maxDate(x),period=x.kind==='daily-ma'?x.period:null;
  const prior=unique.get(x.id);
  if(!through||through>=event.date||prior&&(prior.date!==x.date||prior.through!==through||prior.period!==period)){
   conflicts.add(x.id);continue;
  }
  unique.set(x.id,{id:x.id,date:x.date,through,period});
 }
 const all=[...unique.values()].filter(x=>!conflicts.has(x.id))
  .sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
 const period=event.kind==='daily-ma'&&Number.isInteger(event.period)&&event.period>0?event.period:null;
 const matched=period===null?all:all.filter(x=>x.period===period);
 return {priorCount:all.length,matchedCount:matched.length,matchedPeriod:period,
  priorExamples:matched.slice(0,5).map(({id,date,through})=>({id,date,through}))};
}
// All observations are local and declared. This is a retrospective initial draft, never a vintage attestation.
export function initialEventReport(event,segment,index,{typeLabel,legacy,volume,priorCandidates=[],notebook}={}){
 if(!event||!['NDX','SPX'].includes(event.ticker)||!isDay(event.date)||typeof event.id!=='string'||!event.id.trim()||!maxDate(event)||!Number.isInteger(index)||index<0||!Array.isArray(segment)||segment[index]?.date!==event.date||!price(segment[index]))throw Error('일치 사건 관측 필요');
 const current=segment[index],past=segment.slice(Math.max(0,index-240),index+1);
 const consecutive=n=>past.length>=n&&past.slice(-n).every((r,i,a)=>isDay(r.date)&&price(r)&&(i===0||a[i-1].date<r.date));
 const returns=[1,5,20].map(n=>({window:n,value:consecutive(n+1)?change(current.close,past.at(-n-1).close):null}));
 const averages=[20,60,120,240].map(n=>{const mean=consecutive(n)?past.slice(-n).reduce((s,r)=>s+r.close/n,0):null;return {window:n,mean:Number.isFinite(mean)?mean:null,gap:Number.isFinite(mean)&&mean>0?change(current.close,mean):null};});
 // No raw VIX/VXN or other macro values in this report. Only coverage and declared prior dates.
 const legacyById=new Map((legacy?.indicators??[]).map(x=>[x.id,x]));
 const indicators=CORE_INDICATORS.map(ind=>{const x=legacyById.get(ind.id);const valid=isDay(x?.observationDate)&&x.observationDate<event.date&&(!x.documentDate||isDay(x.documentDate)&&x.documentDate<event.date);return {id:ind.id,domainId:ind.domainId,status:valid&&['descriptive-unverified','related-metric-only'].includes(x.status)?x.status:'not-connected'};});
 const domains=RISK_DOMAINS.map(d=>{const items=indicators.filter(x=>x.domainId===d.id);return {id:d.id,label:d.label,total:items.length,candidates:items.filter(x=>x.status==='descriptive-unverified').length,relatedOnly:items.filter(x=>x.status==='related-metric-only').length};});
 const v=volume?.rows?.find(r=>r.date===event.date),volumeReview=v?{status:v.status,volume:Number.isFinite(v.volume)?v.volume:null,changePct:v.status==='available'&&Number.isFinite(v.changePct)?v.changePct:null,baselineCount:v.baselineCount}:null;
 // Only prior candidates with no declared qualifying/confirmation endpoint overlapping current observation.
 // This is type/direction coincidence, not a similarity score, causal claim or proof of prior availability.
 return {event:{id:event.id,ticker:event.ticker,date:event.date,kind:event.kind,typeLabel:typeLabel??event.kind,direction:event.direction,identificationThrough:maxDate(event)},close:current.close,returns,averages,volume:volumeReview,domains,...priorScope(event,priorCandidates),notebook:notebook?.connected?{active:notebook.active,completed:notebook.completed}:null,sourceVerified:false,causeVerified:false,modelEligible:false,operationalAlert:false};
}
export function initialEventReportText(r){
 const e=r.event,lines=['초기 사건연구보고서 · 로컬 입력 기준 (독립 검증 전)',researchIndexLabel(e.ticker)+' · '+e.date+' · '+e.id,e.typeLabel+' · '+({up:'상향',down:'하향',flat:'혼조'}[e.direction]??'방향 미확인'),'가격 분석 기준: 사건일 종가, 입력 관측점 (거래일 달력 및 당시 가용성 미검증).','후보 식별에 사용된 선언 관측·확인 종료: '+e.identificationThrough+(e.identificationThrough>e.date?' (사건일 이후 확인 포함, 당시 발굴된 것으로 간주하지 않음)':''),'사건일 종가 '+fmt(r.close),'관측 수익률: '+r.returns.map(x=>x.window+'점 '+fmt(x.value)+(x.value===null?'':'%')).join(' / '),'이동평균·이격: '+r.averages.map(x=>x.window+'점 '+fmt(x.mean)+' / '+fmt(x.gap)+(x.gap===null?'':'%')).join(' | '),'거래량: '+(r.volume?'입력 상태 '+(volumeStates[r.volume.status]??'미확인')+' · 당일 '+fmt(r.volume.volume)+' · 직전 20점 대비 '+fmt(r.volume.changePct)+(r.volume.changePct===null?'':'%')+' · 평균 구간 확보 '+r.volume.baselineCount+'/20':'미연결 (가격으로 대체하지 않음)'),'위험분야 (사건일 이전 선언 관측만, 최초 가용성 및 출처 독립 검증 0):',...r.domains.map(d=>d.label+' · 자료 후보 '+d.candidates+'/'+d.total+' · 관련 지표 '+d.relatedOnly+' · 판단 보류'),'이전 사례: 동일 지수·유형·방향, 선언 종료일이 사건일보다 이른 현재 탐색범위 내 후보 '+r.priorCount+'건',
  (r.matchedPeriod===null?'동일 유형·방향':'동일 '+r.matchedPeriod+'일 이동평균선')+' 사례 '+r.matchedCount+'건 · 최근 최대 5건 표시 (유사도·인과·독립성 미검증)',
  '사례 선정에 후속 수익률과 이후 유지 기간을 사용하지 않습니다.',...r.priorExamples.map(x=>x.date+' · '+x.id+' · 확인 종료 '+x.through),'선택 사건 연구노트: '+(r.notebook?'진행 '+r.notebook.active+' / 완료 선언 '+r.notebook.completed+'건 (현재 연결 상태, 당시 가용성 미확인)':'미연결 또는 이용조건 미확인'),'뉴스·기관 원문 및 촉발 원인: 자동 외부 확보 없음 · 미확인','후속 연구: 사건일 전 출처·가용성, 자료 부족 분야, 지지·반대 근거 및 과거 비교 검토.','기존 시장전망 재검토: 근거·모델 영향 미검증으로 보류. 실제 예측 변경·위험점수·경보·공동저장 없음.'];
 return lines.join('\n')+'\n';
}
