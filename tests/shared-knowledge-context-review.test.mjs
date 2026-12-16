import test from 'node:test';import assert from 'node:assert/strict';
import {appendDemoShared} from '../src/analysis/shared-knowledge-demo.mjs';
import {normalizeEvidence} from '../src/analysis/shared-evidence-review.mjs';
import {CONTEXT_EVIDENCE_ARCHIVE_FORMAT,CONTEXT_REVIEW_FORMAT,readSharedContextReview,lookupSharedContext,contextCounterCandidates,appendContextReview,exportContextReview,restoreContextReview} from '../src/analysis/shared-knowledge-context-review.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const time=n=>'2024-01-'+String(n).padStart(2,'0')+'T12:00:00Z';
function add(r,n,extra={}){return appendDemoShared(r,{request_id:id(n+100),entry_kind:'research',title:'금리',body:'합성 연구',topic:'rates',ticker:'NDX',source_module:'08',published_date:null,parent_ids:[],...extra},{author:'A',id:id(n),now:time(n),consent:true}).records;}
let rows=add([],1);rows=add(rows,2,{entry_kind:'feedback',parent_ids:[id(1)],body:'반론'});rows=add(rows,3,{ticker:null});rows=add(rows,4,{ticker:'SPX'});
const review={entryId:id(1),recordedAt:time(3),validThrough:'2024-01-05',counterIds:[id(2)],note:'합성 검토'};
const packet=(reviews=[review])=>({format:CONTEXT_REVIEW_FORMAT,researchPacket:{format:'INVESTLAB_SHARED_DEMO_LOOKUP_V1',records:rows},reviews});
const lookup=(p,o={})=>lookupSharedContext(p,{consent:true,asOf:time(5),ticker:'NDX',topic:'rates',...o});
test('validity and counter evidence use cutoff; unknown is not expired or verified',()=>{
 const r=lookup(packet());assert.deepEqual(r.validityCounts,{current:1,expired:0,unknown:2});assert.equal(r.hits[0].record.id,id(1));assert.equal(r.hits[0].counterCandidates[0].id,id(2));assert.equal(r.hits[0].modelEligible,false);assert.equal(r.modelEligible,false);
 const past=lookup(packet(),{asOf:time(2)});assert.equal(past.futureReviewsExcluded,1);assert.ok(past.hits.every(h=>h.validity==='unknown'&&!h.counterCandidates.length));
 const later=lookup(packet(),{asOf:time(6),validity:'expired'});assert.equal(later.matched,1);assert.equal(later.hits[0].validity,'expired');assert.equal(later.hits[0].children.length,1);
});
test('latest review as of cutoff only; no review never implies no opposition',()=>{
 const newer={...review,recordedAt:time(7),validThrough:'2024-02-01',counterIds:[]};
 const p=packet([review,newer]);assert.equal(lookup(p,{asOf:time(6)}).hits.find(h=>h.record.id===id(1)).validity,'expired');
 const r=lookup(p,{asOf:time(8)});assert.equal(r.hits[0].validity,'current');assert.equal(r.hits[0].conflictStatus,'not-reviewed-or-none-declared');
 assert.equal(lookup(p,{validity:'current',limit:1}).totalMatched,3);
});
test('reject invalid or future-at-review counter links, duplicates, private fields and absent consent',()=>{
 for(const bad of [{...review,counterIds:[id(4)]},{...review,counterIds:[id(1)]},{...review,recordedAt:time(1)},{...review,account:'private'},{...review,validThrough:'2024-02-30'}])assert.throws(()=>readSharedContextReview(packet([bad]),{consent:true}));
 assert.throws(()=>readSharedContextReview(packet([review,review]),{consent:true}));assert.throws(()=>readSharedContextReview(packet()));
});
test('filter before limit and preserve common market fallback and lineage',()=>{
 const r=lookup(packet(),{validity:'unknown',limit:1});assert.equal(r.matched,2);assert.equal(r.hits.length,1);assert.equal(r.hits[0].record.id,id(2));assert.deepEqual(r.hits[0].rootIds,[id(1)]);
 assert.equal(lookup(packet(),{query:'%'}).matched,0);
});

