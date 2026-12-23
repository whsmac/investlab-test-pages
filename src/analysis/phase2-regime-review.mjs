// D5 22-43~51: review supplied regime assessments without inventing market classifications.
// Scores and evidence directions are supplied research opinions, never operational risk inputs.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
import {splitEventRows} from './phase2-event-discovery.mjs';
export const REGIME_GROUNDS=Object.freeze([
 ['earnings','기업실적 성장성'],['economy','경기·소비'],['liquidity','통화·시장유동성'],['credit','기업신용·부채'],['valuation','고평가'],['institution','기관 실적 전망'],['technical','장기 기술적 추세'],['flows','기관·파생상품 수급']
].map(([id,label])=>Object.freeze({id,label})));
export const REGIME_LABELS=Object.freeze({growth:'성장',overheated:'과열',slowing:'둔화',recession:'침체',recovery:'회복'});
const req=(v,m)=>{if(!v)throw Error(m);},instant=parseResearchInstant;
const str=(v,max=300)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max;
const exact=(r,keys)=>r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===keys.length&&keys.every(k=>Object.hasOwn(r,k));
const duration=(a,b)=>(instant(b)-instant(a))/86400000;
const direction=d=>d>0?'worsening':d<0?'improving':'unchanged';
const grounds=new Set(REGIME_GROUNDS.map(g=>g.id));
function validate(r){
 req(exact(r,['id','ticker','asOf','methodVersion','candidate','riskScore','evidence'])&&str(r.id)&&['NDX','SPX'].includes(r.ticker)&&instant(r.asOf)!==null&&str(r.methodVersion)&& (r.candidate===null||Object.hasOwn(REGIME_LABELS,r.candidate))&&(r.riskScore===null||Number.isFinite(r.riskScore)&&r.riskScore>=0&&r.riskScore<=100)&&Array.isArray(r.evidence)&&r.evidence.length<=8,'시장 국면 연구자료 형식 오류');
 const ids=new Set();
 for(const e of r.evidence){
  const rated=Object.hasOwn(e??{},'reliability');
  req(exact(e,['ground','direction','publishedAt','availableAt','source','note',...(rated?['reliability']:[])])&&grounds.has(e.ground)&&!ids.has(e.ground)&&['improving','worsening','unchanged','mixed'].includes(e.direction)&&str(e.source,500)&&str(e.note,1000),'판단 근거 형식 오류');
  req(instant(e.publishedAt)!==null&&instant(e.availableAt)!==null&&instant(e.publishedAt)<=instant(e.availableAt)&&instant(e.availableAt)<=instant(r.asOf),'판단 당시 이용 가능 시점 오류');
  if(rated){
   const x=e.reliability;
   req(exact(x,['level','basis','assessedAt'])&&['high','medium','low'].includes(x.level)&&str(x.basis,500),'자료 신뢰도 구분과 판단 근거 확인');
   const t=instant(x.assessedAt);
   req(t!==null&&instant(e.availableAt)<=t&&t<=instant(r.asOf),'자료 가용 이후부터 판단 시점까지의 신뢰도 평가만 허용');
  }
  ids.add(e.ground);
 }
 return {...r,evidence:r.evidence.map(e=>({...e,...(e.reliability?{reliability:{...e.reliability}}:{})}))};
}
export function readRegimePacket(raw,{consent=false}={}){
 req(consent===true&&exact(raw,['format','records'])&&raw.format==='INVESTLAB_REGIME_LOCAL_V1'&&Array.isArray(raw.records)&&raw.records.length<=1000,'로컬 자료 이용조건·형식 확인 필요');
 const rows=raw.records.map(validate);
 req(new Set(rows.map(r=>r.id)).size===rows.length,'판단 기록 ID 중복');
 const slots=rows.map(r=>JSON.stringify([r.ticker,r.methodVersion,instant(r.asOf)]));
 req(new Set(slots).size===slots.length,'동일 시점·방법 판단 상충: 별도 검토 필요');
 return rows;
}
export function reviewRegimeHistory(records,{ticker,asOf,methodVersion}={}){
 req(['NDX','SPX'].includes(ticker)&&instant(asOf)!==null&&str(methodVersion),'국면 검토 조건 오류');
 const rows=readRegimePacket({format:'INVESTLAB_REGIME_LOCAL_V1',records},{consent:true}).filter(r=>r.ticker===ticker&&r.methodVersion===methodVersion&&instant(r.asOf)<=instant(asOf)).sort((a,b)=>instant(a.asOf)-instant(b.asOf));
 const latest=rows.at(-1)??null,prev=rows.at(-2)??null;
 // Categorical positions of supplied records; lane order is not a market-cycle sequence.
 const recentStart=latest?new Date(instant(latest.asOf)):null;
 if(recentStart)recentStart.setUTCFullYear(recentStart.getUTCFullYear()-2);
 const positionReview={points:recentStart?rows.filter(r=>instant(r.asOf)>=+recentStart).map(r=>({id:r.id,asOf:r.asOf,candidate:r.candidate})):[],latestCandidate:latest?.candidate??null,previousCandidate:prev?.candidate??null,comparison:!prev||!latest?.candidate||!prev.candidate?'unknown':latest.candidate===prev.candidate?'same-recorded-candidate':'changed-recorded-candidate',actualPosition:null,marketDirection:null,futureTransition:null};
 const comparable=latest&&prev&&latest.riskScore!==null&&prev.riskScore!==null;
 const change=comparable?latest.riskScore-prev.riskScore:null,elapsed=comparable?duration(prev.asOf,latest.asOf):null;
 const rate=change===null?null:change/elapsed;
 const prior=rows.at(-3),priorRate=comparable&&prior&&prior.riskScore!==null?(prev.riskScore-prior.riskScore)/duration(prior.asOf,prev.asOf):null;
 let regimeStart=null,directionStart=null;
 if(latest?.candidate){let i=rows.length-1;while(i>0&&rows[i-1].candidate===latest.candidate)i--;regimeStart=rows[i].asOf;}
 if(change!==null){let i=rows.length-2;while(i>0&&rows[i-1].riskScore!==null&&direction(rows[i].riskScore-rows[i-1].riskScore)===direction(change))i--;directionStart=rows[i].asOf;}
 // Report observed endpoint density without assuming continuity across unsampled periods.
 const observedCoverage=start=>{const subset=start===null?[]:rows.filter(r=>instant(r.asOf)>=instant(start));const gaps=subset.slice(1).map((r,i)=>duration(subset[i].asOf,r.asOf));return {pointCount:subset.length,intervalCount:gaps.length,maxGapDays:gaps.length?Math.max(...gaps):null,continuousVerified:false};};
 const candidateCoverage=observedCoverage(regimeStart),directionCoverage=observedCoverage(directionStart);
 const priorSpanDays=priorRate===null?null:duration(prior.asOf,prev.asOf);
 const rateMidpointGapDays=priorSpanDays===null||elapsed===null?null:(priorSpanDays+elapsed)/2;
 const observedAcceleration=rateMidpointGapDays===null?null:(rate-priorRate)/rateMidpointGapDays;
 const evidence=REGIME_GROUNDS.map(g=>({...g,record:latest?.evidence.find(e=>e.ground===g.id)??null}));
 const counts={improving:0,worsening:0,unchanged:0,mixed:0,missing:0};for(const g of evidence)counts[g.record?.direction??'missing']++;
 const conflict=counts.mixed>0||counts.improving>0&&counts.worsening>0;
 // Compare only adjacent same-method assessments. Missing inputs are not neutral.
 const evidenceChanges=evidence.map(g=>{
  const current=g.record,previous=prev?.evidence.find(e=>e.ground===g.id)??null;
  const sameDeclaredPublication=current&&previous?current.source===previous.source&&instant(current.publishedAt)===instant(previous.publishedAt):null;
  const status=!latest?'no-data':!prev?'no-prior-assessment':!previous&&!current?'missing-both':!previous?'newly-supplied':!current?'no-longer-supplied':current.direction===previous.direction?'same-direction':'changed-direction';
  return {id:g.id,label:g.label,status,previousDirection:previous?.direction??null,currentDirection:current?.direction??null,
   sourceChanged:current&&previous?current.source!==previous.source:null,sameDeclaredPublication,directionChangedWithSameDeclaredPublication:sameDeclaredPublication===null?null:sameDeclaredPublication&&current.direction!==previous.direction,
   currentAvailableAt:current?.availableAt??null,previousAvailableAt:previous?.availableAt??null,
   currentEvidenceAgeDays:current?duration(current.availableAt,latest.asOf):null,
   previousEvidenceAgeDays:previous?duration(previous.availableAt,prev.asOf):null,
   availabilityAdvanced:current&&previous?instant(current.availableAt)>instant(previous.availableAt):null};
 });
 const declaredPublicationGroups=new Map();for(const g of evidence){if(!g.record)continue;const k=JSON.stringify([g.record.source,instant(g.record.publishedAt)]);const list=declaredPublicationGroups.get(k)??[];list.push(g.id);declaredPublicationGroups.set(k,list);}
 const evidenceIdentity={suppliedGroundCount:evidence.filter(g=>g.record).length,uniqueDeclaredPublicationCount:declaredPublicationGroups.size,reusedPublicationGroups:[...declaredPublicationGroups.values()].filter(g=>g.length>1),independentSourcesVerified:false};
 const evidenceComparison={previousAsOf:prev?.asOf??null,currentAsOf:latest?.asOf??null,comparable:evidenceChanges.filter(x=>['same-direction','changed-direction'].includes(x.status)).length,changed:evidenceChanges.filter(x=>x.status==='changed-direction').length,newlySupplied:evidenceChanges.filter(x=>x.status==='newly-supplied').length,noLongerSupplied:evidenceChanges.filter(x=>x.status==='no-longer-supplied').length,grounds:evidenceChanges,independentSourcesVerified:false,transitionSignalVerified:false};
 return {ticker,asOf,methodVersion,records:rows,latest,previous:prev,positionReview,evidence,evidenceComparison,evidenceIdentity,counts,conflict,reviewState:!latest?'no-data':conflict?'conflicting-opinions':counts.missing?'incomplete-evidence':'supplied-opinions-only',suppliedCandidate:latest?.candidate??null,confirmedRegime:null,riskScore:latest?.riskScore??null,riskChange:change,riskDirection:change===null?null:direction(change),riskChangePerDay:rate,comparisonSpanDays:elapsed,latestAgeDays:latest?duration(latest.asOf,asOf):null,priorRiskChangePerDay:priorRate,priorComparisonSpanDays:priorSpanDays,rateMidpointGapDays,observedAcceleration,candidateCoverage,directionCoverage,rateChange:rate!==null&&priorRate!==null?rate-priorRate:null,observedCandidateStart:regimeStart,observedCandidateSpanDays:regimeStart?duration(regimeStart,latest.asOf):null,observedDirectionStart:directionStart,observedDirectionSpanDays:directionStart?duration(directionStart,latest.asOf):null,transitionObserved:!!(latest?.candidate&&prev?.candidate&&latest.candidate!==prev.candidate),transitionForecast:null,sourceVerified:false,modelEligible:false,operationalAlert:false};
}

 // Concept map of supplied research status, not a phase ordering, price curve or forecast.
