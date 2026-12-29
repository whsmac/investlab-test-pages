import test from 'node:test';
import assert from 'node:assert/strict';
import {weeklyMacro} from '../src/phase25/weekly-macro.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

const prices=['cpi_headline','cpi_core','ppi_headline','ppi_core','pce_headline','pce_core'];
const held=['on_rrp','srf','sofr','fed_treasuries','fed_assets','us2y','btc','m2',...prices];
const ids=trackerDefinitions.map(r=>r.id).filter(id=>!held.includes(id));
const paths=['NDX','SPX'].map(symbol=>({symbol,model:'yearReview',date:'2026-12-28',base:100,ids,path:Array(10).fill(110)}));
const weekly={first:'2026-10-07',through:'2026-12-16',start:'2026-12-16',end:'2026-12-23',n:3};
const rows=[['11-18','11-25'],['11-25','12-02'],['12-02','12-09']].map(([start,end],i)=>({
 start:'2026-'+start,end:'2026-'+end,period:'2026-'+end.slice(0,2),extra:prices,
 profile:{n:1,up:1,down:1,policy:0,btc:1,us2y:0,fed_assets:0,...Object.fromEntries(prices.map(id=>[id,i?1:-1]))}
}));
test('a release on the opening day cannot supply that week, no extrapolation beyond the verified interval',()=>{
 const window={date:rows[0].start,until:rows[1].start,sign:1};
 const {money}=weeklyMacro(weekly,paths,rows,null,[window]);
 assert.equal(money.n,1);
 assert.equal(money.added,1);
 assert.ok(money.prior[0].ndx>money.current[0].ndx);
 assert.equal(weeklyMacro(weekly,paths,rows,null,[window,window]),null);
});
test('six paired changes retain unresolved disagreement, with each month weighted once',()=>{
 const series=prices.map(id=>({id,points:new Map([
  ['2026-11',{mom:'상승',annual:'상승'}],['2026-12',{mom:'하락',annual:'상승'}]
 ])}));
 const {prices:p}=weeklyMacro(weekly,paths,rows,{series});
 assert.deepEqual([p.months,p.n,p.agree],[2,3,6]);
 assert.ok(p.current[0].spx>p.consensus[0].spx);
 assert.ok(p.consensus[0].ndx>p.equalMonths[0].ndx);
 assert.ok(p.equalMonths[0].ndx>p.annual[0].ndx);
 series[0].points.delete('2026-12');
 assert.equal(weeklyMacro(weekly,paths,rows,{series}).prices.n,1);
});
