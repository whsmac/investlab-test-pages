import {models} from '../analysis/phase25-market-forecast.mjs';
import {validBalance,weightedRise} from './case-balance.mjs';

export function caseWeights(r){
 const w=r.downsideWeight;
 if(r.model!==models.consensus||!validBalance(r)||!Number.isInteger(w)||w<0||w>10000)return;
 const {down,n}=r.caseBalance;
 if(!down&&w||down===n&&w!==10000)return;
 return {raw:Math.round(10000*down/n),weighted:w};
}
export function weightLabel(r){
 const b=caseWeights(r);
 return b?'유사사례 하락 비중 '+(b.raw/100).toFixed(2)+'% → 방향 가중 후 '+(b.weighted/100).toFixed(2)+'% · 하락 확률과 구분':'';
}
export function weightWarning(r){
 return !!caseWeights(r)&&weightedRise(r.values[0],r.values.at(-1),r.caseBalance.down,r.caseBalance.n,r.downsideWeight);
}