export const REGIME_STRATEGY_TOPICS=Object.freeze([
 ['recovery-start','회복 초기','비축현금 활용 및 성장자산 확보'],
 ['growth','성장기','보유자산의 수익성 극대화 연구'],
 ['maturity','성숙기','자산배분 및 위험 집중도 검토'],
 ['overheated','과열기','현금 비축 및 위험 대응계획 연구'],
 ['slowing','둔화기','포트폴리오 손실 방어 전략 비교'],
 ['recession','침체기','저가 매수 기회 및 기업 생존 가능성 연구'],
 ['recovery-preparation','회복 준비기','추가 투자시점과 목표 보유수량 연구']
].map(([id,label,topic])=>Object.freeze({id,label,topic})));
export function buildRegimeConcept(review=null,{demo=null}={}){
 req(demo===null||Object.hasOwn(REGIME_LABELS,demo),'개념도 시연 후보 오류');
 const supplied=review?.positionReview?.latestCandidate??null,previous=review?.positionReview?.previousCandidate??null;
 req(supplied===null||Object.hasOwn(REGIME_LABELS,supplied),'입력 국면 오류');
 const candidate=demo??supplied,mode=demo!==null?'synthetic-demo':review?.latest?'supplied-record':'unavailable';
 return {mode,candidate,previousCandidate:demo===null?previous:null,recordedAt:demo===null?review?.latest?.asOf??null:null,
  categories:[...Object.entries(REGIME_LABELS).map(([id,label])=>({id,label,selected:id===candidate})),{id:'missing',label:'미확인',selected:candidate===null}],
  riskDirection:demo===null?review?.riskDirection??null:null,riskChange:demo===null?review?.riskChange??null:null,
  comparison:demo===null?review?.positionReview?.comparison??'unknown':'unknown',
  actualPosition:null,marketDirection:null,futureTransition:null,phaseOrder:null,modelEligible:false,operationalAlert:false};
}

 // Compare two supplied assessment endpoints with strictly prior UTC-day closes.
 // The close availability is not independently established; no causal or prediction claim.
