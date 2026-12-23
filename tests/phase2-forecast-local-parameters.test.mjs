import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {readLocalForecastParameters,matchLocalForecastParameters,MODEL_PARAMETER_FORMAT} from '../src/analysis/phase2-forecast-local-parameters.mjs';
const original={format:MODEL_PARAMETER_FORMAT,modelId:'B',modelVersion:'v2024',components:[{kind:'technical',weightPct:75,method:'Fixture SMA comparison',indicators:['SMA20','SMA60']},{kind:'macro',weightPct:25,method:'Fixture macro comparison',indicators:['policy rate']}]};
const raw=o=>new TextEncoder().encode(JSON.stringify(o));const hash=b=>createHash('sha256').update(b).digest('hex');
test('byte digest independent verification, actual record version and ID all required, no model eligibility',async()=>{
 const bytes=raw(original),m=await readLocalForecastParameters(bytes,{consent:true}),record={modelId:'B',modelVersion:'v2024',parametersHash:hash(bytes)};
 assert.equal(m.byteHash,hash(bytes));assert.deepEqual(m.components,original.components);assert.equal(matchLocalForecastParameters([m],record).status,'byte-match');assert.equal(matchLocalForecastParameters([m],record).issueTimeVerified,false);assert.equal(m.modelEligible,false);
 assert.equal(matchLocalForecastParameters([m],{...record,modelVersion:'v2025'}).status,'identity-mismatch');assert.equal(matchLocalForecastParameters([m],{...record,modelId:'A'}).status,'identity-mismatch');
 const whitespace=new TextEncoder().encode(JSON.stringify(original,null,2)),changed=await readLocalForecastParameters(whitespace,{consent:true});assert.notEqual(changed.byteHash,m.byteHash);assert.equal(matchLocalForecastParameters([changed],record).status,'hash-mismatch');assert.equal(matchLocalForecastParameters([],record).status,'not-supplied');assert.equal(matchLocalForecastParameters([m,m],record).status,'duplicate');
});
test('strict local configuration schema, consent, weight sum, method and UTF-8',async()=>{
 await assert.rejects(()=>readLocalForecastParameters(raw(original)),/이용조건/);await assert.rejects(()=>readLocalForecastParameters(Uint8Array.from([0xff,0xff]),{consent:true}),/UTF-8/);
 const duplicate=new TextEncoder().encode(JSON.stringify(original).replace('"modelId":"B"','"modelId":"A","modelId":"B"'));await assert.rejects(()=>readLocalForecastParameters(duplicate,{consent:true}),/속성 중복/);
 const variants=[{...original,extra:'x'},{...original,components:[{...original.components[0],weightPct:90}]},{...original,components:[{...original.components[0],weightPct:50},{...original.components[0],weightPct:50}]},{...original,components:[{...original.components[0],weightPct:100,indicators:['']}]}];
 for(const o of variants)await assert.rejects(()=>readLocalForecastParameters(raw(o),{consent:true}));
});

test('863 exact model characteristics and declared configuration availability, legacy unknown, post-issue blocked',async()=>{
 const enriched={...original,characteristics:'  원본 특징 <text>\n두 번째 줄  ',availableAt:'2024-01-02T20:00:00Z'},bytes=raw(enriched),m=await readLocalForecastParameters(bytes,{consent:true}),record={modelId:original.modelId,modelVersion:original.modelVersion,parametersHash:hash(bytes),issuedAt:'2024-01-02T22:00:00Z'};
 assert.equal(m.characteristics,enriched.characteristics);assert.equal(m.availableAt,enriched.availableAt);assert.equal(matchLocalForecastParameters([m],record).timeStatus,'declared-preissue');assert.equal(matchLocalForecastParameters([m],record).issueTimeVerified,false);
 assert.equal(matchLocalForecastParameters([m],{...record,issuedAt:'2024-01-02T19:59:59Z'}).status,'post-issue');assert.equal(matchLocalForecastParameters([m],{...record,issuedAt:undefined}).status,'issue-time-unavailable');
 assert.equal(matchLocalForecastParameters([m],{...record,issuedAt:'2024-01-02T20:00:00Z'}).status,'byte-match');
 const legacy=await readLocalForecastParameters(raw(original),{consent:true});assert.equal(legacy.characteristics,null);assert.equal(matchLocalForecastParameters([legacy],{...record,parametersHash:legacy.byteHash}).timeStatus,'not-declared');
 for(const bad of [{...enriched,availableAt:'2024-01-02'},{...enriched,characteristics:''},{...enriched,characteristics:'x'.repeat(2001)},{...enriched,characteristics:[]},{...enriched,unexpected:'x'}])await assert.rejects(()=>readLocalForecastParameters(raw(bad),{consent:true}));
});

test('23-84 local file contents stay bound to the parsed bytes and cannot grant approval',async()=>{
 const bytes=raw(original),m=await readLocalForecastParameters(bytes,{consent:true});
 const record={modelId:m.modelId,modelVersion:m.modelVersion,parametersHash:m.byteHash};
 const match=(...items)=>matchLocalForecastParameters(items,record);
 for(const claim of ['approved','role','revoked','hypothesis','modelEligible']){
  await assert.rejects(readLocalForecastParameters(bytes,{consent:true,[claim]:true}),/이용조건/);
  await assert.rejects(readLocalForecastParameters(raw({...original,[claim]:true}),{consent:true}),/설정 형식/);
 }
 for(const copy of [structuredClone(m),{...m,modelEligible:true},{...m,components:[]}]){
  for(const result of [match(copy),match(m,copy)]){
   assert.equal(result.status,'unverified-input');
   assert.equal(result.manifest,null);
   assert.equal(result.modelEligible,false);
  }
 }
 for(const item of [m,m.components,...m.components,...m.components.map(c=>c.indicators)])assert.ok(Object.isFrozen(item));
 assert.throws(()=>{m.components[0].method='unverified';},TypeError);
 assert.equal(match(m).status,'byte-match');
 assert.equal(match(m).manifest.modelEligible,false);
});
