import test from 'node:test'
import assert from 'node:assert/strict'
import {reviewStatement as run} from '../src/analysis/phase2-private-statement-review.mjs'
const e={date:'2026-02-27',type:'BUY',symbol:'ABC',currency:'USD',qty:2,price:1.11,feeUsd:0.02}
const r={date:'2026-03-02',seq:1,type:'BUY',symbol:'ABC',qty:2,price:111,holding:2,net:224,cash:0}
const opt={openingCash:224,positions:{ABC:0},maxDays:4}
test('overlap, month boundary, no posting',()=>{
 const a=run([e],[r,{...r}],opt)
 assert.deepEqual(a.results,[{status:'netMatched',lag:3}])
 assert.equal(a.duplicateRows,1)
 assert.equal(a.writeLedger,false)
 assert.equal(a.accountVerified,false)
})
test('overlap with disagreement or broken balances rejected',()=>{
 for(const patch of [{seq:2},{date:'2026-02-30'},{cash:1},{holding:0},{qty:0}])
   assert.throws(()=>run([e],[{...r,...patch}],opt))
 assert.throws(()=>run([e],[r,{...r,net:225}],opt))
})
test('no fee inference or date overreach',()=>{
 for(const [patch,status] of [[{feeUsd:null},'feeUnknown'],[{feeUsd:0},'conflict'],[{date:'2026-03-03'},'unmatched'],[{date:'2026-02-25'},'unmatched']])
   assert.equal(run([{...e,...patch}],[r],opt).results[0].status,status)
 assert.throws(()=>run([{...e,currency:'KRW'}],[r],opt))
})
test('one to many and many to one remain ambiguous',()=>{
 assert.ok(run([e,e],[r],opt).results.every(x=>x.status==='ambiguous'))
 assert.equal(run([e],[{...r,cash:224},{...r,seq:2,holding:4}],{...opt,openingCash:448}).results[0].status,'ambiguous')
})
test('same day deposit only, transfers and dividends distinct',()=>{
 const dep={type:'DEPOSIT',date:r.date,amount:2.24,currency:'USD'}
 for(const type of ['IN','DIV']) assert.equal(run([dep],[{date:r.date,type,net:224,cash:224,seq:1}],{...opt,openingCash:0}).results[0].status,type==='IN'?'deposit':'unmatched')
})
test('sale proceeds net of cost',()=>{
 assert.equal(run([{...e,type:'SELL'}],[{...r,type:'SELL',holding:0,net:220,cash:220}],{...opt,openingCash:0,positions:{ABC:2}}).results[0].status,'netMatched')
})
import {reviewLinkedFunding} from '../src/analysis/phase2-private-statement-review.mjs'
const bank={id:'x',type:'DEPOSIT',date:'2026-05-01',amount:10,currency:'USD'}
const funding={entryId:'x',date:bank.date,amountCents:1000,basis:'owner_confirmed_bank_funding'}
test('linked transfer is not new cash and possible distribution is not income',()=>{
 const result=reviewLinkedFunding([bank,{...bank,id:'y',amount:1.01},{...bank,id:'z',type:'LINK_IN'}],
 [funding,{...funding,entryId:'y',amountCents:101,basis:'possible_dividend',symbol:'ABC'}])
 assert.deepEqual(result,{confirmedCents:1000,pendingCents:101,additionalCashCents:0,dividendRecognizedCents:0,
  externalContributionCents:null,performanceVerified:false,writeLedger:false})
})
test('reject stale, duplicated, ambiguous or unrecognized decisions',()=>{
 for(const patch of [{entryId:'other'},{amountCents:999},{date:'2026-05-02'},{basis:'dividend'},{basis:'possible_dividend'}])
   assert.throws(()=>reviewLinkedFunding([bank],[{...funding,...patch}]))
 assert.throws(()=>reviewLinkedFunding([bank],[funding,funding]))
 assert.throws(()=>reviewLinkedFunding([bank,bank],[funding]))
 for(const patch of [{type:'LINK_IN'},{currency:'KRW'}]) assert.throws(()=>reviewLinkedFunding([{...bank,...patch}],[funding]))
})
