// Add the recent offline implementation references to the fixed B276 coordinates.
// These are pointers to preparation, not market data or live acceptance evidence.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const changes=[
 ['fear_greed@value_source','B279','docs/phase15-b279-b281-20261229.md','multiple-public-candidates-remain-unresolved'],
 ['margin_debt@value_source','B280','docs/phase15-b279-b281-20261229.md','older-edition-cannot-replace-newer-stage'],
 ['cdx_ig@value_source','B281','docs/phase15-b279-b281-20261229.md','diagnostic-lane-not-exact-quote'],
 ['cdx_hy@value_source','B281','docs/phase15-b279-b281-20261229.md','diagnostic-lane-not-exact-quote'],
 ['bank_reserves@value_source','B282','docs/phase15-b282-b283-20261229.md','weekly-average-versus-Wednesday-balance'],
 ['tga@value_source','B282','docs/phase15-b282-b283-20261229.md','weekly-average-versus-Wednesday-balance'],
 ['fed_target_range@value_source','B282','docs/phase15-b282-b283-20261229.md','paired-bounds-source-and-date-not-live-proof'],
 ['sp500_growth_margin@value_source','B282','docs/phase15-b282-b283-20261229.md','actual-quarter-versus-forecast-period'],
 ['nasdaq100_growth_margin@value_source','B282','docs/phase15-b282-b283-20261229.md','quarterly-actual-versus-CY2027-margin'],
 ['gpu_price@value_source','B282','docs/phase15-b282-b283-20261229.md','offer-month-source-and-retrieval-not-executed-price'],
 ['sp500_forward_pe@value_source','B282','docs/phase15-b282-b283-20261229.md','FSR-alternative-vintage-not-identical-forward-PE'],
 ['update_status@value_source','B281','docs/phase15-b279-b281-20261229.md','missing-audit-lanes-repaired-not-live-proof'],
 ['update_status@value_source','B283','docs/phase15-b282-b283-20261229.md','daily-review-draft-not-ledger'],
 ['update_status@value_source','B284','src/market/phase15-intake-audit-preview.mjs#dailyDraftSummary','local-draft-preview-not-formal-outcome']
];
export function extendB285(base){
 if(base.batch!=='B276'||base.rows.length!==61||base.slots!==354||base.indicators!==47||base.formalDecisions.pass!==75||base.formalDecisions.fail!==26||base.formalDecisions.blocked!==253||base.accepted!==0||base.formalResult!==null||base.liveValidation!==false)throw Error('baseline mismatch');
 const rows=base.rows.map(r=>({...r,refs:r.refs.map(x=>({...x}))}));
 const map=new Map(rows.map(r=>[r.key,r]));
 if(map.size!==61)throw Error('coordinate mismatch');
 const sourceFiles={...base.sourceFiles};
 for(const [key,batch,pointer,role] of changes){
  const r=map.get(key);if(!r)throw Error('coordinate missing');
  const ref={batch,pointer,role};if(!r.refs.some(x=>JSON.stringify(x)===JSON.stringify(ref)))r.refs.push(ref);
  sourceFiles[batch]??=pointer.split('#')[0];
 }
 return {...base,batch:'B285',base:'docs/phase15-b276-evidence-overlay-20261229.json',sourceFiles,rows:rows.map(r=>({...r,disposition:r.refs.length?'reference-linked-formal-decision-unchanged':'prior-reason-retained-formal-decision-unchanged'}))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const base=JSON.parse(readFileSync(new URL('../docs/phase15-b276-evidence-overlay-20261229.json',import.meta.url)));
 console.log(JSON.stringify(extendB285(base),null,2));
}