export function compareRegimeMarketDirection(review,context=null){
 const base={status:'price-source-missing',riskDirection:review?.riskDirection??null,riskChange:review?.riskChange??null,previousClose:null,currentClose:null,priceReturnPct:null,priceDirection:null,divergence:null,sourceVerified:false,calendarVerified:false,availabilityVerified:false,modelEligible:false,operationalAlert:false};
 if(!review?.latest||!review.previous)return {...base,status:'assessment-pair-missing'};
 if(review.riskDirection===null||!Number.isFinite(review.riskChange))return {...base,status:'assessment-score-missing'};
 if(!context)return base;
 if(context.ticker!==review.ticker)return {...base,status:'ticker-mismatch'};
 const utcDay=t=>new Date(instant(t)).toISOString().slice(0,10),a=utcDay(review.previous.asOf),b=utcDay(review.latest.asOf);
 const cutoff=typeof context.baseDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(context.baseDate)?instant(context.baseDate+'T00:00:00Z'):null;
 if(cutoff===null||b>context.baseDate||a<'2000-01-01')return {...base,status:'date-scope-mismatch'};
 if(a===b)return {...base,status:'same-assessment-day'};
 req(Array.isArray(context.rows)&&context.rows.length<=12000,'관측 자료 범위 오류');splitEventRows(context.rows);
 const pick=d=>{
  const obs=context.rows.filter(r=>r.date>='2000-01-01'&&r.date<d).at(-1);
  if(!obs)return {status:'close-missing',value:null};
  if(obs.close===null)return {status:'close-gap',value:null};
  if((Date.parse(d)-Date.parse(obs.date))/86400000>7)return {status:'close-stale',value:null};
  return {status:'ok',value:{date:obs.date,close:obs.close}};
 };
 const prev=pick(a),cur=pick(b);
 if(prev.status!=='ok'||cur.status!=='ok')return {...base,previousClose:prev.value,currentClose:cur.value,status:prev.status!=='ok'?'previous-'+prev.status:'current-'+cur.status};
 if(prev.value.date===cur.value.date)return {...base,previousClose:prev.value,currentClose:cur.value,status:'same-price-observation'};
 const priceReturnPct=100*(cur.value.close/prev.value.close-1);if(!Number.isFinite(priceReturnPct))return {...base,status:'nonfinite'};
 const priceDirection=priceReturnPct>0?'up':priceReturnPct<0?'down':'flat';
 const divergence=priceDirection==='up'&&review.riskDirection==='worsening'?'price-up-risk-worsening':priceDirection==='down'&&review.riskDirection==='improving'?'price-down-risk-improving':null;
 return {...base,status:'paired-local',previousClose:prev.value,currentClose:cur.value,priceReturnPct,priceDirection,divergence};
}

