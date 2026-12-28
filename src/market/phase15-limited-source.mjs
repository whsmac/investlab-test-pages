// Display provenance only for owner-scoped, verified single facts or curated editions.
// No source data, observation calculation, collector or storage authorization.
import {isVerifiedTrackerFact} from './phase15-tracker-facts.mjs';
const curated=new WeakMap();
const curatedKinds=Object.freeze({
 dow:'보도 종가',nasdaq:'보도 종가',sox:'보도 종가',
 cnn_fear_greed:'개별 지수 보도값',btc_etf:'보고된 순유입 집계',
 sp500_forward_pe:'독립 대체 추정값',hbm_price:'보도 환산 추정값',gpu_price:'매물 호가 표본 추정값',
 cdx_ig:'독립 거래 집계 대안',cdx_hy:'독립 환산 스프레드 추정 대안'
});
const trackerKinds=Object.freeze({
 'reported-close':'보도 종가','user-reported':'전달값 · 동일 원표 정의 미확정',
 scenario:'조건부 전망(추정) · 실제 매수 아님',forecast:'보고된 전망(추정) · 실제 실적 아님',
 'user-forecast':'전달된 전망(추정) · 원천 전망 판본 미확인'
});
// Called only after the existing private document/identity/hash checks.
export function markCuratedEvidence(item){
 if(!item?.private||!item.curatedReport||!Object.hasOwn(curatedKinds,item.id))throw Error('개별 보도 자료 구분 오류');
 curated.set(item,curatedKinds[item.id]);return item;
}
export function inheritCuratedEvidence(from,to){
 if(curated.has(from))curated.set(to,curated.get(from));return to;
}
export function limitedSourceLabel(item){
 if(!item)return null;
 if(isVerifiedTrackerFact(item))return Object.hasOwn(trackerKinds,item.reportKind)?trackerKinds[item.reportKind]:null;
 return curated.get(item)||null;
}
