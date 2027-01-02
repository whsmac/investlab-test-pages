import {validDay} from '../market/phase15-model.mjs';

const dashboard='https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-oct-16-2026';
const citation='https://github.com/marcinbogdanski/bubble-not-bubble/blob/c8e685e0469bf8550bbdf167bc2859945ec87bf6/research/macro/public-markets.md#L21';
export const ntmUrls=[dashboard,citation];
export function ntmReference(id,asOf){
 const value=id==='sox_forward_pe'?'SOX 21.89':id==='nasdaq100_forward_pe'?'NDX 21.36':null;
 if(!value||!validDay(asOf)||asOf<'2026-11-06')return [];
 return [
  {source:'Public markets · Nasdaq 대시보드 재인용',url:citation,
   detail:'2026-10-13 기준 · '+value+'배 · 향후 12개월 이익 기준 추정 · 2026-11-06 보관판 · 원본 미대조 · 동일 기준 시계열 연결 보류'+(asOf<'2027-01-02'?' · 전망일 이후 확인':'')},
  {source:'Nasdaq Global Markets Dashboard',url:dashboard,detail:'2026-10-16 원출처 링크 · 2027-01-02 원문 접근 제한 · 참고 전용'}
 ];
}