// Restrict only the trailing run. A missing score is not a reason to discard
// a supplied regime label, and a missing label does not create a transition.
export function regimeGapSensitivity(review,maxDays){
 req(Number.isInteger(maxDays)&&maxDays>0,'관측 간격은 양의 정수 일수로 입력하세요.');
 const rows=review.records;
 let first=0,breaks=0,comparable=0,changed=0,excludedChanges=0,missing=0;
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i];
  const gap=duration(a.asOf,b.asOf)>maxDays;
  if(gap){first=i;breaks++;}
  if(!a.candidate||!b.candidate){if(!gap)missing++;continue;}
  if(gap){if(a.candidate!==b.candidate)excludedChanges++;continue;}
  comparable++;
  if(a.candidate!==b.candidate)changed++;
 }
 const tail=rows.slice(first);
 const latest=tail.at(-1),prev=tail.at(-2);
 const span=start=>start&&latest?duration(instant(start)<instant(tail[0].asOf)?tail[0].asOf:start,latest.asOf):null;
 // Keep the transition interval distinct from changes observed inside
 // the current candidate. Never substitute an older score for a missing one.
 const inside=!!latest?.candidate&&prev?.candidate===latest.candidate;
 const sameThree=inside&&tail.at(-3)?.candidate===latest.candidate;
 const withinRate=inside?review.riskChangePerDay:null;
 const withinAcceleration=sameThree?review.observedAcceleration:null;
 const transitionRate=latest?.candidate&&prev?.candidate&&!inside?review.riskChangePerDay:null;
 return {withinRate,withinAcceleration,transitionRate,maxDays,breaks,comparable,changed,excludedChanges,missing,
  trailingCount:tail.length,latestAgeDays:review.latestAgeDays,
  stale:latest?review.latestAgeDays>maxDays:null,
  candidateDays:span(review.observedCandidateStart),
  directionDays:prev?span(review.observedDirectionStart):null,
  rate:prev?review.riskChangePerDay:null,
  rateChange:tail.length>=3?review.rateChange:null,
  transition:prev?.candidate&&latest.candidate?prev.candidate!==latest.candidate:null};
}

