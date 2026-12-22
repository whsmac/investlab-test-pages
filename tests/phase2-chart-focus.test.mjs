import test from 'node:test';import assert from 'node:assert/strict';import {movingAverageRows,validOhlc} from '../src/ui/phase2-price-chart.mjs';import {prepareResearchView} from '../src/analysis/pattern-research-view.mjs';import {readFile} from 'node:fs/promises';import {sanitizePublicHistory} from '../scripts/stage_public_pattern_history.mjs';
test('MA requires full prior observations and uses no future price',()=>{const r=movingAverageRows(Array.from({length:250},(_,i)=>({close:i+1,date:String(i)})));assert.equal(r[3].ma5,null);assert.equal(r[4].ma5,3);assert.equal(r[199].ma200,100.5);assert.equal(r[239].ma240,120.5);});
test('portfolio risk markup is inert; independent entry supports 5/20 sessions',async()=>{const p=await readFile('my-portfolio.html','utf8'),h=await readFile('index.html','utf8'),r=await readFile('pattern-research.html','utf8');assert.match(p,/<template id="retiredRiskMarkup"><div id="riskWorkspace"/);assert.match(h,/href="\.\/pattern-research.html"/);assert.match(h,/최근 1주·1개월 유사 패턴/);
 for(const id of ['window','horizon']){
  const start=r.indexOf('<select id="'+id+'">');
  assert.ok(start>=0);
  const options=r.slice(start,r.indexOf('</select>',start));
  assert.match(options,/<option value="5">1주<\/option>/);
  assert.match(options,/<option value="10">2주<\/option>/);
  assert.match(options,/<option value="20" selected>1개월<\/option>/);
 }});

test('actual OHLC only; missing or impossible high/low cannot make candles',()=>{assert.equal(validOhlc({open:2,high:3,low:1,close:2.5}),true);assert.equal(validOhlc({close:2}),false);assert.equal(validOhlc({open:2,high:1,low:1,close:2}),false);});
test('public staging strips non-market fields and never invents index volume',()=>{const rows=Array.from({length:240},(_,i)=>({date:new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10),close:100+i,open:99+i,high:101+i,low:98+i,volume:999,private:'never publish'}));const d={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,account:'private',series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',first:rows[0].date,last:rows.at(-1).date,count:rows.length,rows}}};const s=sanitizePublicHistory(d);assert.equal(s.account,undefined);assert.equal(s.series.NDX.rows[0].private,undefined);assert.equal(s.series.NDX.rows[0].volume,undefined);assert.equal(s.series.NDX.rows[0].open,99);});
