// Verify the historical B242 edition without fetching or replacing any close.
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {publishedSnapshot} from './phase25-tracker-audit.mjs';
const ref='fad68e7a9cd25c2b464d805bf9711afae5752c45';
const report=JSON.parse(execFileSync('git',['show',ref+':docs/phase15-b242-close-crosscheck-20261229.json']));
assert.equal(report.batch,'B242');
const {indices,reads}=await publishedSnapshot(process.argv[2],new Date('2026-12-29T13:10:00Z'));
assert.deepEqual([...reads.values()],Array(4).fill('read'));
assert.deepEqual(report.rows.map(r=>r.symbol),['COMP','SOX','NDX']);
const rows=report.rows.map(r=>{
 const published=r.symbol==='NDX';
 const close=published?indices.get(r.symbol).at(-1):{date:report.date,close:r.storedRaw};
 assert.equal(close.date,report.date);
 assert.equal(Number(close.close.toFixed(2)),r.fredClose);
 if(!published)assert.ok(r.sheetMatch&&r.overlap===759);
 if(r.symbol!=='COMP')assert.equal(r.fredClose,r.yahooClose);
 return {symbol:r.symbol,date:report.date,source:published?'Yahoo 게시 일별 종가':'B242 GIW 저장 종가',
  kind:'보고',fred:r.fredUrl,close:r.fredClose,ignoredHeadline:r.priorHeadline};
});
console.log(JSON.stringify({ref,rows},null,2));
