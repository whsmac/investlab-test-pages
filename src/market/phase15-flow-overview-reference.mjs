// Display already available reference values outside the primary series.
// Never turn an estimate, different population, or month into a daily observation.
import {PUBLIC_FACTS} from './phase15-public-evidence.mjs';
import {FINRA_REFERENCE as F} from './phase15-finra-reference.mjs';
import {isVerifiedTrackerFact} from './phase15-tracker-facts.mjs';
import {reportTimelines} from './phase15-report-timelines.mjs';
import {latestReportPointEvidence} from './phase15-report-points.mjs';

export function flowOverviewReference(item,chunks=[],releases=[],facts=[]){
 const id=item?.id;
 if(id==='margin_debt'){
  const [month,value]=F.rows[0];
  return [{label:'FINRA 공식 월말 차변잔고',value,unit:F.unit,kind:F.kind,basis:month+' 기준월 · 발표일 미표시 · 조회 '+F.checkedOn,source:F.source,url:F.url,note:'Z.1 분기 대안과 별도 · 트래커 원행 미대조'}];
 }
 if(id==='algo_buying')return ctaOverview(item,chunks,releases,facts).references;
 if(!['retail_buying','pension_buying','institutional_buying'].includes(id))return [];
 return PUBLIC_FACTS.filter(r=>r.id===id&&Number.isFinite(r.value)).map(r=>({label:r.metric,value:r.value,unit:r.unit,kind:r.kind,basis:r.target+' · 기준일 '+(r.asOf||'미확인')+' · 보도 '+r.publishedOn,source:r.source,url:r.url,note:r.note}));
}

function ctaOverview(item,chunks,releases,facts){
 if(isVerifiedTrackerFact(item)){
  const references=item.reportedFields.filter(f=>Number.isFinite(f.value)).map(f=>({label:f.label,value:f.value,unit:f.unit,kind:'추정/전망',basis:'기준일 '+(item.lastAsOf||'미확인')+' · 보도 '+(item.sourcePublishedOn||'미확인'),source:item.binding.source,url:item.binding.sourceUrl,note:'조건부 전망 · 실제 순매수 아님'}));
  return {references,issue:references.length?null:'기존 CTA 보도판 수치 미확인'};
 }
 // Same report date, different scenarios remain separate. A conflict in the
 // newest coordinate is not a license to promote an older one.
 const groups=reportTimelines(facts.filter(f=>f.id===item.id&&f.kind==='scenario-estimate'&&f.asOf===null&&f.sourceDate&&f.unit==='USD 십억'));
 const reportLatest=groups.flatMap(g=>[...g.points.map(p=>p.date),...g.conflicts]).sort().at(-1);
 const {point:x,latestDate:localLatest,conflict}=latestReportPointEvidence(item,chunks,releases);
 // Both are reported forecasts, not actual flows or equivalent observations.
 // Select the latest literal report date across the two existing lanes, but
 // keep same-day reports from different sources separate. Never hide a newer
 // conflict by falling back to an older report from the other lane.
 const latest=[reportLatest,localLatest].filter(Boolean).sort().at(-1);
 if(!latest)return {references:[{
  label:'미국 주식 1개월 횡보 문맥 조건부 전망',value:16.5,unit:'USD 십억',kind:'추정/보도',
  basis:'보도 2026-12-22 · 원모델 기준일 미확인',source:'Hedgeweek · Goldman Sachs 거래데스크 보도',
  url:'https://hedgeweek.com/news/hedge-funds-and-ctas-support-s-p-500-rebound-goldman-sachs-says',
  note:'기존 12/29 공개 참고 수집분 · 정확한 조건 원표 미확인 · 실제 순매수 아님'
 }],issue:'동일 정의 CTA 일별 원행 미확보 · 본인 보도판 미복원'};
 const references=[],issues=[];
 if(reportLatest===latest){
  for(const g of groups){
   const p=g.points.find(p=>p.date===latest);
   if(p)references.push({label:g.label,value:p.values[0],unit:g.unit,kind:'추정/보도',basis:'보도 '+latest+' · 원모델 기준일 미확인',source:g.source,url:p.evidence[0].url,note:'조건부 전망 · 실제 순매수 아님'});
  }
  const conflicts=groups.filter(g=>g.conflicts.includes(latest)).length;
  if(conflicts)issues.push('최신 보도판 동일 시나리오 값 충돌 '+conflicts+'건 · 해당 값 표시 보류');
 }
 if(localLatest===latest){
  if(x)references.push({label:'미국 주식 1주 횡보 조건부 전망',value:x.value,unit:'십억 USD',kind:'추정/보도',basis:'보도 '+x.published+' · 원모델 기준일 미확인',source:x.source,url:x.sourceUrl,note:'실제 순매수 아님'});
  if(conflict)issues.push('최신 Tickmill 보도판 동일 좌표 값 충돌 · 표시 보류');
 }
 return {references,issue:issues.length?issues.join(' · '):null};
}
export function flowOverviewDetails(item,chunks=[],releases=[],facts=[]){
 return item?.id==='algo_buying'?ctaOverview(item,chunks,releases,facts):{references:flowOverviewReference(item,chunks,releases,facts),issue:null};
}