// Only compare runs bracketed by observations of different candidates.
// An isolated observation contributes zero observed span, never a risk rate.
export function regimeRunReview(review,maxDays){
 req(Number.isSafeInteger(maxDays)&&maxDays>0,'관측 간격 확인');
 const rows=review.records,latest=rows.at(-1);
 if(!latest?.candidate)return null;
 const runs=[];
 const linked=(a,b)=>a?.candidate&&b?.candidate&&duration(a.asOf,b.asOf)<=maxDays;
 for(let i=0;i<rows.length;i++){
  const a=rows[i];
  if(a.candidate!==latest.candidate)continue;
  const start=i;
  while(linked(rows[i],rows[i+1])&&rows[i+1].candidate===a.candidate)i++;
  const b=rows[i],prev=rows[start-1],next=rows[i+1];
  const span=duration(a.asOf,b.asOf);
  const scored=span>0&&rows.slice(start,i+1).every(r=>r.riskScore!==null);
  runs.push({start,end:i,from:a.asOf,to:b.asOf,span,count:i-start+1,
   entered:!!linked(prev,a),exited:!!linked(b,next),
   rate:scored?(b.riskScore-a.riskScore)/span:null});
 }
 const current=runs.pop(),history=runs.filter(x=>x.entered&&x.exited);
 const median=values=>{
  if(!values.length)return null;
  const sorted=values.slice().sort((a,b)=>a-b),i=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[i]:(sorted[i-1]+sorted[i])/2;
 };
 // Compare the same elapsed time from each observed entry, never the
 // closest later assessment or an interpolated score.
 const matched=[];
 if(current.entered&&current.rate!==null)for(const run of history){
  const a=rows[run.start];
  for(let i=run.start;i<=run.end;i++){
   const b=rows[i],span=duration(a.asOf,b.asOf);
   if(span>current.span||b.riskScore===null)break;
   if(span===current.span){
    matched.push({from:a.asOf,to:b.asOf,rate:(b.riskScore-a.riskScore)/span});
    break;
   }
  }
 }
 return {candidate:latest.candidate,current,history,excluded:runs.length-history.length,
  medianDays:median(history.map(x=>x.span)),matched,medianRate:median(matched.map(x=>x.rate))};
}

// Split at missing scores and long gaps before finding changes of direction.
// Endpoints of adjoining runs can coincide, but each interval is counted once.
export function riskDirectionRuns(review,maxDays){
 req(Number.isSafeInteger(maxDays)&&maxDays>0,'관측 간격은 양의 정수 일수로 입력하세요.');
 const rows=review.records,runs=[],arrivals=[];
 const score=rows.at(-1)?.riskScore??null;
 let run=null,gaps=0,missing=0;
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i],days=duration(a.asOf,b.asOf);
  if(days>maxDays){gaps++;run=null;continue;}
  if(a.riskScore===null||b.riskScore===null){missing++;run=null;continue;}
  const change=b.riskScore-a.riskScore,trend=direction(change);
  if(!run||run.trend!==trend){
   run={from:a.asOf,start:a.riskScore,trend,intervals:0};
   runs.push(run);
  }
  run.intervals++;
  run.to=b.asOf;run.end=b.riskScore;run.days=duration(run.from,run.to);
  run.rate=(run.end-run.start)/run.days;
  if(b.riskScore===score)arrivals.push({from:a.asOf,to:b.asOf,start:a.riskScore,end:score,trend,days,rate:change/days});
 }
 return {score,runs,arrivals,gaps,missing,current:run};
}


