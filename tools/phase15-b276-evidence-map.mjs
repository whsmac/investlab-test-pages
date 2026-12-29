// Only link already recorded source and implementation notes to unchanged coordinates.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const additions=[
 ['cdx_ig@value_source','B258','docs/phase15-b258-source-coordinate-addendum-20261229.json#rows/0','public-trade-report-not-index-quote'],
 ['cdx_hy@value_source','B258','docs/phase15-b258-source-coordinate-addendum-20261229.json#rows/1','price-and-equivalent-spread-separated'],
 ['cdx_hy@value_source','B259','docs/phase15-b259-b260-20261229.md#B259','daily-public-note-preparation-not-live'],
 ['cdx_ig@value_source','B263','docs/phase15-b263-b266-20261229.md#B263','same-day-conflict-retention-not-resolution'],
 ['cdx_hy@value_source','B263','docs/phase15-b263-b266-20261229.md#B263','same-day-conflict-retention-not-resolution'],
 ['hbm_price@value_source','B258','docs/phase15-b258-source-coordinate-addendum-20261229.json#rows/2','reconstructed-model-not-observation'],
 ['hbm_price@value_source','B272','src/market/phase15-hbm-asp-reference.mjs#HBM_ASP_REFERENCE','company-mixed-ASP-forecast-not-contract'],
 ['nasdaq100_growth_margin@value_source','B258','docs/phase15-b258-source-coordinate-addendum-20261229.json#rows/3','same-period-margin-not-found'],
 ['nasdaq100_growth_margin@value_source','B269','docs/phase15-b267-b270-20261229.md#B269','EPS-revenue-growth-not-net-margin'],
 ['inventory@value_source','B258','docs/phase15-b258-source-coordinate-addendum-20261229.json#rows/4','price-forecast-not-inventory-quantity'],
 ['inventory@value_source','B262','docs/phase15-b261-b262-20261229.md#B262','paid-supplier-table-excluded-free-summary-only'],
 ['inventory@interpretation','B262','docs/phase15-b261-b262-20261229.md#B262','shipment-DIO-lead-time-not-supplier-inventory'],
 ['fear_greed@value_source','B250','docs/phase15-b250-fng-public-20261229.json','official-public-observation-not-account-receipt'],
 ['fear_greed@value_source','B265','docs/phase15-b263-b266-20261229.md#B265','shared-source-conflict-retention-not-resolution'],
 ['sp500_forward_pe@value_source','B262','docs/phase15-b261-b262-20261229.md#B262','prior-public-edition-reused'],
 ['sp500_growth_margin@value_source','B267','src/market/phase15-intake-route-plan.mjs#sp500_growth_margin','annual-estimate-versus-quarterly-actual-routing'],
 ['nasdaq100_futures@value_source','B267','src/market/phase15-intake-route-plan.mjs#nasdaq100_futures','existing-Yahoo-series-versus-CME-settlement'],
 ['btc_etf@value_source','B268','docs/phase15-b267-b270-20261229.md#B268','known-session-reuse-not-live-proof'],
 ['cnn_fear_greed@value_source','B268','docs/phase15-b267-b270-20261229.md#B268','post-close-source-date-reuse-not-live-proof'],
 ['update_status@value_source','B267','src/market/phase15-intake-route-plan.mjs','47-route-plan-not-execution'],
 ['update_status@value_source','B274','docs/phase15-b271-b274-20261229.md#B274','47-diagnostic-preview-not-formal-evidence']
];
export function extendB276(base){
 if(base.rows.length!==61||base.slots!==354||base.indicators!==47||base.formalDecisions.pass!==75||base.formalDecisions.fail!==26||base.formalDecisions.blocked!==253||base.accepted!==0)throw Error('baseline mismatch');
 const rows=base.rows.map(r=>({...r,refs:r.refs.map(x=>({...x}))}));
 const map=new Map(rows.map(r=>[r.key,r]));
 for(const [key,batch,pointer,role] of additions){
  const r=map.get(key);if(!r)throw Error('coordinate missing');
  const ref={batch,pointer,role};
  if(!r.refs.some(x=>JSON.stringify(x)===JSON.stringify(ref)))r.refs.push(ref);
 }
 const sourceFiles={...base.sourceFiles};for(const [,batch,pointer] of additions)sourceFiles[batch]??=pointer.split('#')[0];
 return {...base,sourceFiles,batch:'B276',base:'docs/phase15-b246-evidence-overlay-20261229.json',rows:rows.map(r=>({...r,disposition:r.refs.length?'reference-linked-formal-decision-unchanged':'prior-reason-retained-formal-decision-unchanged'}))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const prior=JSON.parse(readFileSync(new URL('../docs/phase15-b246-evidence-overlay-20261229.json',import.meta.url)));
 console.log(JSON.stringify(extendB276(prior),null,2));
}
