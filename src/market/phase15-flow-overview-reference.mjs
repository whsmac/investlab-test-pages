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
 const latest=groups.flatMap(g=>[...g.points.map(p=>p.date),...g.conflicts]).sort().at(-1);
 if(latest){
  const references=groups.flatMap(g=>{
   const p=g.points.find(p=>p.date===latest);
   if(!p)return [];
   return [{label:g.label,value:p.values[0],unit:g.unit,kind:'추정/보도',basis:'보도 '+latest+' · 원모델 기준일 미확인',source:g.source,url:p.evidence[0].url,note:'조건부 전망 · 실제 순매수 아님'}];
  });
  const conflicts=groups.filter(g=>g.conflicts.includes(latest)).length;
  return {references,issue:conflicts?'최신 보도판 동일 시나리오 값 충돌 '+conflicts+'건 · 해당 값 표시 보류':null};
 }
 const {point:x,conflict}=latestReportPointEvidence(item,chunks,releases);
 const references=x?[{label:'미국 주식 1주 횡보 조건부 전망',value:x.value,unit:'십억 USD',kind:'추정/보도',basis:'보도 '+x.published+' · 원모델 기준일 미확인',source:x.source,url:x.sourceUrl,note:'실제 순매수 아님'}]:[];
 return {references,issue:conflict?'최신 보도판 동일 좌표 값 충돌 · 표시 보류':references.length?null:'기존 CTA 보도판 수치 미복원 · 동일 정의 원행 미확보'};
}
export function flowOverviewDetails(item,chunks=[],releases=[],facts=[]){
 return item?.id==='algo_buying'?ctaOverview(item,chunks,releases,facts):{references:flowOverviewReference(item,chunks,releases,facts),issue:null};
}
