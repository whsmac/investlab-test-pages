import {validDay} from '../market/phase15-model.mjs';
import {PENSION_MID_REVISION,PENSION_REVISION_REFERENCE} from '../market/phase15-use-followup.mjs';

// Publication of an amount and confirmation of its model date are separate events.
export function modelDateReceipt(report,asOf){
 const date=report.modelAsOf??report.date;
 const published=report.published??report.date;
 const proof=report.modelDateSource;
 if(![date,published,proof?.published,asOf].every(validDay)||date>published||
    proof.published<date||published>asOf||proof.published>asOf||
    !proof.source||!proof.url?.startsWith('https://'))return;
 return {date,...proof};
}

export function pensionEditions(asOf){
 if(!validDay(asOf))return;
 const mid=PENSION_MID_REVISION,b=mid.alternate;
 const revised=PENSION_REVISION_REFERENCE.published<=asOf;
 const a=revised?PENSION_REVISION_REFERENCE:mid;
 const proof=revised?undefined:modelDateReceipt(mid,asOf);
 if((!revised&&!proof)||a.target!==b.target||a.url===b.url||
    ![a,b].every(p=>validDay(p.date)&&validDay(p.published)&&validDay(p.target)&&
     p.date<=p.published&&p.published<=asOf&&p.date<=p.target&&
     Number.isFinite(p.value)&&p.url?.startsWith('https://')))return;
 return {a,b,proof};
}

// TokenPost carried one total and two components. The original model
// date was established later and is not the date the amount was reported.
export function pensionBreakdown(fact,asOf,revision=PENSION_REVISION_REFERENCE){
 const b=revision.priorBreakdown;
 if(fact.id!=='pension_buying'||fact.url!==b.url)return;
 const dated=validDay(revision.published)&&validDay(revision.priorDate)&&
  revision.priorDate<=b.published&&b.published<=revision.published&&(!asOf||validDay(asOf)&&revision.published<=asOf)&&
  revision.prior===fact.value;
 const timing=dated?revision.priorDate+' 전망 추정 내역 ('+revision.published+' 후속 보도 기준)':'모델 기준일 미확인 · 전망 추정 내역';
 const values=[b.monthly,b.quarterly,fact.value];
 if(!validDay(b.published)||fact.publishedOn!==b.published||!validDay(revision.target)||
    fact.target!==revision.target.slice(0,7)+' 연말까지'||fact.unit!=='USD 십억'||
    !values.every(v=>Number.isFinite(v)&&v>=0))return {detail:'구성액 단위·기간 확인 보류'};
 const sum=b.monthly+b.quarterly;
 const check=sum===fact.value?'보도 총액 일치':'보도 총액과 불일치 · 비교 보류';
 // The archived 12/18 fact marks the 12/28 republication as the same estimate.
 const link=(!asOf||validDay(asOf)&&asOf>='2026-12-28')?fact.corroboration?.[0]:undefined;
 return {detail:revision.target+' 대상 · '+timing+' · 월말 매수 '+b.monthly+' · 분기말 매수 '+b.quarterly+
  ' 십억 USD · 구성액 합계 '+sum+' 십억 USD (계산) · '+check+' · 기존 전망의 구성액으로 중복 합산 제외',
  ...(link?.startsWith('https://')&&link!==fact.url&&{comparisonSource:'Yahoo Finance 2026-12-28 재보도 · 추가 관측 제외',comparisonUrl:link})};
}
