import test from 'node:test';
import assert from 'node:assert/strict';
import {convertSamsungExtractedRows} from '../src/ledger/pilot-samsung-statement.mjs';
import {auditSamsungStatement} from '../src/ledger/pilot-samsung-statement-audit.mjs';
import {buildStatementPreview} from '../src/ui/pilot-statement-preview-ui.mjs';
const base={'거래일자':'2025-02-03','거래번호':'1','거래명':'외화입금연계','종목명':'USD','거래수량':'100','거래단가':'1300','잔고수량':'0','통화코드':'USD','외화거래금액':'100','외화정산금액':'100','외화예수금액':'100','원본페이지':'1','원화정산금액':'0','원화제세금':'0','원화현금잔액':'0'};
const row=(seq,patch)=>({...base,'거래번호':String(seq),...patch});
const rows=[base,
 row(2,{'거래명':'배당금입금','외화거래금액':'5','외화정산금액':'5','외화예수금액':'105','원화정산금액':'-200','원화제세금':'200','원화현금잔액':'-200'}),
 row(3,{'거래명':'이체입금','통화코드':'KRW','외화거래금액':'0','외화정산금액':'0','원화정산금액':'200'}),
 row(4,{'거래명':'외화매도','외화거래금액':'1','외화정산금액':'1','외화예수금액':'104','원화정산금액':'1300','원화현금잔액':'1300'}),
 row(5,{'거래명':'미국(NASDAQ)주식매수','종목명':'USD 테슬라','거래수량':'2','거래단가':'25','잔고수량':'2','외화거래금액':'50','외화정산금액':'50.10','외화예수금액':'53.90'})];
const db={version:1,accounts:[{id:'a',name:'Synthetic A'},{id:'b',name:'Synthetic B'}],entries:[]};
const opts={broker:'hana',accountId:'a',accountVerified:true};
test('mixed tax, KRW deposit, FX and stock settle with stable distinct source references',()=>{
 const e=convertSamsungExtractedRows(rows);assert.equal(e.length,6);
 assert.deepEqual(e.map(x=>x.type),['LINK_IN','DIVIDEND','TAX','DEPOSIT','FX','BUY']);
 assert.equal(e[2].reference,'2:KRW-TAX');assert.equal(e[2].amount,200);
 assert.equal(e[4].toAmount,1300);assert.equal(e[5].symbol,'TSLA');
 const a=auditSamsungStatement(rows);assert.equal(a.rawCount,5);assert.equal(a.cashChecks,3);assert.equal(a.krwChecks,2);assert.equal(a.gaps,0);
 const p=buildStatementPreview(db,rows,opts);assert.equal(p.result.addedCount,6);assert.ok(Math.abs(p.after.cash.USD-53.9)<1e-7);assert.equal(p.after.cash.KRW,1300);assert.equal(p.after.holdings[0].qty,2);assert.equal(db.entries.length,0);
 const q=buildStatementPreview(p.result.candidate,rows,opts);assert.equal(q.result.duplicateCount,6);assert.equal(q.result.addedCount,0);
});
test('invalid mixed tax and corrupted KRW balance block review',()=>{
 assert.throws(()=>convertSamsungExtractedRows([row(1,{'거래명':'배당금입금','원화정산금액':'-201','원화제세금':'200'})]),/혼합/);
 const bad=rows.map((r,i)=>i===3?{...r,'원화현금잔액':'1301'}:r);
 assert.throws(()=>auditSamsungStatement(bad),/KRW/);
 assert.throws(()=>buildStatementPreview(db,bad,opts),/잔고/);
});
