import test from 'node:test';
import assert from 'node:assert/strict';
import {extractSamsungPdfRows} from '../src/ledger/pilot-samsung-pdf-table.mjs';
import {buildStatementPreview} from '../src/ui/pilot-statement-preview-ui.mjs';
const X=[30,85,200,265,345,410,500,600,680,755,840,925];
function page(p=1,mode='deposit'){
 const items=[];const add=(c,y,text)=>items.push({x:X[c],y,width:Math.min(32,text.length*3),height:8,text});
 const two=(c,y,a,b)=>{add(c,y,a);add(c,y+9,b);};
 for(const [c,a,b] of [[0,'거래일자','거래번호'],[1,'거래명','종목명'],[2,'거래수량','거래단가'],[5,'현금잔액','잔고수량'],[8,'통화코드','외화거래금액'],[9,'외화정산금액','외화예수금액']])two(c,100,a,b);
 const y=135;
 two(0,y+2,p===1?'2025/01/03':'2025/01/06','1');
 two(1,y,mode==='deposit'?'외화입금연계':'미국(NASDAQ)주식매수',mode==='deposit'?'USD':'USD ProShares QQQ');
 if(mode!=='deposit')add(1,y+18,'3배 ETF');
 two(2,y,mode==='deposit'?'500':'2',mode==='deposit'?'1300':'50');
 two(5,y,'0',mode==='deposit'?'0':'2');
 two(8,y,'USD',mode==='deposit'?'500':'100');
 two(9,y,mode==='deposit'?'500':'101',mode==='deposit'?'500':'399');
 items.push({x:450,y:300,width:20,height:8,text:p+'/2'});
 return {page:p,width:1000,height:700,items};
}
test('multi-page stacked cells, wrapped names and ledger preview',()=>{const r=extractSamsungPdfRows([page(1),page(2,'buy')]);assert.deepEqual(r.counts,[1,1]);assert.equal(r.rows[1]['외화정산금액'],'101');const db={version:1,accounts:[{id:'a',name:'Synthetic'}],entries:[]};const p=buildStatementPreview(db,r.rows,{broker:'samsung',accountId:'a',accountVerified:true});assert.equal(p.after.cash.USD,399);assert.equal(p.after.holdings[0].qty,2);assert.equal(db.entries.length,0);});
test('bad headers, missing numeric line, duplicated date/number, missing page and overflow rejected',()=>{
 let a=page();a.items=a.items.filter(i=>i.text!=='외화예수금액');assert.throws(()=>extractSamsungPdfRows([a]),/머리글/);
 a=page();a.items=a.items.filter(i=>!(i.x===755&&i.y===144));assert.throws(()=>extractSamsungPdfRows([a]),/줄 수/);
 a=page(2);a.items.find(i=>i.text==='2025/01/06').text='2025/01/03';assert.throws(()=>extractSamsungPdfRows([page(),a]),/중복/);
 assert.throws(()=>extractSamsungPdfRows([page(2)]),/순서/);
 a=page();a.items.find(i=>i.x===755&&i.y===135).width=200;assert.throws(()=>extractSamsungPdfRows([a]));
});
test('multiple dates on a page and row boundaries',()=>{const a=page();const b=page(2,'buy');a.items.push(...b.items.filter(i=>i.y>=135&&i.y<300).map(i=>({...i,y:i.y+40})));const r=extractSamsungPdfRows([a]);assert.equal(r.rows.length,2);assert.equal(r.rows[1]['잔고수량'],'2');});

test('known third header line before first transaction is not a transaction',()=>{
 const a=page();a.items.push({x:410,y:118,width:40,height:8,text:'/ 펀드평가금액'});
 const r=extractSamsungPdfRows([a]);assert.equal(r.rows.length,1);assert.equal(r.rows[0]['잔고수량'],'0');assert.equal(r.rows[0]['외화예수금액'],'500');
});
test('unknown or numeric pre-row text is never discarded and error contains no source value',()=>{
 for(const [value,kind] of [['12345.67','숫자/날짜'],['PRIVATE','문자']]){
  const a=page();a.items.push({x:410,y:118,width:30,height:8,text:value});
  assert.throws(()=>extractSamsungPdfRows([a]),e=>e.message.includes('첫 거래 앞 미분류 표 데이터 (열 6 · '+kind)&&!e.message.includes(value));
 }
 const a=page();a.items.push({x:755,y:118,width:30,height:8,text:'펀드평가금액'});
 assert.throws(()=>extractSamsungPdfRows([a]),/열 10/);
});
