import {CDX_PUBLIC_DAILY as daily} from '../market/phase15-cdx-public-daily.mjs';
import {byId} from '../market/phase15-registry.mjs';

// B258 commit time, not the provider's publication time. The previous
// displayed bp figures are public references from B248 (IG) and B223 (HY).
export const creditAvailableAt='2026-12-29T13:49:19.000Z';
export function creditSignals(date,reviewed,now){
 if(daily.asOf!==date||daily.checkedOn!==reviewed||now.toISOString().slice(0,10)!==reviewed||
    now.getTime()<Date.parse(creditAvailableAt))return null;
 const [ig,hy]=daily.rows;
 if(ig.id!=='cdx_ig'||ig.unit!=='bp'||hy.id!=='cdx_hy'||hy.unit!=='가격 포인트'||
    hy.spreadUnit!=='bp'||![ig.value,hy.equivalentSpread].every(v=>Number.isFinite(v)&&v>0))return null;
 return [[ig,56.1,ig.value],[hy,346,hy.equivalentSpread]].map(([row,prior,value])=>{
  const estimated=row.id==='cdx_hy';
  return {id:row.id,label:byId.get(row.id).label,group:'risk',date,previousDate:'2026-12-24',
   source:daily.source,url:daily.url,estimated,currentOnly:true,unit:'bp',fields:[prior,value],
   sign:Math.sign(prior-value),description:(estimated?'HY 거래가격 '+hy.value+'pt 보고 · 등가 스프레드 환산 추정':'IG 거래 스프레드 중앙값 보고')+
    ' · '+prior+' → '+value+'bp · 공개 표본, 공식 지수 마감 호가 미확인'};
 });
}

export function creditBrief(end){
 if(end!==daily.asOf)return null;
 const [ig,hy]=daily.rows;
 return {source:daily.source,url:daily.url,date:daily.asOf,checked:daily.checkedOn,
  text:'CDX 5년 공개 거래 표본 · IG 중앙값 '+ig.value+'bp 보고 · HY 가격 '+hy.value+
   'pt 보고 / 등가 스프레드 '+hy.equivalentSpread+'bp 환산 추정 · 공식 지수 마감 호가 미확인'};
}