// Only extend a user-held copy. Refuse changes of identity, time or content;
// older entries absent from the current import are kept without modification.
export function extendRegimeArchive(previous,current,{consent=false,asOf}={}){
 const prior=readRegimePacket(previous,{consent}),incoming=readRegimePacket(current,{consent});
 req(instant(asOf)!==null&&incoming.length,'검토시각 또는 입력 확인 필요');
 req([...prior,...incoming].every(r=>instant(r.asOf)<=instant(asOf)),'검토시각 이후 판단 포함');
 const scope=r=>JSON.stringify([r.ticker,r.methodVersion]);
 const slot=r=>JSON.stringify([scope(r),instant(r.asOf)]);
 const ids=new Map(prior.map(r=>[r.id,r])),slots=new Map(prior.map(r=>[slot(r),r]));
 const last=new Map();
 for(const r of prior)last.set(scope(r),Math.max(last.get(scope(r))??-Infinity,instant(r.asOf)));
 const evidence=r=>JSON.stringify(r.evidence.map(e=>[e.ground,e.source,e.direction,instant(e.publishedAt),instant(e.availableAt),e.note,e.reliability?[e.reliability.level,e.reliability.basis,instant(e.reliability.assessedAt)]:null]).sort(([a],[b])=>a.localeCompare(b)));
 const additions=[],conflicts=[];
 let identical=0;
 for(const r of incoming){
  const old=ids.get(r.id);
  const fields=[];
  if(old){
   if(slot(old)!==slot(r))fields.push('기록 ID 재사용');
   if(old.candidate!==r.candidate)fields.push('국면');
   if(old.riskScore!==r.riskScore)fields.push('위험점수');
   if(evidence(old)!==evidence(r))fields.push('판단 근거');
  }else if(slots.has(slot(r)))fields.push('동일 시각의 다른 ID');
  else if(instant(r.asOf)<=last.get(scope(r)))fields.push('기존 이력 중간 삽입');
  if(fields.length)conflicts.push({id:r.id,asOf:r.asOf,fields});
  else if(old)identical++;
  else additions.push(r);
 }
 const packet=conflicts.length?null:{format:current.format,records:[...prior,...additions]};
 if(packet){
  readRegimePacket(packet,{consent});
  req(new TextEncoder().encode(JSON.stringify(packet)).length<=2000000,'이력 파일 크기 한도 초과');
 }
 return {packet,priorCount:prior.length,identical,added:packet?additions.length:0,conflicts};
}


// 22-49. Ratings describe the supplied evidence, not a probability of a regime.
// A sensitivity filter cannot suppress an original conflict or change a score.
export function regimeReliability(review,scope='all'){
 req(['all','rated','high-medium','high'].includes(scope),'신뢰도 조회 범위 확인');
 const rows=review.evidence.map(({id,label,record:e})=>{
  const prior=review.previous?.evidence.find(x=>x.ground===id);
  const same=!!(prior&&e&&prior.source===e.source&&instant(prior.publishedAt)===instant(e.publishedAt));
  const level=e?.reliability?.level??null;
  const selected=!!e&&(scope==='all'||scope==='rated'&&!!level||scope==='high-medium'&&['high','medium'].includes(level)||level==='high');
  return {id,label,selected,level,direction:e?.direction??null,source:e?.source??null,
   publishedAt:e?.publishedAt??null,availableAt:e?.availableAt??null,
   basis:e?.reliability?.basis??null,assessedAt:e?.reliability?.assessedAt??null,
   previousLevel:same?prior.reliability?.level??null:null,
   ageDays:e?duration(e.availableAt,review.latest.asOf):null,
   delayDays:e?duration(e.publishedAt,e.availableAt):null};
 });
 const included=rows.filter(x=>x.selected);
 const improving=included.filter(x=>x.direction==='improving').length;
 const worsening=included.filter(x=>x.direction==='worsening').length;
 const mixed=included.filter(x=>x.direction==='mixed').length;
 const groups=new Map();
 for(const x of rows.filter(x=>x.source)){
  const key=JSON.stringify([x.source,instant(x.publishedAt)]);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(x);
 }
 const divergent=[...groups.values()].filter(g=>new Set(g.map(x=>x.level).filter(Boolean)).size>1).map(g=>g.filter(x=>x.level).map(x=>x.id));
 return {rows,scope,selected:included.length,improving,worsening,mixed,unchanged:included.length-improving-worsening-mixed,
  missing:rows.filter(x=>!x.source).length,unrated:rows.filter(x=>x.source&&!x.level).length,
  declarations:groups.size,divergent,originalConflict:review.conflict,
  selectedConflict:included.length?mixed>0||improving>0&&worsening>0:null,
  confidenceScore:null,sourceVerified:false,modelEligible:false};
}
