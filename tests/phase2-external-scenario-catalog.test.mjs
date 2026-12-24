import test from 'node:test';import assert from 'node:assert/strict';
import {seedBloomberg2027Catalog as seed,reviewExternalScenarioCatalog as review} from '../src/analysis/phase2-external-scenario-catalog.mjs';
const opts={consent:true,asOf:'2026-12-15T00:00:00Z'};
test('existing discovery metadata only: four baseline slots and eight independent risk mappings',()=>{const p=seed(),before=JSON.stringify(p),r=review(p,opts);assert.equal(r.documents[0].publicationInstant,null);assert.equal(r.documents[0].candidateLinks.length,3);assert.equal(r.documents[0].automaticGate.allowed,false);assert.equal(r.baselines.length,4);assert.equal(r.risks.length,8);assert.ok(r.baselines.every(b=>b.value===null&&b.actualValue===null&&b.investlabEstimate===null));assert.ok(r.risks.every(x=>x.indicators.length&&x.impact===null&&!x.articleHeadingVerified));assert.equal(r.actualCollectionEnabled,false);assert.equal(JSON.stringify(p),before)});
test('unverified and restricted values never displayed even if entered locally',()=>{const p=seed();p.baselines[0].candidateValue=123;const r=review(p,opts);assert.equal(r.baselines[0].value,null);assert.equal(r.modelEligible,false);assert.equal(r.sharedPublicationAllowed,false)});
function declared(){const p=seed();p.classification='synthetic';Object.assign(p.sources[0],{rights:'authorized',permissionRef:'fixture-only'});Object.assign(p.documents[0],{access:'original-declared-accessible',identity:'declared-matched',rights:'authorized',publicationInstant:'2026-12-13T12:00:00Z'});Object.assign(p.baselines[0],{definitionId:'fixture-definition',version:'v1',candidateValue:12,status:'declared-original'});return p}
test('explicit local declaration remains neither source-verified nor actual forecast',()=>{const p=declared(),r=review(p,opts);assert.equal(r.baselines[0].value,12);assert.equal(r.baselines[0].status,'local-declaration-only');assert.equal(r.baselines[0].sourceVerified,false);assert.equal(r.documents[0].automaticGate.allowed,false);for(const mutate of [q=>q.documents[0].publicationInstant=null,q=>q.baselines[0].definitionId=null,q=>q.sources[0].rights='unverified',q=>q.sources[0].paid=true,q=>q.documents[0].identity='excerpt-candidate']){const q=declared();mutate(q);assert.equal(review(q,opts).baselines[0].value,null)}});
test('duplicates, mismatched source, invalid risk or unit and unknown fields rejected',()=>{for(const mutate of [p=>p.baselines.push(p.baselines[0]),p=>p.risks.push(p.risks[0]),p=>p.risks[0].id='unknown',p=>p.documents[0].originalUrl='https://other.example/',p=>p.baselines[0].unit='points',p=>p.documents[0].articleBody='fixture']){const p=seed();mutate(p);assert.throws(()=>review(p,opts))}});
test('consent and date-level knowledge cutoff enforced',()=>{assert.throws(()=>review(seed(),{...opts,consent:false}));assert.throws(()=>review(seed(),{...opts,asOf:'2026-12-13T00:00:00Z'}))});

import {catalogOverlap} from '../src/analysis/phase2-external-scenario-catalog.mjs';
test('registered 2027 outlook keeps reposts separate from mappings and independent evidence',()=>{
 const r=review(seed(),opts),x=catalogOverlap(r,'SRC-23-004');
 assert.deepEqual([x.mappings,x.uniqueIndicators,x.shared.length,x.withheld],[30,21,8,4]);
 assert.equal(x.shared.find(g=>g.id==='I40').labels.length,3);
 assert.equal(r.documents[0].candidateLinks.length,3);
 assert.throws(()=>catalogOverlap(r,'other'));
});
test('registered outlook cannot be replaced by a same-host article or backdated',()=>{
 for(const patch of [{originalUrl:'https://www.bloomberg.com/news/other'},{publicationDate:'2026-12-12'},{recordedDate:'2026-12-13'}]){
  const p=declared();Object.assign(p.documents[0],patch);
  assert.throws(()=>review(p,opts),/registered document identity/);
 }
});
test('tracking URLs retain identity without creating an extra document or repost',()=>{
 const p=seed(),d=p.documents[0];
 d.originalUrl+='/?utm_source=shared';
 assert.equal(review(p,opts).documents.length,1);
 p.documents.push({...d,id:'other',originalUrl:seed().documents[0].originalUrl});
 assert.throws(()=>review(p,opts),/registered document identity/);
 for(const link of [d.originalUrl,d.candidateLinks[0]]){
  const q=seed();q.documents[0].candidateLinks.push(link+(link.includes('?')?'&':'?')+'gclid=test');
  assert.throws(()=>review(q,opts),/duplicate article/);
 }
});

test('23-237 a different US publication day cannot unlock a registered outlook value',()=>{
 for(const publicationInstant of ['2025-12-13T12:00:00Z','2026-12-13T04:59:59.999Z','2026-12-14T10:00:00Z']){
  const p=declared();
  p.documents[0].publicationInstant=publicationInstant;
  assert.throws(()=>review(p,opts),/publication day/);
 }
});
test('23-237 preserve possible local dates across UTC rollover without inferring availability',()=>{
 for(const publicationInstant of ['2026-12-13T00:00:00-05:00','2026-12-14T08:30:00+09:00','2026-12-14T09:59:59.999Z']){
  const p=declared();
  p.documents[0].publicationInstant=publicationInstant;
  const r=review(p,opts);
  assert.equal(r.documents[0].publicationInstant,publicationInstant);
  assert.equal(r.firstAvailableVerified,false);
  assert.equal(r.sourceVerified,false);
  assert.equal(r.modelEligible,false);
 }
});
