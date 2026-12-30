// Display already available reference values outside the primary series.
// Never turn an estimate, different population, or month into a daily observation.
import {PUBLIC_FACTS} from './phase15-public-evidence.mjs';
import {FINRA_REFERENCE as F} from './phase15-finra-reference.mjs';
import {isVerifiedTrackerFact} from './phase15-tracker-facts.mjs';
import {reportPoints} from './phase15-report-points.mjs';

export function flowOverviewReference(item,chunks=[],releases=[]){
 const id=item?.id;
 if(id==='margin_debt'){
  const [month,value]=F.rows[0];
  return [{label:'FINRA 공식 월말 차변잔고',value,unit:F.unit,kind:F.kind,basis:month+' 기준월 · 발표일 미표시 · 조회 '+F.checkedOn,source:F.source,url:F.url,note:'Z.1 분기 대안과 별도 · 트래커 원행 미대조'}];
 }
 if(id==='algo_buying'){
  if(isVerifiedTrackerFact(item)){
   return item.reportedFields.filter(f=>Number.isFinite(f.value)).map(f=>({label:f.label,value:f.value,unit:f.unit,kind:'추정/전망',basis:'기준일 '+(item.lastAsOf||'미확인')+' · 보도 '+(item.sourcePublishedOn||'미확인'),source:item.binding.source,url:item.binding.sourceUrl,note:'조건부 전망 · 실제 순매수 아님'}));
  }
  const r=reportPoints({...item,rows:item.rows||[]},'6m',chunks,releases);
  if(r?.view.latest){const x=r.view.latest;return [{label:'미국 주식 1주 횡보 조건부 전망',value:x.value,unit:r.unit,kind:'추정/보도',basis:'보도 '+x.published+' · 원모델 기준일 미확인',source:x.source,url:x.sourceUrl,note:'실제 순매수 아님'}];}
  return [];
 }
 if(!['retail_buying','pension_buying','institutional_buying'].includes(id))return [];
 return PUBLIC_FACTS.filter(r=>r.id===id&&Number.isFinite(r.value)).map(r=>({label:r.metric,value:r.value,unit:r.unit,kind:r.kind,basis:r.target+' · 기준일 '+(r.asOf||'미확인')+' · 보도 '+r.publishedOn,source:r.source,url:r.url,note:r.note}));
}
