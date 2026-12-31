import test from 'node:test';
import assert from 'node:assert/strict';
import {treasuryEdition,treasurySource} from '../src/phase25/treasury-editions.mjs';
import {ARCHIVE_KEYS} from '../src/market/phase15-private-archive-keys.mjs';
import {OFFICIAL_GAP_KEYS} from '../src/market/phase15-official-gap-keys.mjs';
import {consecutiveEdition,reportedObservation} from '../src/phase25/observation-status.mjs';
import {laggedPair} from '../src/phase25/owner-walk.mjs';

const text=ARCHIVE_KEYS.find(k=>k.id==='us2y'&&k.first==='2026-01-02');
const xml=OFFICIAL_GAP_KEYS.find(k=>k.id==='us2y'&&k.first==='2026-12-15');
const a={date:text.last,value:3,source:treasurySource,unit:'%',estimated:false,version:text.key,
 sourceUrl:'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve'};
const b={...a,date:xml.first,value:4,sourceUrl:xml.url,version:xml.rowsSha};
const lag=r=>laggedPair(new Map([[a.date,a],[b.date,r]]),a.date,b.date,'2026-12-16');

test('Treasury nominal archive joins the actual TextView and XML editions at their boundary',()=>{
 for(const row of [a,b]){
  const edition=treasuryEdition(row);
  assert.deepEqual(treasuryEdition({...row,version:undefined,sourceUrl:row.sourceUrl.split('?')[0]}),edition);
  assert.ok(!('version' in edition)&&!('value' in edition));
 }
 assert.equal(treasuryEdition(a).count,238);
 assert.ok(consecutiveEdition('us2y','일간',a,b));
 assert.equal(lag(b),1);
});

test('an incorrect date, version or query cannot borrow a Treasury observation from another file',()=>{
 for(const patch of [{version:text.key},{seriesId:'TREASURY_REAL'},{sourceUrl:a.sourceUrl},{sourceUrl:xml.url.replace('202612','202611')},
  {sourceUrl:xml.url.replace('daily_treasury_yield_curve','daily_treasury_real_yield_curve')},
  {alternativeDefinition:true},{unit:'bp'},{estimated:true}]){
  const row={...b,...patch};
  assert.equal(treasuryEdition(row),null);
  assert.equal(reportedObservation(row,treasurySource,'%'),false);
  assert.equal(consecutiveEdition('us2y','일간',a,row),false);
  assert.equal(lag(row),null);
 }
});

test('H.4.1 lines sharing a PDF or table must retain their own series and version',()=>{
 const [tga,reserves]=['tga','bank_reserves'].map(id=>OFFICIAL_GAP_KEYS.find(k=>k.id===id&&k.first==='2026-12-16'));
 const base=ARCHIVE_KEYS.find(k=>k.id==='tga');
 const earlier={source:'Federal Reserve Board',date:base.last,version:base.key,sourceUrl:'https://www.federalreserve.gov/releases/h41/'};
 const latest={source:earlier.source,date:tga.first,version:tga.rowsSha,sourceUrl:tga.url};
 assert.equal(reserves.url,tga.url);
 const check=patch=>consecutiveEdition('tga','주간',earlier,{...latest,...patch});
 assert.ok(check({}));
 assert.equal(check({version:reserves.rowsSha}),false);
 assert.equal(check({seriesId:reserves.series}),false);
 assert.equal(check({sourceUrl:earlier.sourceUrl}),false);
});

test('later DGS2 reports neither fill missing dates nor resolve conflicting archives',async()=>{
 const {treasuryCrosscheck}=await import('../src/phase25/rate-editions.mjs');
 const {DGS2_ROWS}=await import('../src/market/phase15-index-public-history.mjs');
 const row={...b,value:DGS2_ROWS.find(p=>p.date===b.date).value};
 const item={id:'us2y',private:true,modelEligible:false,estimated:false,unit:'%',rows:[row]};
 const check=rows=>treasuryCrosscheck({...item,rows});
 assert.equal(check([row]).matched,1);
 assert.equal(check([row]).missing,DGS2_ROWS.length-1);
 assert.equal(check([row,row]).held,1);
 assert.equal(check([{...row,provisional:true}]).held,1);
 assert.equal(check([{...row,value:row.value+1}]).different,1);
 assert.equal(treasuryCrosscheck({...item,private:false}),null);
 assert.ok(!('value' in check([row])));
});
