// Display-only checks against stored 1.5 documents. A repeated citation is
// not independent confirmation, and bounds must never become point inputs.
import {WTS_SOX_REPORT as wts} from '../src/market/phase15-sox-wts-public-reference.mjs';
import {GS_FLOW,PUBLIC_GAP_REFS} from '../src/market/phase15-public-gap-followup.mjs';
import {HBM_GB_REPORTS,PENSION_MID_REVISION} from '../src/market/phase15-use-followup.mjs';
import {ndxReferences} from '../src/market/phase15-muse-b224-evidence.mjs';
import {hyPrior,hyPriorPct} from '../src/phase25/tracker-references.mjs';
import {annual} from '../src/phase25/earnings.mjs';

export function reportCheck(id,ref){
 if(!ref||ref.afterCutoff||ref.conflict)return;
 const {date,display,kind,source,url:path}=ref;
 const published=ref.release?.published;
 function check(ok,basis,scope,extra={}){
  if(!ok)throw Error(id+' 보관 보고서 기준·표시 불일치');
  return {date,published,source,path,kind,basis,scope,display,status:'저장 보고서 표시 일치',...extra};
 }
 if(id==='sox_forward_pe'&&path===wts.url){
  const row=wts.rows.find(r=>r.asOf===date&&r.precision==='day');
  if(!row)return;
  return check(row.comparison==='strictly-below'&&published===wts.publishedOn&&
   kind===wts.kind&&display===row.value+wts.unit+' 미만','평가 기준일','정확한 배수 미확인',
   {upperExclusive:row.value,unit:wts.unit});
 }
 if(id==='hbm_price'){
  const row=HBM_GB_REPORTS.find(r=>r.date===date&&r.url===path);
  if(!row)return;
  return check(published===row.date&&row.low<row.high&&display===row.low+'~'+row.high+' USD/Gb'&&kind==='보고/추정',
   '보도일','Gb당 보도 범위 · 스택 계약가와 분리',{lower:row.low,upper:row.high,unit:'USD/Gb'});
 }
 if(id==='hy_spread'){
  const row=PUBLIC_GAP_REFS.hy_spread;
  if(date!==row.asOf||path!==row.url)return;
  const prior=hyPrior?.asOf;
  const comparison=prior<hyPrior?.publicationDate&&hyPrior.publicationDate<=date?
   {prior,date,from:hyPriorPct,to:row.value,unit:row.unit,changeUnit:'bp',
    delta:Math.round(row.value*100)-Math.round(hyPriorPct*100),
    basis:'ALFRED '+hyPrior.publicationDate+' 발표판 대비 · 현재 발표일 미확인',
    source:hyPrior.source,url:hyPrior.url}:undefined;
  return check(display===row.value+' '+row.unit&&kind===row.kind&&row.unit==='%'&&
   Number.isFinite(row.value)&&Number.isFinite(hyPriorPct),'관측일','발표일 미확인 · 이전 발표판과 별도',
   {unit:row.unit,comparison});
 }
 if(['retail_buying','pension_buying'].includes(id)&&path===GS_FLOW.url){
  const retail=id==='retail_buying';
  const amount=retail?GS_FLOW.retail:GS_FLOW.pension;
  return check(published===GS_FLOW.date&&kind==='추정'&&display===amount+' 십억 USD'&&
   (retail?date===published:date===PENSION_MID_REVISION.date&&amount===PENSION_MID_REVISION.value),
   retail?'보도일':'모델 기준일',retail?'연간 누적 추정 · 종료일 미확인':'연말 매수 전망 · 체결액 아님');
 }
 if(id==='sp500_growth_margin'&&source==='FactSet Earnings Insight'&&published===annual.published){
  return check(date===published+' 발표'&&kind==='추정/전망'&&display==='순이익률 '+annual.margin+'%',
   '발표일',annual.target+' 순이익률 전망 · 이익 성장률과 구분',{relatedUrl:annual.url});
 }
 if(id==='nasdaq100_growth_margin'){
  const row=ndxReferences.find(r=>r.url===path&&r.title.includes('CY2027 연간 EPS'));
  if(!row)return;
  return check(row.basis.startsWith(published+' 보도')&&date===published+' 보도'&&kind==='추정/전망'&&display==='EPS 성장률 '+row.value,
   '보도일','CY2027 EPS 성장률 전망 · 지수 순이익률 미확보');
 }
}
