import {Z1_MARGIN_SOURCE,Z1_MARGIN_SERIES,quarterOrdinal} from '../market/phase15-z1-margin-policy.mjs';
import {Z1_FLOWS,Z1_FLOW_DISPLAY_UNIT,Z1_FLOW_UNIT} from '../market/phase15-z1-flow-policy.mjs';
import {BOK_MEMORY_SERIES,BOK_MEMORY_SOURCE,BOK_MEMORY_PROVIDER} from '../market/phase15-bok-memory-policy.mjs';
import {CDX_LATEST_PUBLIC} from '../market/phase15-cdx-public-daily.mjs';
import {NDX_SIBLIS_REFERENCE,GS_FLOW,CDX_LCH_REFERENCE,CDX_NEW_REPORT,ICI_DOMESTIC} from '../market/phase15-public-gap-followup.mjs';
import {IRATES_CDX_SOURCE,IRATES_CDX_PROVIDER} from '../market/phase15-irates-cdx-policy.mjs';
import {CTA_PUBLIC_REFERENCE,PENSION_PRIOR_REPORTS,PENSION_REPORTS,PENSION_REVISION_REFERENCE} from '../market/phase15-use-followup.mjs';
import {CDX_MATTERFACT_HISTORY,NDX_BOYCE_PE,NDX_NTM_EARNINGS_FORECAST,CNN_PENDING_CLOSE,GPU_EXECUTED_ROLLING,BOFA_CLIENT_FLOW,GPU_RETAIL_OFFER_REFERENCE,GPU_PUBLIC_MTD,NDX_SIBLIS_SEPT,NDX_STERLING_EPS,NDX_CY_ESTIMATE,NASDAQ_NTM,SOX_NTM,CDX_TERMINALFIN,LIPPER_US_EQUITY,CNN_BENZINGA_HISTORY,CNN_CLOSE_CORROBORATION,CNN_CLOSE_REFERENCE,HBM_PUBLIC_METHOD} from '../market/phase15-use-followup.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {adjacentPeriods,pendingReason,publicationDay} from './observation-status.mjs';

const indexUnit='지수 (2020=100)';
function definition(id){
 if(Object.hasOwn(BOK_MEMORY_SERIES,id))return {series:BOK_MEMORY_SERIES[id],monthly:true,
  source:BOK_MEMORY_PROVIDER,url:BOK_MEMORY_SOURCE,unit:indexUnit,note:'국내 생산자물가지수 · 달러 거래가격과 구분'};
 const flow=Object.hasOwn(Z1_FLOWS,id);
 if(!flow&&id!=='margin_debt')return null;
 return {series:flow?Z1_FLOWS[id].series:Z1_MARGIN_SERIES,flow,source:'Federal Reserve Board',
  url:Z1_MARGIN_SOURCE,unit:flow?Z1_FLOW_DISPLAY_UNIT:'USD 백만',
  note:flow?'계절조정 연율 ÷ 4 · 일별 매매와 구분 · 기관·연기금 합산 제외':'가계·비영리 분기말 부채 · FINRA 월말 잔고와 구분'};
}

// Imports may lose the alternativeDefinition flag. Never promote a known
// proxy by changing just its eligibility flag or its display name.
// Match public articles even when exported with tracking links or PDF page anchors.
function referenceSet(values){
 return new Set(values.filter(Boolean).map(referenceKey));
}
function referenceKey(value){
 if(typeof value!=='string'||!/^https?:/.test(value))return value;
 try{
  const url=new URL(value);
  url.hash='';
  for(const key of [...url.searchParams.keys()])if(/^(utm_.*|fbclid|gclid)$/i.test(key))url.searchParams.delete(key);
  url.pathname=url.pathname.replace(/\/$/,'');
  url.searchParams.sort();
  return url.href;
 }catch{return value;}
}
const creditReferences=referenceSet([IRATES_CDX_SOURCE,IRATES_CDX_PROVIDER,CDX_LATEST_PUBLIC.source,CDX_LATEST_PUBLIC.url,CDX_LATEST_PUBLIC.crosscheck,
 ...[CDX_MATTERFACT_HISTORY,CDX_LCH_REFERENCE,CDX_NEW_REPORT,CDX_TERMINALFIN].flatMap(r=>[r.source,r.url])]);
