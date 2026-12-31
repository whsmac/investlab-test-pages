import {preview2027} from '../market/phase15-annual-preview.mjs';
import {byId} from '../market/phase15-registry.mjs';

// Public B207 report, independent of account previews. Three fields, one vote.
// Compare growth rates to infer margin direction, never subtract a margin
// level from a growth rate or annualize quarterly EPS.
export const annual=Object.freeze({
 published:preview2027.published,target:preview2027.target,source:preview2027.source,url:preview2027.url,
 earnings:preview2027.earningsGrowth,revenue:preview2027.revenueGrowth,margin:preview2027.netMargin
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
