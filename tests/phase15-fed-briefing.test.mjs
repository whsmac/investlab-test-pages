import test from 'node:test';
import assert from 'node:assert/strict';
import {BOARD_FEEDS,BOARD_RIGHTS,validBoardBrief,briefDigest,projectBoardBriefs,createBoardBriefReader} from '../src/market/phase15-fed-briefing.mjs';
import {prepareBoardBrief,briefHistorySQL} from '../scripts/prepare-phase15-fed-briefing.mjs';
import {FED_BRIEF_RECEIPTS} from '../src/market/phase15-fed-briefing-receipts.mjs';
const uid='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const p={format:'INVESTLAB_PHASE15_BOARD_BRIEF_V1',sectionId:'fed_briefing',scope:'private-descriptive-only',source:'Federal Reserve Board',rightsUrl:BOARD_RIGHTS,estimated:false,modelEligible:false,historicalPointInTimeEligible:false,firstAvailableVerified:false,category:'policy-speech',title:'Synthetic policy speech',sourceUrl:'https://www.federalreserve.gov/newsevents/speech/dummy20261201a.htm',releaseUrl:'https://www.federalreserve.gov/newsevents/speech/dummy20261201a.htm',feedUrl:BOARD_FEEDS.speech,publishedAt:'2026-12-01T12:00:00Z',asOf:'2026-12-01',collectedAt:'2026-12-02T12:00:00Z',opinion:'speaker-not-committee',summary:'합성 시험 원문 요약. 개별 발언자의 견해임.'};
const h={protected:true,owner_token:'a'.repeat(64),source_url:p.sourceUrl,keys:[]};
test('D07 source whitelist, date and speaker distinction; append-only guard, exact readback',async()=>{
 assert.equal(validBoardBrief(p),true);assert.equal(validBoardBrief({...p,opinion:'committee'}),false);assert.equal(validBoardBrief({...p,sourceUrl:'https://example.com/'}),false);
 assert.match(briefHistorySQL(p),/relforcerowsecurity/);assert.equal(prepareBoardBrief(p,{...h,keys:[['existing',1,'hash']]}).status,'existing-source-hold');
 const plan=prepareBoardBrief(p,h);assert.equal(plan.status,'new-content');assert.match(plan.insertSQL,/serializable/);assert.match(plan.verifySQL,/exact_matches/);assert.equal(plan.receipt.version,await briefDigest(p));
 const doc={user_id:uid,module:'research_reference',document_key:plan.receipt.key,revision:1,payload:{...p,version:plan.receipt.version}};
 const result=await projectBoardBriefs([doc],{ownerId:uid,manifest:[plan.receipt]});assert.equal(result[0].opinion,'speaker-not-committee');assert.equal(result[0].summary,p.summary);
 for(const invalid of [{...doc,user_id:other},{...doc,payload:{...doc.payload,summary:'다른 요약'}}])await assert.rejects(()=>projectBoardBriefs([invalid],{ownerId:uid,manifest:[plan.receipt]}));
});
test('D07 exact metadata only and real account access not implicit',async()=>{
 assert.equal(FED_BRIEF_RECEIPTS.filter(x=>x.collectedAt==='2026-12-27T06:41:16.857Z').length,2);assert.ok(FED_BRIEF_RECEIPTS.every(x=>!('summary' in x)&&!('owner' in x)));
 let calls=0;const r=createBoardBriefReader({getClient:()=>{calls++;throw Error('fixture');}});assert.equal(await r.open(),false);assert.equal(calls,0);assert.equal(await r.open({consent:true}),false);assert.equal(calls,1);assert.deepEqual(r.view().items,[]);
});
