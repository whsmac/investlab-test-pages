import test from 'node:test';
import assert from 'node:assert/strict';
import {Node} from './helpers/phase15-dom-fixture.mjs';
import {parseReviewPreview,createReviewPreview} from '../src/market/phase15-review-preview.mjs';
import {renderPrimaryPublicReference as render} from '../src/ui/phase15-primary-public-reference.mjs';
import {MEMORY_SPOT as M} from '../src/market/phase15-memory-spot-reference.mjs';
globalThis.document={createElement:tag=>new Node(tag),createElementNS:(_,tag)=>new Node(tag)};
const now=Date.parse('2027-01-20T12:00:00.000Z'),finra={format:'P15_FINRA_REVIEW_1',source:'https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-statistics',kind:'보고',unit:'USD 백만',retrievedAt:'2027-01-20T10:00:00.000Z',publication:null,additions:[['2026-12',1400000]],revisions:[],gap:false,stored:false};
const memory={format:'P15_MEMORY_SPOT_REVIEW_1',source:M.url,kind:'보고',unit:M.unit,retrievedAt:'2027-01-20T10:00:00.000Z',stored:false,groups:[{...M.groups[0],asOf:'2027-01-20T15:00:00+08:00',status:'candidate-review'}]};
const file=(name,p)=>{const b=new TextEncoder().encode(JSON.stringify(p));return {name,size:b.length,arrayBuffer:async()=>b.buffer};};
test('FINRA staged preview preserves underlying source, no gap or invented month accepted',async()=>{
 const reader=createReviewPreview({clock:()=>now});
 await reader.open('finra',file('finra-pending.json',finra));
 assert.equal(reader.view('finra').status,'ready');
 const s=render({id:'margin_debt'},'1m',{reviewReader:reader}).textContent;
 assert.match(s,/1,360,714/);assert.match(s,/1,400,000/);assert.match(s,/미대조/);
 await reader.open('finra',file('finra-pending.json',{...finra,additions:[['2027-01',2]]}));
 assert.equal(reader.view('finra').status,'error');assert.equal(reader.view('finra').data.additions[0][1],1400000);
 reader.clear('finra');assert.equal(reader.view('finra').data,null);
});
test('memory new session validates fixed SKU, board and full set; no cross-board substitution',()=>{
 assert.equal(parseReviewPreview(memory,'memory-spot',now).groups[0].rows.length,7);
 assert.throws(()=>parseReviewPreview({...memory,groups:[{...memory.groups[0],rows:memory.groups[0].rows.slice(0,1)}]},'memory-spot',now));
 assert.throws(()=>parseReviewPreview({...memory,groups:[{...memory.groups[0],id:'nand_price'}]},'memory-spot',now));
 assert.throws(()=>parseReviewPreview({...memory,stored:true},'memory-spot',now));
});
test('one rolling checkpoint restores both last staged previews through a quiet run',async()=>{
 const reader=createReviewPreview({clock:()=>now});
 const state={format:'P15_REVIEW_REPLAY_STATE_1',asOf:'2027-01-20T11:00:00.000Z',stored:false,items:{finra,'memory-spot':memory}};
 await reader.open('finra',file('review-replay-state.json',state));
 assert.equal(reader.view('finra').data.additions[0][1],1400000);
 assert.equal(reader.view('memory-spot').data.groups[0].rows.length,7);
 const other=render({id:'dram_price'},'1m',{reviewReader:reader}).textContent;
 assert.match(other,/신규 세션 후보/);
});
test('B256 private preview clear cancels pending file parse and clears both feeds',async()=>{
 const reader=createReviewPreview({clock:()=>now});
 await reader.open('finra',file('finra-pending.json',finra));
 const delayed=file('memory-spot-pending.json',memory);let resolve;
 const bytes=await delayed.arrayBuffer();delayed.arrayBuffer=()=>new Promise(r=>{resolve=r;});
 const loading=reader.open('memory-spot',delayed);
 reader.clearAll({notify:false});resolve(bytes);await loading;
 assert.equal(reader.view('finra').status,'idle');assert.equal(reader.view('memory-spot').status,'idle');
});
