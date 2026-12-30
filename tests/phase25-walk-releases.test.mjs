import test from 'node:test';
import assert from 'node:assert/strict';
import {publishedWeek} from '../src/phase25/walk-extension.mjs';
import {moneyWindows} from '../src/phase25/weekly-macro.mjs';
import {macroEditions} from '../src/phase25/walk-releases.mjs';

test('all four Board series must match both dated H.4.1 editions before using the latest pair',()=>{
 const maps=new Map(['fed_assets','fed_treasuries','bank_reserves','tga'].map((id,i)=>[id,new Map(
  [['2026-12-16','2026-12-17'],['2026-12-23','2026-12-28']].map(([date,p],j)=>[date,{
   date,value:(i?1:4)+j,sourcePublishedOn:p,sourceUrl:'https://www.federalreserve.gov/releases/h41/'+p.replaceAll('-','')+'/'
  }]))]));
 assert.equal(publishedWeek(maps,'2026-12-28'),null);
 assert.equal(publishedWeek(maps,'2026-12-29').end,'2026-12-23');
 assert.equal(publishedWeek(maps,'2027-01-07'),null);
 maps.get('tga').get('2026-12-23').sourceUrl='https://example.org/';
 assert.equal(publishedWeek(maps,'2026-12-29'),null);
});

test('last H.6 release is bounded by the common close and expires without a successor',()=>{
 const edition=(date,start)=>({releaseDate:date,sourceUrl:'https://www.federalreserve.gov/releases/h6/'+date.replaceAll('-','')+'/',
  rows:Array.from({length:17},(_,i)=>({month:new Date(Date.UTC(2025,start+i,1)).toISOString().slice(0,7),value:100+i}))});
 const item={binding:{route:'private-board-h6-existing'},archiveCoverage:{complete:true},modelEligible:false,estimated:false,
  sourcePublishedOn:'2026-12-22',editionHistory:{editions:[edition('2026-11-24',5),edition('2026-12-22',6)]}};
 assert.equal(moneyWindows(item).length,1);
 assert.equal(moneyWindows(item,'2026-12-22').length,1);
 assert.equal(moneyWindows(item,'2027-01-04').at(-1).until,'2027-01-04');
 assert.equal(moneyWindows(item,'2027-03-01').at(-1).until,'2027-02-02');
 item.archiveCoverage.complete=false;
 assert.deepEqual(moneyWindows(item,'2027-01-04'),[]);
});

test('new monthly pair needs matching dates, adjacent months and a prior publication',()=>{
 const items=new Map(['cpi_core','cpi_headline'].map(id=>[id,{private:true,modelEligible:false,estimated:false,unit:'%',
  rows:['2026-11-01','2026-12-01'].map((date,i)=>({date,value:2+i,breakBefore:false,source:'U.S. Bureau of Labor Statistics',sourcePublishedOn:'2027-01-13'}))}]));
 const read=macroEditions(items);
 assert.equal(read('2027-01-13').length,0);
 assert.equal(read('2027-01-14')[0].votes.length,2);
 assert.equal(read('2027-03-01').length,0);
 const r=items.get('cpi_core').rows[1];
 r.sourcePublishedOn='2027-01-14';
 assert.equal(macroEditions(items)('2027-01-15').length,0);
 r.sourcePublishedOn='2027-01-13';r.date='2027-01-01';
 assert.equal(macroEditions(items)('2027-01-15').length,0);
});
