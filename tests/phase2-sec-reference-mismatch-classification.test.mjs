import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const load=n=>JSON.parse(readFileSync(new URL('../docs/phase2/'+n,import.meta.url),'utf8'));
const p=load('sec-saved-accession-crosscheck-20261215.json'),r=load('sec-reference-mismatch-classification-20261215.json');
const snapshot=readFileSync(new URL('../data/sec-financial-review-20261124.txt',import.meta.url),'utf8');
test('all recorded mismatch slots map to existing issuer quarter and reference status',()=>{
 let ticker,records=new Map();for(const line of snapshot.trimEnd().split('\n')){if(line.startsWith('@'))ticker=line.slice(1).split(' ')[0];else{const row=line.split('|');for(const [i,k] of ['revenue','capex','operatingIncome'].entries())records.set(ticker+':'+k+':'+row[0],{status:row[6][i],ref:row[7+i]});}}
 const seen=new Set();for(const g of r.groups){let status={};assert.equal(g.periods.length,g.count);assert.equal(g.withAlternative,g.count);assert.equal(g.exactTagPartialRef,0);for(const period of g.periods){const key=g.ticker+':'+g.metric+':'+period;assert.ok(!seen.has(key));seen.add(key);const row=records.get(key);assert.ok(row&&row.ref!=='-');status[row.status]=(status[row.status]??0)+1;}assert.deepEqual(status,g.priorStatusCounts);const prior=p.issuers.find(x=>x.ticker===g.ticker);assert.equal(g.count,prior.metricRefs-prior.exactTagAllRefsMatched);}
 assert.equal(seen.size,p.metricSlotsWithoutExactTagAllRefs);assert.equal(seen.size,38);
 for(const g of r.missingReferences){const row=records.get(g.ticker+':'+g.metric+':'+g.periodEnd);assert.equal(row.ref,'-');assert.equal(row.status,'M');}
 assert.equal(r.missingReferences.length,p.metricSlotsWithoutReference);
});
test('alternative tags are overlapping evidence only, not adopted values',()=>{
 assert.deepEqual(r.totals,{exactTagMismatchSlots:38,alternativeMetadataOverlapSlots:38,partialExactTagReferenceSlots:0,missingReferenceSlots:2,scopeVerifiedSlots:0});
 assert.ok(r.groups.every(g=>g.scopeVerified===false&&g.substitutionAuthorized===false&&Object.values(g.alternativeTagCounts).every(n=>n===g.count)));
 for(const k of ['originalFilingsReconciled','valuesReconciled','firstAvailableVerified','modelEligible'])assert.equal(r[k],false);
 for(const k of ['newProviderRequests','databaseWrites','privateArchiveWrites'])assert.equal(r[k],0);assert.equal(r.actualEmpiricalResults,null);
});
