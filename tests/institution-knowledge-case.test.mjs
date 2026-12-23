import test from 'node:test';import assert from 'node:assert/strict';
import {makeInstitutionCase,readInstitutionCase,appendInstitutionCase,INSTITUTION_CASE_FORMAT} from '../src/analysis/institution-knowledge-case.mjs';
import {saveDraft,makeAIRequest,parseAIResponse} from '../src/analysis/knowledge-drafts.mjs';
const now='2024-12-01T00:00:00.000Z',opts={consent:true,asOf:now};
const p={id:'a',groupId:'g',institution:'Synthetic',ticker:'SPX',publishedAt:'2024-01-01T12:00:00Z',target:'2024-12-31',precision:'day',scenario:'base',unit:'index_points',value:100,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'Synthetic original title'};
const a={id:'v1',kind:'statement',previousId:null,revisionType:'initial-supplied',recordedAt:'2024-01-02T00:00:00Z',reference:'EXCLUDED_REFERENCE',payload:p};
const b={...a,id:'v2',previousId:'v1',revisionType:'declared-revision',recordedAt:'2024-03-02T00:00:00Z',payload:{...p,id:'b',publishedAt:'2024-03-01T12:00:00Z',value:110}};
const f={id:'f1',kind:'13f',previousId:null,revisionType:'original-supplied',recordedAt:'2024-05-02T00:00:00Z',reference:'EXCLUDED_REFERENCE',payload:{format:'INVESTLAB_13F_LOCAL_V1',cik:'0000000001',accession:'0000000001-24-000001',form:'13F-HR',period:'2024-03-31',acceptedAt:'2024-05-01T00:00:00Z',sourceIndexUrl:'https://www.sec.gov/Archives/edgar/data/1/000000000124000001/0000000001-24-000001-index.htm',identityVerified:false,firstAvailableVerified:false,modelEligible:false,limitations:['synthetic'],valueUnitDeclared:'USD',coverageDeclared:true,holdings:[{key:['123456789','COM','SH','NONE','SOLE',''],issuer:'EXCLUDED_HOLDING',quantity:'10',valueUsd:'100'}]}};
const archive=(...entries)=>({format:'INVESTLAB_INSTITUTION_ARCHIVE_LOCAL_V1',entries});
const make=(entries,entryId)=>makeInstitutionCase(archive(...entries),{...opts,entryId}).packet;
const add=(records,p,id='note1')=>appendInstitutionCase(records,p,{consent:true,id,now});
test('selected revision metadata preserves original linkage and excludes arbitrary reference, source title and other entries',()=>{
 const x=make([a,b,f],'v2');assert.equal(x.case.rootId,'v1');assert.equal(x.case.previousId,'v1');assert.equal(x.case.source.value,110);
 assert.doesNotMatch(JSON.stringify(x),/EXCLUDED|Synthetic original title|holdings/);assert.equal(readInstitutionCase(x,opts).lineageVerified,false);
 const q=make([{...a,payload:{...p,unit:'qualitative',value:'EXCLUDED_TEXT',sourceUrl:'https://example.org/a?secret=EXCLUDED_TOKEN'}}],'v1');
 assert.equal(q.case.source.value,null);assert.equal(q.case.sourceUrl,'');assert.doesNotMatch(JSON.stringify(q),/EXCLUDED/);
});
test('13F metadata retains accession and line count, never holdings or guessed transactions',()=>{
 const x=make([f],'f1');assert.equal(x.case.source.reportedLineCount,1);assert.equal(x.case.source.accession,f.payload.accession);assert.doesNotMatch(JSON.stringify(x),/EXCLUDED|holdings|quantity|valueUsd/);
 assert.deepEqual(add([],x).records[0].tickers,[]);
});
test('private original preserved, exact retry dedup, conflict and AI response separate',()=>{
 const x=make([a,b],'v2'),r=add([],x);assert.equal(r.records[0].visibility,'private_tab');assert.equal(r.records[0].modelEligible,false);
 assert.equal(add(r.records,x,'note2').duplicate,true);assert.throws(()=>add(r.records,{...x,case:{...x.case,source:{...x.case.source,value:111}}},'note2'));
 const req=makeAIRequest(r.records[0],{consent:true,requestId:'req1'});assert.equal(req.context.body,undefined);
 const response=parseAIResponse(JSON.stringify({format:'INVESTLAB_KNOWLEDGE_AI_RESPONSE_V1',requestId:'req1',summary:'synthetic analysis',counterargument:'counter',verificationSteps:'verify'}),req);
 const old=r.records[0],d={kind:'ai_response',topic:'market',tickers:['SPX'],title:'AI review',body:response.summary,sourceUrl:'',author:'AI',publishedDate:'',observedDate:'',expiresDate:'',evidence:response.verificationSteps,counterargument:response.counterargument};
 const n=saveDraft(r.records,d,{id:'answer',now,related:{id:old.id,version:1,requestId:'req1'}});assert.equal(n[0].body,old.body);assert.equal(n[1].related.id,old.id);assert.equal(n[1].modelEligible,false);
});
test('rejects extra fields, future times, unsafe URL, missing consent and mismatched revision type',()=>{
 const x=make([a,b],'v2');
 for(const c of [{...x.case,account:'private'},{...x.case,source:{...x.case.source,holdings:[]}},{...x.case,recordedAt:'2025-01-01T00:00:00Z'},{...x.case,sourceUrl:'https://example.org/a?token=x'},{...x.case,revisionType:'original-supplied'}])assert.throws(()=>readInstitutionCase({format:INSTITUTION_CASE_FORMAT,case:c},opts));
 assert.throws(()=>readInstitutionCase(x,{...opts,consent:false}));assert.throws(()=>makeInstitutionCase(archive(a),{...opts,entryId:'missing'}));
});

test('preserve original range through revision and private case, without exposing source text',()=>{
 const original={...a,payload:{...p,targetLow:90,targetHigh:110}};
 const revision={...b,payload:{...b.payload,value:null,targetLow:105,targetHigh:123,scenarioCondition:'EXCLUDED_WORDING'}};
 const packet=archive(original,revision);
 for(const e of packet.entries){
  const transfer=makeInstitutionCase(packet,{...opts,entryId:e.id}).packet;
  const c=readInstitutionCase(JSON.parse(JSON.stringify(transfer)),opts).packet.case;
  assert.equal(c.previousId,e.previousId);
  assert.equal(c.source.value,e.payload.value);
  assert.equal(c.source.targetLow,e.payload.targetLow);
  assert.equal(c.source.targetHigh,e.payload.targetHigh);
  assert.doesNotMatch(JSON.stringify(c),/EXCLUDED_WORDING/);
  delete c.source.targetHigh;
  assert.throws(()=>readInstitutionCase({format:INSTITUTION_CASE_FORMAT,case:c},opts));
 }
});
