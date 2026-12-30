import test from 'node:test';
import assert from 'node:assert/strict';
import {readIssues,evaluate} from '../src/phase25/records.mjs';
const issued={symbol:'SPX',model:'legacy',created:'2026-01-06T09:00:00.000Z',date:'2026-01-05',values:[100,101,103]};
const rows=issued.values.map((close,i)=>({close,date:'2026-01-0'+(i+5)}));
test('retain dated legacy records, exclude missing timestamps, invalid values and evidence available after issue',()=>{
 const invalid=[{created:null},{created:'bad'},{created:'2026-01-04T09:00:00.000Z'},
  {reviewed:'2026-01-07'},{availableAt:'2026-01-06T12:00:00.000Z'},{values:[100,0]}].map(p=>({...issued,...p}));
 for(const r of invalid)assert.deepEqual(evaluate(r,rows),[]);
 assert.deepEqual(readIssues(JSON.stringify([null,issued,...invalid])),{records:[issued],rejected:7});
 assert.deepEqual(readIssues('{'),{records:[],rejected:1});
 assert.equal(evaluate(issued,rows).length,2);
});
test('corrected bases and invalid or repeated sessions cannot be scored as future outcomes',()=>{
 assert.deepEqual(evaluate(issued,[{...rows[0],close:101},...rows.slice(1)]),[]);
 for(const patch of [{date:rows[0].date},{close:NaN},{date:'invalid'},{close:-5}])
  assert.deepEqual(evaluate(issued,[rows[0],{...rows[1],...patch},rows[2]]),[]);
});

test('v3 is the single UI default and compares only issued outcomes against the same base close',async()=>{
 const {chosenModel,models}=await import('../src/analysis/phase25-market-forecast.mjs');
 const {issuedBins}=await import('../src/phase25/records.mjs');
 assert.equal(chosenModel(null),'consensus');
 assert.equal(chosenModel('median'),'median');
 const model=models.consensus,entry={...issued,model};
 const bins=history=>issuedBins([entry,entry],history,{symbol:'SPX',model,compareHold:true});
 assert.deepEqual(bins(rows.slice(0,1)),[]);
 const [[i,b]]=bins(rows.slice(0,2));
 assert.equal(i,1);
 assert.equal(b.count,1);
 assert.equal(b.error,0);
 assert.equal(b.holdError,100*Math.abs(100/101-1));
 assert.deepEqual(bins([rows[0],{...rows[1],breakBefore:true}]),[]);
});
