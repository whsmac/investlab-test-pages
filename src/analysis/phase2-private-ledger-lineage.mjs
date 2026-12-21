// Private, read-only provenance check. No raw values in output; no writes, returns, model or member access.
const req=(ok,msg)=>{if(!ok)throw new Error(msg);};
const nonempty=v=>typeof v==='string'&&v.trim().length>0;
const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
const canon=v=>{
 if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return JSON.stringify(v);
 if(Array.isArray(v))return '['+v.map(canon).join(',')+']';
 req(record(v),'ledger JSON value invalid');return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}';
};
function indexRows(rows,label){
 req(Array.isArray(rows),label+' rows missing');
 const map=new Map();
 for(const row of rows){req(record(row)&&nonempty(row.id)&&!map.has(row.id),label+' duplicate or invalid ID');map.set(row.id,row);}
 return map;
}
function indexLedger(ledger,label){
 req(record(ledger),'ledger missing');
 const accounts=indexRows(ledger.accounts,label+' account'),entries=indexRows(ledger.entries,label+' entry');
 for(const entry of entries.values())req(nonempty(entry.accountId)&&accounts.has(entry.accountId),label+' unknown account');
 return {accounts,entries};
}
const withoutAccount=({accountId,...rest})=>rest;
/**
 * Account aliases are inferred ONLY from exact matching entry IDs and content.
 * The enclosing authenticated private data path must establish ownership.
 * Candidate presence is not independent proof of original broker statements, nor proof of performance.
 */
export function reconcilePrivateLedgerLineage(candidate,current,{priorTestEntryIds=[]}={}){
 req(candidate?.format==='INVESTLAB_BROKERAGE_LEDGER_CANDIDATE_V1'&&candidate.status==='local_only_account_mapping_required','candidate format/status invalid');
 const c=indexLedger(candidate.ledger,'candidate'),d=indexLedger(current,'current');
 req(Array.isArray(priorTestEntryIds)&&priorTestEntryIds.every(nonempty)&&new Set(priorTestEntryIds).size===priorTestEntryIds.length,'prior test IDs invalid');
 const previousTest=new Set(priorTestEntryIds),mapping=new Map(),reverse=new Map();
 let missing=0,changed=0,exact=0,mapped=0,mappingConflict=false,unlinkedBrokerage=0,unlinkedPriorTest=0;
 for(const [id,entry] of c.entries){
  const after=d.entries.get(id);if(!after){missing++;continue;}
  if(canon(withoutAccount(entry))!==canon(withoutAccount(after))){changed++;continue;}
  exact++;
  const beforeAccount=entry.accountId,afterAccount=after.accountId;
  if((mapping.has(beforeAccount)&&mapping.get(beforeAccount)!==afterAccount)||(reverse.has(afterAccount)&&reverse.get(afterAccount)!==beforeAccount))mappingConflict=true;
  else{mapping.set(beforeAccount,afterAccount);reverse.set(afterAccount,beforeAccount);mapped++;}
 }
 for(const [id,entry] of d.entries){
  if(c.entries.has(id))continue;
  if(Object.hasOwn(entry,'brokerage'))unlinkedBrokerage++;
  if(previousTest.has(id))unlinkedPriorTest++;
 }
 const unlinked=d.entries.size-c.entries.size+missing;
 const candidateLinked=c.entries.size>0&&missing===0&&changed===0&&!mappingConflict&&mapped===c.entries.size&&mapping.size===c.accounts.size;
 return {candidateEntries:c.entries.size,currentEntries:d.entries.size,exactExceptAccount:exact,missingCandidateEntries:missing,changedCandidateEntries:changed,
  mappedAccounts:mapping.size,mappingConflict,candidateLinked,unlinkedCurrentEntries:unlinked,unlinkedBrokerageMetadata:unlinkedBrokerage,unlinkedPriorTestId:unlinkedPriorTest,
  originalBrokerStatementsIndependentlyVerified:false,actualPerformanceVerified:false,modelEligible:false,rawValuesIncluded:false,writeAllowed:false};
}
