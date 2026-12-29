import {byId} from '../market/phase15-registry.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Separate research assumptions. A forecast publication has no observation
// date. The year-end flow assumption affects only the first projected session.
export function scenarioGroups(report,reviewed,now){
 if(report.reviewed!==reviewed||reviewed!=='2026-12-29'||
    !(Date.parse(report.availableAt)<=now.getTime())||report.rows.length!==4)return null;
 const flows=[],chips=[];
 for(const id of ['pension_buying','institutional_buying','dram_price','nand_price']){
  const r=report.rows.find(v=>v.id===id);
  if(!r||!validDay(r.publishedOn)||r.publishedOn>reviewed||r.asOf!==null)return null;
  const {label,group}=byId.get(id),flow=group==='flows';
  if(flow){
   if(r.sourceId!==id||r.kind!=='추정/전망'||r.unit!=='USD 십억'||!Number.isFinite(r.value)||!r.value||
      r.target!==(id==='pension_buying'?'2026-12 월말까지':'2026년 말'))return null;
  }else if(r.sourceId!=='contracts_table'||r.kind!=='전망'||r.unit!=='% QoQ'||r.target!=='2027-Q1'||
    !Array.isArray(r.range)||r.range.length!==2||!r.range.every(Number.isFinite)||
    r.range[0]>r.range[1]||!(r.range[0]*r.range[1]>0))return null;
  const fields=flow?[r.value]:r.range;
  (flow?flows:chips).push({id,label,group,scenario:true,currentOnly:true,estimated:true,
   date:r.publishedOn,previousDate:null,source:r.source,url:r.url,fields,unit:r.unit,
   sign:Math.sign(fields[0]),description:r.target+' · '+r.metric+' · '+r.population+' · '+r.note});
 }
 return [chips,flows];
}

// A cumulative estimate already above the preceding full-year total supports
// a one-sided scenario. A lower partial total cannot show a full-year decline.
export function retailScenario(report,reviewed,now){
 const r=report.retail;
 if(reviewed!==report.reviewed||reviewed!=='2026-12-29'||!(Date.parse(report.availableAt)<=now.getTime())||
    r?.id!=='retail_buying'||r.kind!=='추정'||r.asOf!==null||r.publishedOn!=='2026-12-23'||
    r.target!=='CY2026 기사 시점까지'||r.unit!=='USD 십억'||r.priorYear!==2025||
    !Number.isFinite(r.value)||!Number.isFinite(r.prior)||!(r.value>r.prior&&r.prior>0))return null;
 const {label,group}=byId.get(r.id);
 return {id:r.id,label,group,scenario:true,reportEstimate:true,currentOnly:true,estimated:true,
  date:r.publishedOn,previousDate:null,source:r.source,url:r.url,fields:[r.prior,r.value],unit:r.unit,
  fieldLabels:['2025 연간','2026 보도 시점 누적'],sign:1,
  description:'개인 순매수 추정 · 2025 연간 '+r.prior+' → 2026 보도 시점 누적 '+r.value+' '+r.unit+
   ' · 정확한 누적 종료일·표본 미공개 · 일별 순매수와 구분'};
}