const fundReports=[...LIPPER_US_EQUITY.points,...LIPPER_US_EQUITY.otherVintages,LIPPER_US_EQUITY.priorVintage];
const clientReferences=referenceSet([BOFA_CLIENT_FLOW,BOFA_CLIENT_FLOW.direction,BOFA_CLIENT_FLOW.weekly,BOFA_CLIENT_FLOW.ytd].flatMap(r=>[r.source,r.url]));
const fundReferences=referenceSet([ICI_DOMESTIC.source,ICI_DOMESTIC.url,...fundReports.map(r=>r.url)]);
const valuationReports=referenceSet([...NASDAQ_NTM,...SOX_NTM,NDX_SIBLIS_SEPT,NDX_SIBLIS_REFERENCE,NDX_CY_ESTIMATE,NDX_BOYCE_PE].flatMap(r=>[r.url,r.source]));
const earningsReports=referenceSet([NDX_STERLING_EPS.url,NDX_STERLING_EPS.source,NDX_NTM_EARNINGS_FORECAST.url,NDX_NTM_EARNINGS_FORECAST.source]);
const gpuReferences=referenceSet([...GPU_EXECUTED_ROLLING.points.flatMap(p=>[p.source,p.url]),GPU_RETAIL_OFFER_REFERENCE.source,GPU_RETAIL_OFFER_REFERENCE.url,GPU_PUBLIC_MTD.url]);
const backcasts=referenceSet([HBM_PUBLIC_METHOD.excludedURL]);
// Reject source reports even when a reimport drops its forecast flag.
// Strip link fragments and tracking parameters, keeping the article path.
const articleKey=v=>typeof v==='string'?v.split(/[?#]/,1)[0].replace(/\/$/,''):null;
const forecastArticles=new Set([
 GS_FLOW.url,...CTA_PUBLIC_REFERENCE.points.map(r=>r.url),CTA_PUBLIC_REFERENCE.separate.url,
 PENSION_PRIOR_REPORTS.month.url,PENSION_PRIOR_REPORTS.quarter.url,PENSION_PRIOR_REPORTS.quarter.corroborationUrl,
 PENSION_REVISION_REFERENCE.url,...PENSION_REPORTS.map(r=>r.url)
].map(articleKey).filter(Boolean));
const secondaryCloses=referenceSet([...CNN_PENDING_CLOSE.sources.flatMap(p=>[p.url,p.source+' · CNN 2차 표시']),CNN_BENZINGA_HISTORY.source,...CNN_BENZINGA_HISTORY.points.map(p=>p.url),
 CNN_CLOSE_REFERENCE.source,CNN_CLOSE_REFERENCE.url,CNN_CLOSE_CORROBORATION.source,CNN_CLOSE_CORROBORATION.url]);
const excludedReferences=Object.freeze({
 cdx_ig:creditReferences,cdx_hy:creditReferences,
 nasdaq100_forward_pe:valuationReports,sox_forward_pe:valuationReports,
 nasdaq100_growth_margin:earningsReports,cnn_fear_greed:secondaryCloses,
 hbm_price:backcasts,gpu_price:gpuReferences
});
export function alternativeInput(item){
 const spec=definition(item.id);
 const excluded=excludedReferences[item.id];
 const flowReport=item.id==='algo_buying'||item.id==='pension_buying'||item.id==='retail_buying';
 if(!spec&&!excluded&&!flowReport)return false;
 function differs(r){
  if(!r)return false;
  if((item.id==='institutional_buying'||item.id==='retail_buying')&&
     [r.source,r.sourceUrl,r.url].some(v=>clientReferences.has(referenceKey(v))))return true;
  if(flowReport&&[r.sourceUrl,r.url,r.source].some(v=>forecastArticles.has(articleKey(v))))return true;
  if(excluded)return [r.source,r.sourceUrl,r.url].some(v=>excluded.has(referenceKey(v)));
  if(!spec)return false;
  if((spec.monthly&&r.unit===indexUnit)||(spec.flow&&[Z1_FLOW_DISPLAY_UNIT,Z1_FLOW_UNIT].includes(r.unit)))return true;
  return [r.series,r.seriesId,r.source,r.url,r.sourceUrl,r.basis].some(v=>typeof v==='string'&&(
   v.includes(spec.series)||v.startsWith(spec.url)||
   (item.id==='institutional_buying'&&(fundReferences.has(referenceKey(v))||/\b(?:CFTC|TFF|13874A|209742|Lipper)\b/i.test(v)))));
 }
 return differs(item)||differs(item.binding)||item.rows.some(differs);
}

// Count publication days, not reconstructed vintages. Never emit levels.
export function alternativeEditions(item){
 if(item?.private!==true||item.modelEligible!==false||!item.rows?.length)return null;
 const {id,rows}=item,spec=definition(id);
 if(!spec||item.unit!==spec.unit)return null;
 const {series,source,url,monthly,flow,note}=spec;
 const estimated=!monthly;
 const releases=new Set();
 let pairs=0,undated=0,previous,priorRelease;
 for(const r of rows){
  if(!r||r.source!==source||r.sourceUrl!==url||(r.estimated??item.estimated)!==estimated||
     (r.unit??item.unit)!==spec.unit||!Number.isFinite(r.value)||(!flow&&r.value<=0)||
     !validDay(r.date)||(monthly?!r.date.endsWith('-01'):!Number.isFinite(quarterOrdinal(r.date)))||
     (previous&&previous.date>=r.date)||(flow&&r.rawSaar!=null&&(!Number.isSafeInteger(r.rawSaar)||r.rawSaar/4!==r.value)))return null;
  const release=publicationDay(r);
  if(release===null||(release&&release<r.date))return null;
  if(!release)undated++;
  else releases.add(release);
  if(previous&&release&&release===priorRelease&&!r.breakBefore&&!pendingReason(r)&&!pendingReason(previous)&&
     adjacentPeriods(monthly?'월간':'분기',previous,r))pairs++;
  previous=r;
  priorRelease=release;
 }
 const period=r=>monthly?r.date.slice(0,7):r.date;
 return {series,source,url,cadence:monthly?'월간':'분기',kind:monthly?'보고':'추정',first:period(rows[0]),last:period(previous),
  observations:rows.length,pairs,editions:releases.size,undated,latestRelease:[...releases].sort().at(-1),note};
}
