import test from 'node:test';
import assert from 'node:assert/strict';
import {ARCHIVE_FORMAT,reviewInstitutionArchive,appendInstitutionArchive} from '../src/analysis/phase2-institution-archive.mjs';
const opts={consent:true,asOf:'2024-12-01T00:00:00Z'};
const p={id:'a',groupId:'g',institution:'Synthetic',ticker:'SPX',publishedAt:'2024-01-01T12:00:00Z',target:'2024-12-31',precision:'day',scenario:'base',unit:'index_points',value:100,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'synthetic fixture'};
const a={id:'v1',kind:'statement',previousId:null,revisionType:'initial-supplied',recordedAt:'2024-01-02T00:00:00Z',reference:'fixture',payload:p};
const b={...a,id:'v2',previousId:'v1',revisionType:'declared-revision',recordedAt:'2024-03-02T00:00:00Z',payload:{...p,id:'b',publishedAt:'2024-03-01T12:00:00Z',value:110}};
const pkt=(...entries)=>({format:ARCHIVE_FORMAT,entries});
const filing=(accession,form,acceptedAt,quantity='10')=>({format:'INVESTLAB_13F_LOCAL_V1',cik:'0000000001',accession,form,period:'2024-03-31',acceptedAt,sourceIndexUrl:'https://www.sec.gov/Archives/edgar/data/1/'+accession.replaceAll('-','')+'/'+accession+'-index.htm',identityVerified:false,firstAvailableVerified:false,modelEligible:false,limitations:['synthetic'],valueUnitDeclared:'USD',coverageDeclared:true,holdings:[{key:['123456789','COM','SH','NONE','SOLE',''],issuer:'Synthetic',quantity,valueUsd:'100'}]});
const c={id:'f1',kind:'13f',previousId:null,revisionType:'original-supplied',recordedAt:'2024-05-02T00:00:00Z',reference:'fixture',payload:filing('0000000001-24-000001','13F-HR','2024-05-01T00:00:00Z')};
const d={...c,id:'f2',previousId:'f1',revisionType:'additional-declared',recordedAt:'2024-06-02T00:00:00Z',payload:filing('0000000001-24-000002','13F-HR/A','2024-06-01T00:00:00Z','20')};
test('preserves first supplied, explicit revision, original 13F and amendment without merging',()=>{
 const r=reviewInstitutionArchive(pkt(a,b,c,d),opts);
 assert.deepEqual(r.roots.map(x=>x.versionIds),[['v1','v2'],['f1','f2']]);
 assert.equal(r.packet.entries[0].payload.value,100);assert.equal(r.packet.entries[1].payload.value,110);
 assert.equal(r.packet.entries[2].payload.holdings[0].quantity,'10');assert.equal(r.packet.entries[3].payload.holdings[0].quantity,'20');
 for(const k of ['sourceVerified','rightsVerified','firstAvailableVerified','completeHistoryVerified','amendmentsMerged','serverSaved','modelEligible'])assert.equal(r[k],false);
 assert.deepEqual(reviewInstitutionArchive(JSON.parse(JSON.stringify(r.packet)),opts).packet,r.packet);
});
test('append is immutable, exact retry idempotent and conflicting ID or source rejected',()=>{
 const original=pkt(a);const r=appendInstitutionArchive(original,[a,b],opts);
 assert.equal(r.duplicates,1);assert.equal(r.entryCount,2);assert.equal(original.entries.length,1);
 r.packet.entries[0].payload.value=99;assert.equal(original.entries[0].payload.value,100);
 assert.throws(()=>appendInstitutionArchive(original,[{...a,reference:'changed'}],opts));
 assert.throws(()=>appendInstitutionArchive(original,[{...a,id:'other'}],opts));
 assert.throws(()=>appendInstitutionArchive(pkt(c),[{...c,id:'new'}],opts));
});
test('rejects orphan, conflicting branch, cross-scope revision and earlier or future dates',()=>{
 for(const packet of [pkt(b),pkt(a,b,{...b,id:'v3',payload:{...b.payload,id:'third'}}),pkt(a,{...b,payload:{...b.payload,ticker:'NDX'}}),pkt(a,{...b,payload:{...b.payload,publishedAt:p.publishedAt}}),pkt(a,{...b,recordedAt:'2024-02-01T00:00:00Z'}),pkt(a,{...b,recordedAt:'2025-01-01T00:00:00Z'}),pkt(d),pkt(c,{...d,payload:{...d.payload,period:'2023-12-31'}})])assert.throws(()=>reviewInstitutionArchive(packet,opts));
});
test('amendment types remain declared and no original data overwrite, missing consent and extra fields refused',()=>{
 for(const revisionType of ['restatement-declared','additional-declared','unknown-amendment'])assert.equal(reviewInstitutionArchive(pkt(c,{...d,revisionType}),opts).amendmentsMerged,false);
 assert.throws(()=>reviewInstitutionArchive(pkt(c,{...d,revisionType:'original-supplied'}),opts));
 assert.throws(()=>reviewInstitutionArchive(pkt({...a,account:'private'}),opts));
 assert.throws(()=>reviewInstitutionArchive(pkt(a),{...opts,consent:false}));
});

test('898 exact-scope separate statement chains and equivalent instant overlap remain unmerged',()=>{
 const separate={...a,id:'v3',recordedAt:'2024-03-03T00:00:00Z',payload:{...b.payload,id:'separate',publishedAt:'2024-03-01T21:00:00+09:00',value:115}};
 const other={...a,id:'v4',payload:{...p,id:'other',scenario:'bear'}};
 const r=appendInstitutionArchive(pkt(a,b),[separate,other],opts);
 assert.deepEqual(r.roots.map(x=>x.versionIds),[['v1','v2'],['v3'],['v4']]);
 const x=r.statementLineageReview[0];assert.deepEqual(x.rootIds,['v1','v3']);assert.equal(x.entryCount,3);assert.deepEqual(x.sameTimeSlots,[{publishedAt:'2024-03-01T12:00:00.000Z',entries:[{rootId:'v1',archiveId:'v2',statementId:'b'},{rootId:'v3',archiveId:'v3',statementId:'separate'}]}]);
 assert.equal(x.merged,false);assert.equal(x.lineageVerified,false);assert.equal(r.completeHistoryVerified,false);assert.equal(r.packet.entries[2].previousId,null);
 const different={...separate,payload:{...separate.payload,unit:'return_pct',baseDate:'2023-12-29',baseValue:100}};
 assert.equal(appendInstitutionArchive(pkt(a,b),[different],opts).statementLineageReview.length,0);
});
