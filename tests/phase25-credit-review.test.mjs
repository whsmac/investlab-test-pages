import test from 'node:test';
import assert from 'node:assert/strict';
import {creditReview,settlementReference} from '../src/phase25/credit.mjs';

test('credit comparison protects owner amounts and requires a unique same-source row',()=>{
 const id='cdx_ig',url='https://irates.today/credit.html',date='2026-12-28',previousDate='2026-12-24';
 const paths=['NDX','SPX'].map(symbol=>({symbol,date,ids:[id],path:Array(10).fill(100),
  credit:[{id,date,previousDate,url,fields:[50,55]}],sensitivity:[{key:id,ids:[id],closes:Array(10).fill(101)}]}));
 const rows=[{date:previousDate,sourceUrl:url,value:51.234},{date,sourceUrl:url,value:55,kind:'보고'}];
 const items=new Map([[id,{private:true,unit:'bp',rows}]]);
 const [r]=creditReview(items,paths);
 assert.deepEqual(r.matches,[false,true]);
 assert.deepEqual(r.effects[0].delta,[1,1,1]);
 assert.ok(!JSON.stringify(r).includes('51.234'));
 rows.push(rows[1]);
 assert.deepEqual(creditReview(items,paths)[0].matches,[false,null]);
 rows[0].sourceUrl='https://example.org';
 assert.deepEqual(creditReview(items,paths),[]);
 assert.equal(settlementReference(new Date('2026-12-29T23:10:05Z')),null);
 assert.match(settlementReference(new Date('2026-12-29T23:10:06Z')).hy,/미확정/);
});

test('IG rounding check never resolves a conflict or reports a tie as confirmed',()=>{
 const id='cdx_ig',url='https://irates.today/credit.html',date='2026-12-28',previousDate='2026-12-24';
 const paths=['NDX','SPX'].map(symbol=>({symbol,date,ids:[id],path:Array(10).fill(100),
  credit:[{id,date,previousDate,url,fields:[56.1,56.1]}],sensitivity:[{key:id,ids:[id],closes:Array(10).fill(100)}]}));
 for(const [value,expected] of [[56.11,true],[56.15,null],[56.21,false]]){
  const items=new Map([[id,{private:true,unit:'bp',rows:[{date:previousDate,sourceUrl:url,value}]}]]);
  const [r]=creditReview(items,paths);
  assert.equal(r.rounding,expected);
  assert.deepEqual(r.matches,[false,null]);
 }
});

test('reviewed print and maturity evidence cannot upgrade a price match to a basis match',()=>{
 const id='cdx_hy',date='2026-12-28',url='https://irates.today/credit.html';
 const paths=['NDX','SPX'].map(symbol=>({symbol,date,ids:[id],path:Array(10).fill(100),
  credit:[{id,date,previousDate:'2026-12-24',url,fields:[346,346.7]}],
  sensitivity:[{key:id,ids:[id],closes:Array(10).fill(100)}]}));
 const row={date,value:346.7,kind:'추정',sourceUrl:url,expiration:'2031-12-20',printCount:108,quoteModel:'price'};
 const items=new Map([[id,{private:true,unit:'bp',rows:[row]}]]);
 const now=Date.parse('2026-12-29T23:33:08Z');
 assert.equal(creditReview(items,paths,now-1)[0].basis,null);
 assert.equal(creditReview(items,paths,now)[0].basis.matched,true);
 row.printCount=107;
 const [r]=creditReview(items,paths,now);
 assert.equal(r.matches[1],true);
 assert.equal(r.basis.matched,false);
 delete row.printCount;
 assert.equal(creditReview(items,paths,now)[0].basis.matched,null);
});
