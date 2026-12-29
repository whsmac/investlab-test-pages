import {CDX_PUBLIC_DAILY as daily} from '../market/phase15-cdx-public-daily.mjs';
import {byId} from '../market/phase15-registry.mjs';

// B258 commit time, not the provider's publication time. The previous
// displayed bp figures are public references from B248 (IG) and B223 (HY).
export const creditAvailableAt='2026-12-29T13:49:19.000Z';
export function creditSignals(date,reviewed,now,precise=false){
 if(daily.asOf!==date||daily.checkedOn!==reviewed||now.toISOString().slice(0,10)!==reviewed||
    now.getTime()<Date.parse(creditAvailableAt))return null;
 const [ig,hy]=daily.rows;
 if(ig.id!=='cdx_ig'||ig.unit!=='bp'||hy.id!=='cdx_hy'||hy.unit!=='가격 포인트'||
    hy.spreadUnit!=='bp'||![ig.value,hy.equivalentSpread].every(v=>Number.isFinite(v)&&v>0))return null;
 if(precise&&(date!=='2026-12-28'||reviewed!=='2026-12-29'))return null;
 return [[ig,56.1,ig.value],[hy,346,hy.equivalentSpread]].map(([row,prior,value])=>{
  const estimated=row.id==='cdx_hy';
  // B248/B223 and B258 display IG to tenths, HY to units then tenths.
  // Assume nearest rounding only for these editions. This is not a bid/ask range.
  const delta=Math.round(Math.abs(value-prior)*100);
  const allowance=estimated?55:10;
  const strength=delta?Math.max(0,delta-allowance)/delta:0;
  const note=precise?' · 제안 v54 · 표시 정밀도 기준 반올림 가정 ±'+allowance/100+'bp(두 시점 합계) · 신호 반영 '+(100*strength).toFixed(1)+'%':'';
  return {...(precise?{strength}:{}),id:row.id,label:byId.get(row.id).label,group:'risk',date,previousDate:'2026-12-24',
   source:daily.source,url:daily.url,estimated,currentOnly:true,unit:'bp',fields:[prior,value],
   sign:precise&&!strength?0:Math.sign(prior-value),description:(estimated?'HY 거래가격 '+hy.value+'pt 보고 · 등가 스프레드 환산 추정':'IG 거래 스프레드 중앙값 보고')+
    ' · '+prior+' → '+value+'bp · 공개 표본, 공식 지수 마감 호가 미확인'+note};
 });
}

export function creditBrief(end){
 if(end!==daily.asOf)return null;
 const [ig,hy]=daily.rows;
 return {source:daily.source,url:daily.url,date:daily.asOf,checked:daily.checkedOn,
  text:'CDX 5년 공개 거래 표본 · IG 중앙값 '+ig.value+'bp 보고 · HY 가격 '+hy.value+
   'pt 보고 / 등가 스프레드 '+hy.equivalentSpread+'bp 환산 추정 · 공식 지수 마감 호가 미확인'};
}

// 1.5 B603 (92604b69). No daily quote or observation date is inferred.
export function weeklyCreditReference(now){
 if(!(+now>=Date.parse('2026-12-29T22:20:21Z')))return null;
 return {source:'Columbia Threadneedle Investments · In Credit',
  url:'https://docs.columbiathreadneedle.com/documents/In%20Credit%20_14_12_26.pdf?inline=true#page=3',
  text:'2026-12-14 발표 · CDX IG 5년 60.9bp, 전주 대비 +1.5bp 보고. 12월 11일 주간 종료는 추정이며 관측일·호가 시각·시리즈·버전은 미확인입니다. 같은 문서의 ICE BofA 글로벌 고수익 채권 지수는 CDX HY에서 제외했습니다. 일별 거래 집계와 합산하지 않습니다.'};
}