test('authoring uses eligible descendant candidates and appends immutable revisions',()=>{
 const options={consent:true,asOf:time(3)};
 assert.deepEqual(contextCounterCandidates(rows,id(1),options).map(r=>r.id),[id(2)]);
 assert.deepEqual(contextCounterCandidates(rows,id(1),{...options,asOf:time(1)}),[]);
 const draft={entryId:id(1),validThrough:'2024-01-05',counterIds:[id(2)],note:'first'};
 const first=appendContextReview(rows,[],draft,{consent:true,now:time(3)});
 const next=appendContextReview(rows,first.packet.reviews,{...draft,validThrough:null,note:'revised'},{consent:true,now:time(6)});
 assert.equal(first.packet.reviews.length,1);assert.equal(next.reviewCount,2);assert.equal(next.packet.reviews[0].note,'first');
 const raw=exportContextReview(rows,next.packet.reviews,{consent:true,asOf:time(7)});
 assert.equal(lookup(JSON.parse(raw),{asOf:time(5)}).hits[0].reviewNote,'first');
 assert.equal(lookup(JSON.parse(raw),{asOf:time(7)}).hits.find(h=>h.record.id===id(1)).reviewNote,'revised');
});
test('authoring rejects missing consent, unrelated/early candidates, time rollback, invalid draft and empty export',()=>{
 const draft={entryId:id(1),validThrough:null,counterIds:[id(2)],note:'first'},opt={consent:true,now:time(3)};
 assert.throws(()=>appendContextReview(rows,[],draft,{...opt,consent:false}));
 assert.throws(()=>appendContextReview(rows,[],{...draft,counterIds:[id(4)]},opt));
 assert.throws(()=>appendContextReview(rows,[],draft,{...opt,now:time(1)}));
 assert.throws(()=>appendContextReview(rows,[],{...draft,account:'private'},opt));
 const first=appendContextReview(rows,[],draft,opt);
 assert.throws(()=>appendContextReview(rows,first.packet.reviews,draft,opt));
 assert.throws(()=>appendContextReview(rows,first.packet.reviews,draft,{...opt,now:time(2)}));
 assert.throws(()=>exportContextReview(rows,[],{consent:true,asOf:time(6)}));
 assert.throws(()=>exportContextReview(rows,first.packet.reviews,{consent:true,asOf:time(2)}));
 assert.throws(()=>exportContextReview(rows,first.packet.reviews,{consent:false,asOf:time(6)}));
});

test('restore exported history into empty workspace and continue without changing old rows',()=>{
 const draft={entryId:id(1),validThrough:'2024-01-05',counterIds:[id(2)],note:'first'};
 const first=appendContextReview(rows,[],draft,{consent:true,now:time(3)});
 const raw=exportContextReview(rows,first.packet.reviews,{consent:true,asOf:time(5)});
 const p=JSON.parse(raw),r=restoreContextReview(p,{records:[],reviews:[],consent:true,asOf:time(5)});
 assert.deepEqual(r.records,p.researchPacket.records);assert.deepEqual(r.reviews,p.reviews);assert.equal(r.modelEligible,false);
 const next=appendContextReview(r.records,r.reviews,{...draft,note:'next'},{consent:true,now:time(6)});
 assert.equal(next.reviewCount,2);assert.equal(r.reviews.length,1);assert.equal(next.packet.reviews[0].note,'first');
 r.records[0].body='changed';r.reviews[0].note='changed';assert.equal(p.reviews[0].note,'first');assert.notEqual(p.researchPacket.records[0].body,'changed');
});
test('restore rejects active state, missing consent, future recording, empty history and conflicting original',()=>{
 const p=packet(),o={records:[],reviews:[],consent:true,asOf:time(6)};
 for(const bad of [{...o,records:rows},{...o,reviews:[review]},{...o,consent:false},{...o,asOf:time(2)}])assert.throws(()=>restoreContextReview(p,bad));
 assert.throws(()=>restoreContextReview(packet([]),o));
 assert.throws(()=>restoreContextReview({...p,researchPacket:{...p.researchPacket,records:[...rows,rows[0]]}},o));
 assert.throws(()=>restoreContextReview({...p,reviews:[{...review,account:'private'}]},o));
});

