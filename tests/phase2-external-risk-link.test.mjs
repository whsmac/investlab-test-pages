import test from 'node:test';import assert from 'node:assert/strict';
import {seedBloomberg2027Catalog} from '../src/analysis/phase2-external-scenario-catalog.mjs';
import {reviewExternalRiskLink as review} from '../src/analysis/phase2-external-risk-link.mjs';
const opts={consent:true,asOf:'2026-12-16T00:00:00Z'};
const record=(day,value)=>({seriesId:'I13',sourceId:'synthetic',versionId:'v'+day,value,observationDate:'2026-12-'+day,publishedAt:'2026-12-'+day+'T12:00:00Z',availableAt:'2026-12-'+day+'T13:00:00Z',evidenceRef:'e'+day,firstAvailableVerified:true});
const path=id=>({id,hypothesis:'fixture hypothesis',transmission:'fixture transmission',mitigation:'fixture mitigation',positive:'fixture alternative',conditions:[{indicatorId:'I13',direction:'increasing',role:'leading'}]});
function fixture(){return {format:'INVESTLAB_EXTERNAL_RISK_LINK_LOCAL_V1',classification:'synthetic',catalog:seedBloomberg2027Catalog(),documentId:'SRC-23-004',registeredAt:'2026-12-15T00:00:00Z',study:{format:'INVESTLAB_RISK_PATH_LOCAL_V1',cutoff:'2026-12-15T12:00:00Z',risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I13',sourceId:'synthetic',unit:'percent',maxAgeDays:30}],records:[record('12',2),record('13',3),record('15',1)]},paths:[path('ai-capex'),{...path('fed'),conditions:[{indicatorId:'I13',direction:'decreasing',role:'counter'},{indicatorId:'I08',direction:'decreasing',role:'mitigation'}]}]}}}
test('exact catalog mappings, absent paths, counter evidence and shared identity',()=>{const p=fixture(),before=JSON.stringify(p),r=review(p,opts),ai=r.rows.find(x=>x.id==='ai-capex'),fed=r.rows.find(x=>x.id==='fed');assert.equal(r.registeredRiskCount,8);assert.equal(r.studiedRiskCount,2);assert.equal(r.rows.filter(x=>x.state==='not-studied').length,6);assert.equal(ai.conditions[0].state,'match');assert.deepEqual(fed.conditions.map(x=>x.state),['different','unknown']);assert.equal(fed.positiveAlternative,'fixture alternative');assert.equal(r.uniqueEvidenceCount,1);assert.equal(r.sharedEvidence.length,1);assert.equal(ai.state,'incomplete-local-evidence');assert.equal(r.actualRiskScore,null);assert.equal(r.modelEligible,false);assert.equal(JSON.stringify(p),before)});
test('future registration, wrong document and unregistered path fail closed',()=>{for(const mutate of [p=>p.documentId='other',p=>p.registeredAt='2026-12-15T13:00:00Z',p=>p.registeredAt='2026-12-13T00:00:00Z',p=>p.catalog.risks=p.catalog.risks.filter(x=>x.id!=='fed'),p=>p.study.paths[0].conditions[0].indicatorId='I37']){const p=fixture();mutate(p);assert.throws(()=>review(p,opts))}assert.throws(()=>review(fixture(),{...opts,consent:false}))});
test('stale or unknown local availability withheld without imputing risk',()=>{const p=fixture();p.study.risk.bindings[0].maxAgeDays=0;const r=review(p,opts);assert.equal(r.uniqueEvidenceCount,0);assert.equal(r.rows.find(x=>x.id==='ai-capex').conditions[0].state,'unknown');assert.equal(r.indexImpact,null);assert.equal(r.officialObservationVerified,false);assert.equal(r.sharedPublicationAllowed,false)});
test('empty study retains all eight unstudied mappings; no automatic inference',()=>{const p=fixture();p.study.paths=[];const r=review(p,opts);assert.equal(r.studiedRiskCount,0);assert.ok(r.rows.every(x=>x.state==='not-studied'&&x.probability===null));assert.equal(r.requests,0);assert.equal(r.databaseWrites,0)});

test('two-indicator oil path can declare four roles while counting each evidence only once',()=>{
 const p=fixture();const mk=(seriesId,day,value)=>({...record(day,value),seriesId,evidenceRef:seriesId+'-'+day});
 p.study.risk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:['I20','I37'].map(seriesId=>({seriesId,sourceId:'synthetic',unit:'percent',maxAgeDays:30})),records:['I20','I37'].flatMap(id=>[mk(id,'12',2),mk(id,'13',3)])};
 p.study.paths=[{...path('oil'),conditions:[{indicatorId:'I20',direction:'increasing',role:'leading'},{indicatorId:'I20',direction:'decreasing',role:'counter'},{indicatorId:'I37',direction:'increasing',role:'transmission'},{indicatorId:'I37',direction:'decreasing',role:'mitigation'}]}];
 const r=review(p,opts),x=r.rows.find(x=>x.id==='oil');
 assert.equal(x.conditions.length,4);assert.equal(x.uniqueEvidenceCount,2);assert.equal(r.uniqueEvidenceCount,2);
 assert.deepEqual(x.roleCoverage.map(v=>v.known),[1,1,1,1]);assert.equal(x.state,'declared-conditions-reviewed');
 assert.deepEqual(x.reusedIndicators.map(v=>[v.indicatorId,v.roles]),[['I20',['leading','counter']],['I37',['transmission','mitigation']]]);
 assert.deepEqual(x.conditions.map(v=>v.state),['match','different','match','different']);assert.equal(r.actualRiskScore,null);
 p.study.paths[0].conditions.push({...p.study.paths[0].conditions[0],direction:'decreasing'});assert.throws(()=>review(p,opts),/중복/);
});
test('reused indicator with missing or late observation remains unknown in all declared roles',()=>{
 const p=fixture();p.study.paths=[{...path('oil'),conditions:[{indicatorId:'I20',direction:'increasing',role:'leading'},{indicatorId:'I20',direction:'decreasing',role:'counter'}]}];
 const r=review(p,opts),x=r.rows.find(x=>x.id==='oil');assert.equal(x.uniqueEvidenceCount,0);assert.deepEqual(x.conditions.map(v=>v.state),['unknown','unknown']);assert.equal(x.state,'incomplete-local-evidence');assert.deepEqual(x.untestedIndicators,['I37']);
});

test('registered reference reuses all mappings with no copied catalog or source promotion',()=>{
 const {catalog,registeredAt,...input}=fixture(),r=review(input,opts);
 assert.equal(r.reusedRegistration,true);assert.deepEqual(r.rows,review(fixture(),opts).rows);
 assert.equal(r.uniqueEvidenceCount,1);assert.equal(r.sharedEvidence.length,1);
 assert.deepEqual(r.sharedEvidence[0].uses.map(x=>[x.path,x.role,x.state]),[['ai-capex','leading','match'],['fed','counter','different']]);
 assert.equal(r.registrationVerified,false);assert.equal(r.actualRiskScore,null);
 assert.equal(r.requests,0);assert.equal(r.databaseWrites,0);
});
test('registration cannot be backdated or substituted; unknown evidence stays out of shared counts',()=>{
 const {catalog,registeredAt,...input}=fixture();
 for(const x of [{registeredAt},{documentId:'another'},{catalog:null},{study:{...input.study,cutoff:'2026-12-14T12:00:00Z'}}])assert.throws(()=>review({...input,...x},opts));
 input.study.risk.records=[];
 assert.deepEqual(review(input,opts).sharedEvidence,[]);
});
