import test from 'node:test';import assert from 'node:assert/strict';
import {parseManualEventCsv,describeManualVolume,describeManualVolumeCoverage} from '../src/analysis/phase2-manual-event-csv.mjs';
const o={ticker:'NDX',source:'synthetic fixture only',consent:true};
test('CSV local permission and source, gaps retained and no model eligibility',()=>{const s='Date,Close\n2020-01-02,100\n2020-01-03,.\n2020-01-06,110';const r=parseManualEventCsv(s,o);assert.equal(r.series.NDX.segments.length,2);assert.equal(r.series.NDX.missing,1);assert.equal(r.modelEligible,false);assert.throws(()=>parseManualEventCsv(s,{...o,consent:false}));assert.throws(()=>parseManualEventCsv(s,{...o,source:''}));});
test('reject reversed, duplicate, future malformed, extra columns, invalid numbers',()=>{assert.throws(()=>parseManualEventCsv('Date,Close\n2020-01-01,10\n2020-01-02,11',{...o,through:'2020-01-01'}));for(const x of ['Date,Close\n2020-01-03,10\n2020-01-02,10','Date,Close\n2020-01-03,10\n2020-01-03,11','Date,Close\n2020-02-30,10\n2020-03-02,10','Date,Close\n2020-01-01,0\n2020-01-02,10','Date,Close,Extra\n2020-01-01,10,a\n2020-01-02,10,b'])assert.throws(()=>parseManualEventCsv(x,o));});

const rows=Array.from({length:25},(_,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close:100+i,volume:i===20?300:i===21?0:100}));
const options={...o,volumeDefinition:'synthetic aggregate scope',volumeUnit:'synthetic units'};
const input=rs=>parseManualEventCsv('Date,Close,Volume\n'+rs.map(r=>[r.date,r.close??'',r.volume??''].join(',')).join('\n'),options).series.NDX;
test('volume requires explicit definition/unit and is not serialized into price history',()=>{
 const raw='Date,Close,Volume\n2024-01-01,10,100\n2024-01-02,11,0';
 for(const opts of [o,{...options,volumeUnit:''},{...options,volumeDefinition:' '}])assert.throws(()=>parseManualEventCsv(raw,opts),/거래량 정의/);
 const s=input(rows);assert.ok(!JSON.stringify(s).includes('volume'));assert.equal(describeManualVolume({...s},[rows[20].date]),null);
 assert.equal(describeManualVolume(parseManualEventCsv('Date,Close\n2024-01-01,10\n2024-01-02,11',options).series.NDX,['2024-01-02']),null);
 for(const bad of ['-1','Infinity','1e4','NaN','1000000000000001'])assert.throws(()=>parseManualEventCsv(raw.replace(',100',','+bad),options),/거래량 숫자/);
});
test('event volume is compared to exactly 20 prior points without future or current leakage',()=>{
 const d=describeManualVolume(input(rows),[rows[19].date,rows[20].date,rows[21].date,rows[24].date]);
 assert.equal(d.rows[0].status,'insufficient-history');assert.equal(d.rows[1].baselineMean,100);assert.equal(d.rows[1].volume,300);assert.equal(d.rows[1].changePct,200);assert.equal(d.rows[2].volume,0);assert.equal(d.rows[2].changePct,-100);
 const changed=structuredClone(rows);changed[24].volume=99999;assert.deepEqual(describeManualVolume(input(changed),[rows[20].date]).rows[0],d.rows[1]);
 assert.equal(d.sourceVerified,false);assert.equal(d.modelEligible,false);
});
test('missing, zero baseline, price-gap and mismatched date stay separate',()=>{
 const modified=structuredClone(rows);modified[10].volume=null;modified[21].volume=null;
 let d=describeManualVolume(input(modified),[rows[20].date,rows[21].date,'2024-02-02']);assert.deepEqual(d.rows.map(r=>r.status),['missing-baseline','missing-event-volume','missing-price-date']);assert.equal(d.rows[0].baselineCount,19);
 const zero=rows.map((r,i)=>({...r,volume:i<20?0:r.volume}));d=describeManualVolume(input(zero),[rows[20].date]);assert.equal(d.rows[0].status,'zero-baseline');assert.equal(d.rows[0].ratio,null);
 const gap=structuredClone(rows);gap[10].close=null;d=describeManualVolume(input(gap),[rows[20].date]);assert.equal(d.rows[0].status,'insufficient-history');assert.equal(d.rows[0].baselineCount,9);
 const boundary=Array.from({length:22},(_,i)=>({date:new Date(Date.UTC(1999,11,12+i)).toISOString().slice(0,10),close:100,volume:100}));
 assert.equal(describeManualVolume(input(boundary),['2000-01-02']).rows[0].status,'insufficient-history');
});

test('903 excluded older observations are not counted as missing or volume baseline',()=>{const s=input([{date:'1999-12-29',close:90,volume:200},{date:'1999-12-30',close:null,volume:null},{date:'2000-01-03',close:100,volume:100},{date:'2000-01-04',close:105,volume:200}]);assert.equal(s.first,'2000-01-03');assert.equal(s.count,2);assert.equal(s.missing,0);const r=describeManualVolume(s,['1999-12-29','2000-01-04']).rows;assert.equal(r[0].volume,null);assert.equal(r[1].baselineCount,1);});

test('906 coverage distinguishes declared input slots, zero and missing values without calendar inference',()=>{
 const s=input([{date:'1999-12-30',close:90,volume:20},{date:'2000-01-03',close:100,volume:0},{date:'2000-01-04',close:101,volume:null},{date:'2000-01-05',close:null,volume:70},{date:'2000-01-06',close:null,volume:null},{date:'2000-01-07',close:102,volume:50}]);
 const r=describeManualVolumeCoverage(s);assert.deepEqual(r,{suppliedRows:5,paired:2,priceOnly:1,volumeOnly:1,bothMissing:1,zeroVolumePaired:1,calendarVerified:false,sourceVerified:false,modelEligible:false});
 r.paired=100;assert.equal(describeManualVolumeCoverage(s).paired,2);assert.equal(describeManualVolumeCoverage({...s}),null);assert.equal(describeManualVolumeCoverage(parseManualEventCsv('Date,Close\n2020-01-01,10\n2020-01-02,11',o).series.NDX),null);
 assert.ok(!JSON.stringify(s).includes('volume'));
});

import {eventMarketAt} from '../src/analysis/phase2-event-risk-study.mjs';
test('market comparison uses the checkpoint volume, not a subsequent event value or a missing baseline',()=>{
 const series=input(rows);
 const at=i=>eventMarketAt(series.segments[0],rows[i].date,date=>describeManualVolume(series,[date]).rows[0]);
 assert.equal(at(19).volumePct,null);
 assert.equal(at(20).volumePct,200);
 assert.equal(at(21).volumePct,-100);
 assert.ok(Math.abs(at(20).returns[2].pct-20)<1e-8);
});
