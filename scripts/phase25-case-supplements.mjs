// Public 1.5 excerpts only. A report can describe a different maturity,
// forecast horizon or measure. Never substitute these for v3 observations.
import {validDay} from '../src/market/phase15-model.mjs';
import {CDX_MATTERFACT_HISTORY as cdx,PENSION_PRIOR_REPORTS,PENSION_NOVEMBER_REPORT,
 NDX_Q3_PRESEASON,NDX_Q2_EARNINGS_RELEASES,NDX_Q3_OFFICIAL_REPORTS} from '../src/market/phase15-use-followup.mjs';
import {FACTSET_GROWTH_PRIOR_COORDS} from '../src/market/phase15-factset-growth-prior-local-report.mjs';

const reports=new Map();
function add(id,r,date,metric,value,unit,scope){
 const {source,url,kind,published=r.publishedOn}=r;
 if(!validDay(date)||!validDay(published)||date>published||!source||!url?.startsWith('https://')||
    !kind||value!==null&&!Number.isFinite(value))throw Error(id+' 별도 보관 자료 확인 필요');
 if(!reports.has(id))reports.set(id,[]);
 reports.get(id).push({id,date,metric,value,unit,scope,source,url,kind,published});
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
add(ndx,NDX_Q3_PRESEASON,NDX_Q3_PRESEASON.published,'2026-Q3 발표 전 EPS 성장률 전망(약)',
 NDX_Q3_PRESEASON.epsGrowthApprox,'%','보도일 기준 · 산정일 미확인 · 순이익률 아님');
for(const r of NDX_Q2_EARNINGS_RELEASES){
 add(ndx,r,r.asOf??r.published,r.quarter+' 이익 성장률',r.growth,'%',r.basis);
}
for(const r of NDX_Q3_OFFICIAL_REPORTS){
 for(const [field,label] of [['epsGrowth','EPS'],['revenueGrowth','매출']])
  add(ndx,r,r.asOf,r.quarter+' '+label+' 성장률',r[field],'%','발표 진행 중 · 연간 순이익률 아님');
}
// Only public page coordinates. No private FactSet values are read or inferred.
for(const r of FACTSET_GROWTH_PRIOR_COORDS){
 if(r.basis!=='report-date'||r.metric!=='earnings'||r.target!=='CY2027')continue;
 add('sp500_growth_margin',{source:'FactSet Earnings Insight',url:r.url+'#page='+r.page,
  kind:'추정 자료 위치만 확인',published:r.reportDate},r.asOf,'CY2027 이익 성장률 전망',null,'',
  '공개 문서 위치 · 개인 보관 수치 제외 · 순이익률 미확인');
}

export function caseSupplements(id,{start,end},asOf){
 if(!validDay(start)||!validDay(end)||!validDay(asOf)||start>=end||end>asOf)return [];
 return (reports.get(id)??[]).filter(p=>p.date>=start&&p.date<=end&&p.published<=asOf)
  .map(p=>({...p,timing:p.published>end?'종료일 이후 공개':p.published===end?
   '종료일 공개 · 마감 전 여부 미확인':'종료일 전 공개'}));
}
