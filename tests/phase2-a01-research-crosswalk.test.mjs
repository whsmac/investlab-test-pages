import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>JSON.parse(readFileSync(new URL('../docs/phase2/'+name,import.meta.url),'utf8'));
test('482/483 actual descriptive evidence arithmetic and requirement crosswalk remain partial',()=>{
 const d=read('a01-asset-tga-total-rrp-482-20261215.json');
 assert.deepEqual(d.source.series,['H41/H41/RESPPMA_N.WW','H41/H41/RESPPLLDT_N.WW','H41/H41/RESPPLLR_N.WW']);
 assert.match(d.source.sha256,/^[a-f0-9]{64}$/);
 for(const q of [d.full,d.recent]){
  assert.equal(q.n,(+q.last.slice(0,4)- +q.first.slice(0,4))*12+ +q.last.slice(5,7)- +q.first.slice(5,7)+1);
  for(const k of ['assetDown','tgaUp','rrpUp','bothAssetDownTgaUp','threeAdverse','difference2Down','difference3Down','oppositeSigns','d2DownD3Up','d2UpD3Down'])assert.ok(Number.isInteger(q[k])&&q[k]>=0&&q[k]<=q.n);
  assert.equal(q.oppositeSigns,q.d2DownD3Up+q.d2UpD3Down);
  assert.equal(q.difference3Down,q.difference2Down-q.d2DownD3Up+q.d2UpD3Down);
  assert.ok(q.threeAdverse<=Math.min(q.assetDown,q.tgaUp,q.rrpUp));
 }
 assert.equal(d.recent.n,36);assert.equal(d.full.last,d.recent.last);
 assert.equal(d.latest.difference2ChangeMillions,d.latest.assetChangeMillions-d.latest.tgaChangeMillions);
 assert.equal(d.latest.difference3ChangeMillions,d.latest.difference2ChangeMillions-d.latest.totalRrpChangeMillions);
 assert.ok(d.latest.month<d.source.last.slice(0,7));
 assert.match(d.method,/Total RRP includes more than overnight/);
 const x=read('a01-research-evidence-crosswalk-482-20261215.json');
 assert.equal(x.status,'partial-research-evidence-only');
 assert.deepEqual(x.entries.map(e=>e.id),['14-2','23-11','23-221']);
 const register=readFileSync(new URL('../docs/phase2/requirements-traceability.csv',import.meta.url),'utf8');
 for(const e of x.entries){
  assert.ok(register.split('\n').some(l=>l.startsWith('"'+e.id+'",')));
  assert.equal(e.completion,false);assert.ok(e.remaining.length>0);
  for(const name of e.evidence){assert.match(name,/^a01-[a-z0-9-]+\.json$/);const p=read(name);
   assert.ok(p.requirementIds.includes(e.id));assert.equal(p.modelEligible,false);
   assert.equal(p.requirementPromoted,false);assert.equal(p.firstAvailableVerified,false);
   assert.equal(p.rawPublished,false);assert.equal(p.newExternalRequests,0);assert.equal(p.databaseWrites,0);}
 }
 assert.equal(new Set(x.entries.flatMap(e=>e.evidence)).size,6);
 assert.equal(x.countsUnchanged,true);assert.equal(x.operationalAcceptance,false);assert.equal(x.modelActivation,false);
});
