import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {differentVerifiedUser,mayAutoApplyTestLedger} from '../src/simulator/test-ledger-session-safety.mjs';

const cloud={firstRead:true,positions:[{ticker:'TSLA',quantity:3,averageCost:100}],cash:15};
test('TEST verified user switch blocks implicit owner mixing',()=>{
 assert.equal(differentVerifiedUser('user-a','user-b'),true);
 assert.equal(differentVerifiedUser('user-a','user-a'),false);
 assert.equal(differentVerifiedUser(null,'user-b'),false);
 assert.equal(differentVerifiedUser('user-a',null),false);
});
test('fresh populated cloud holdings OR USD cash may initialize an empty simulator',()=>{
 assert.equal(mayAutoApplyTestLedger(cloud),true);
 assert.equal(mayAutoApplyTestLedger({...cloud,positions:[],cash:250}),true);
 assert.equal(mayAutoApplyTestLedger({...cloud,positions:[],cash:0}),false);
 assert.equal(mayAutoApplyTestLedger({...cloud,positions:[],cash:-3}),false);
 assert.equal(mayAutoApplyTestLedger({...cloud,firstRead:false}),false);
});
test('drafts, explicit handoffs, editing and user change each block auto replacement',()=>{
 for(const field of ['hasDraft','explicitHandoff','userEdited','draftPending','ownerChanged']){
  assert.equal(mayAutoApplyTestLedger({...cloud,[field]:true}),false,field);
 }
});
test('TEST simulator clears owner cache on logout, rechecks session on focus, and fences shared account preview',()=>{
 const html=readFileSync(new URL('../virtual-trade-simulator.html',import.meta.url),'utf8');
 assert.match(html,/getOnlineAccountOpening\(\)\{\s*if\(!onlineAccountLedger\|\|onlineAccountLedger\.userId!==lastVerifiedOnlineUserId\)return null/);
 assert.match(html,/if\(!connection\)\{sharedTrackedPanel\.clear\(\);onlineAccountLedger=null;disconnectSimulatorQuotes\(\);refreshManagedSymbols\(\);refreshPilotLedgerAccountOptions\(\);updateOnlineLedgerApplyPrompt\(null\)/);
 assert.match(html,/differentVerifiedUser\(lastVerifiedOnlineUserId,userId\)/);
 // The later Pilot contract refreshes verified same-owner starting balances,
 // not the earlier empty-draft-only policy. Keep the legacy helper tests above.
 assert.match(html,/if\(changedUser\)\{\s*onlineLedgerOwnerChanged=true;onlineLedgerUserEdited=true;\s*onlineAccountLedger=null;/);
 assert.match(html,/if\(opening&&!onlineLedgerOwnerChanged\)\{\s*const diff=compareLedgerOpening\(/);
 assert.match(html,/if\(!diff\.matches\)applySelectedOnlineAccountToSimulator\(\)/);
 assert.match(html,/onlineAccountLedger\.userId!==activeSimulatorOwnerId\|\|\s*onlineAccountLedger\.userId!==lastVerifiedOnlineUserId/);
 assert.match(html,/onlineLedgerOwnerChanged=false; \/\/ Explicit selection after isolated account switch/);
 assert.match(html,/window\.addEventListener\('focus',\(\)=>\{void refreshOnlineAccountLedger\(\);void loadScenariosOnline\(\)/);
 assert.match(html,/investlab_shared_data_auth_v1/);
 assert.match(html,/id="pilotLedgerAccountLabel"/);
});

// Exercise the actual extracted refresh decision, not a reimplementation of its predicate.
test('same owner refreshes only changed starting balances, changed owner requires explicit selection',()=>{
 const html=readFileSync(new URL('../virtual-trade-simulator.html',import.meta.url),'utf8');
 const a=html.indexOf('  if(opening&&!onlineLedgerOwnerChanged){'),b=html.indexOf('  updateOnlineLedgerApplyPrompt(opening);',a);
 assert.ok(a>=0&&b>a);
 const decide=new Function('opening','onlineLedgerOwnerChanged','compareLedgerOpening','portfolioState','byId','applySelectedOnlineAccountToSimulator',html.slice(a,b));
 for(const [changed,matches,expected] of [[false,false,1],[false,true,0],[true,false,0]]){
  let applied=0;const nodes={cash:{value:'15'},pilotLedgerLoadStatus:{textContent:''}},opening={positions:cloud.positions,cash:15,name:'fixture'},state={positions:cloud.positions};
  decide(opening,changed,()=>({matches}),state,id=>nodes[id],()=>applied++);
  assert.equal(applied,expected);
  if(changed)assert.match(nodes.pilotLedgerLoadStatus.textContent,/새 계좌를 확인하여 적용/);
 }
});
test('actual start-balance apply path leaves strategy and assumed-price edits intact',()=>{
 const html=readFileSync(new URL('../virtual-trade-simulator.html',import.meta.url),'utf8');
 const a=html.indexOf('function applySelectedOnlineAccountToSimulator(){'),b=html.indexOf("byId('pilotLedgerAccount').addEventListener('change'",a);assert.ok(a>=0&&b>a);
 const run=new Function('env',`const {byId,onlineAccountLedger,activeSimulatorOwnerId,lastVerifiedOnlineUserId,getOnlineAccountOpening,portfolioState,strategyState}=env;
 let onlineLedgerUserEdited=false,onlineLedgerOwnerChanged=true,simulatorInputRevision=0,testOnlineBaseline=null;
 const currentQuotePrices=new Map(),currentQuoteDates=new Map(),fmt=String;
 const invalidateCalculatedResults=()=>{},renderPortfolio=()=>{},updateOnlineLedgerApplyPrompt=()=>{},ensureTradePrices=()=>0,syncPortfolioJson=()=>{},scheduleWorkingDraft=()=>{},refreshCurrentQuotes=()=>{};
 ${html.slice(a,b)}
 applySelectedOnlineAccountToSimulator();return {portfolioState,strategyState,onlineLedgerOwnerChanged,simulatorInputRevision};`);
 for(const same of [true,false]){const nodes={cash:{value:'7'},pilotLedgerLoadStatus:{textContent:''}},strategyState=[{name:'fixture',trades:[{ticker:'TSLA',side:'buy',quantity:1,price:90}]}],portfolioState={positions:[{ticker:'TSLA',quantity:1,averageCost:80}],prices:[{ticker:'TSLA',price:'200'}]};const prior=structuredClone({strategyState,portfolioState});
  const result=run({byId:id=>nodes[id],onlineAccountLedger:{userId:'owner-a'},activeSimulatorOwnerId:same?'owner-a':'owner-b',lastVerifiedOnlineUserId:'owner-a',getOnlineAccountOpening:()=>({positions:[{ticker:'TSLA',quantity:3,averageCost:100},{ticker:'SPX',quantity:1,averageCost:50}],cash:15,name:'fixture'}),portfolioState,strategyState});
  assert.deepEqual(result.strategyState,prior.strategyState);assert.equal(result.portfolioState.prices[0].price,'200');
  if(same){assert.equal(result.portfolioState.positions[0].quantity,3);assert.equal(nodes.cash.value,'15');assert.equal(result.onlineLedgerOwnerChanged,false);assert.equal(result.simulatorInputRevision,1);assert.match(nodes.pilotLedgerLoadStatus.textContent,/실제 원장 변경 없음/);}
  else{assert.deepEqual(result.portfolioState,prior.portfolioState);assert.equal(nodes.cash.value,'7');assert.equal(result.simulatorInputRevision,0);assert.match(nodes.pilotLedgerLoadStatus.textContent,/자동 적용 실패/);}
 }
});
