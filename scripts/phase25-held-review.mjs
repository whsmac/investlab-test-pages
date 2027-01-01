import {dashboardReports} from '../src/phase25/dashboard-valuation.mjs';
import {comparisonStatus} from '../src/phase25/comparison-evidence.mjs';
// Check both sides against the pinned 1.5 release, independently of the display text.
import {conflictEvidence} from './phase25-conflict-audit.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

export function heldReview(d,asOf,modules){
 const {id,changeAudit,comparison}=d;
 const {context,supplement}=changeAudit;
 if(!comparison.hold)return Array(7).fill('');
 const fail=()=>{throw Error(id+' 1.5 별도 비교 근거 확인 필요')};
 if(d.used||d.observation||!!context===!!supplement)fail();
 const {a,b,basis}=context??supplement;
 const {follow:f,history,dashboard,preview2027:annual,chip}=modules;
 const after=[a,b].some(p=>p.published>asOf);
 if(context&&context.afterCutoff!==after)fail();
 if(supplement&&(a.date>=b.date||after))fail();
 const check=(p,q,unit)=>{
  if(!q||!p.date||p.date!==q.date||p.date>asOf||!Number.isFinite(p.value)||p.value!==q.value||
     !p.url||p.url!==(q.sourceUrl??q.url)||p.published!==q.published||
     (p.published&&(!validDay(p.published)||p.published<p.date))||
     (p.unit??supplement?.unit)!==unit)fail();
 };
 let [detail,link]=conflictEvidence(d,asOf,modules);
 if(id==='cnn_fear_greed'){
  const c=f.CNN_CLOSE_CORROBORATION,points=f.CNN_BENZINGA_HISTORY.points;
  const prior=points.findLast(p=>p.date<c.asOf);
  const current=points.find(p=>p.date===c.asOf);
  if(!prior||!current||current.value!==c.value||current.url!==c.url||current.published!==c.published||
    c.asOf>asOf||prior.value===c.prior||!d.reference.conflict)fail();
  check(a,prior,'점');
  check(b,{date:prior.date,published:c.published,value:c.prior,url:c.url},'점');
 }else if(id==='sox_forward_pe'){
  const pair=dashboardReports('SOX',asOf,f).slice(-2);
  check(a,pair[0],'배');
  check(b,pair[1],'배');
  if(a.date>=b.date||a.url===b.url)fail();
 }else if(id==='pension_buying'){
  const p=f.PENSION_MID_REVISION;
  if(p.target!==p.alternate.target||p.modelDateSource.published>asOf)fail();
  check(a,p,'십억 USD');
  check(b,p.alternate,'십억 USD');
  link=p.modelDateSource.url;
 }else if(id==='sp500_growth_margin'){
  const point=value=>({date:annual.published,published:annual.published,url:annual.url,value});
  if(annual.target!=='CY2027'||a.label!=='이익 성장률'||b.label!=='순이익률')fail();
  check(a,point(annual.earningsGrowth),'%');
  check(b,point(annual.netMargin),'%');
 }else if(id==='nasdaq100_growth_margin'){
  const n=f.NDX_CY_ESTIMATE;
  const point=rows=>({date:n.asOf,url:n.url,value:rows.find(([y])=>y===2027)?.[1]});
  if(a.label!=='EPS 성장률'||b.label!=='매출 성장률')fail();
  check(a,point(n.earnings),'%');
  check(b,point(n.revenue),'%');
 }else if(id==='btc'){
  const ref=history.publicIndexReference(id,'3y');
  for(const p of [a,b])check(p,ref.points.find(q=>q.date===p.date),ref.unit);
 }else if(id==='retail_buying'){
  const {points,published,url}=f.RETAIL_REPORT;
  for(const [i,p] of [a,b].entries())check(p,{...points[i],published,url},'십억 USD');
 }else if(id==='hbm_price'){
  if(chip.kind!=='추정'||chip.spec!=='HBM3E 36GB 12-Hi 스택 계약가격(LTA)')fail();
  for(const p of [a,b])check(p,{...chip.points.find(q=>q.date===p.date),published:p.date},chip.unit);
 }else if(id==='cpi_core'||id==='cpi_headline'){
  const ref=dashboard.dashboardReference({id},'1Y');
  if(ref.unit!=='%'||b.date!==d.reference.date||a.date!==(Number(b.date.slice(0,4))-1)+b.date.slice(4))fail();
  for(const p of [a,b]){
   const matches=ref.points.filter(q=>q.date.startsWith(p.date+'-'));
   if(matches.length!==1)fail();
   check(p,{...matches[0],date:p.date,url:ref.url,published:p===b?d.connection.release?.published:undefined},'%p');
  }
 }else if(!detail)fail();
 const {kind,timing}=comparisonStatus(id,[a,b],asOf);
 const describe=p=>[p.label,p.date,kind,p.value+' '+(p.unit??(supplement?.unit==='%p'?'%':supplement?.unit)),
  p.published&&'발표·보도 '+p.published].filter(Boolean).join(' ');
 return [detail||basis,link,describe(a),a.url,describe(b),b.url,timing];
}
