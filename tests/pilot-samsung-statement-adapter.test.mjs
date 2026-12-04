import test from 'node:test';
import assert from 'node:assert/strict';
import {statementRowsFromWords,samsungRowsToCsv} from '../src/ledger/pilot-samsung-statement-adapter.mjs';
import {normalizeStatementCsv} from '../src/ledger/pilot-statement-import-preview.mjs';
const words=[{text:'거래수량',x:174,y:41},{text:'외화정산금액',x:637,y:41}];
function row(k,vals){const y=84.2+k*36.28;for(const [text,x,dy] of vals)words.push({text,x,y:y+dy});}
row(0,[['/01',42,3.5],['/02',51,3.5],['1',42,11.5],['외화입금연계',73,0],['USD',73,12],['100',200,0],['1,300',190,12],['0',277,12],['0',331,0],['0',404,0],['0',404,12],['USD',609,0],['100',600,12],['100',670,0],['100',670,12]]);
row(1,[['/01',42,3.5],['/03',51,3.5],['1',42,11.5],['미국(NASDAQ)주식매',73,-6],['수',73,6],['USD',73,18],['테슬라',93,18],['2',210,0],['30',200,12],['0',277,12],['0',331,0],['0',404,0],['2',404,12],['USD',609,0],['60',600,12],['60.10',670,0],['39.90',670,12]]);
const period={start:'2026-01-01',end:'2026-12-31'};
const data=statementRowsFromWords([words],period);
const convert=rows=>normalizeStatementCsv(samsungRowsToCsv(rows),'demo');
test('positioned text and wrapped trade name',()=>{assert.equal(data.length,2);const r=convert(data);assert.ok(r.every(x=>x.ok&&!x.warnings.length));assert.equal(r[1].record.symbol,'TSLA');assert.equal(r[1].record.settlementAmount,60.1);});
test('currency exchange preserves both balances',()=>{const r=convert([{...data[0],type:'외화매도',settlement:10,krwAmount:13000,krwCash:13000,usdCash:90}]);assert.equal(r[0].record.type,'FX');assert.deepEqual(r[0].record.postCash,{USD:90,KRW:13000});});
test('mixed dividend or fee credit and KRW tax split',()=>{for(const type of ['이용료입금','배당금입금']){const r=convert([{...data[0],type,settlement:1,krwTax:200,krwCash:-200,usdCash:101}]);assert.equal(r.length,2);assert.ok(r.every(x=>x.ok&&!x.warnings.length));assert.equal(r[1].record.type,'TAX');assert.equal(r[1].record.postCash.KRW,-200);}});
test('unknown ticker and multi-year range fail closed',()=>{assert.throws(()=>samsungRowsToCsv([{...data[1],name:'unknown'}]),/종목코드/);assert.throws(()=>statementRowsFromWords([words],{start:'2025-01-01',end:'2026-12-31'}),/단일 연도/);});
