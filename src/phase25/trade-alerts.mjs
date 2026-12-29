import {loadExistingFx,portfolioRowsFor} from '../market/load-published-portfolio-history.mjs';
import {phase15PublishedReadOrigin} from '../market/phase15-model.mjs';

export const ruleKey='investlab.25.rules.v1';
export const loadPrices=()=>loadExistingFx({
 origin:phase15PublishedReadOrigin(new URL('market-trends.html',location.href).href)
}).catch(()=>null);

export function reached(rule,price,index){
 if(rule.type==='drop')return price<=rule.base*(1-rule.limit/100);
 const v=rule.type==='index'?index:price;
 return rule.above?v>=rule.limit:v<=rule.limit;
}
export function checkTrade(rule,data,last){
 const prices=portfolioRowsFor(data?.portfolioPrices,rule.symbol);
 const quote=prices?.at(-1);
 if(!last||quote?.date!==last.date||quote.date<rule.date||
    !prices.some(v=>v.date===rule.date)||prices.some(v=>v.date>=rule.date&&v.splitFactor!==1))return null;
 return reached(rule,quote.close,last.close);
}
