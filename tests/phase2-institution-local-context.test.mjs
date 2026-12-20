import test from 'node:test';import assert from 'node:assert/strict';
import {reviewInstitutionLocalContext} from '../src/analysis/phase2-institution-local-context.mjs';
import {makeInstitutionCase} from '../src/analysis/institution-knowledge-case.mjs';
export function institutionFixture(ticker='NDX'){
 const p={id:'a',groupId:'g',institution:'Synthetic',ticker,publishedAt:'2020-01-02T12:00:00Z',target:'2020-12-31',precision:'day',scenario:'base',unit:'index_points',value:100,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'Synthetic original title'};
 const a={id:'v1',kind:'statement',previousId:null,revisionType:'initial-supplied',recordedAt:'2020-01-03T12:00:00Z',reference:'EXCLUDED_REFERENCE',payload:p};
 return makeInstitutionCase({format:'INVESTLAB_INSTITUTION_ARCHIVE_LOCAL_V1',entries:[a]},{entryId:'v1',consent:true,asOf:'2024-12-01T00:00:00Z'}).packet;
}

const opts={consent:true,asOf:'2024-12-01T00:00:00Z'};
test('exact local reference, not availability or model verification',()=>{const packet=institutionFixture(),r=reviewInstitutionLocalContext(packet,[{ticker:'NDX',date:'2020-01-04'}],opts);assert.equal(r.status,'local-reference-only');assert.equal(r.reference.archiveId,'v1');assert.equal(r.reference.value,100);assert.equal(r.reference.date,'2020-01-04');for(const k of ['sourceVerified','firstAvailableVerified','actualModel','actualAlert','shared'])assert.equal(r[k],false);assert.doesNotMatch(JSON.stringify(r),/EXCLUDED_REFERENCE|Synthetic original title/);});
test('date, ticker, consent and malformed packets fail closed',()=>{const p=institutionFixture(),r=(date,ticker='NDX')=>reviewInstitutionLocalContext(p,[{ticker,date}],opts);assert.equal(r('2020-01-03').status,'after-cutoff');assert.equal(r('2020-01-02').status,'after-cutoff');assert.equal(r('2020-01-04','SPX').status,'ticker-mismatch');assert.equal(r('2025-01-01').status,'after-cutoff');assert.equal(reviewInstitutionLocalContext(p,[],opts).status,'no-context');assert.throws(()=>reviewInstitutionLocalContext(p,[],{...opts,consent:false}));assert.throws(()=>r('2020-02-30'));assert.throws(()=>reviewInstitutionLocalContext({},[],opts));assert.throws(()=>reviewInstitutionLocalContext(p,[{ticker:'NDX',date:'2020-01-04'},{ticker:'NDX',date:'2020-01-05'}],opts));});
