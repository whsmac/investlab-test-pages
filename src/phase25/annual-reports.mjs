import {validDay} from '../market/phase15-model.mjs';
import {NDX_CY_ESTIMATE,NDX_STERLING_EPS} from '../market/phase15-use-followup.mjs';
import {annual} from './earnings.mjs';

// The snapshot date is not a publication date. Never fill a missing
// margin from per-share earnings growth and total revenue growth.
export function ndxAnnualReport(asOf,record=NDX_CY_ESTIMATE){
 const {asOf:date,url,source}=record;
 if(!validDay(date)||!validDay(asOf)||date>asOf||!source||!url?.startsWith('https://'))return;
 const values=[];
 for(const rows of [record.earnings,record.revenue]){
  if(!Array.isArray(rows))return;
  const matches=rows.filter(row=>Array.isArray(row)&&row[0]===2027);
  if(matches.length!==1||!Number.isFinite(matches[0][1]))return;
  values.push(matches[0][1]);
 }
 const [eps,sales]=values;
 return {date,url,source,eps,sales,detail:date+' 자료 기준 · 성장률 산정일 미확인 · CY2027 자체 추정 · EPS 성장률 '+eps+
  '% · 매출 성장률 '+sales+'% · 컨센서스와 별도 · 순이익률 산출 제외'};
}

export function spAnnualReport(asOf){
 const {published,source,url,target,earnings,revenue,margin}=annual;
 if(!validDay(asOf)||!validDay(published)||published>asOf||target!=='CY2027'||
    ![earnings,revenue,margin].every(Number.isFinite)||!source||!url?.startsWith('https://'))return;
 return {source,url,detail:published+' 발표 · '+target+' 추정 · 이익 성장률 '+earnings+
  '% · 매출 성장률 '+revenue+'% · 순이익률 '+margin+'% · 동일 발표판 중복 집계 제외'};
}

// A provider URL can also be used for other metrics or editions.
export function citesAnnualReport(ref,report){
 return !!report&&ref.comparisons?.some(c=>c.source===report.source&&c.url===report.url&&c.detail===report.detail);
}

// Separate annual EPS estimates from quarterly earnings and net margins.
export function sterlingFacts(asOf,record=NDX_STERLING_EPS){
 const {asOf:date,published,source,url,points}=record;
 if(![date,published,asOf].every(validDay)||date>published||published>=asOf||
    !source||!url?.startsWith('https://')||!Array.isArray(points))return null;
 const facts=[];
 for(const year of [2025,2026,2027]){
  const rows=points.filter(p=>p?.year===year);
  if(rows.length!==1||!Number.isFinite(rows[0].value)||rows[0].estimate!==(year!==2025))return null;
  facts.push([year+'년 '+(rows[0].estimate?'추정':'보고'),rows[0].value+'%']);
 }
 const timing=date+' 기준 · '+published+' 보고 · 연간 EPS 성장률 · 연간 순이익률 미확보';
 return {basis:'Sterling Capital · 연간 EPS 성장률',kind:'보고·추정 · 분기 실적과 별도',
  timing,links:[url],citations:[{url,label:source+' · '+timing}],facts};
}
