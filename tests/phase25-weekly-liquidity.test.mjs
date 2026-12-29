import test from 'node:test';
import assert from 'node:assert/strict';
import {balanceStudy,purchasingStudy,liquidityControls} from '../src/phase25/weekly-liquidity.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

const extra=['m2','pce_headline','nasdaq100_futures'];
const held=['on_rrp','srf','sofr','fed_treasuries','fed_assets','us2y','btc',...extra];
const ids=trackerDefinitions.map(r=>r.id).filter(id=>!held.includes(id));
const paths=['NDX','SPX'].map((symbol,i)=>({symbol,model:'yearReview',date:'2026-12-28',base:100,ids,path:Array(10).fill(i?90:110)}));
const weekly={first:'2026-12-02',through:'2026-12-16',start:'2026-12-16',end:'2026-12-23',n:2};
const rows=['02','09'].map((d,i)=>({start:'2026-12-'+d,end:i?'2026-12-16':'2026-12-09',period:'2026-12',
 extra,remainder:-1,profile:{n:1,policy:0,up:i?0:1,down:i?1:0,on_rrp:0,srf:0,sofr:0,
 fed_treasuries:i?-1:1,fed_assets:1,us2y:0,btc:1,m2:1,pce_headline:1,nasdaq100_futures:1}}));

test('balance split replaces the total and the lag rebuilds the treasury count only across consecutive weeks',()=>{
 const b=balanceStudy(weekly,paths,rows);
 assert.equal(b.changed,2);
 assert.equal(b.counts.opposite,1);
 assert.equal(b.lag.n,1);
 const [base,split,lag]=b.lag.horizons[0].means;
 assert.ok(split.ndx<base.ndx&&lag.ndx>split.ndx);
 assert.equal(balanceStudy(weekly,paths,[rows[0],{...rows[1],start:'2026-12-10'}]).lag,null);
 assert.equal(rows[1].profile.fed_assets,1);
});

test('real M2 does not reuse headline PCE or restore the excluded futures vote',()=>{
 const months=new Map([['2026-12',{nominal:1,real:-1}]]);
 const p=purchasingStudy(weekly,paths,rows,months);
 assert.deepEqual([p.months,p.changed,p.n],[1,1,2]);
 const [base,noPrice,real]=p.horizons[0].means;
 assert.ok(base.ndx>noPrice.ndx&&noPrice.ndx>real.ndx);
 const adjusted=rows.map(r=>({profile:r.profile,extra:['m2','pce_headline']}));
 const controls=liquidityControls(weekly,paths,rows,adjusted,months);
 assert.ok(controls.real.horizons[0].means[2].ndx<real.ndx);
 assert.equal(liquidityControls(weekly,paths,rows,adjusted,new Map()).real,null);
 months.get('2026-12').nominal=-1;
 assert.equal(purchasingStudy(weekly,paths,rows,months),null);
});
