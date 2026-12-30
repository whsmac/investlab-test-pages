// Read-only reconciliation of a historical cell ledger vs a reported aggregate.
// Does not create decisions, simulate an actual session, or verify source truth.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {INDICATORS,SECTIONS} from '../src/market/phase15-registry.mjs';
const criteria=['presence','value_source','history_reference','interpretation','update','storage'];
const counts=()=>({pass:0,fail:0,blocked:0});
const check=x=>{if(!x)throw Error('invalid-status-reconciliation');};
export const REPORTED_DISTRIBUTION=Object.freeze({pass:326,fail:18,blocked:10});
export function reconcilePhase15Status(ledger,other=REPORTED_DISTRIBUTION){
 const items=[...INDICATORS.filter(x=>x.tracker),...SECTIONS],keys=new Set(items.flatMap(x=>criteria.map(c=>x.id+'@'+c)));
 check(items.length===59&&keys.size===354&&ledger?.format==='INVESTLAB_PHASE15_ACCEPTANCE_SESSION_V1'&&
  ledger.approval===null&&ledger.session?.nonDeployed===true&&typeof ledger.session.actualSha==='string'&&
  /^[a-f0-9]{40}$/.test(ledger.session.actualSha)&&ledger.expectedSha===ledger.session.actualSha&&
  Array.isArray(ledger.cells)&&ledger.cells.length===354);
 check(other&&Object.keys(other).length===3&&Object.keys(counts()).every(k=>Number.isSafeInteger(other[k])&&other[k]>=0)&&Object.values(other).reduce((a,b)=>a+b,0)===354);
 const aggregate=counts(),byCriterion=Object.fromEntries(criteria.map(c=>[c,counts()])),seen=new Set();
 for(const c of ledger.cells){
  const k=c.itemId+'@'+c.criterion;
  check(keys.has(k)&&!seen.has(k)&&Object.hasOwn(aggregate,c.decision));seen.add(k);
  aggregate[c.decision]++;byCriterion[c.criterion][c.decision]++;
 }
 const delta=Object.fromEntries(Object.keys(aggregate).map(k=>[k,other[k]-aggregate[k]]));
 return {format:'P15_STATUS_RECONCILIATION_1',tracked:47,items:59,slots:354,
  historicalLedger:{reference:'docs/phase15-b192-live-acceptance-20261229.json',sha:ledger.session.actualSha,from:ledger.session.from,through:ledger.session.through,counts:aggregate,byCriterion,scope:'recorded historical session; runtime hash not independently reverified',recordedAccepted:0},
  otherReport:{reference:'2026-12-30 owner-supplied Project Goals / Design Principles',counts:{...other},scope:'prior reported aggregate; coordinate ledger, evidence, session SHA and date not supplied',coordinateEvidenceAvailable:false},
  aggregateDifferenceOtherMinusHistorical:delta,status:Object.values(delta).some(x=>x!==0)?'conflict-unresolved':'aggregate-agrees-coordinates-unverified',reconciledCurrentCounts:null,
  currentFormalAcceptance:null,formalResult:null,collectionExecuted:false,stored:false,
  required:'Obtain the other report’s 354 exact item/criterion decisions, definitions, session date/SHA and evidence; compare coordinates and resolve without changing historical decisions. Owner acceptance remains separate.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const ledger=JSON.parse(readFileSync(new URL('../docs/phase15-b192-live-acceptance-20261229.json',import.meta.url),'utf8'));
 console.log(JSON.stringify(reconcilePhase15Status(ledger),null,2));
}
