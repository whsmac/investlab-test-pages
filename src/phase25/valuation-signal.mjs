import {NDX_XTB_REPORT as report} from '../market/phase15-ndx-valuation-report.mjs';
import {byId} from '../market/phase15-registry.mjs';

// This edition is usable only after receipt and before the next US close.
// Never treat the undated 18.9x quote as an observation or backfill a series.
export const valuationAvailableAt=report.checkedAt;
export const valuationExpiresAt='2026-12-29T21:00:00.000Z';
export function valuationWindow(now){
 return +now>=Date.parse(valuationAvailableAt)&&+now<Date.parse(valuationExpiresAt);
}
export function valuationSignal(base,reviewed,now){
 if(base!=='2026-12-28'||reviewed!==report.publishedOn||!valuationWindow(now))return null;
 const [a,b]=report.points.filter(p=>p.asOf);
 if(!(a.asOf<b.asOf&&b.asOf<=base&&a.value>0&&b.value>0))return null;
 const id='nasdaq100_forward_pe',{label,group}=byId.get(id);
 return {id,label,group,source:report.publisher+' · '+reviewed+' 보도',url:report.source,
  date:b.asOf,previousDate:a.asOf,fields:[a.value,b.value],unit:report.unit,
  currentOnly:true,estimated:true,valuationProxy:true,sign:Math.sign(a.value-b.value),
  description:report.definition+' · '+a.asOf+' '+a.value+'배 → '+b.asOf+' '+b.value+'배 · 두 지수 모두 배수 확대를 부담으로 가정 · '+report.limitation};
}

import priorReview from './reviewed-xtb-prior.mjs';
import {NDX_XTB_PRIOR_PE as prior} from '../market/phase15-ndx-valuation-report.mjs';

// Article date only. Do not send this reference to valuationSignal.
export function priorValuation(now){
 const [entry]=priorReview.items;
 if(!(+now>=Date.parse(priorReview.completedAt))||priorReview.items.length!==1||
    entry.checkedAt!==priorReview.completedAt||entry.id!==prior.id||entry.sourceUrl!==prior.url||
    entry.asOf!==null||prior.asOf!==null||entry.kind!==prior.kind)return null;
 return {review:priorReview,url:prior.url,source:prior.source,
  text:[prior.metric,prior.value+prior.unit,prior.kind,prior.publishedOn+' 보도','평가일 미확인',prior.note.replaceAll(';','.')].join(' · ')};
}

import {NASDAQ_DEC17_PE_REPORTS} from '../market/phase15-nasdaq-dec17-pe-report.mjs';

// First recorded on the 1.5 branch. This timestamp is not the valuation date.
export function pairedValuation(now){
 if(!(+now>=Date.parse('2026-12-29T20:46:12Z')))return null;
 const [a,b]=NASDAQ_DEC17_PE_REPORTS;
 if(a.url!==b.url||a.publishedOn!==b.publishedOn||a.asOf||b.asOf||!(a.value>0&&b.value>0))return null;
 return {source:a.source,url:a.url,text:a.publishedOn+' 발간 · '+a.kind+' · 나스닥100 약 '+a.value+'배, S&P 500 약 '+b.value+'배 · 표시값 차이 약 '+(a.value-b.value).toFixed(1)+'배(계산 추정). 평가 기준일·전망 기간·산식 미확인. 일별 배수와 순이익률 입력에서 제외합니다.'};
}
