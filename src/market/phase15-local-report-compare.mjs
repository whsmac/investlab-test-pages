// B166: local report-edition comparisons separate from actual flow/history and
// existing private DB facts. Only an identical, known conditional report basis
// can be compared. No prices or input rows are returned to the UI/persisted.
import {compareExpandedReportEditions} from './phase15-local-edition-compare.mjs';
import {CTA_MONTHLY_PRIOR_SOURCES,ctaScenarioEvidence} from './phase15-cta-monthly-local-report.mjs';
import {CTA_PRIOR_SOURCES} from './phase15-cta-prior-editions-local-report.mjs';
import {validDay} from './phase15-model.mjs';
const names={flat:'횡보',up:'상승',down:'하락'};
const scenarios=['flat','up','down'];
const fields=['id','label','source','unit','kind','target','asOf','sourceDate','dateKind','url'];
function coordinate(report,scenario,horizon){
 const evidence=ctaScenarioEvidence(report,horizon),shock=horizon==='1w'?report.shockPct:evidence?.shockPct;
 const sign=scenario==='up'?'+':'-';
 let suffix;
 if(scenario==='flat')suffix='가격 횡보';
 else if(Number.isFinite(shock))suffix=sign+shock+'%, 1 표준편차';
 else if(evidence&&evidence.shockPct===null)suffix=sign+(scenario==='up'?evidence.upSd:evidence.downSd)+' 표준편차, % 미기재';
 else return null;
 return {id:'algo_buying',label:'미국 주식 '+(horizon==='1w'?'1주':'1개월')+' · '+names[scenario]+' ('+suffix+')',source:'Tickmill · Goldman Sachs 모델 추정(보고)',unit:'USD billion',kind:'scenario-estimate',target:'US equities · '+horizon,asOf:null,sourceDate:report.publishedOn,dateKind:'보도일',url:report.url};
}
const specs=(sources,horizon)=>Object.freeze(sources.flatMap(s=>scenarios.map(scenario=>coordinate(s,scenario,horizon))).filter(Boolean).map(Object.freeze));
export const CTA_PRIOR_COMPARE_SPECS=specs(CTA_PRIOR_SOURCES,'1w');
export const CTA_MONTHLY_PRIOR_COMPARE_SPECS=specs(CTA_MONTHLY_PRIOR_SOURCES,'1m');
function matches(f,c){return !!f&&fields.every(k=>f[k]===c[k]);}
function localEditionRows(view,sources,horizon){
 if(view?.status!=='ready'||!Array.isArray(view.rows)||view.rows.length!==sources.length)return null;
 if(!view.rows.every((r,i)=>r&&Object.entries(sources[i]).every(([k,v])=>r[k]===v)&&Array.isArray(r.scenarios)&&r.scenarios.length===3&&r.scenarios.every((v,k)=>v?.scenario===scenarios[k]&&Number.isFinite(v.valueUsdBillion)&&v.reportedDecimalPlaces===(horizon==='1w'&&i===0&&k===2?3:2)&&Number(v.valueUsdBillion.toFixed(v.reportedDecimalPlaces))===v.valueUsdBillion)))return null;
 return view.rows;
}
function compareCta(tracker,view,sources,horizon,id,label){
 const rows=localEditionRows(view,sources,horizon);if(!rows)return null;
 const byDay=new Map();
 for(const f of tracker){if(f?.id!=='algo_buying'||f.asOf!==null||!validDay(f.sourceDate))continue;const a=byDay.get(f.sourceDate)||[];a.push(f);byDay.set(f.sourceDate,a);}
 const counts={same:0,different:0,conflict:0,invalid:0,basisGap:0,localOnly:0,withheld:0},coordinates=[];
 for(const row of rows)for(const v of row.scenarios){
  const c=coordinate(row,v.scenario,horizon);
  if(!c){counts.withheld++;coordinates.push({date:row.publishedOn,label:names[v.scenario],status:'withheld',reason:'상승·하락 가정 폭 미기재'});continue;}
  const candidates=byDay.get(row.publishedOn)||[],exact=candidates.filter(f=>matches(f,c));
  let status;
  if(!exact.length)status=candidates.length?'basisGap':'localOnly';
  else if(exact.some(f=>!Array.isArray(f.values)||f.values.length!==1||!Number.isFinite(f.values[0])))status='invalid';
  else{const vals=new Set(exact.map(f=>f.values[0]));status=vals.size>1?'conflict':vals.has(v.valueUsdBillion)?'same':'different';}
  counts[status]++;coordinates.push({date:row.publishedOn,label:c.label,status,reason:null});
 }
 const sourceRows=rows.reduce((n,r)=>n+r.scenarios.length,0);
 return {id,label,sourceRows,eligibleRows:sourceRows-counts.withheld,counts,coordinates,numericCompared:counts.same+counts.different>0};
}
export function compareLocalReportEditions(tracker,{ctaPrior,ctaMonthlyPrior,ctaMonthly,ssdPostquarter,ddr5Public,memorySameProduct,factsetQuarterly,factsetGrowthPrior,hbmVendor}={}){
 if(!Array.isArray(tracker))throw Error('개인 보도판 누적 대조 형식');
 const groups=[
  compareCta(tracker,ctaPrior,CTA_PRIOR_SOURCES,'1w','cta-prior-b165','CTA 미국 1주 이전 보도판'),
  compareCta(tracker,ctaMonthlyPrior,CTA_MONTHLY_PRIOR_SOURCES,'1m','cta-monthly-b178','CTA 미국 1개월 이전 보도판')
 ].filter(Boolean);
 // These receipts remain useful evidence, but their missing scenario magnitudes,
 // approximate comparators, product mismatches or absent rates bar numeric matches.
 if(ctaMonthly?.status==='ready'&&Array.isArray(ctaMonthly.rows)&&ctaMonthly.rows.length===3)groups.push({id:'cta-monthly-b155',label:'CTA 미국 1개월 보도판',sourceRows:3,eligibleRows:0,numericCompared:false,reason:'횡보 문맥 및 상승·하락 가정 폭/원메모 미확인 · 정확한 동일 조건 수치 대조 보류'});
 if(ssdPostquarter?.status==='ready'&&Array.isArray(ssdPostquarter.rows)&&ssdPostquarter.rows.length===3)groups.push({id:'ssd-postquarter-b164',label:'기업용 SSD 사후 보도판',sourceRows:3,eligibleRows:0,numericCompared:false,reason:'Q1 비교 기준 미명시 근사값 · Q2 방향만 · Q3 근사값이며 Q2/3 NAND 전체와 다른 품목 · 정식 계약 범위와 숫자 대조 금지'});
 if(ddr5Public?.status==='ready'&&Array.isArray(ddr5Public.rows)&&ddr5Public.rows.length===4)groups.push({id:'ddr5-public-b170',label:'서버 DDR5 공개표',sourceRows:4,eligibleRows:0,numericCompared:false,reason:'혼합 서버 DRAM과 품목 불일치 · 보고/추정/전망 별도 · 동일 11칸 수치 대조 금지'});
 groups.push(...compareExpandedReportEditions(tracker,{memorySameProduct,factsetQuarterly,factsetGrowthPrior,hbmVendor}));
 return {groups,sourceRows:groups.reduce((n,g)=>n+g.sourceRows,0),eligibleRows:groups.reduce((n,g)=>n+g.eligibleRows,0),numericComparedGroups:groups.filter(g=>g.numericCompared).length,formalAccepted:0,formalResult:null,merged:false};
}
