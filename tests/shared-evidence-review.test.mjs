import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePublicEvidenceUrl,normalizeEvidence,inspectEvidenceBytes,REVIEW_FILE_MAX} from '../src/analysis/shared-evidence-review.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const base={id:id(1),label:'합성 근거',observedDate:'2026-12-14'};
const options={entryId:id(99),consent:true};
test('video and post links canonicalize without retaining tracking or query credentials',()=>{
 const video='https://www.youtube.com/watch?v=abcdefghijk';
 assert.equal(normalizePublicEvidenceUrl('https://youtu.be/abcdefghijk?si=sample'),video);
 assert.equal(normalizePublicEvidenceUrl(video+'&t=20&si=sample'),video);
 assert.equal(normalizePublicEvidenceUrl('https://m.youtube.com/shorts/abcdefghijk'),video);
 assert.equal(normalizePublicEvidenceUrl('https://twitter.com/example/status/12345?s=20'),'https://x.com/i/web/status/12345');
 assert.equal(normalizePublicEvidenceUrl('https://x.com/i/web/status/12345'),'https://x.com/i/web/status/12345');
});
test('rejects non-HTTPS, credentials, local endpoints and ambiguous video IDs',()=>{
 for(const u of ['http://example.org/a','https://u:p@example.org/a','https://127.0.0.1/a','https://thing.local/a','https://example.org/a?token=sample','https://example.org/a#private','https://www.youtube.com/watch?v=abcdefghijk&v=12345678901','https://x.com/example'])assert.throws(()=>normalizePublicEvidenceUrl(u),u);
});
test('canonical links and file digests prevent duplicate evidence',()=>{
 const u={...base,kind:'url',url:'https://youtu.be/abcdefghijk?si=sample'};
 assert.throws(()=>normalizeEvidence([u,{...u,id:id(2),url:'https://www.youtube.com/watch?v=abcdefghijk'}],options));
 const f={...base,kind:'file',name:'test.pdf',mime:'application/pdf',size:100,sha256:'a'.repeat(64)};
 assert.throws(()=>normalizeEvidence([f,{...f,id:id(3),name:'other.pdf'}],options));
 const normalized=normalizeEvidence([u,{...f,id:id(3)}],options);
 assert.equal(normalized.length,2);
});
test('evidence contract enforces consent, strict fields and unverified status',()=>{
 const item={...base,kind:'ai_exchange',question:' 질문 ',answer:' 답변 '};
 assert.throws(()=>normalizeEvidence([item],{entryId:id(99)}));
 assert.throws(()=>normalizeEvidence([{...item,private_balance:100}],options));
 assert.throws(()=>normalizeEvidence([{...item,observedDate:'2026-02-30'}],options));
 const [r]=normalizeEvidence([item],options);
 assert.equal(r.entryId,id(99));assert.equal(r.question,'질문');assert.equal(r.reviewStatus,'unverified');assert.equal(r.modelEligible,false);assert.equal(r.uploadStatus,'not_uploaded');
});
test('file size and signature checks precede digest, digest follows actual bytes',async()=>{
 const bytes=new TextEncoder().encode('%PDF-1.7 synthetic');
 const r=await inspectEvidenceBytes(bytes,'application/pdf');
 assert.equal(r.size,bytes.length);assert.match(r.sha256,/^[a-f0-9]{64}$/);
 assert.equal((await inspectEvidenceBytes(bytes,'application/pdf')).sha256,r.sha256);
 assert.notEqual((await inspectEvidenceBytes(new TextEncoder().encode('%PDF-1.7 other'),'application/pdf')).sha256,r.sha256);
 await assert.rejects(()=>inspectEvidenceBytes(bytes,'image/png'));
 await assert.rejects(()=>inspectEvidenceBytes(new Uint8Array(REVIEW_FILE_MAX+1),'application/pdf'));
 for(const [mime,signature] of [['image/jpeg',[255,216,255]],['image/png',[137,80,78,71,13,10,26,10]],['image/webp',[82,73,70,70,0,0,0,0,87,69,66,80]]])assert.equal((await inspectEvidenceBytes(new Uint8Array(signature),mime)).mime,mime);
});
