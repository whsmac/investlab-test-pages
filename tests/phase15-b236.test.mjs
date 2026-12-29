import test from 'node:test';
import assert from 'node:assert/strict';
import {FINRA_REFERENCE,FINRA_URL} from '../src/market/phase15-finra-reference.mjs';
import {parseFinraTable,reviewFinra} from '../scripts/phase15-finra-review.mjs';
import {scheduledSourceGate,publicHttpFailure} from '../scripts/phase15-source-gate.mjs';
const now=new Date('2026-12-29T10:00:00Z');
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const html=rows=>'<h3>FINRA Statistics<sup>1</sup> (shown in $ millions)</h3><table><tr><th>Month/Year</th><th>Debit Balances in Customers&#39; Securities Margin Accounts</th><th>Free Credit Balances in Customers&#39; Cash Accounts</th><th>Free Credit Balances in Customers&#39; Securities Margin Accounts</th></tr>'+rows.map(([m,v])=>'<tr><td>'+months[Number(m.slice(5))-1]+'-'+m.slice(2,4)+'</td><td>'+v.toLocaleString('en-US')+'</td><td>1</td><td>2</td></tr>').join('')+'</table>';
const load=rows=>async url=>({url,body:Buffer.from(html(rows)),retrievedAt:now.toISOString()});
test('B236 exact public route and month / definition guards',()=>{
 const gate=scheduledSourceGate(undefined,{now,mode:'tracker'});
 assert.equal(gate.authorize(FINRA_URL),FINRA_URL);assert.throws(()=>gate.authorize(FINRA_URL+'?private=1'));
 assert.deepEqual(parseFinraTable(html(FINRA_REFERENCE.rows),'2026-12'),FINRA_REFERENCE.rows);
 assert.throws(()=>parseFinraTable(html(FINRA_REFERENCE.rows).replace('Debit Balances','Free Credit Balances'),'2026-12'));
 assert.throws(()=>parseFinraTable(html([FINRA_REFERENCE.rows[0],FINRA_REFERENCE.rows[2]]),'2026-12'));
});
test('B236 existing report not stored again, revisions isolated, real HTTP failure recorded',async()=>{
 const a=await reviewFinra({now,load:load(FINRA_REFERENCE.rows)});assert.equal(a.audit.status,'no-new-month');assert.equal(a.pending,null);
 const revised=FINRA_REFERENCE.rows.map(r=>[...r]);revised[0][1]++;
 const b=await reviewFinra({now,load:load(revised)});assert.equal(b.audit.status,'revision-review');assert.equal(b.pending.revisions.length,1);assert.equal(b.pending.stored,false);
 const c=await reviewFinra({now,load:async()=>{throw publicHttpFailure(402)}});assert.equal(c.audit.reason,'payment-required-http');assert.equal(c.pending,null);
 const d=await reviewFinra({now,reuse:['finra'],load:()=>{throw Error('must not load')}});assert.equal(d.audit.status,'phase1-reuse');
 const e=await reviewFinra({now,load:load([['2026-12',1500000],...FINRA_REFERENCE.rows])});assert.equal(e.pending,null); // future month is not complete
});

test('B236 subsequent month is held for review, gaps not filled',async()=>{
 const later=new Date('2027-01-22T10:00:00Z');
 const run=rows=>reviewFinra({now:later,load:async url=>({url,body:Buffer.from(html(rows)),retrievedAt:later.toISOString()})});
 const a=await run([['2026-12',1500000],...FINRA_REFERENCE.rows]);assert.equal(a.audit.status,'candidate-review');assert.deepEqual(a.pending.additions,[['2026-12',1500000]]);assert.equal(a.pending.publication,null);assert.equal(a.pending.stored,false);
 const b=await reviewFinra({now:new Date('2027-02-22T10:00:00Z'),load:async url=>({url,body:Buffer.from(html([['2027-01',1],['2026-12',2]])),retrievedAt:'2027-02-22T10:00:00.000Z'})});assert.equal(b.audit.status,'candidate-review');
 const c=await reviewFinra({now:new Date('2027-03-22T10:00:00Z'),load:async url=>({url,body:Buffer.from(html([['2027-02',1],['2027-01',2]])),retrievedAt:'2027-03-22T10:00:00.000Z'})});assert.equal(c.audit.status,'gap-review');assert.deepEqual(c.pending.additions,[]);
});