const evidenceItems=[
 {id:id(301),kind:'url',label:'synthetic link',observedDate:'2024-01-01',url:'https://www.youtube.com/watch?v=abcdefghijk'},
 {id:id(302),kind:'ai_exchange',label:'synthetic question',observedDate:'2024-01-02',question:'질문 원문',answer:'답변 원문'},
 {id:id(303),kind:'file',label:'synthetic file',observedDate:'2024-01-02',name:'fixture.pdf',mime:'application/pdf',size:25,sha256:'a'.repeat(64)}
];
const canonicalEvidence=normalizeEvidence(evidenceItems,{entryId:id(2),consent:true}),archiveOptions={consent:true,asOf:time(6),evidenceByEntry:new Map([[id(2),canonicalEvidence]])},restoreOptions={records:[],reviews:[],consent:true,asOf:time(6)};
test('explicit V2 local archive round-trips linked AI exchanges, public links and file metadata; V1 unchanged',()=>{
 const v1=JSON.parse(exportContextReview(rows,[review],{consent:true,asOf:time(6)}));assert.equal(v1.format,CONTEXT_REVIEW_FORMAT);assert.equal(Object.hasOwn(v1,'evidenceGroups'),false);
 const archive=JSON.parse(exportContextReview(rows,[],archiveOptions));assert.equal(archive.format,CONTEXT_EVIDENCE_ARCHIVE_FORMAT);assert.deepEqual(archive.evidenceGroups,[{entryId:id(2),items:evidenceItems}]);assert.throws(()=>readSharedContextReview(archive,{consent:true}));
 const r=restoreContextReview(archive,restoreOptions);assert.deepEqual(r.records,rows);assert.deepEqual(r.reviews,[]);assert.deepEqual(r.evidenceGroups,[{entryId:id(2),items:canonicalEvidence}]);assert.ok(r.evidenceGroups[0].items.every(x=>!x.modelEligible&&x.uploadStatus==='not_uploaded'&&x.reviewStatus==='unverified'));
 const withReview=JSON.parse(exportContextReview(rows,[review],archiveOptions));assert.deepEqual(restoreContextReview(withReview,restoreOptions).reviews,[review]);assert.deepEqual(restoreContextReview(v1,restoreOptions).evidenceGroups,[]);
});
test('V2 rejects orphan/duplicate/future or unapproved evidence, private fields, active workspace and incompatible state',()=>{
 const a=JSON.parse(exportContextReview(rows,[review],archiveOptions)),g=a.evidenceGroups[0];
 for(const bad of [{...a,evidenceGroups:[{...g,entryId:id(99)}]},{...a,evidenceGroups:[g,g]},{...a,evidenceGroups:[g,{entryId:id(3),items:[evidenceItems[0]]}]},{...a,evidenceGroups:[{...g,items:[{...evidenceItems[0],observedDate:'2024-01-03'}]}]},{...a,evidenceGroups:[{...g,items:[{...evidenceItems[1],account:'private'}]}]},{...a,evidenceGroups:[{...g,items:[{...evidenceItems[2],bytes:'raw'}]}]},{...a,evidenceGroups:[]}])assert.throws(()=>restoreContextReview(bad,restoreOptions));
 assert.throws(()=>restoreContextReview(a,{...restoreOptions,consent:false}));assert.throws(()=>restoreContextReview(a,{...restoreOptions,records:rows}));
 assert.throws(()=>exportContextReview(rows,[review],{...archiveOptions,evidenceByEntry:new Map([[id(2),[{...canonicalEvidence[0],modelEligible:true}]]])}));assert.throws(()=>exportContextReview(rows,[],{...archiveOptions,consent:false}));
});
