import {inheritCuratedEvidence} from './phase15-limited-source.mjs';
import {isVerifiedTrackerFact,inheritTrackerFact} from './phase15-tracker-facts.mjs';
import {VIX_HOLD_DETAIL} from './phase15-vix-policy.mjs';
// Read-only derived display from the canonical input. Never persist a second series or infer a metric basis.
import {periodView,validDay} from './phase15-model.mjs';
import {byId} from './phase15-registry.mjs';
import {referenceSettingsFor} from './phase15-reference-settings.mjs';
import {inflationRates,monthlyReference} from './phase15-analytics.mjs';
const finite=Number.isFinite;
const month=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7))-1;
const good=rows=>Array.isArray(rows)&&rows.every((r,i)=>validDay(r.date)&&finite(r.value)&&(!i||r.date>rows[i-1].date));
const n=v=>finite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
const rate=(label,r)=>label+' '+(r?n(r.value)+'% · 비교 '+r.baseline:'관측 부족');
function hold(item,detail){return {...item,rows:[],status:'보류',detail,analysisNotes:[detail]};}
function prepareInflation(item){
 const rows=item.rows||[],basis=item.valueBasis;
 if(!rows.length)return item;
 if(!good(rows)||item.cadence!=='월간')return hold(item,'물가 원천의 월별 좌표·값 확인 대기');
 if(basis==='yoy-percent')return {...item,unit:'%',analysisNotes:['원천 전년비(%)만 표시 · 전월비/3개월 연율은 지수 레벨 확인 전 산출하지 않음']};
 if(basis!=='monthly-index-level'||rows.some(r=>r.value<=0))return hold(item,'물가 원천의 레벨/전년비 정의 확인 전 현재값·2%선 비교 보류');
 const rates=inflationRates(rows,{basis}),byMonth=new Map();
 const separate=Array.isArray(item.seasonallyAdjustedRows),sa=separate?inflationRates(item.seasonallyAdjustedRows,{basis}):rates;
 const aligned=sa?.asOf===rates?.asOf?sa:null;
 const derivedNotes=[...(item.analysisNotes||[]),rate('전년비',rates?.yoy),rate(separate?'계절조정 전월비':'전월비',aligned?.mom),rate(separate?'계절조정 3개월 연율':'3개월 연율',aligned?.annualized3m)];
 for(const r of rows){const m=month(r.date);if(byMonth.has(m))return hold(item,'동일 기준월 중복 · 판본 선택 대기');byMonth.set(m,r);}
 const annual=[];
 for(const r of rows){const prior=byMonth.get(month(r.date)-12);if(!prior)continue;
  annual.push({...r,value:(r.value/prior.value-1)*100,rawLevel:r.value,comparisonDate:prior.date,breakBefore:annual.length>0&&(month(r.date)!==month(annual.at(-1).date)+1||r.breakBefore===true)});
 }
 // Do not present earlier derived YoY as the latest month's value.
 if(!rates?.yoy||annual.at(-1)?.date!==rows.at(-1).date)return {...item,rows:[],status:'부분 자료',detail:'최신 기준월 전년비 비교값 없음',analysisNotes:derivedNotes};
 return {...item,rows:annual,unit:'%',analysisNotes:['원천 지수 레벨 → 전년비(%) 차트 · 원천 저장본 변경 없음',...derivedNotes]};
}
// An explicitly registered sample method and complete dates are required for a sampled rank.
// Calendar list is supplied by the already approved source contract, never generated here.
export function observedPercentile(rows,spec){
 if(!good(rows)||!rows.length||!spec?.approved||!Array.isArray(spec.expectedDates)||!spec.expectedDates.length||!spec.expectedDates.every((d,i)=>validDay(d)&&(!i||d>spec.expectedDates[i-1])))return null;
 const dates=spec.expectedDates,last=rows.at(-1);
 if(dates.at(-1)!==last.date)return null;
 const selected=rows.filter(r=>r.date>=dates[0]&&r.date<=dates.at(-1));
 if(selected.length!==dates.length||selected.some((r,i)=>r.date!==dates[i]))return null;
 const less=selected.filter(r=>r.value<last.value).length,equal=selected.filter(r=>r.value===last.value).length;
 return {value:(less+equal*.5)/selected.length*100,asOf:last.date,baseline:dates[0],observations:selected.length};
}
export function prepareIndicatorDisplay(raw,period){
 // Raw VIX values require a verified receipt. Yahoo observations are applied separately.
 if(raw.id==='vxn'||raw.id==='vix'&&!isVerifiedTrackerFact(raw))return {...(byId.get(raw.id)||raw),rows:[],status:'보류',lastAsOf:null,version:null,collectedAt:null,lastSuccessAt:null,sourcePublishedOn:null,sourceReportGeneratedOn:null,estimated:null,detail:raw.id==='vix'?VIX_HOLD_DETAIL:'개인·비상업·오프라인 연구 한정 — 웹 값·차트 제외',referenceHistory:referenceSettingsFor(raw.id).history,analysisNotes:[]};
 const settings=referenceSettingsFor(raw.id);
 let item=raw.kind==='inflation'?prepareInflation(raw):raw;
 const rows=item.rows||[],latest=rows.at(-1),notes=[...(item.analysisNotes||[])],references=settings.lines;
 if(item.kind==='points'&&latest&&good(rows)){
  // Use recorded design cutoffs; only relative location is asserted, not additional tracker zone names.
  const low=references.find(r=>r.key==='lower'),high=references.find(r=>r.key==='upper');
  if(low&&high){notes.push(latest.value<=low.value?low.value+' 기준선 이하':latest.value>=high.value?high.value+' 기준선 이상':low.value+'~'+high.value+' 기준선 사이');
   if(latest.value<=low.value||latest.value>=high.value)notes.push('설계 구간: '+(latest.value<=low.value?low.label:high.label));}
  const percentile=observedPercentile(rows,item.percentileSpec);
  notes.push(percentile?'확인된 표본 백분위 '+n(percentile.value)+'% · '+percentile.baseline+'~'+percentile.asOf+' · '+percentile.observations+'개':'과거 백분위: 승인된 표본 기간·완전성 확인 대기');
 }
 if(item.kind==='multiple'){
  const ref=references.find(r=>r.dynamic==='10y-average');
  // Do not silently resample a daily/irregular source or use an inadequate short sample.
  const spec=item.referenceSpec,avg=ref&&spec?.approved===true&&spec.sampling==='monthly'&&spec.years===10&&item.cadence==='월간'?monthlyReference(rows,10):null;
  if(avg){Object.assign(ref,{value:avg.average,asOf:avg.asOf,baseline:avg.baseline,observations:avg.observations});notes.push('10년 평균 대비 '+n(latest.value-avg.average)+'배 · '+avg.baseline+'~'+avg.asOf+' · '+avg.observations+'개월');}
  else if(ref)notes.push('10년 평균: 원천 표본 정의와 실제 120개월 연속 관측 확인 대기');
 }
 if(item.kind==='flow'&&latest){
  const v=periodView(item,rows,period),f=v.flow;
  notes.push(f?'선택 기간 누적 '+n(f.total)+' '+f.unit+' · '+f.start+'~'+f.end+(f.estimated?' · 추정 포함':'')+' · 부호 전환 '+(f.crossings.length?f.crossings.join(', '):'없음'):'수급 누적·부호 전환: '+v.status);
 }

 return inheritCuratedEvidence(raw,inheritTrackerFact(raw,{...item,references,referenceHistory:settings.history,analysisNotes:notes}));
}

