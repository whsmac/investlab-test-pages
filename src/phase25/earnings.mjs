import {byId} from '../market/phase15-registry.mjs';

// Public B207 report, independent of account previews. Three fields, one vote.
// Compare growth rates to infer margin direction, never subtract a margin
// level from a growth rate or annualize quarterly EPS.
export const annual=Object.freeze({
 published:'2026-12-18',target:'CY2027',source:'FactSet',
 url:'https://insight.factset.com/sp-500-cy-2027-earnings-preview-analysts-expect-earnings-growth-of-16.4',
 earnings:16.4,revenue:9.9,margin:16.4
});
export function earningsSignal(r,reviewed){
 if(reviewed!=='2026-12-29'||r.published!==annual.published||r.target!=='CY2027'||
    ![r.earnings,r.revenue,r.margin].every(Number.isFinite)||r.margin<=0||r.margin>100||
    r.earnings<=-100||r.revenue<=-100)return null;
 const id='sp500_growth_margin',{label,group}=byId.get(id);
 const sign=r.earnings>0&&r.earnings>r.revenue?1:r.earnings<0&&r.earnings<r.revenue?-1:0;
 return {id,label,group,scenario:true,currentOnly:true,estimated:true,sign,
  date:r.published,previousDate:null,source:r.source,url:r.url,
  fields:[r.earnings,r.revenue,r.margin],unit:'%',fieldLabels:['이익 성장률','매출 성장률','순이익률'],
  description:'CY2027 S&P 500 연간 전망 · 이익 성장률 '+r.earnings+'%, 매출 성장률 '+r.revenue+'%, 순이익률 '+r.margin+'% · 두 지수의 미국 시장 공통 가정'};
}
