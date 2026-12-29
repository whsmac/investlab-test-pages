// Extend the reference-only B234 overlay without altering its 61 coordinates.
export function extendEvidence(base,{finra,spot,close}){
 const rows=base.rows.map(r=>({...r,refs:r.refs.map(x=>({...x}))}));
 const map=new Map(rows.map(r=>[r.key,r]));
 const link=(key,batch,pointer,role)=>{
  const r=map.get(key);if(!r)throw Error('unknown validation coordinate '+key);
  const ref={batch,pointer,role};
  if(!r.refs.some(v=>JSON.stringify(v)===JSON.stringify(ref)))r.refs.push(ref);
 };
 if(finra.batch!=='B235'||finra.id!=='margin_debt'||finra.rows.length!==13||finra.kind!=='보고')throw Error('FINRA source metadata');
 link('margin_debt@value_source','B235','rows','FINRA-reported-monthly-not-tracker-verified');
 if(spot.batch!=='B239'||spot.groups.length!==3)throw Error('memory source metadata');
 spot.groups.forEach((g,i)=>link(g.id+'@value_source','B239','groups/'+i,'spot-quote-not-matched-tracker-SKU'));
 if(close.batch!=='B242'||close.formalResult!==null||close.rows.length!==3)throw Error('close source metadata');
 close.rows.forEach((r,i)=>link(r.id+'@value_source','B242','rows/'+i,'daily-close-crosscheck-not-tracker-verified'));
 for(const id of ['sp500','nasdaq100','sox'])link(id+'_forward_pe@value_source','B241','public valuation research / '+id,'separate-NTM-estimate-license-not-tracker-verification');
 link('algo_buying@value_source','B241','CTA prior reports / duplicate review','duplicate-not-new-observation');
 link('nasdaq100_growth_margin@value_source','B241','CY2027 net margin search result','same-definition-not-found');
 link('vix@value_source','B244','VIX source scope / yahooBase','existing-Yahoo-daily-reuse-not-new-observation');
 return rows.map(r=>({...r,disposition:r.refs.length?'reference-linked-formal-decision-unchanged':'prior-reason-retained-formal-decision-unchanged'}));
}
