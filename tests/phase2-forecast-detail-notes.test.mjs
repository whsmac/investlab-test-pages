import test from 'node:test';import assert from 'node:assert/strict';
import {reviewForecastDetailNotes,FORECAST_DETAIL_NOTE_FORMAT} from '../src/analysis/phase2-forecast-detail-notes.mjs';
const h='a'.repeat(64),r={seriesId:'a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:'2024-01-02',baseClose:100,targetDate:'2024-01-12',issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',points:[{date:'2024-01-12',value:110}]};
const ref=Object.fromEntries(Object.entries(r).filter(([k])=>!['revisionOf','baseClose','points'].includes(k)));
const packet={format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[r],observations:[['2024-01-02',100],['2024-01-12',105]].map(([date,close])=>({ticker:'NDX',date,close,availableAt:date+'T21:00:00Z',sourceRef:'test'}))};
const n={id:'source',reference:ref,kind:'input-source',sourceRef:'synthetic ref',availableAt:r.inputAvailableThrough,recordedAt:r.issuedAt,text:'  literal <tag>\nsource  '};
const post={...n,id:'post',kind:'error-hypothesis',availableAt:'2024-01-12T21:00:00Z',recordedAt:'2024-01-13T00:00:00Z',text:'retrospective hypothesis'};
const raw=notes=>({format:FORECAST_DETAIL_NOTE_FORMAT,notes});
const run=(notes,p=packet,asOf='2024-02-01T00:00:00Z')=>reviewForecastDetailNotes(raw(notes),p,{consent:true,asOf});
test('862 exact record identity and preissue/post-observation separation; no model promotion',()=>{
 const notes=[n,{...n,id:'basis',kind:'decision-basis'},post,{...n,id:'wrong',reference:{...ref,inputHash:'b'.repeat(64)}},{...n,id:'later',availableAt:'2024-01-02T21:30:00Z'},{...n,id:'hindsight',recordedAt:'2024-01-03T00:00:00Z'},{...post,id:'early',availableAt:'2024-01-12T09:00:00Z',recordedAt:'2024-01-12T10:00:00Z'},{...n,id:'future',recordedAt:'2024-03-01T00:00:00Z'}];
 const before=JSON.stringify(packet),out=run(notes);assert.deepEqual(out.accepted.map(x=>x.id),['source','basis','post']);assert.equal(out.accepted[0].text,n.text);assert.deepEqual(out.rejected.map(x=>x.reason),['record-mismatch','not-preissue','not-preissue','target-unconfirmed','time-unavailable']);assert.equal(out.modelPromotionAllowed,false);assert.equal(out.independentlyVerified,false);assert.equal(JSON.stringify(packet),before);assert.ok(out.rejected.every(x=>!Object.hasOwn(x,'text')));
});
test('862 target must mature, exact base/target observation, consent and bounded strict schema',()=>{
 assert.equal(run([post],{...packet,observations:packet.observations.slice(0,1)}).accepted.length,0);
 assert.equal(run([post],{...packet,observations:[{...packet.observations[0],close:99},packet.observations[1]]}).accepted.length,0);
 const sameDay={...post,recordedAt:'2024-01-12T22:00:00Z'};assert.equal(run([sameDay],packet,'2024-01-12T23:00:00Z').accepted.length,0);
 assert.throws(()=>reviewForecastDetailNotes(raw([n]),packet,{asOf:'2024-02-01T00:00:00Z'}));assert.throws(()=>run([n,n]));assert.throws(()=>run([{...n,text:'x'.repeat(4001)}]));assert.throws(()=>run([{...n,extra:'no'}]));assert.throws(()=>run([{...n,reference:{...ref,extra:'no'}}]));
});
