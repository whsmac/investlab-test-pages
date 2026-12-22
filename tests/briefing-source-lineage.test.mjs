import test from 'node:test';import assert from 'node:assert/strict';import {sourceKey,relationship,lineageGroups} from '../src/analysis/briefing-source-lineage.mjs';
const r=(id,sourceUrl,originUrl='',extra={})=>({entry:{id,version:1,title:id,sourceUrl,kind:'news',...extra},annotation:{originUrl,claim:'reported_fact',direction:'risk_increase'}});
test('strip known trackers only; preserve article identity and reject unsafe input',()=>{assert.equal(sourceKey('https://example.org/a?id=1&utm_source=x&edition=2'),'https://example.org/a?id=1&edition=2');assert.notEqual(sourceKey('https://example.org/a?id=1'),sourceKey('https://example.org/a?id=2'));assert.notEqual(sourceKey('https://www.example.org/a'),sourceKey('https://example.org/a'));for(const x of ['http://example.org/a','https://u:p@example.org/a','https://example.org/a#part','javascript:alert(1)'])assert.throws(()=>sourceKey(x));});
test('same URL, declared citation and AI relationship form one candidate cluster without proving independence',()=>{const a=r('a','https://fed.example/release'),b=r('b','https://media.example/story','https://fed.example/release'),c=r('c','https://media.example/story?utm_source=x'),d=r('d','','',{kind:'ai_response',related:{id:'b',version:1}}),e=r('e','https://other.example/x');const x=lineageGroups([a,b,c,d,e]);assert.equal(x.groups.length,2);assert.equal(x.groups[0].members.length,4);assert.ok(x.groups[0].links.some(l=>l.reasons.includes('declared_origin')));assert.ok(x.groups[0].links.some(l=>l.reasons.includes('ai_derivative')));assert.equal(x.groups[1].status,'unresolved_single');assert.equal(x.verifiedIndependentCount,null);});
test('different same-host documents and blank URLs remain unresolved, no invented matches',()=>{const a=r('a','https://example.org/a'),b=r('b','https://example.org/b'),c=r('c',''),d=r('d','');assert.deepEqual(relationship(a,b),[]);assert.deepEqual(relationship(c,d),[]);assert.equal(lineageGroups([a,b,c,d]).groups.length,4);});
test('conflicting interpretation retained and exact AI version required',()=>{const a=r('a','https://example.org/a'),b=r('b','https://example.org/a');b.annotation.direction='risk_ease';assert.equal(lineageGroups([a,b]).groups[0].conflictingDirections,true);const c=r('c','','',{kind:'ai_response',related:{id:'a',version:2}});assert.deepEqual(relationship(a,c),[]);assert.throws(()=>lineageGroups([a,a]));});

test('AI siblings of an absent exact-version parent share a candidate group',()=>{
 const a=r('a','','',{kind:'ai_response',related:{id:'original',version:1}});
 const b=r('b','','',{kind:'ai_response',related:{id:'original',version:1}});
 const c=r('c','','',{kind:'ai_response',related:{id:'original',version:2}});
 const x=lineageGroups([a,b,c]);assert.equal(x.groups.length,2);
 assert.ok(x.groups[0].links.some(e=>e.reasons.includes('shared_ai_parent')));
 assert.equal(x.verifiedIndependentCount,null);assert.equal(x.modelEligible,false);
});

const refs=(rows,id)=>lineageGroups(rows).groups.flatMap(g=>g.members).find(m=>m.key===id+'|1').references;
test('shared origin without parent, exact version absence and same URL stay distinct',()=>{
 const root='https://example.org/original';
 const a=r('a','',root),b=r('b','',root+'?utm_source=x');
 assert.equal(refs([a,b],'a')[0].status,'missing');
 const ai=r('ai','','',{kind:'ai_response',related:{id:'parent',version:2}});
 const p=r('parent',root,root);
 assert.equal(refs([ai,p],'ai')[0].status,'missing');
 assert.equal(refs([ai,p],'parent')[0].status,'same-document');
 assert.deepEqual(refs([p,a,b],'b')[0].candidates,['parent|1']);
});
test('ambiguous origin does not select latest while explicit AI version remains exact',()=>{
 const u='https://example.org/a';
 const a=r('a',u),b=r('a',u,'',{version:2}),c=r('c','',u,{kind:'ai_response',related:{id:'a',version:1}});
 const links=refs([b,c,a],'c');
 assert.equal(links[0].status,'ambiguous');assert.deepEqual(links[0].candidates,['a|1','a|2']);
 assert.deepEqual(links[1].candidates,['a|1']);assert.equal(links[1].status,'candidate');
 assert.deepEqual(links,refs([a,b,c],'c'));
});
test('cycles include only participating links and never imply independent evidence',()=>{
 const url=id=>'https://example.org/'+id;
 const rows=['a','b','c','d'].map((id,i)=>r(id,url(id),url(['b','c','a','a'][i])));
 for(const id of ['a','b','c'])assert.equal(refs(rows,id)[0].status,'cycle');
 assert.equal(refs(rows,'d')[0].status,'candidate');
 assert.equal(lineageGroups(rows).verifiedIndependentCount,null);
});
