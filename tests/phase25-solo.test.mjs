import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {fixedTargets} from '../src/phase25/fixed-targets.mjs';
import {modelRoles} from '../src/phase25/model-roles.mjs';
import {settleIssues} from '../src/phase25/records.mjs';
import {decide} from '../src/phase25/alerts.mjs';
import {nextIndexSession} from '../src/phase25/index-sessions.mjs';

const rows=[{date:'2026-03-02',close:100}];
while(rows.length<22)rows.push({date:nextIndexSession(rows.at(-1).date),close:100});
const record={symbol:'NDX',model:'A',horizon:20,date:rows[1].date,created:rows[1].date+'T22:00:00.000Z',values:[100,...Array(20).fill(110)]};
test('first observed close survives a later revised series, late issues are excluded',()=>{
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const settle=(history,r=record)=>settleIssues(store,[r],new Map([['NDX',history]]),new Date('2026-06-01'));
 assert.equal(settle(rows.slice(0,-1)).length,0);
 assert.equal(settle(rows,{...record,created:rows[2].date+'T18:00:00.000Z'}).length,0);
 assert.equal(settle(rows)[0].close,100);
 const updated=settle([...rows.slice(0,-1),{...rows.at(-1),close:112}])[0];
 assert.equal(updated.close,100);
 assert.equal(updated.status,'게시값 변경');
});
test('institutional estimates require dated publications and exact observed horizons',()=>{
 const t={index:'NDX',source:'A',level:105,date:rows[0].date,published:rows[0].date,target:rows.at(-1).date};
 const matches=fixedTargets([t,t,{...t,source:'B',level:115},{...t,precision:'year-end',source:'C',level:150}],rows,'NDX',20);
 assert.equal(matches[0].estimate,110);
 assert.deepEqual(fixedTargets([t],rows,'NDX',60),[]);
 assert.deepEqual(fixedTargets([{...t,published:null}],rows,'NDX',20),[]);
});
test('crossovers require contiguous sessions, issued alerts expire at next evaluation cutoff',()=>{
 const c={symbol:'NDX',kind:'forecast',model:'A',horizon:20,threshold:5};
 const market={indices:new Map([['NDX',rows.slice(0,2)]])};
 assert.ok(decide(c,market,[],new Date(record.created),[record]).hit);
 assert.ok(!decide(c,market,[],new Date(rows[2].date+'T17:00:00Z'),[record]).hit);
 const series=[...rows.slice(0,20),{...rows[20],close:110}];
 market.indices.set('NDX',series);
 assert.ok(decide({...c,kind:'regime'},market,[]).hit);
 series.at(-1).breakBefore=true;
 assert.ok(!decide({...c,kind:'regime'},market,[]).hit);
});
test('input status depends on actual availability and model family',()=>{
 const roles=modelRoles('NDX','combined',{estimates:[{}]});
 assert.equal(roles.length,47);
 assert.deepEqual(roles.filter(v=>v.role==='직접 입력').map(r=>r.id).sort(),['nasdaq100','sp500','us10y']);
 assert.ok(!modelRoles('SPX','consensus',{estimates:[]}).some(v=>v.role==='직접 입력'));
});
test('important releases only trigger on their matching session',()=>{
 const history=['2026-12-09','2026-12-10'].map(date=>({date,close:100}));
 const check=()=>decide({kind:'release',symbol:'NDX'},{indices:new Map([['NDX',history]])},[]);
 assert.match(check().reason,/CPI/);
 history.push({date:'2026-12-11',close:101});
 assert.equal(check().hit,false);
});

import {maturityDay} from '../src/phase25/records.mjs';
import {retainedNotes} from '../src/phase25/retained-notes.mjs';
import {factorVector,factors} from '../src/analysis/forecast-periods.mjs';
test('estimate maturity by exchange sessions only within calendar coverage',()=>{
 assert.equal(maturityDay(record),rows.at(-1).date);
 assert.equal(maturityDay({...record,date:'2029-12-31'}),null);
});
test('post-cutoff announcements stay separate from earlier reports',()=>{
 const notes=retainedNotes('2026-12-29');
 assert.deepEqual(notes.filter(r=>r.late).map(r=>r.title),['DRAM','CDX IG','CDX HY']);
 assert.ok(notes.every(r=>r.kind&&r.source&&r.url&&r.published));
});
test('relative leadership needs aligned sessions and FX cannot switch provider',()=>{
 const items=new Map(factors.brother.map(k=>[k,{rows:['2026-03-02','2026-03-09'].map((date,i)=>({
  date,value:100+i*(k==='sp500'?2:1),source:k==='usdkrw'?'Federal Reserve H.10 DEXKOUS':k
 }))}]));
 const signal=()=>factorVector(items,'brother')('2026-03-03','2026-03-10').at(-1);
 assert.ok(Number.isNaN(signal()),'관측 다음 날은 전주분 발표 전');
 items.get('usdkrw').rows[0].date='2026-02-27';
 items.get('usdkrw').rows[1].date='2026-03-06';
 assert.equal(signal(),-.04);
 items.get('sp500').rows[1].date='2026-03-06';
 assert.ok(Number.isNaN(signal()));
 items.get('sp500').rows[1].date='2026-03-09';
 items.get('usdkrw').rows[1].source='KRW=X';
 assert.ok(Number.isNaN(signal()));
});

import {maturitySummary,record as saveIssue} from '../src/phase25/records.mjs';
import {flowPairs} from '../scripts/phase25-flow-pairs.mjs';
test('flow comparison drops holidays, conflicts, one-sided and future dates',()=>{
 const data='2024-01-15,0\n2024-01-16,-2\n2024-01-17,10\n2024-01-18,0\n2024-01-19,15';
 const result=flowPairs(data,data.replace(',10',',20'),'2024-01-18');
 assert.deepEqual([...result.quotes],[['2024-01-16',-2],['2024-01-18',0]]);
 assert.deepEqual(result.conflicts,['2024-01-17']);
 assert.throws(()=>flowPairs(data,data.replace(',10',','),'2024-01-18'));
});
test('first maturity summary keeps initial close, alarm requires complete live horizon',()=>{
 const receipt={record,date:rows.at(-1).date,close:100,status:'게시값 변경',checked:'2026-06-01T00:00:00.000Z'};
 const [g]=maturitySummary([receipt,receipt]);
 assert.equal(g.n,1);assert.equal(g.changes,1);assert.equal(g.hold,0);assert.ok(Math.abs(g.error-10)<1e-8);
 const check=series=>decide({symbol:'NDX',kind:'maturity',threshold:9,model:'A',horizon:20},
  {indices:new Map([['NDX',series]])},[],new Date('2026-06-01'),[record]);
 assert.ok(check(rows).hit);
 assert.ok(!check(rows.slice(0,-1)).hit);
 assert.ok(!check(rows.filter((_,i)=>i!==8)).hit);
});
test('do not create retrospective issues when reopening an expired forecast',t=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null,setItem:()=>assert.fail()}});
 t.after(()=>original?Object.defineProperty(globalThis,'localStorage',original):delete globalThis.localStorage);
 assert.equal(saveIssue('NDX',rows.slice(0,2),new Date(rows[2].date+'T17:00:00Z'),{actual:[rows[1]],model:'risk',estimates:rows.slice(2)}),'expired');
});

import {prepend,pairReader,replayConsensus} from '../scripts/phase25-extended-consensus.mjs';
test('offline extension checks overlap and leaves input histories intact',()=>{
 const earlier=[{date:'2026-03-02',value:1},{date:'2026-03-03',value:2}];
 const recent=[{date:'2026-03-03',value:2.000001},{date:'2026-03-04',value:3}];
 const joined=prepend(earlier,recent,'test');
 assert.equal(joined.length,3);assert.equal(joined[1],recent[0]);assert.equal(recent.length,2);
 assert.throws(()=>prepend(earlier,recent.slice(1),'test'));
 assert.throws(()=>prepend(earlier,[{...recent[0],value:3}],'test'));
 const read=pairReader(joined,'source');
 assert.deepEqual(read('2026-03-04').signs,[1]);
 assert.equal(read('2026-03-05'),undefined);
 assert.equal(replayConsensus(rows,120,new Map()).predicted,null);
});
test('non-overlap results sort issues and allow a fresh base on maturity day',()=>{
 const receipt=i=>{
  const r={...record,date:rows[i].date,created:rows[i].date+'T22:00:00.000Z'};
  return {record:r,date:maturityDay(r),close:120,status:'일치',checked:'2026-07-01T00:00:00.000Z'};
 };
 const receipts=[receipt(20),receipt(1),receipt(0)];
 assert.equal(maturitySummary(receipts)[0].n,3);
 const [group]=maturitySummary(receipts,{nonOverlapping:true});
 assert.equal(group.n,2);assert.equal(group.up,2);
 const alert=decide({symbol:'NDX',kind:'maturity',threshold:5,model:'A',horizon:20},
  {indices:new Map([['NDX',rows]])},[],new Date('2026-06-01'),[record]);
 assert.equal(alert.issueDate,record.date);
});

import {indexPairs} from '../scripts/phase25-extended-consensus.mjs';
import {targetWindow} from '../src/phase25/fixed-targets.mjs';
import {approachingMaturity} from '../src/phase25/records.mjs';
test('conflicting close invalidates both changes using that close',()=>{
 const quotes=rows.slice(0,4).map(({date},i)=>({date,value:100+i}));
 const read=indexPairs(quotes,'SOX',[{...quotes[1],value:102},quotes[3]]);
 assert.equal(read(rows[1].date),undefined);
 assert.equal(read(rows[2].date),undefined);
 assert.deepEqual(read(rows[3].date).signs,[1]);
});
test('calendar check does not turn annual targets into dated estimates',()=>{
 const t={index:'NDX',source:'A',level:105,date:rows[0].date,published:rows[0].date,target:rows.at(-1).date};
 assert.equal(targetWindow(t).dates[0].day,t.target);
 assert.match(targetWindow({...t,precision:'year-end'}).reason,/제외/);
 assert.deepEqual(fixedTargets([t,{...t,source:' a ',level:110}],rows,'NDX',20),[]);
});
test('next maturity requires a complete path through the preceding session',()=>{
 assert.ok(approachingMaturity(record,rows.slice(0,-1)));
 assert.equal(approachingMaturity(record,rows),false);
 assert.equal(approachingMaturity(record,rows.slice(0,-1).filter((_,i)=>i!==4)),false);
});

import {commonMaturities} from '../src/phase25/records.mjs';
import {laggedRatePairs} from '../scripts/phase25-extended-consensus.mjs';
test('SOFR uses the previous effective date and never reads the current rate into a signal',()=>{
 const series=[{date:'2026-12-24',value:4.22},{date:'2026-12-28',value:4.22},{date:'2026-12-29',value:4.21}];
 const read=laggedRatePairs(series,'SOFR');
 assert.equal(read('2026-12-28'),undefined);
 assert.equal(read('2026-12-29').date,'2026-12-28');
 assert.deepEqual(read('2026-12-29').signs,[0]);
 assert.equal(read('2026-12-30'),undefined);
});
test('matched maturity results require the same first close and the full candidate set',()=>{
 const names=['A','B','C'];
 const receipts=names.map(model=>({record:{...record,model},date:rows.at(-1).date,close:100,status:'일치',checked:'2026-06-01T00:00:00.000Z'}));
 assert.deepEqual(commonMaturities(receipts.slice(1),names),[]);
 assert.deepEqual(commonMaturities([...receipts,...receipts],names).map(r=>r.n),[1,1,1]);
 receipts[1].close=109;
 assert.deepEqual(commonMaturities(receipts,names),[]);
 const alert=decide({symbol:'NDX',model:'B',horizon:20,kind:'maturity',threshold:10},
  {indices:new Map([['NDX',rows]])},[],new Date('2026-06-01'),receipts.map(v=>v.record),receipts);
 assert.equal(alert.hit,true);
 assert.match(alert.reason,/최초 109.00/);
});

import {maturityGap} from '../src/phase25/records.mjs';
import {issuedRoles,roleHistory} from '../src/phase25/model-roles.mjs';
test('missing exchange session blocks maturity and names the expected close',()=>{
 const incomplete=rows.filter((_,i)=>i!==7);
 assert.equal(maturityGap(record,rows.slice(0,7)),null);
 assert.equal(maturityGap(record,incomplete),rows[7].date);
 const decision=decide({symbol:'NDX',kind:'maturity',model:'A',threshold:1,horizon:20},
  {indices:new Map([['NDX',incomplete]])},[],new Date('2026-07-01'),[record]);
 assert.equal(decision.hit,false);
 assert.ok(decision.reason.includes(rows[7].date));
 const extra=[...rows.slice(0,5),{date:'2026-03-07',close:100},...rows.slice(5)];
 assert.equal(maturityGap(record,extra),rows[5].date);
});
test('first issue retains the tracker roles, legacy records are not reconstructed',t=>{
 const data=new Map(),original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}});
 t.after(()=>original?Object.defineProperty(globalThis,'localStorage',original):delete globalThis.localStorage);
 const result={actual:[rows[1]],model:'risk',estimates:rows.slice(2)};
 saveIssue('NDX',rows.slice(0,2),new Date(record.created),result,{},new Map());
 const [saved]=JSON.parse(data.get('investlab.25.issued.v1'));
 const changed=structuredClone(saved);
 changed.values[10]+=1;
 data.set(receiptArchive,JSON.stringify([changed]));
 assert.equal(readStoredIssues(localStorage).records.length,0);
 assert.equal(readStoredIssues(localStorage).conflicts[0].differences[0].label,'발행 당시 전망 경로 불일치');
 assert.equal(settleIssues(localStorage,[changed],new Map([['NDX',rows]]),new Date('2026-06-01')).length,0);
 data.set(receiptArchive,JSON.stringify([saved]));
 assert.equal(readStoredIssues(localStorage).records.length,1);
 const roles=issuedRoles(saved);
 assert.equal(roles.length,47);
 assert.match(roles.find(r=>r.id==='nasdaq100').source,/Yahoo Finance/);
 assert.ok(roles.every(r=>r.reason));
 assert.equal(issuedRoles(record),null);
 const usage=roleHistory([record,saved,saved]);
 assert.equal(usage.n,1);
 assert.equal(usage.missing,1);
 assert.equal(usage.rows[0].direct,1);
 assert.ok(usage.rows.every(r=>r.direct+r.held+r.reference===1));
 saved.roleSnapshot.groups[0].ids.pop();
 assert.equal(issuedRoles(saved),null);
});

import {weeklyPairs} from '../scripts/phase25-extended-consensus.mjs';
import {recordBatch,archiveKey as issueKey} from '../src/phase25/records.mjs';
test('weekly balances wait for publication, stop on missing weeks and never backfill',()=>{
 const read=weeklyPairs([
  {date:'2026-12-02',published:'2026-12-03',value:10},
  {date:'2026-12-09',published:'2026-12-10',value:11},
  {date:'2026-12-23',published:'2026-12-28',value:9},
  {date:'2026-12-30',published:'2026-12-31',value:7}
 ]);
 assert.equal(read('2026-12-10'),undefined);
 assert.equal(read('2026-12-11').signs[0],1);
 assert.equal(read('2026-12-17'),undefined);
 assert.equal(read('2026-12-29'),undefined);
 assert.equal(read('2027-01-01').signs[0],-1);
});
test('one write per candidate set, no partial issuance on quota error',t=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 let stored=null,writes=0;
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:()=>stored,setItem:(key,s)=>{assert.equal(key,issueKey);writes++;if(writes===1)throw Error('quota');stored=s;}
 }});
 t.after(()=>old?Object.defineProperty(globalThis,'localStorage',old):delete globalThis.localStorage);
 const batch=()=>recordBatch('NDX',rows.slice(0,2),new Date(record.created),['risk','path','trend'].map(model=>({model,actual:[rows[1]],estimates:rows.slice(2)})));
 assert.throws(batch,/quota/);
 assert.equal(stored,null);
 batch();batch();
 assert.equal(writes,2);
 assert.equal(JSON.parse(stored).length,3);
});

test('one balance alert on the first following session only',()=>{
 const observations=['2026-12-24','2026-12-28','2026-12-29','2026-12-30'].map(date=>({date,close:100}));
 const alert=rows=>decide({kind:'balanceRelease',symbol:'NDX'},{indices:new Map([['NDX',rows]])},[],new Date('2026-12-31'));
 assert.ok(!alert(observations.slice(0,2)).hit);
 assert.match(alert(observations.slice(0,3)).sourceUrl,/h41\/20261228/);
 assert.ok(!alert(observations).hit);
 assert.ok(!alert([observations[1],observations[3]]).hit);
});

import {utcClosePairs} from '../scripts/phase25-extended-consensus.mjs';
import {pendingMaturities} from '../src/phase25/records.mjs';
test('UTC day-end is delayed and conflicts block both adjacent returns',()=>{
 const past=[10,11,12,13,14,15].map((value,i)=>({value,date:'2025-09-1'+i}));
 const read=utcClosePairs(past,[{...past[2],value:15},...past.slice(3)]);
 assert.equal(read('2025-09-12').date,'2025-09-11');
 assert.equal(read('2025-09-13'),undefined);
 assert.equal(read('2025-09-14'),undefined);
 assert.equal(read('2025-09-15').previousDate,'2025-09-13');
 assert.equal(read('2025-09-17'),undefined);
});
test('pending calendar groups eligible issues and skips gaps and completed forecasts',()=>{
 const schedule=data=>pendingMaturities([record,record,{...record,model:'B'}],new Map([['NDX',data]]));
 assert.equal(schedule(rows.slice(0,2))[0].remaining,20);
 assert.equal(schedule(rows.slice(0,-1))[0].remaining,1);
 assert.deepEqual([...schedule(rows.slice(0,-1))[0].models],['A','B']);
 assert.equal(schedule(rows.slice(0,-1))[0].due,rows.at(-1).date);
 assert.deepEqual(schedule(rows),[]);
 assert.deepEqual(schedule(rows.filter((_,i)=>i!==5)),[]);
});

import {sentimentPairs} from '../scripts/phase25-extended-consensus.mjs';
test('sentiment uses prior calendar dates only and skips missing days',()=>{
 const read=sentimentPairs([0,25,50,null,60].flatMap((value,i)=>value===null?[]:[{date:'2025-03-0'+(i+1),value}]));
 assert.deepEqual(read('2025-03-03').fields,[25]);
 assert.equal(read('2025-03-05'),undefined);
 assert.equal(read('2025-03-06'),undefined);
 assert.throws(()=>sentimentPairs([{date:'2025-03-02',value:101}]));
});
test('same maturity corrections survive reload and a return to the original close',()=>{
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const settle=close=>settleIssues(store,[record],new Map([['NDX',[...rows.slice(0,-1),{...rows.at(-1),close}]]]),new Date('2026-06-01'))[0];
 settle(100);settle(112);settle(112);
 const result=settle(100);
 assert.equal(result.close,100);
 assert.deepEqual(result.revisions.map(r=>r.close),[112,100]);
 assert.equal(result.status,'일치');
});

import {longHistory as replayHistory} from '../src/analysis/long-history.mjs';
test('each replay uses common samples within its own history and respects minimum coverage',()=>{
 for(const study of Object.values(replayHistory)){
  for(const period of Object.values(study.periods)){
   const {recentStudy,consensus}=period;
   assert.ok(recentStudy.validation.n<=period.n);
   if(period.h===240)assert.ok(consensus.indexOnly.n>=consensus.validation.n);
   for(const sample of [recentStudy,consensus]){
    const current=sample.current??sample;
    assert.equal(sample.validation.h,period.h);
    assert.ok(Object.values(sample.counts).every(n=>n>=0&&n<=sample.validation.n));
    assert.ok(current.inputs.every(v=>v.comparable>=current.minimum));
    const sentiment=current.inputs.find(r=>r.id==='fear_greed');
    if(sentiment)assert.ok(sentiment.previousDate<sentiment.date&&sentiment.date<study.asOf);
   }
  }
 }
});

import {policyPairs} from '../scripts/phase25-extended-consensus.mjs';
import {readIssues as restoredIssues} from '../src/phase25/records.mjs';
test('policy changes wait for effectiveness and respect the B201 cutoff and age',()=>{
 const read=policyPairs([['2025-12-11','3.5','3.75'],['2026-09-17','3.75','4'],['2026-12-10','4','4.25']]);
 assert.equal(read('2026-12-10'),undefined);
 assert.deepEqual(read('2026-12-11').signs,[1,1]);
 assert.equal(read('2026-12-30'),undefined);
 assert.throws(()=>policyPairs([['2026-12-10','4','3.75']]));
});
test('restore selects earliest issue and holds conflicting simultaneous copies',()=>{
 const later={...record,created:record.date+'T23:00:00.000Z'};
 const other={...record,values:[100,...Array(20).fill(95)]};
 const restored=restoredIssues(JSON.stringify([later,record,record]));
 assert.equal(restored.duplicates,2);
 assert.deepEqual(restored.records,[record]);
 assert.equal(restoredIssues(JSON.stringify([other,later,record])).records.length,0);
 const [result]=maturitySummary([{record:other,close:90,date:rows.at(-1).date,checked:'2026-06-01T00:00:00.000Z',status:'일치'}]);
 assert.equal(result.down,1);
 assert.equal(result.downHits,1);
});

import {inflationPairs} from '../scripts/phase25-extended-consensus.mjs';
test('CPI uses consecutive annual rates only after publication and respects missing denominators',()=>{
 const read=inflationPairs([['2026-08-01','2026-09-11','3'],['2026-09-01','2026-10-14','2.75'],
  ['2026-10-01','2026-11-10',''],['2026-11-01','2026-12-10','3.2']],'BLS');
 assert.equal(read('2026-10-14'),undefined);
 assert.deepEqual(read('2026-10-15').signs,[-1]);
 assert.equal(read('2026-12-29'),undefined);
 assert.throws(()=>inflationPairs([['2026-10-01','2026-10-13','2']],'BLS'));
});
test('downside alert only fires on a mature, unexpected decline at or beyond threshold',()=>{
 const check=(close,issued=record)=>decide({kind:'missedDrop',symbol:'NDX',model:'A',horizon:20,threshold:5},
  {indices:new Map([['NDX',[...rows.slice(0,-1),{...rows.at(-1),close}]]])},[],new Date('2026-06-01'),[issued]);
 assert.equal(check(95).issueDate,record.date);
 assert.ok(check(95).hit);
 assert.ok(!check(95.01).hit);
 assert.ok(!check(90,{...record,values:[100,...Array(20).fill(99)]}).hit);
 const [group]=maturitySummary([{record,close:80,date:rows.at(-1).date,checked:'2026-06-01T00:00:00.000Z',status:'일치'}]);
 assert.equal(group.downError,37.5);
 assert.equal(group.downHold,25);
});

import {monthlyPairs} from '../scripts/phase25-extended-consensus.mjs';
test('monthly replay waits for publication, rejects stale and disputed months',()=>{
 const read=monthlyPairs([['2025-10-31','2026-01-22','1'],['2025-11-30','2026-01-22','2'],
  ['2025-12-31','2026-02-20',''],['2026-01-31','2026-03-13','3'],['2026-03-31','2026-04-30','5']],'BEA');
 assert.equal(read('2026-01-22'),undefined);
 assert.deepEqual(read('2026-01-23').signs,[1]);
 for(const day of ['2026-02-05','2026-02-21','2026-03-14','2026-05-01'])assert.equal(read(day),undefined);
 assert.throws(()=>monthlyPairs([['2026-02-20','2026-03-10','1']],'BEA'));
});
test('missed rally counts from base close, not forecast error',()=>{
 const check=(close,issued)=>decide({kind:'missedRise',symbol:'NDX',model:'A',horizon:20,threshold:5},
  {indices:new Map([['NDX',[...rows.slice(0,-1),{...rows.at(-1),close}]]])},[],new Date('2026-06-01'),[issued]);
 const bearish={...record,values:[100,...Array(20).fill(95)]};
 assert.ok(check(105,bearish).hit);
 assert.ok(!check(104,bearish).hit);
 assert.ok(!check(105,record).hit);
 const [result]=maturitySummary([{record:bearish,close:105,date:rows.at(-1).date,checked:'2026-06-01T00:00:00.000Z',status:'일치'}]);
 assert.equal(result.predictedDown,1);
 assert.equal(result.downHits,0);
});

import {directionBalance} from '../src/phase25/direction-balance.mjs';
test('balanced accuracy gives both directions equal weight and needs both',()=>{
 assert.equal(directionBalance({up:22,upHits:22,down:3,downHits:0}),50);
 assert.equal(directionBalance({up:22,upHits:22,down:0,downHits:0}),null);
 const [result]=maturitySummary([{record,close:105,date:rows.at(-1).date,checked:'2026-06-01T00:00:00.000Z',status:'일치'}]);
 assert.equal(result.upHits,1);
});
test('maturity alert compares absolute errors on the same reported close in points',()=>{
 const check=(close,threshold)=>decide({kind:'excessError',symbol:'NDX',model:'A',horizon:20,threshold},
  {indices:new Map([['NDX',[...rows.slice(0,-1),{...rows.at(-1),close}]]])},[],new Date('2026-06-01'),[record]);
 assert.ok(check(100,10).hit);
 assert.ok(!check(100,10.001).hit);
 assert.ok(!check(105,1).hit);
 assert.ok(!check(120,1).hit);
 assert.match(check(80,12.5).reason,/12.500%p/);
});

test('next-session reminder requires the selected continuous pre-issued path',()=>{
 const check=(series,model='A')=>decide({kind:'dueNext',symbol:'NDX',model,horizon:20},
  {indices:new Map([['NDX',series]])},[],new Date('2026-06-01'),[record]);
 const prior=rows.slice(0,-1);
 assert.equal(check(prior).issueDate,record.date);
 assert.ok(check(prior).hit);
 for(const data of [rows,rows.slice(0,-2),prior.filter((_,i)=>i!==5)])assert.ok(!check(data).hit);
 assert.ok(!check(prior,'B').hit);
});
test('first maturity compares hold against exactly the same reported price',()=>{
 const summary=close=>maturitySummary([{record,close,date:rows.at(-1).date,checked:'2026-06-01T00:00:00.000Z',status:'일치'}])[0];
 assert.equal(summary(105).tied,1);
 assert.equal(summary(106).better,1);
 assert.equal(summary(104).better,0);
});

import {joinedFinra} from '../scripts/phase25-finra-history.mjs';
test('FINRA only joins corroborated months, no bridge across conflicting values',()=>{
 const first='month,margin_debt\n2025-08,1\n2025-09,2\n2025-10,3\n2025-11,1214321';
 const second='month,end,debt\n2025-08-01,,1\n2025-09-01,,9\n2025-10-01,,3\n2025-11-01,,1214321';
 const read=monthlyPairs(joinedFinra(first,second),'FINRA');
 assert.equal(read('2025-12-01'),undefined);
 assert.equal(read('2026-12-14').date,'2026-10-31');
 assert.equal(read('2026-12-15').date,'2026-11-30');
 assert.deepEqual(read('2026-12-29').signs,[-1]);
 assert.throws(()=>joinedFinra(first,second.replace('1214321','11')));
});

import {nqDirections} from '../scripts/phase25-nq-history.mjs';
test('NQ checks both closes, defers one session and respects the B151/B160 discrepancy',()=>{
 const dates=['2026-12-22','2026-12-23','2026-12-24','2026-12-28','2026-12-29'];
 const prices=values=>['Date,Open,High,Low,Close,Volume',...values.map((p,i)=>dates[i]+',,,,'+p+',')].join('\n');
 const a=prices([110,100,120,90,105]);
 const reader=b=>nqDirections(a,b,dates,'date,Settle');
 assert.deepEqual(reader(a)(dates[2]).signs,[-1]);
 assert.equal(reader(a)(dates[3]),undefined);
 assert.equal(reader(a)(dates[4]).date,dates[3]);
 assert.deepEqual(reader(a)(dates[4]).signs,[-1]);
 assert.equal(reader(prices([110,100,120,91,105]))(dates[4]),undefined);
 assert.equal(reader(prices([110,100,120,90.01,105]))(dates[4]),undefined);
 assert.throws(()=>reader(a+'\n'+dates[4]+',,,,105,'));
 const early=['2016-12-29','2016-12-30','2017-01-03'];
 const old='date,Settle\n2016-12-29,90\n2016-12-30,100';
 assert.deepEqual(nqDirections('Date,Open,High,Low,Close,Volume\n2016-12-29,,,,90,\n2016-12-30,,,,100,',a,early,old)(early[2]).signs,[1]);
});

test('active-path alert selects the largest current deviation and excludes maturity and missing closes',()=>{
 const check=(history,issues)=>decide({kind:'pathError',symbol:'NDX',model:'A',horizon:20,threshold:10},
  {indices:new Map([['NDX',history]])},[],new Date('2026-06-01'),issues);
 const newer={...record,date:rows[2].date,created:rows[2].date+'T22:00:00.000Z',values:[100,...Array(20).fill(85)]};
 const active=rows.slice(0,-1);
 assert.equal(check(active,[record,newer]).issueDate,newer.date);
 assert.ok(check(active,[record]).hit);
 assert.ok(!check(rows,[record]).hit);
 assert.ok(!check(active.filter((_,i)=>i!==4),[record]).hit);
});
test('maximum absolute error retains the matching baseline and origin',()=>{
 const receipt=(r,date,close)=>({record:r,date,close,checked:'2026-06-01T00:00:00.000Z',status:'일치'});
 const earlier={...record,date:rows[0].date,created:rows[0].date+'T22:00:00.000Z'};
 const [g]=maturitySummary([receipt(earlier,rows[20].date,80),receipt(record,rows[21].date,110)]);
 assert.deepEqual(g.worst,{asOf:earlier.date,date:rows[20].date,error:37.5,hold:25});
});

import {inputChanges} from '../src/phase25/input-changes.mjs';
import {reviewCandidates} from '../src/phase25/records.mjs';
import {models,candidates} from '../src/analysis/phase25-market-forecast.mjs';
import {freezeRoles,inputEvidence} from '../src/phase25/model-roles.mjs';
import {longHistory} from '../src/analysis/long-history.mjs';
import {riskContext} from '../src/phase25/risk-context.mjs';

test('archived candidates and alerts use the immediate preceding saved roles, never a simulation',()=>{
 function snapshot(i,key){
  const roles=modelRoles('NDX','risk',{estimates:[1]}).map(v=>({...v,role:v.id===key?'직접 입력':'참고'}));
  return {...record,model:models.consensus,date:rows[i].date,created:rows[i].date+'T22:00:00.000Z',
   directIds:[key],roleSnapshot:freezeRoles(roles,new Map([[key,'보관 보고']]))};
 }
 const first=snapshot(0,'us10y'),current=snapshot(2,'wti');
 const legacy={...snapshot(1,'us10y'),roleSnapshot:null};
 const other={...legacy,symbol:'SPX'};
 assert.deepEqual(reviewCandidates([]),candidates);
 assert.ok(reviewCandidates([first]).includes('consensus'));
 const changes=inputChanges([current,other,first],current);
 assert.equal(changes.added[0].id,'wti');
 assert.equal(changes.added[0].prior.role,'참고');
 assert.equal(changes.removed[0].prior.source,'보관 보고');
 const held=structuredClone(current);
 for(const group of held.roleSnapshot.groups)if(group.role==='참고')group.role='보류';
 const diff=inputChanges([first,held],held);
 assert.equal(diff.reclassified.length,45);
 assert.equal(diff.removed[0].role,'보류');
 assert.equal(changes.removed[0].id,'us10y');
 assert.equal(inputChanges([first,legacy,current],current),null);
 const check=(history,issues)=>decide({kind:'inputChange',symbol:'NDX',model:models.consensus,horizon:20},
  {indices:new Map([['NDX',history]])},[],new Date('2026-06-01'),issues);
 assert.ok(check(rows.slice(0,3),[first,current]).hit);
 assert.ok(!check(rows,[first,current]).hit);
 assert.ok(!check(rows.slice(0,3),[first,snapshot(2,'us10y')]).hit);
 assert.ok(!check(rows.slice(0,3),[first,legacy,current]).hit);
 const evidence=inputEvidence('NDX',{actual:rows,estimates:[1],model:'consensus',
  coverage:{used:[{id:'wti',source:'공개',previousDate:rows[0].date,date:rows[1].date,estimated:true}]}},new Map());
 assert.match(evidence.get('wti'),/추정$/);
});
test('shifted cohorts compare all candidates separately and reference counts stay within cases',()=>{
 for(const symbol of ['NDX','SPX']){
  for(const h of [120,240]){
   const shifts=longHistory[symbol].periods[h].consensus.shifted;
   assert.deepEqual(shifts.map(r=>r.shift),[h/4,h/2,3*h/4]);
   for(const r of shifts){
    assert.deepEqual(r.scores.map(s=>s.id),[...candidates,'consensus']);
    assert.ok(r.n>0&&r.up<=r.n&&r.scores.every(s=>s.hits<=r.n&&s.error>=0));
   }
  }
  for(const period of Object.values(riskContext[symbol].periods)){
   assert.equal(Object.keys(period.signals).length,9);
   for(const id of ['on_rrp','srf']){
    const signal=period.signals[id];
    assert.equal(signal.previous,'2026-12-24');
    assert.equal(signal.date,'2026-12-28');
    assert.match(signal.source,/대안/);
   }
   for(const v of Object.values(period.signals))assert.ok(v.matched<=v.linked&&v.linked<=period.cases&&v.previous<v.date&&v.date<riskContext[symbol].asOf);
  }
 }
});

import {issuedSpread} from '../src/phase25/issued-spread.mjs';
import {depthStudy} from '../src/phase25/history-depth.mjs';
test('only a complete contemporaneous frozen lineup can trigger a forecast range',()=>{
 const lineup=candidates.map(id=>models[id]);
 const peers=lineup.map((model,i)=>({...record,model,lineup,values:[100,...Array(20).fill(99+i)]}));
 const check=issues=>decide({kind:'spread',threshold:2,symbol:'NDX',horizon:20},
  {indices:new Map([['NDX',rows.slice(0,2)]])},[],new Date('2026-03-04'),issues);
 assert.equal(issuedSpread(peers,peers[1]).pct,2);
 assert.equal(check(peers).hit,true);
 for(const patch of [{lineup:null},{lineup:[...lineup].reverse()},{created:rows[2].date+'T21:00:00.000Z'},
   {symbol:'SPX'},{values:[99,...Array(20).fill(101)]},{horizon:60}]){
  assert.equal(check([...peers.slice(0,2),{...peers[2],...patch}]).hit,false);
 }
 assert.equal(check(peers.slice(1)).hit,false);
});
test('archived starts keep independent comparison thresholds on both long horizons',()=>{
 for(const study of Object.values(depthStudy))for(const h of [120,240]){
  const samples=study.periods[h];
  assert.equal(samples[0].restricted,null);
  assert.equal(samples[0].inputs,null);
  assert.equal(samples.find(r=>r.restricted).cases,10);
  assert.ok(samples.every(r=>!r.indexOnly&&(!r.inputs||r.cases>=10)));
 }
});

import {spreadOutcome} from '../src/phase25/issued-spread.mjs';
test('compare frozen range only with consistent first settlements',()=>{
 const peers=[99,100,101].map(v=>({values:[100,v]}));
 const receipts=new Map(peers.map(p=>[p,{date:'2026-04-01',status:'일치',close:101}]));
 const outcome=()=>spreadOutcome({peers},receipts);
 assert.equal(outcome().position,'전망 범위 내');
 for(const v of receipts.values())v.close=102;
 assert.equal(outcome().position,'최고 전망 초과');
 receipts.get(peers[2]).close=101;
 assert.equal(outcome(),null);
 receipts.delete(peers[0]);
 assert.equal(outcome(),null);
});

import {priorFlowDirection} from '../scripts/phase25-flow-pairs.mjs';
import {settledRanges,rangeSummary} from '../src/phase25/issued-spread.mjs';
test('ETF replay reads only two preceding common sessions, including zero and outflows',()=>{
 const days=['2026-12-23','2026-12-24','2026-12-28','2026-12-29','2026-12-30','2026-12-31'];
 const map=new Map(days.map((day,i)=>[day,[0,-2,0,undefined,99,20][i]]));
 const read=priorFlowDirection(map,days);
 assert.equal(read(days[2]).signs[0],-1);
 assert.equal(read(days[3]).signs[0],1);
 assert.equal(read(days[4]),undefined);
 assert.equal(read(days[5]),undefined);
 for(const study of Object.values(depthStudy)){
  assert.equal(study.periods[20][0].etfUsed,true);
  for(const h of [20,60,120,240])for(const s of study.periods[h]){
   if(s.etfUsed)assert.ok(s.etfPairs>=Math.max(10,Math.ceil(s.cases/2)));
  }
 }
});
test('range alert requires all three first receipts on the latest market day',()=>{
 const lineup=candidates.map(id=>models[id]);
 const peers=lineup.map((model,i)=>({...record,model,lineup,values:[100,...Array(20).fill(105+i)]}));
 const receipts=peers.map(r=>({record:r,date:rows.at(-1).date,status:'일치',close:100}));
 const check=(list,history=rows)=>decide({symbol:'NDX',kind:'rangeExit',horizon:20},
  {indices:new Map([['NDX',history]])},[],new Date('2026-06-01'),peers,list);
 assert.equal(check(receipts).hit,true);
 assert.equal(check(receipts).issueDate,record.date);
 assert.equal(check(receipts.slice(1)).hit,false);
 assert.equal(check(receipts,rows.slice(0,-1)).hit,false);
 const ranges=settledRanges([...receipts,...receipts]);
 assert.equal(ranges.length,1);
 assert.equal(rangeSummary([...ranges,...ranges])[0].below,1);
 receipts[0].status='게시값 변경';
 assert.equal(check(receipts).hit,false);
});
test('retrospective ranges exhaust common cohort without mixing overlapping runs',()=>{
 for(const study of Object.values(longHistory))for(const p of Object.values(study.periods)){
  const {validation,range}=p.consensus;
  assert.equal(range.below+range.inside+range.above,validation.n);
  assert.ok(range.downBelow<=range.below&&range.downBelow<=range.down);
 }
});
test('pre-maturity floor uses synchronized daily paths, never endpoints or broken closes',()=>{
 const lineup=candidates.map(id=>models[id]);
 const peers=lineup.map((model,i)=>({...record,model,lineup,values:[100,110+i,...Array(19).fill(90)]}));
 const check=history=>decide({symbol:'NDX',kind:'pathFloor',threshold:9,horizon:20},
  {indices:new Map([['NDX',history]])},[],new Date('2026-06-01'),peers);
 assert.equal(check(rows.slice(0,3)).hit,true);
 assert.equal(check(rows.slice(0,4)).hit,false);
 assert.equal(check([...rows.slice(0,2),rows[3]]).hit,false);
 assert.equal(check(rows).hit,false);
});

import {firstCrossing,crossingStats} from '../src/phase25/floor-study.mjs';
import {alertKey as conditionsKey} from '../src/phase25/records.mjs';
import {floorTrace} from '../src/phase25/issued-spread.mjs';
test('warning study excludes maturity, counts first breach once and separates recoveries',()=>{
 const paths=[[100,100,102,150],[100,100,101,150],[100,100,100,150]];
 const run=closes=>firstCrossing(paths,closes,3);
 const events=[run([100,97,94,90]),run([100,99,100,80]),run([100,99,95,100])];
 assert.deepEqual(crossingStats(events).floor,{hits:1,falseAlarms:1,median:2});
 for(const study of Object.values(longHistory))for(const {consensus:c} of Object.values(study.periods)){
  assert.equal(c.warning.total,c.validation.n);
  assert.equal(c.warning.down,c.range.down);
  for(const v of [c.warning.floor,c.warning.base]){
   assert.ok(v.hits<=c.warning.down&&v.falseAlarms<=c.warning.total-c.warning.down);
   assert.ok(v.median>0&&v.median<c.validation.h);
  }
 }
});
test('changing current alerts cannot rewrite a prior issue or count a maturity crossing',t=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 const store=new Map();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
 t.after(()=>old?Object.defineProperty(globalThis,'localStorage',old):delete globalThis.localStorage);
 const rule={kind:'pathFloor',symbol:'NDX',horizon:20,threshold:3};
 store.set(conditionsKey,JSON.stringify([rule,rule,{...rule,kind:'reboundDrop',model:models[candidates[0]]},{...rule,paused:true,threshold:1},{...rule,horizon:60,threshold:5}]));
 const issue=()=>recordBatch('NDX',rows.slice(0,2),new Date(record.created),candidates.map(model=>({model,actual:[rows[1]],estimates:rows.slice(2)})));
 issue();
 store.set(conditionsKey,'[]');
 issue();
 const peers=JSON.parse(store.get(issueKey));
 assert.ok(peers.length===3&&peers.every(r=>r.floorThresholds.join()==='3'));
 assert.deepEqual(peers.map(r=>r.reboundThresholds),[[3],undefined,undefined]);
 const trace=floorTrace(issuedSpread(peers,peers[0]),[{i:1,close:97,date:rows[2].date},{i:20,close:95,date:rows[21].date}],3);
 assert.deepEqual(trace,{threshold:3,count:1,first:rows[2].date});
});

import {issuedWarnings} from '../src/phase25/issued-spread.mjs';
test('issued warning cohorts require matching issue settings and complete closes',()=>{
 const lineup=candidates.map(id=>models[id]);
 const peers=lineup.map(model=>({...record,model,lineup,floorThresholds:[3,3]}));
 const ranges=settledRanges(peers.map(r=>({record:r,status:'일치',date:rows.at(-1).date,close:100})));
 const summarize=history=>issuedWarnings([...ranges,...ranges],new Map([['NDX',history]]));
 assert.equal(summarize(rows)[0].total,1);
 assert.equal(summarize(rows)[0].floor.falseAlarms,1);
 assert.equal(summarize(rows)[0].base.falseAlarms,0);
 assert.deepEqual(summarize(rows.slice(0,-1)),[]);
 peers[1].floorThresholds=[5];
 assert.deepEqual(summarize(rows),[]);
});

test('continuous confirmation needs a second consecutive close before maturity',()=>{
 const paths=Array(3).fill([100,100,100,100,100,100]);
 assert.equal(firstCrossing(paths,[100,96,100,96,96,95],3,2).floorDay,4);
 assert.equal(firstCrossing(paths,[100,96,100,100,96,96],3,2).floorDay,null);
 const lineup=candidates.map(id=>models[id]);
 const peers=lineup.map(model=>({...record,model,lineup,confirmedThresholds:[3]}));
 const check=n=>decide({kind:'pathFloor2',threshold:3,symbol:'NDX',horizon:20},
  {indices:new Map([['NDX',rows.slice(0,n)]])},[],new Date('2026-06-01'),peers);
 assert.equal(check(3).hit,false);
 assert.equal(check(4).hit,true);
 const ranges=settledRanges(peers.map(r=>({record:r,status:'일치',date:rows.at(-1).date,close:100})));
 const result=issuedWarnings(ranges,new Map([['NDX',rows]]));
 assert.equal(result.length,1);
 assert.equal(result[0].days,2);
 assert.equal(result[0].floor.falseAlarms,1);
});
test('same cohorts for delayed confirmation and dated asset-manager context',()=>{
 for(const [symbol,study] of Object.entries(longHistory)){
  const context=riskContext[symbol];
  assert.equal(context.root,symbol==='NDX'?'NQ':'ES');
  assert.equal(context.positions.length,7);
  assert.ok(context.positions.every(v=>v.to<=study.asOf&&v.from<v.to));
  for(const {consensus:{warning:a,confirmedWarning:b}} of Object.values(study.periods)){
   assert.equal(a.total,b.total);
   assert.equal(a.down,b.down);
   assert.ok(b.floor.hits<=a.floor.hits&&b.floor.falseAlarms<=a.floor.falseAlarms);
  }
 }
});

import {observeFloor,observations} from '../src/phase25/alert-observations.mjs';
import {confirmationCost} from '../src/phase25/floor-study.mjs';
test('record only the first local hit for an issue, day and rule despite revisions',()=>{
 const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 const observation={days:1,symbol:'NDX',horizon:20,threshold:3,date:record.date,created:record.created,
  day:rows[2].date,floor:100,close:97};
 const now=new Date('2026-03-05T21:00:00Z');
 observeFloor(storage,{hit:false,observation},now);
 assert.equal(observations(storage).length,0);
 observeFloor(storage,{hit:true,observation},now);
 observeFloor(storage,{hit:true,observation:{...observation,close:95}},now);
 assert.deepEqual(observations(storage),[{...observation,checked:now.toISOString()}]);
 assert.throws(()=>observeFloor(storage,{hit:true,observation:{...observation,close:101}},now));
});
test('paired confirmation delay uses the same issues and excludes single-setting archives',()=>{
 const issue={down:true,horizon:120};
 const result=confirmationCost([[{...issue,floorDay:14},{...issue,floorDay:85}],
  [{...issue,floorDay:2},{...issue,floorDay:null}]]);
 assert.equal(result.max,71);
 assert.equal(result.missed,1);
 const lineup=candidates.map(id=>models[id]);
 const peers=lineup.map(model=>({...record,model,lineup,confirmedThresholds:[3],floorThresholds:[2,3]}));
 const ranges=settledRanges(peers.map(r=>({record:r,status:'일치',date:rows.at(-1).date,close:100})));
 const groups=issuedWarnings(ranges,new Map([['NDX',rows]]),true);
 assert.deepEqual(groups.map(g=>g.threshold),[3]);
 for(const study of Object.values(longHistory))for(const p of Object.values(study.periods)){
  const {warning:a,confirmedWarning:b}=p.consensus;
  assert.equal(b.cost.missed,a.floor.hits-b.floor.hits);
  assert.equal(b.cost.prevented,a.floor.falseAlarms-b.floor.falseAlarms);
 }
});

import {observedOutcomes} from '../src/phase25/alert-observations.mjs';
test('observed warnings require frozen settings, first hit, pre-close check and unchanged path',()=>{
 const lineup=candidates.map(id=>models[id]);
 const peers=lineup.map(model=>({...record,model,lineup,confirmedThresholds:[3]}));
 const date=rows.at(-1).date;
 const ranges=settledRanges(peers.map(r=>({record:r,status:'일치',date,close:100})));
 const hit={...record,days:2,previous:{day:rows[2].date,close:100,floor:110},threshold:3,day:rows[3].date,checked:rows[3].date+'T22:00:00Z',floor:110,close:100};
 const check=(seen,history=rows)=>observedOutcomes(ranges,new Map([['NDX',history]]),seen);
 assert.deepEqual(check([{...hit,days:1},{...hit,checked:date+'T17:00:00Z'}]),[]);
 assert.equal(check([hit])[0].match,true);
 assert.equal(check([{...hit,previous:undefined}])[0].match,false);
 const changed=check([{...hit,day:rows[4].date,checked:rows[4].date+'T22:00:00Z'},hit],rows.map((v,i)=>i===2?{...v,close:99}:v));
 assert.equal(changed.length,1);
 assert.equal(changed[0].match,false);
});

import {observedSummary,signalChange} from '../src/phase25/alert-observations.mjs';
import {archiveWindow} from '../src/analysis/archive-window.mjs';
import {study as rankingStudy} from '../src/analysis/forecast-study.mjs';
test('observed maturity groups separate recovery, overlap and frozen rules',()=>{
 const first={symbol:'NDX',horizon:20,days:1,threshold:3,date:'2026-03-02',close:90};
 const hit={first,date:'2026-03-30',base:100,close:100,match:true};
 const later={...hit,first:{...first,date:hit.date},date:'2026-04-28',close:89};
 const groups=observedSummary([later,hit,{...hit,match:false},hit,{...hit,first:{...first,days:2}}]);
 assert.deepEqual(groups.map(g=>[g.n,g.overlap,g.belowBase,g.belowSignal,g.recovered]),[[2,1,1,1,1],[1,0,0,0,1]]);
 assert.equal(signalChange(hit),'관측 종가 대비 만기 +11.11%');
});
test('archived tracker use is counted only in scored windows, never added to ranking samples',()=>{
 assert.equal(archiveWindow.asOf,rankingStudy.asOf);
 for(const symbol of ['NDX','SPX'])for(const stat of rankingStudy.ranking.find(r=>r.id==='consensus').stats[symbol]){
  const {periods,same,depth,long}=archiveWindow[symbol][stat.h];
  assert.equal(periods[0].n,stat.n);
  assert.ok(same.n<=Math.min(periods[0].n,periods[1].n));
  assert.ok(depth.n<=Math.min(periods[1].n,long.n));
  assert.equal(long.n,periods[2].n);
  for(const {frequency,n} of periods){
   assert.ok(n<=720/stat.h);
   assert.ok(Object.values(frequency).every(v=>v>0&&v<=n));
  }
 }
});

import {releaseMoney} from '../scripts/phase25-extended-consensus.mjs';
test('M2 release editions wait until the next day and never bridge a missing month',()=>{
 const input='date,realtime_start,value,alignment_date\n2024-02-01,2024-03-26,100,2024-03-26\n2024-03-01,2024-04-23,102,2024-04-23\n2024-05-01,2024-06-25,99,2024-06-25';
 const read=releaseMoney(input);
 assert.equal(read('2024-04-23'),undefined);
 assert.equal(read('2024-04-24').previousDate,'2024-02-29');
 assert.deepEqual(read('2024-04-24').signs,[1]);
 assert.equal(read('2024-06-26'),undefined);
 assert.throws(()=>releaseMoney(input.replace(',102,2024-04-23',',102,2024-04-24')));
});
test('simultaneous breaches preserve every hitting origin once in a single write',()=>{
 const lineup=candidates.map(id=>models[id]);
 const issues=[1,2].flatMap(i=>lineup.map(model=>({...record,model,lineup,date:rows[i].date,
  created:rows[i].date+'T22:00:00.000Z',values:[100,...Array(20).fill(120-i*5)]})));
 const now=new Date(rows[4].date+'T22:00:00Z');
 const result=decide({symbol:'NDX',horizon:20,kind:'pathFloor2',threshold:3},
  {indices:new Map([['NDX',rows.slice(0,5)]])},[],now,issues);
 let payload=null,writes=0;
 const store={getItem:()=>payload,setItem:(k,v)=>{writes++;payload=v;}};
 assert.equal(observeFloor(store,result,now).date,rows[1].date);
 observeFloor(store,result,now);
 assert.equal(writes,1);
 assert.deepEqual(observations(store).map(v=>v.date),[rows[1].date,rows[2].date]);
 assert.throws(()=>observeFloor(store,{...result,otherHits:[{...result.observation,close:200}]},now));
 assert.equal(writes,1);
});

import {agreedAssets} from '../scripts/phase25-extended-consensus.mjs';
import {observationTiming} from '../src/phase25/alert-observations.mjs';
test('release agreement adds direction only after release, never replaces an existing report',()=>{
 const tuple=['2011-07-13','2011-07-20','2011-07-21',-1];
 const read=agreedAssets(d=>d==='2011-07-25'?{original:true}:undefined,[tuple]);
 assert.equal(read('2011-07-21'),undefined);
 assert.deepEqual(read('2011-07-22').signs,[-1]);
 assert.equal(read('2011-07-25').original,true);
 assert.equal(read('2011-07-28'),undefined);
 assert.throws(()=>agreedAssets(()=>null,[tuple,tuple]));
 assert.throws(()=>agreedAssets(()=>null,[['2011-07-06',...tuple.slice(1)]]));
});
test('earlier validation does not reuse recent returns and isolates realized declines',()=>{
 for(const symbol of ['NDX','SPX'])for(const {previous:p} of Object.values(archiveWindow[symbol])){
  assert.equal(p.through,archiveWindow.from);
  assert.equal(p.h*p.slots,2160);
  assert.ok(p.n<=p.slots&&p.declines.n<=p.n);
  assert.ok(p.declines.scores[0].hits<=p.declines.n);
 }
});
test('alert timing crosses closures and delays do not displace on-time observations',()=>{
 const day='2026-12-24';
 assert.equal(observationTiming(day,'2026-12-24T16:59:59Z'),'시각 확인 필요');
 const early=observationTiming(day,'2026-12-28T16:59:59Z');
 const delayed=observationTiming(day,'2026-12-28T17:00:00Z');
 assert.equal(early,'다음 거래일 기준시각 전');
 assert.equal(delayed,'지연 확인');
 const first={symbol:'SPX',horizon:20,days:1,threshold:2,date:'2026-12-21'};
 const sample={first,match:true,date:'2027-01-21',base:100,close:96};
 const grouped=observedSummary([early,delayed,'시각 확인 필요'].map((timing,i)=>({...sample,timing,first:{...first,date:'2026-12-2'+i,close:98}})));
 assert.deepEqual(grouped.map(g=>g.n),[1,1]);
});

import {trendAnchor,issueTrend,fallingOutcomes} from '../src/phase25/issue-trend.mjs';
import {breadthSummary} from '../src/phase25/input-breadth.mjs';
test('direct group loss differs from substitution inside rates',()=>{
 const make=(i,key)=>{
  const roles=modelRoles('NDX','risk',{estimates:[1]}).map(v=>({...v,role:v.id===key?'직접 입력':'참고'}));
  return {...record,model:models.consensus,date:rows[i].date,created:rows[i].date+'T22:00:00.000Z',
   directIds:[key],roleSnapshot:freezeRoles(roles,new Map([[key,'보관 보고']]))};
 };
 const check=key=>decide({symbol:'NDX',model:models.consensus,horizon:20,kind:'groupLoss'},
  {indices:new Map([['NDX',rows.slice(0,3)]])},[],new Date('2026-04-01'),[make(1,'wti'),make(2,key)]);
 assert.equal(check('us10y').hit,false);
 assert.equal(check('sp500').hit,true);
 assert.deepEqual(breadthSummary([{ids:['wti','us10y']},{ids:['sp500','wti','vix']}]).groups,[1,2,3]);
});
test('an upward issue after a trailing fall requires a frozen uninterrupted reference',()=>{
 const history=rows.map((v,i)=>i===1?{...v,close:110}:v);
 const r={...record,date:history.at(-1).date,created:history.at(-1).date+'T22:00:00.000Z',trend20:trendAnchor(history)};
 const check=x=>decide({symbol:r.symbol,kind:'counterRise',horizon:20,model:r.model},
  {indices:new Map([['NDX',history]])},[],new Date('2026-04-07'),[x]);
 assert.equal(check(r).hit,true);
 assert.equal(check({...r,trend20:null}).hit,false);
 assert.equal(issueTrend({...r,trend20:{date:rows[0].date,close:110}}),null);
 assert.equal(trendAnchor(history.filter((v,i)=>i!==5)),undefined);
 const receipt={status:'일치',date:'2026-05-01',close:90};
 const {rebound,...counts}=fallingOutcomes([r],new Map([[r,receipt]]));
 assert.equal(rebound.better,0);
 assert.ok(rebound.error>rebound.hold);
 assert.deepEqual(counts,{n:1,down:1,captured:0,upForecasts:1,missed:1});
 receipt.status='게시값 변경';
 assert.equal(fallingOutcomes([r],new Map([[r,receipt]])).n,0);
});

test('additional decline uses the frozen issue close only before maturity',()=>{
 const r={...record,trend20:{date:'2026-02-02',close:120}};
 const check=(issue,series)=>decide({kind:'reboundDrop',symbol:'NDX',horizon:20,model:'A',threshold:5},
  {indices:new Map([['NDX',series]])},[],new Date('2026-05-01'),[issue]).hit;
 const prices=rows.map((v,i)=>i>1?{...v,close:95}:v);
 assert.equal(check(r,prices.slice(0,3)),true);
 assert.equal(check(record,prices.slice(0,3)),false);
 assert.equal(check(r,rows.slice(0,3)),false);
 assert.equal(check(r,prices),false);
 assert.equal(check(r,prices.filter((v,i)=>i!==2).slice(0,4)),false);
});

import {reboundTrace,reboundCohorts} from '../src/phase25/issue-trend.mjs';
test('saved rebound thresholds replay only pre-maturity closes on distinct matched issues',()=>{
 const r={...record,trend20:{date:'2026-02-02',close:120},reboundThresholds:[5,5,8]};
 const points=rows.slice(2).map((v,i)=>({...v,i:i+1,close:i===19?90:i===0?95:100}));
 const receipt={status:'일치',date:points.at(-1).date,close:90};
 const copy={...r};
 const receipts=new Map([[r,receipt],[copy,receipt]]);
 assert.deepEqual(reboundTrace(r,points,5),{first:points[0].date,count:1});
 const check=()=>reboundCohorts([r,copy],receipts,()=>points);
 assert.deepEqual(check().map(g=>[g.threshold,g.n,g.hit,g.down,g.miss]),[[5,1,1,1,0],[8,1,0,0,1]]);
 receipt.status='게시값 변경';
 assert.deepEqual(check(),[]);
});
test('older archive windows and CFTC reference dates stay separated',()=>{
 for(const symbol of ['NDX','SPX']){
  const annual=riskContext[symbol].annual;
  assert.equal(annual.n,46);
  assert.ok(annual.through<annual.checked&&annual.checked<riskContext[symbol].asOf);
  for(const {older,previous} of Object.values(archiveWindow[symbol])){
   assert.equal(older.through,previous.from);
   assert.equal(older.slots*older.h,2160);
   assert.ok(older.n<=older.slots&&older.regime.n<=older.n);
  }
 }
});

import {esPairs} from '../scripts/phase25-tff-pairs.mjs';
import {observeRebound,reboundObservations,reboundOutcomes} from '../src/phase25/rebound-observations.mjs';
test('SPX simulation uses adjacent ES net reports only after both PRE updates',()=>{
 const first={date:'2026-11-24',updated:'2026-11-30T20:30:29Z',net:916550};
 const next={date:'2026-12-01',updated:'2026-12-04T20:30:08Z',net:931356};
 const read=esPairs([first,next]);
 assert.equal(read('2026-12-04'),undefined);
 assert.deepEqual(read('2026-12-07').signs,[1]);
 assert.equal(read('2026-12-07').estimated,true);
 assert.equal(read('2026-12-12'),undefined);
 assert.equal(esPairs([{...first,updated:null},next])('2026-12-07'),undefined);
 assert.equal(archiveWindow.NDX[20].periods[1].frequency.institutional_buying,12);
 assert.equal(archiveWindow.SPX[20].periods[1].frequency.institutional_buying,10);
});
test('only observed rebound alerts at frozen thresholds survive into the maturity review',()=>{
 const map=new Map(),store={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 const r={...record,trend20:{date:'2026-02-02',close:120},reboundThresholds:[5]};
 const prices=rows.map((v,i)=>i>1?{...v,close:95}:v);
 const check=(day,threshold=5)=>decide({kind:'reboundDrop',symbol:'NDX',horizon:20,model:'A',threshold},
  {indices:new Map([['NDX',prices.slice(0,day+1)]])},[],new Date(prices[day].date+'T22:00:00Z'),[r]);
 assert.equal(check(2,4).reboundObservation,undefined);
 for(const i of [2,3])observeRebound(store,check(i),new Date(prices[i].date+'T22:00:00Z'));
 const seen=reboundObservations(store);
 assert.equal(seen.length,1);
 assert.equal(seen[0].day,prices[2].date);
 const receipt=new Map([[r,{date:rows.at(-1).date,close:95,status:'일치'}]]);
 const outcomes=()=>reboundOutcomes([r],receipt,prices,seen);
 const status=()=>outcomes()[0].status;
 assert.equal(observedSummary(outcomes())[0].belowBase,1);
 assert.match(status(),/만기 .*하락/);
 prices[2].close=94;
 assert.match(status(),/변경/);
 assert.deepEqual(observedSummary(outcomes()),[]);
 assert.equal(observeRebound(store,check(3),new Date(rows.at(-1).date+'T17:00:00Z')),undefined);
});

import {nqPairs} from '../scripts/phase25-tff-pairs.mjs';
import {distinctTargets} from '../src/phase25/fixed-targets.mjs';
import {changedVerdicts} from '../src/phase25/maturity-revisions.mjs';
test('NQ mock estimates require the mini contract and common update timestamps',()=>{
 const data={contract:'209742',firstPublished:null,rows:[
  {date:'2026-11-17',updated:'2026-11-20T20:30:08Z',net:82900},
  {date:'2026-11-24',updated:'2026-11-30T20:30:29Z',net:86470}]};
 assert.throws(()=>nqPairs({...data,contract:'20974+'}));
 assert.equal(nqPairs(data)('2026-11-30'),undefined);
 assert.deepEqual(nqPairs(data)('2026-12-01').signs,[1]);
 data.rows[0].updated=null;
 assert.equal(nqPairs(data)('2026-12-01'),undefined);
});
test('fixed institutional targets reject weekend substitutions and distinguish shared boundaries',()=>{
 const series=rows.map(r=>({...r}));
 while(series.length<42)series.push({date:nextIndexSession(series.at(-1).date),close:100});
 const targets=[20,1,0].map(i=>({index:'NDX',source:'A',level:105,date:series[i].date,published:series[i].date,target:series[i+21].date}));
 const scored=fixedTargets(targets,series,'NDX',20);
 assert.equal(scored.length,3);
 assert.deepEqual(fixedTargets(targets,series.slice(1),'NDX',20),scored);
 assert.deepEqual(distinctTargets(scored).map(v=>v.date),[series[1].date,series[21].date]);
 const weekend=[...series.slice(0,5),{date:'2026-03-07',close:100},...series.slice(5)];
 assert.deepEqual(fixedTargets([{...targets[2],target:weekend[21].date}],weekend,'NDX',20),[]);
});
test('revision alert compares with original maturity and clears on reversion',()=>{
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const now=new Date('2026-06-01'),condition={kind:'revisionImpact',model:record.model,symbol:'NDX',horizon:20};
 function check(close){
  const indices=new Map([['NDX',[...rows.slice(0,-1),{...rows.at(-1),close}]]]);
  const list=settleIssues(store,[record],indices,now);
  assert.equal(changedVerdicts(list,new Date('2026-05-31')).length,0);
  return decide(condition,{indices},[],now,[record],list);
 }
 assert.equal(check(104).hit,false);
 assert.equal(check(103).hit,false);
 assert.equal(check(106).hit,true);
 assert.match(check(95).reason,/방향 적중 → 불일치/);
 assert.equal(check(104).hit,false);
});

import {agreedCnn} from '../scripts/phase25-cnn-directions.mjs';
import {pairedVerdicts} from '../src/phase25/maturity-revisions.mjs';
test('CNN replay requires three matching editions and adjacent sessions before the report conflict',()=>{
 const days=['2026-05-21','2026-05-22','2026-05-26','2026-05-27','2026-06-01','2026-06-02'];
 const csv='date,v\n'+days.map((d,i)=>d+','+i).join('\n');
 const ohlc=days.map((d,i)=>d.replaceAll('-','')+'T,,,,'+i).join('\n');
 const timed='date,t,v\n'+days.map((d,i)=>d+',,'+(i===2?8:i)).join('\n');
 const {pairs}=agreedCnn(csv,ohlc,timed);
 assert.deepEqual([...pairs.keys()],['2026-05-26']);
 assert.equal(pairs.get('2026-05-26').previousDate,'2026-05-21');
 assert.throws(()=>agreedCnn(csv+'\n2026-05-22,9',ohlc,timed));
 for(const symbol of ['NDX','SPX'])for(const {early,older,periods} of Object.values(archiveWindow[symbol])){
  assert.equal(early.through,older.from);
  assert.ok(early.n<=early.slots);
  assert.ok(!periods[0].frequency.cnn_fear_greed);
 }
});
test('paired maturity summary includes error-only revisions and excludes pending or future checks',()=>{
 const now=new Date('2026-06-01');
 const v={record,date:rows.at(-1).date,checked:'2026-05-01T00:00:00.000Z',close:104,
  status:'게시값 변경',revisions:[{close:103,checked:now.toISOString()}]};
 const [{before,after}]=pairedVerdicts([v,v],now);
 assert.equal(before.n,1);
 assert.equal(before.hits,after.hits);
 assert.ok(before.error<after.error);
 assert.equal(v.close,104);
 assert.deepEqual(pairedVerdicts([v],new Date('2026-05-31')),[]);
 assert.deepEqual(pairedVerdicts([{...v,status:'재대조 보류'}],now),[]);
});

import {forwardPairs} from '../scripts/phase25-forward-pe.mjs';
test('dated forward multiples require two matching prior closes and expire by next Friday',()=>{
 const line=(d,v)=>[d,'100',v,...Array(9).fill(''),'https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_'+d.slice(5,7)+d.slice(8)+'26.pdf','','',''].join(',');
 const csv=['fecha,sp500_price,forward_pe,',line('2026-03-06',20),line('2026-03-13',19)].join('\n');
 const {pairs}=forwardPairs(csv,rows);
 assert.deepEqual([...pairs.keys()],['2026-03-16','2026-03-17','2026-03-18','2026-03-19']);
 assert.deepEqual(pairs.get('2026-03-16').signs,[-1]);
 for(const bad of [csv.replace('100','101'),csv.replace('031326','031226')])assert.equal(forwardPairs(bad,rows).pairs.size,0);
 for(const symbol of ['NDX','SPX'])for(const {early,older,previous,long,pooledStats:g} of Object.values(archiveWindow[symbol])){
  const blocks=[early,older,previous,long];
  assert.equal(g.n,blocks.reduce((n,b)=>n+b.n,0));
  assert.equal(g.declines.n,blocks.reduce((n,b)=>n+b.declines.n,0));
  assert.ok(g.n<=g.slots);
 }
});
test('single-user issue alert identifies missing or revised bases and clears after recovery',()=>{
 const condition={kind:'issueBlock',model:record.model,symbol:'NDX',horizon:20};
 const check=history=>decide(condition,{indices:new Map([['NDX',history]])},[],new Date('2026-06-01'),[record]);
 assert.match(check(rows.slice(2)).reason,/현재 게시 구간에 없음/);
 assert.match(check(rows.map((v,i)=>i===1?{...v,close:102}:v)).reason,/발행 100 .*현재 102/);
 assert.match(check(rows.filter((v,i)=>i!==3)).reason,/연속 종가/);
 assert.equal(check(rows).hit,false);
 assert.equal(check(rows.slice(0,7)).hit,false);
});

import {chipPairs,waferHistory} from '../scripts/phase25-chip-pairs.mjs';
test('memory evidence excludes conflict weeks, gaps and same day quotes',()=>{
 const dram=chipPairs([['2026-05-11',40],['2026-05-12',39],['2026-05-14',41]],'dram_price');
 assert.deepEqual([...dram.keys()],['2026-05-13']);
 const nand=chipPairs([['2026-11-09',14],['2026-11-16',14.238],['2026-11-23',13.786],['2026-11-30',12.659],['2026-12-07',10.069]],'nand_price');
 assert.deepEqual([...nand.keys()],['2026-12-10','2026-12-11','2026-12-12','2026-12-13','2026-12-14','2026-12-15']);
 for(const s of ['NDX','SPX'])for(const {pooledStats:g} of Object.values(archiveWindow[s])){
  assert.equal(g.risk.riseMiss+g.risk.flatMiss+g.risk.hit,g.declines.n);
  assert.equal(g.risk.hit,g.declines.scores[0].hits);
 }
});
test('missed downside uses independent original receipts, not corrected or future prices',()=>{
 const condition={kind:'worstDrop',model:record.model,symbol:'NDX',horizon:20,threshold:10};
 const receipt={record,date:rows.at(-1).date,checked:'2026-05-01T00:00:00.000Z',close:90,status:'게시값 변경',revisions:[{close:112,checked:'2026-05-02T00:00:00.000Z'}]};
 const check=v=>decide(condition,null,[],new Date('2026-06-01'),[],[v,v]);
 assert.equal(check(receipt).hit,true);
 assert.match(check(receipt).reason,/비중복 1건/);
 assert.equal(check({...receipt,close:91}).hit,false);
 assert.equal(check({...receipt,checked:'2026-07-01T00:00:00.000Z'}).hit,false);
 assert.equal(check({...receipt,record:{...record,values:[100,...Array(20).fill(95)]}}).hit,false);
});

import {monthlyNdx} from '../scripts/phase25-forward-pe.mjs';
test('monthly NDX estimates skip a complete month, gaps and expired observations',()=>{
 const input=['date,nasdaq100_forward_pe,source',...[11,12,2,3].map((m,i)=>
  (m>10?'2025-':'2026-0')+m+'-01,'+(21+i)+',trendonify_nasdaq100_forward_pe_monthly')].join('\n');
 const read=monthlyNdx(input);
 assert.equal(read('2026-01-31'),undefined);
 assert.equal(read('2026-02-01').date,'2025-12-31');
 assert.equal(read('2026-02-28').previousDate,'2025-11-30');
 assert.equal(read('2026-03-01'),undefined);
 assert.equal(read('2026-04-01'),undefined);
 assert.deepEqual(read('2026-05-31').signs,[1]);
 assert.equal(read('2026-06-01'),undefined);
 assert.throws(()=>monthlyNdx(input.replace('21,','0,')));
 for(const s of ['NDX','SPX'])for(const {pooledStats:g} of Object.values(archiveWindow[s])){
  assert.ok(g.evidence.none+g.evidence.minority<=g.declines.n);
  assert.ok(g.evidence.max<=1&&g.evidence.ndxPE<=g.n);
 }
});
test('three bullish issues need matching first maturities and an actual decline',()=>{
 const lineup=candidates.map(id=>models[id]);
 const peers=lineup.map((model,i)=>({...record,model,lineup,values:[100,...Array(20).fill(105+i)]}));
 const history=rows.map((v,i)=>i===21?{...v,close:91}:v);
 const receipts=peers.map(r=>({record:r,date:history.at(-1).date,status:'일치',close:91,checked:'2026-04-30T00:00:00.000Z'}));
 const check=list=>decide({symbol:'NDX',kind:'jointRise',horizon:20},
  {indices:new Map([['NDX',history]])},[],new Date('2026-06-01'),peers,list);
 assert.equal(check(receipts).hit,true);
 assert.equal(check(receipts.slice(1)).hit,false);
 assert.equal(check(receipts.map(v=>({...v,checked:'2026-07-01T00:00:00.000Z'}))).hit,false);
 const ranges=settledRanges(receipts);
 const [g]=rangeSummary([...ranges,...ranges]);
 assert.equal(g.allUp,1);
 assert.equal(g.missed,1);
 assert.equal(g.largest.change,-9);
 peers[0].values[20]=100;
 assert.equal(check(receipts).hit,false);
 peers[0].values[20]=110;
 receipts[1].status='게시값 변경';
 assert.equal(check(receipts).hit,false);
});

import {monthlySpx} from '../scripts/phase25-forward-pe.mjs';
test('monthly estimates keep ticker boundaries and expire after the delayed month',()=>{
 const csv='date,sp500_forward_pe,source\n2025-11-01,22,trendonify_sp500_forward_pe_monthly\n2025-12-01,21,trendonify_sp500_forward_pe_monthly';
 const read=monthlySpx(csv);
 assert.throws(()=>monthlyNdx(csv));
 assert.equal(read('2026-01-31'),undefined);
 assert.deepEqual(read('2026-02-03').signs,[-1]);
 assert.equal(read('2026-03-01'),undefined);
 for(const s of ['NDX','SPX'])for(const {pooledStats:g} of Object.values(archiveWindow[s])){
  const {recovered:v,spxWeekly,spxMonthly}=g.evidence;
  assert.ok(spxWeekly+spxMonthly<=g.n);
  assert.ok(v.dipped<=v.hits&&v.hits<=g.up);
  assert.ok(v.worst.asOf<v.worst.day&&v.worst.day<v.worst.date);
 }
});
test('interim loss is frozen at first maturity, not inferred for older receipts',()=>{
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const now=new Date('2026-06-01');
 const check=(low,end)=>{
  const indices=new Map([['NDX',rows.map((v,i)=>({...v,close:i===4?low:i===21?end:v.close}))]]);
  const list=settleIssues(store,[record],indices,now);
  const alert=decide({kind:'recovered',symbol:'NDX',model:record.model,horizon:20,threshold:10},{indices},[],now,[record],list);
  return {alert,list,summary:maturitySummary(list)[0].recovered};
 };
 const first=check(90,108);
 assert.equal(first.alert.hit,true);
 assert.equal(first.summary.worst.day,rows[4].date);
 const revision=check(91,108);
 assert.equal(revision.summary.worst.loss,10);
 assert.equal(revision.list[0].changedLow.close,91);
 assert.equal(revision.alert.hit,false);
 assert.equal(check(90,108).alert.hit,true);
 assert.equal(check(90,109).alert.hit,false);
 const [k]=data.keys(),legacy=JSON.parse(data.get(k));
 delete Object.values(legacy)[0].low;
 data.set(k,JSON.stringify(legacy));
 assert.equal(check(70,108).alert.hit,false);
 assert.equal(check(70,108).summary.hits,0);
});

test('wafer reposts only add compatible Mondays, conflicts break both adjacent pairs',()=>{
 const feed={name:'512Gb TLC',sec:'wafer_spot',kind:'spot',backfill:'web.archive.org (DRAMeXchange)',
  t:['2026-03-02','2026-03-09','2026-03-16','2026-03-23'],avg:[5,6,7,8],lo:[4,5,6,7],hi:[6,7,8,9]};
 const read=v=>waferHistory([['2026-03-02',5],['2026-03-09',5]],{items:{wafer_spot_512gb_tlc:v}},'2026-03-16');
 const result=read(feed);
 assert.deepEqual(result,{overlap:1,conflicts:1,rows:[['2026-03-02',5],['2026-03-16',7]]});
 assert.equal(chipPairs(result.rows,'nand_price').size,0);
 assert.throws(()=>read({...feed,kind:'contract'}));
 assert.throws(()=>read({...feed,hi:[1,7,8,9]}));
});

test('bullish decline alert uses latest reported close and frozen issue base only before maturity',()=>{
 const active=rows.slice(0,-1).map((v,i)=>i===20?{...v,close:95}:v);
 const check=(history,r=record)=>decide({kind:'bullDrop',symbol:'NDX',model:'A',horizon:20,threshold:5},
  {indices:new Map([['NDX',history]])},[],new Date('2026-06-01'),[r]);
 assert.equal(check(active).hit,true);
 assert.equal(check(active).issueDate,record.date);
 assert.equal(check(active,{...record,values:Array(21).fill(100)}).hit,false);
 assert.equal(check(active.filter((_,i)=>i!==3)).hit,false);
 assert.equal(check([...active,{...rows.at(-1),close:90}]).hit,false);
 assert.equal(check(rows.slice(0,-1)).hit,false);
});

import {creditPairs} from '../scripts/phase25-cdx-history.mjs';
test('CDX changes do not cross rolls or missing sessions and lag one session',()=>{
 const days=rows.slice(0,8).map(v=>v.date);
 const series=new Map([15,15,16,16,null,16,16,16].flatMap((s,i)=>s?[[days[i],{series:s,value:110-i}]]:[]));
 const pairs=creditPairs(days,series,'hy');
 assert.deepEqual([...pairs.keys()],[days[2],days[4],days[7]]);
 assert.deepEqual(pairs.get(days[2]).signs,[-1]);
 assert.equal(pairs.get(days[4]).series,16);
 assert.equal(pairs.get(days[4]).date,days[3]);
});

import {dramMonths} from '../scripts/phase25-chip-pairs.mjs';
import {holdLoss} from '../src/phase25/hold-loss.mjs';

test('monthly DDR5 only uses consecutive sufficiently spaced months after the waiting month',()=>{
 const name='DDR5 16Gb (2Gx8) 4800/5600';
 const item={name,kind:'spot',sec:'dram_spot',backfill:'memorypricechart.com (TrendForce)',
  t:['2026-01-02','2026-01-09','2026-02-02','2026-02-12','2026-03-02','2026-03-05'],
  avg:[8,10,7,9,6,6],hi:Array(6).fill(12),lo:Array(6).fill(5)};
 const check={dx:{src:['','https://www.dramexchange.com/'],g:[{k:'dram',kind:'spot',items:[{name,h:[['2026-01-02',12,5,8]]}]}]}};
 const run=(rows,csv='')=>dramMonths({items:{dram_spot_ddr5_16gb_2gx8_4800_5600:item}},rows,check,'2026-05-31',csv);
 const saved='2026-03-12,DDR5 16G (2Gx8) 4800/5600,dram,12,5,7,0,trendforce';
 assert.deepEqual(run([],saved).read('2026-05-01').signs,[-1]);
 assert.equal(run([],saved.replace('4800/5600','eTT')).stats.reused,0);
 assert.equal(run([],saved.replace('03-12','02-12')).stats.pairs,0);
 const {read,stats}=run([]);
 assert.equal(stats.confirmed,1);
 assert.equal(read('2026-03-31'),undefined);
 assert.deepEqual(read('2026-04-01').signs,[-1]);
 assert.equal(read('2026-05-01'),undefined);
 assert.equal(run([['2026-02-12',8]]).stats.pairs,0);
});

test('loss runs stop at ties and overlapping issues cannot trigger the two-maturity warning',()=>{
 const series=[...rows];
 while(series.length<43)series.push({date:nextIndexSession(series.at(-1).date),close:100});
 const receipt=i=>({record:{...record,date:series[i].date,created:series[i].date+'T22:00:00.000Z'},
  date:series[i+20].date,checked:series[i+20].date+'T22:00:00.000Z',close:100,status:'일치'});
 const check=list=>decide({kind:'holdLoss',symbol:'NDX',model:'A',horizon:20},{indices:new Map()},[],new Date('2026-07-01'),[],list);
 assert.equal(check([receipt(1),receipt(2)]).hit,false);
 assert.equal(check([receipt(21),receipt(2),receipt(1)]).hit,true);
 assert.equal(check([receipt(1),{...receipt(21),status:'게시값 변경'}]).hit,false);
 const sample={asOf:'2026-01-01',date:'2026-02-01',predicted:110,actual:100,base:100};
 const g=holdLoss([sample,{...sample,asOf:sample.date,date:'2026-03-01',actual:105}]);
 assert.equal(g.current,0);
 assert.equal(g.longest,1);
 assert.throws(()=>holdLoss([sample,sample]));
});

import {srfHistory} from '../scripts/phase25-srf-history.mjs';
test('SRF excludes tests, missing rounds and conflicts before pairing sessions',()=>{
 const days=['2026-05-26','2026-05-27','2026-05-28','2026-05-29'];
 const amount=(regular,test=0)=>({accepted_amount_usd_bn:regular+test,alert_eligible_accepted_amount_usd_bn:regular});
 const observations=days.map((date,i)=>{
  const test=i===1?.1:0;
  return {date,classification_complete:true,technical_exercise:false,has_technical_exercise:i===1,
   operation_count:i===1?3:2,exercise_operation_count:i===1?1:0,exercise_accepted_amount_usd_bn:test,
   released_at:date+'T17:46:00Z',...amount(0,test),breakdown:{treasury:amount(0,test),agency_debt:amount(0),agency_mbs:amount(0)}};
 });
 const meta={metric_id:'srf_accepted',unit:'USD bn',source:{source_id:'nyfed_markets'}};
 const old=structuredClone(observations[0]);
 observations[0].operation_count=1;
 const restore=()=>srfHistory({...meta,observations},[0,0].map(totalAmtAccepted=>({
  operationDate:days[0],operationType:'Repo',term:'Overnight',totalAmtAccepted
 })),days,days.at(-1),[],{...meta,observations:[old]});
 assert.equal(restore().stats.restored,1);
 old.classification_complete=false;
 assert.equal(restore().stats.restored,0);
 old.classification_complete=true;
 observations[0].accepted_amount_usd_bn=1;
 assert.equal(restore().stats.restored,0);
 observations[0]=old;
 const run=(checks=[])=>srfHistory({observations,metric_id:'srf_accepted',unit:'USD bn',source:{source_id:'nyfed_markets'}},checks,days,days.at(-1));
 assert.equal(run().stats.pairs,2);
 assert.deepEqual(run().read(days[2]).signs,[0]);
 assert.equal(run().read(days[1]),undefined);
 assert.equal(run([{operationType:'Repo',term:'Overnight',operationDate:days[1],totalAmtAccepted:0}]).stats.pairs,0);
 observations[1].operation_count=2;
 assert.equal(run().stats.pairs,0);
 observations[1].operation_count=3;
 observations[1].breakdown.treasury=amount(1);
 assert.equal(run().stats.pairs,0);
});

test('three-model hold alert excludes ties, mismatched batches and wrong maturity dates',()=>{
 const lineup=candidates.map(id=>models[id]);
 const peers=lineup.map((model,i)=>({...record,model,lineup,values:[100,...Array(20).fill(105+i)]}));
 const receipts=peers.map(r=>({record:r,date:rows.at(-1).date,status:'일치',close:100,checked:'2026-04-30T00:00:00.000Z'}));
 const check=()=>decide({symbol:'NDX',kind:'jointLoss',horizon:20},
  {indices:new Map([['NDX',rows]])},[],new Date('2026-06-01'),peers,receipts);
 assert.equal(check().hit,true);
 assert.equal(rangeSummary(settledRanges(receipts))[0].jointLosses,1);
 peers[0].values[20]=100;
 assert.equal(check().hit,false);
 peers[0].values[20]=102;
 peers[0].created=record.date+'T23:00:00.000Z';
 assert.equal(check().hit,false);
 peers[0].created=record.created;
 receipts.forEach(r=>r.date=rows.at(-2).date);
 assert.equal(settledRanges(receipts).length,0);
});

test('archived SRF rounds require both regular sessions and exact exercise time',()=>{
 const d='2025-10-08',amounts={'08:30':0,'10:30':1000000,'13:45':5000000};
 const checks=Object.values(amounts).map(totalAmtAccepted=>({operationDate:d,operationType:'Repo',term:'Overnight',totalAmtAccepted}));
 const run=a=>srfHistory({metric_id:'srf_accepted',unit:'USD bn',source:{source_id:'nyfed_markets'},observations:[
  {date:'2026-01-02',operation_count:2,exercise_operation_count:0,technical_exercise:false,has_technical_exercise:false,
   classification_complete:true,exercise_accepted_amount_usd_bn:0,released_at:'2026-01-02T18:46:00Z',
   accepted_amount_usd_bn:0,alert_eligible_accepted_amount_usd_bn:0,
   breakdown:Object.fromEntries(['treasury','agency_mbs','agency_debt'].map(k=>[k,{accepted_amount_usd_bn:0,alert_eligible_accepted_amount_usd_bn:0}]))}
 ]},checks,[],'2026-01-02',[{date:d,amounts:a}]);
 assert.equal(run(amounts).stats.earlier,1);
 assert.throws(()=>run({'08:30':0,'10:15':1000000,'13:45':5000000}));
 assert.throws(()=>run({...amounts,'13:45':0}));
});

test('correct direction but worse than holding uses the frozen close and excludes revisions from alerts',()=>{
 const now=new Date('2026-06-01');
 function scenario(predicted,actual,revised=actual){
  const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const r={...record,values:[100,...Array(20).fill(predicted)]};
  const market=close=>new Map([['NDX',[...rows.slice(0,-1),{...rows.at(-1),close}]]]);
  settleIssues(store,[r],market(actual),now);
  const indices=market(revised),list=settleIssues(store,[r],indices,now);
  const alert=decide({kind:'overshoot',symbol:'NDX',model:r.model,horizon:20,threshold:1},{indices},[],now,[r],list);
  return [maturitySummary(list,{nonOverlapping:true})[0].overshoots,alert.hit];
 }
 assert.deepEqual(scenario(110,102),[1,true]);
 assert.deepEqual(scenario(90,98),[1,true]);
 assert.deepEqual(scenario(110,105),[0,false]);
 assert.deepEqual(scenario(110,98),[0,false]);
 assert.deepEqual(scenario(110,100),[0,false]);
 assert.deepEqual(scenario(110,102,103),[1,false]);
});

import {freezeRank,periodRanks} from '../src/phase25/period-rank.mjs';
test('horizon ranking requires a usable sample and never backfills earlier issues',()=>{
 const source={asOf:'2026-03-02',ranking:[80,80,71,99,100].map((points,i)=>({
  id:String(i),stats:{NDX:[{h:20,points,ready:i!==3,n:i===4?0:7,hits:5}]}
 }))};
 assert.deepEqual(periodRanks('NDX',20,source).map(r=>r.rank),[1,1,3,null,null]);
 assert.equal(freezeRank('NDX',20,'0','2026-02-27',source),undefined);
 assert.equal(freezeRank('NDX',20,'2',record.date,source).rank,3);
});
test('period leader alert requires original, consistent ranks and an unchanged receipt',()=>{
 const lineup=candidates.map(id=>models[id]);
 const peers=lineup.map((model,i)=>({...record,model,lineup,periodRank:{
  asOf:'2026-03-02',symbol:'NDX',horizon:20,rank:i+1,n:12,hits:8,points:70-i
 }}));
 const receipts=peers.map(r=>({record:r,date:rows.at(-1).date,status:'일치',close:100,checked:'2026-04-30T00:00:00.000Z'}));
 const check=()=>decide({symbol:'NDX',kind:'leaderLoss',horizon:20},
  {indices:new Map([['NDX',rows]])},[],new Date('2026-06-01'),peers,receipts);
 assert.equal(check().hit,true);
 assert.equal(rangeSummary(settledRanges(receipts))[0].leaderLosses,1);
 receipts[0].status='변경';
 assert.equal(check().hit,false);
 receipts[0].status='일치';
 peers[1].periodRank.asOf='2026-03-01';
 assert.equal(check().hit,false);
 peers[1].periodRank=peers[0].periodRank;
 assert.equal(check().hit,false);
 const legacy={...peers[0],periodRank:undefined};
 assert.equal(restoredIssues(JSON.stringify([peers[0],legacy])).records[0].periodRank,undefined);
 peers[1].periodRank=undefined;
 assert.equal(check().hit,false);
});
test('stored overnight awards require matching amounts, operation counts and no exercise notice',()=>{
 const days=['2025-06-24','2025-06-25','2025-06-26','2025-06-27','2025-06-30'];
 const url='https://www.newyorkfed.org/markets/desk-operations/repo';
 const stored={url,unit:'USD 백만',basis:'모든 담보 overnight repo 낙찰 합계 · 시험 포함',
  rows:days.map((date,i)=>({date,value:i<2?1:2,sourceUrl:url,estimated:false}))};
 const ops=days.flatMap((operationDate,i)=>Array(i<2?1:2).fill({operationDate,term:'Overnight',operationType:'Repo',totalAmtAccepted:1e6}));
 const run=()=>srfHistory({metric_id:'srf_accepted',unit:'USD bn',source:{source_id:'nyfed_markets'},observations:[]},
  ops,days,days.at(-1),[],null,stored);
 assert.equal(run().stats.pairs,2);
 assert.equal(run().read(days[3]),undefined);
 stored.rows[1].estimated=true;
 stored.rows[2].value=3;
 assert.equal(run().stats.pairs,0);
});

import {firstRankSummary,saveLeaders} from '../src/phase25/period-leaders.mjs';
test('overall horizon winner can be outside the three and never derives a rank from current results',()=>{
 const r={...record,model:models.consensus,periodRank:{symbol:'NDX',horizon:20,asOf:'2026-03-02',rank:1,n:12,hits:8,points:70}};
 const receipt={record:r,date:rows.at(-1).date,status:'일치',close:100,checked:'2026-04-30T00:00:00.000Z'};
 const check=()=>decide({symbol:'NDX',kind:'firstRankLoss',horizon:20},
  {indices:new Map([['NDX',rows]])},[],new Date('2026-06-01'),[r],[receipt]);
 assert.equal(check().focusModel,models.consensus);
 const [summary]=firstRankSummary([receipt,receipt]);
 assert.equal(summary.n,1);
 assert.equal(summary.up,0);
 assert.equal(summary.error,10);
 assert.equal(summary.hold,0);
 assert.equal(summary.roleCount,0);
 receipt.status='게시값 변경';
 assert.equal(check().hit,false);
 assert.equal(firstRankSummary([receipt])[0].changed,1);
 receipt.status='일치';
 r.periodRank.rank=2;
 assert.equal(check().hit,false);
 delete r.periodRank;
 assert.deepEqual(firstRankSummary([receipt]),[]);
 assert.equal(check().hit,false);
});
test('personal winner preview cannot be saved on a different index or later session',()=>{
 const preview=[{ready:true,symbol:'NDX',day:rows[1].date}];
 assert.throws(()=>saveLeaders('SPX',rows.slice(0,2),null,{},preview),/재계산/);
 assert.throws(()=>saveLeaders('NDX',rows,null,{},preview),/재계산/);
});

import {priorLeader} from '../scripts/phase25-leader-replay.mjs';
test('historical leaders exclude unclosed results, current holds and duplicate intervals',()=>{
 const closed={asOf:'2026-01-02',date:'2026-02-02',correct:true,error:1,holdError:3};
 const future={...closed,asOf:closed.date,date:'2026-03-03',error:100,correct:false};
 const a={id:'risk',horizon:20,ready:true,samples:[closed,future]};
 const b={...a,id:'path',samples:[{...closed,error:2}]};
 const rank=()=>priorLeader([a,b],20,closed.asOf,closed.date);
 assert.deepEqual(rank().map(r=>[r.id,r.n]),[['risk',1]]);
 a.ready=false;
 assert.equal(rank()[0].id,'path');
 a.ready=true;
 b.samples=[closed];
 assert.equal(rank().length,2);
 a.samples.push(closed);
 assert.throws(rank,/중복/);
});
test('period winner due alert requires a frozen first place and the complete live path',()=>{
 const r={...record,model:models.consensus,periodRank:{symbol:'NDX',horizon:20,asOf:'2026-03-02',rank:1,n:12,hits:8,points:70}};
 const check=history=>decide({symbol:'NDX',kind:'firstRankDue',horizon:20},
  {indices:new Map([['NDX',history]])},[],new Date('2026-06-01'),[r]);
 const history=rows.slice(0,-1);
 assert.equal(check(history).focusModel,models.consensus);
 assert.equal(check(rows).hit,false);
 assert.equal(check(history.filter((_,i)=>i!==4)).hit,false);
 r.periodRank.rank=2;
 assert.equal(check(history).hit,false);
 delete r.periodRank;
 assert.equal(check(history).hit,false);
});

import {archiveLeaders} from '../src/analysis/archive-leaders.mjs';
import {cdxReference} from '../src/analysis/cdx-reference.mjs';
test('archived leaders separate excluded windows and actual declines',()=>{
 for(const [symbol,g] of Object.entries(archiveLeaders)){
  assert.deepEqual(g.periods.map(v=>v.h),[20,60,120,240]);
  for(const v of g.periods){
   assert.equal(v.n+v.held+v.ties,5280/v.h);
   assert.equal(Object.values(v.wins).reduce((s,n)=>s+n,0),v.n);
   assert.equal(v.consensus.usage[symbol==='NDX'?'nasdaq100':'sp500'],v.consensus.n);
   assert.ok(v.falls>0&&v.hit<=v.falls&&v.falls+v.up<=v.n);
   assert.ok(v.fallError>=0&&v.fallHold>0);
  }
 }
 for(const v of Object.values(cdxReference))assert.ok(v.days>v.n&&v.n>v.same&&v.same>0);
});
test('missed declines require original first place and matching latest settlement',()=>{
 const r={...record,model:models.consensus,periodRank:{symbol:'NDX',horizon:20,asOf:'2026-03-02',rank:1,n:12,hits:8,points:70}};
 const receipt={record:r,date:rows.at(-1).date,status:'일치',close:90,checked:'2026-04-30T00:00:00.000Z'};
 const check=()=>decide({symbol:'NDX',kind:'firstRankDrop',horizon:20},{indices:new Map([['NDX',[...rows.slice(0,-1),{...rows.at(-1),close:receipt.close}]]])},[],new Date('2026-06-01'),[r],[receipt]);
 const [s]=firstRankSummary([receipt,receipt]);
 assert.equal(s.falls,1);
 assert.equal(s.worst.fall,10);
 assert.equal(s.unprovenFalls,undefined);
 r.rankWindow={symbol:r.symbol,h:20,model:r.model,date:r.date,asOf:'2026-03-02',earlier:'2026-02-13',a:1,b:4,n:100,m:101,
  history:{from:'2004-02-05',boundary:'2015-07-16',n:110,rank:5,past:{hits:0,falls:2},recent:{hits:0,falls:4}}};
 assert.match(check().reason,/비중복 모의 210건 · 하락 적중 0\/6건/);
 const [frozen]=firstRankSummary([receipt,receipt]);
 assert.deepEqual([frozen.unprovenFalls,frozen.repeatMiss],[1,1]);
 r.rankWindow.history.past.hits=1;
 assert.equal(firstRankSummary([receipt])[0].unprovenFalls,undefined);
 assert.equal(check().focusModel,r.model);
 receipt.status='변경';
 assert.equal(check().hit,false);
 receipt.status='일치';
 receipt.close=100;
 assert.equal(check().hit,false);
 receipt.close=90;
 r.values=[100,...Array(20).fill(100)];
 assert.equal(check().hit,true);
 r.periodRank.rank=2;
 assert.equal(check().hit,false);
 r.periodRank.rank=1;
 r.values=[100,...Array(20).fill(95)];
 assert.equal(check().hit,false);
 assert.equal(firstRankSummary([receipt])[0].fallHits,1);
});

import {dipObservations,observeDip,dipOutcomes,reboundObservations as readRebounds} from '../src/phase25/rebound-observations.mjs';
test('leader dip uses continuous pre-maturity closes and freezes the first low separately',()=>{
 const r={...record,model:models.consensus,periodRank:{symbol:'NDX',horizon:20,asOf:'2026-03-02',rank:1,n:12,hits:8,points:70}};
 const history=rows.slice(0,6).map((p,i)=>({...p,close:i===3||i===5?95:100}));
 const check=(path=history,stamp=history.at(-1).date)=>decide({symbol:'NDX',kind:'firstRankDip',horizon:20},
  {indices:new Map([['NDX',path]])},[],new Date(stamp+'T22:00:00Z'),[r]);
 assert.equal(check().focusModel,r.model);
 assert.ok(check().reason.includes(rows[3].date));
 assert.equal(check(history.slice(0,-1)).hit,false);
 assert.equal(check(history.filter((_,i)=>i!==3)).hit,false);
 assert.equal(check(history,rows.at(-1).date).hit,false);
 r.periodRank.rank=2;
 assert.equal(check().hit,false);
 r.periodRank.rank=1;
 const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 const now=new Date(history.at(-1).date+'T22:00:00Z');
 const first=observeDip(storage,check(),now);
 assert.equal(first.day,history.at(-1).date);
 assert.deepEqual(observeDip(storage,check(),new Date(+now+60000)),first);
 assert.equal(observeDip(storage,check(),new Date('2026-05-01')),undefined);
 assert.deepEqual(readRebounds(storage),[]);
 const seen=dipObservations(storage);
 assert.equal(seen.length,1);
 const pathToMaturity=[...history,...rows.slice(6)];
 const receipt=settleIssues(storage,[r],new Map([['NDX',pathToMaturity]]),new Date('2026-05-01'))[0];
 const matched=path=>dipOutcomes([r],new Map([[r,receipt]]),path,seen)[0].match;
 assert.equal(matched(pathToMaturity),true);
 assert.equal(matched(rows),false);
 const summary=path=>firstRankSummary(settleIssues(storage,[r],new Map([['NDX',path]]),new Date('2026-05-01')))[0].dips;
 assert.deepEqual(summary([...history,...rows.slice(6)]),{n:1,breach:1,down:0,caught:0});
 assert.equal(summary(rows).breach,1);
 for(const g of Object.values(archiveLeaders))for(const v of g.periods){
  assert.equal(v.dips.down,v.falls-v.hit);
  assert.ok(v.dips.caught<=v.dips.down&&v.dips.caught<=v.dips.breach);
  if(v.h===240)assert.equal(v.fallCases.length,v.falls);
 }
});

import {dailyInputs} from '../src/analysis/daily-inputs.mjs';
import {recoveryPath,baselinePath} from '../src/phase25/leader-dip.mjs';
test('daily input coverage and recovery groups reconcile without pooling outcomes',()=>{
 for(const [symbol,terms] of Object.entries(dailyInputs)){
  assert.deepEqual(terms.map(t=>t.h),[20,60,120,240]);
  for(const term of terms){
   assert.equal(term.extended.from,term.from);
   assert.equal(term.extended.through,term.through);
   if(term.h!==60)continue;
   const {days,usage}=term.restored;
   assert.equal(term.ready+days,240);
   assert.equal(usage[symbol==='NDX'?'nasdaq100':'sp500'],days);
   for(const [key,n] of Object.entries(usage)){
    assert.ok(n>0&&n<=days&&n<=term.extended.usage[key].n);
    assert.ok(n+term.usage[key].n<=240);
   }
  }
  for(const d of terms.flatMap(t=>t.extended?[t,t.extended]:[t])){
  assert.equal(d.ready+d.inputShort+d.caseShort,240);
   assert.equal(Object.keys(d.usage).length,47);
   assert.equal(d.through,archiveLeaders[symbol].asOf);
   assert.ok(d.ready<=240&&d.ready>=0);
   for(const row of Object.values(d.usage)){
    assert.ok(row.n+row.short<=d.ready);
    if(row.nearest){
     assert.ok(row.short>0&&row.nearest.comparable<row.nearest.minimum);
     assert.ok(d.from<=row.nearest.date&&row.nearest.date<=d.through);
    }
    if(row.n)assert.ok(d.from<=row.first&&row.first<=row.last&&row.last<=d.through);
   }
  }
  for(const {recovery,dips} of archiveLeaders[symbol].periods){
   assert.ok(recovery.n<=dips.breach&&recovery.relapse<=dips.caught);
   assert.ok(recovery.n-recovery.relapse<=dips.breach-dips.caught);
  }
 }
});
test('first recovery after an observed dip requires an intact, still open issue',()=>{
 const r={...record,model:models.consensus,periodRank:{symbol:'NDX',horizon:20,asOf:'2026-03-02',rank:1,n:12,hits:8,points:70}};
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const path=rows.map((p,i)=>({...p,close:i===3?95:i===4?93:100}));
 const check=(kind,i,history=path,storage=store)=>decide({kind,horizon:20,symbol:'NDX'},
  {indices:new Map([['NDX',history.slice(0,i+1)]])},[],new Date(rows[i].date+'T22:00:00Z'),[r],[],storage);
 const recovery='firstRankRecovery';
 assert.equal(check(recovery,5).hit,false);
 const first=observeDip(store,check('firstRankDip',3),new Date(rows[3].date+'T22:00:00Z'));
 assert.equal(check(recovery,4).hit,false);
 assert.equal(check(recovery,5).focusModel,r.model);
 assert.equal(check(recovery,6).hit,false);
 assert.equal(check(recovery,5,rows).hit,false);
 assert.equal(check(recovery,5,path,{getItem:()=>JSON.stringify([{...first,checked:rows[5].date+'T22:00:00.000Z'}])}).hit,false);
 const receipt=settleIssues(store,[r],new Map([['NDX',path]]),new Date('2026-05-01'))[0];
 const outcome=dipOutcomes([r],new Map([[r,receipt]]),path,[first])[0];
 assert.equal(outcome.recovery.sessions,2);
 assert.deepEqual(outcome.recovery,recoveryPath(100,path));
 r.periodRank.rank=2;
 assert.equal(check(recovery,5).hit,false);
});

test('a saved rank keeps its own error benchmark and never scores legacy issues against newer studies',()=>{
 const stats={h:20,n:12,hits:8,up:7,ready:true,error:3,hold:4,points:70};
 const source={asOf:rows[0].date,ranking:[{id:'consensus',stats:{NDX:[stats]}}]};
 const r={...record,model:models.consensus,periodRank:freezeRank('NDX',20,'consensus',record.date,source)};
 stats.error=6;
 assert.equal(r.periodRank.error,3);
 const receipt={record:r,date:rows.at(-1).date,status:'일치',close:100,checked:'2026-04-30T00:00:00.000Z'};
 const alert=()=>decide({symbol:'NDX',kind:'firstRankLoss',horizon:20},{indices:new Map([['NDX',rows]])},[],new Date('2026-05-01'),[r],[receipt]);
 assert.match(alert().reason,/모의 평균 1.000%p 작음 · 이번 최초 만기 10.000%p 큼/);
 const [g]=firstRankSummary([receipt,receipt]);
 assert.deepEqual([g.n,g.priorBetter,g.reversed],[1,1,1]);
 delete r.periodRank.error;
 assert.equal(firstRankSummary([receipt])[0].priorBetter,0);
 assert.doesNotMatch(alert().reason,/모의 평균/);
 assert.equal(alert().hit,true);
});

import {rankPairs,pairSummary} from '../src/phase25/rank-pairs.mjs';
test('single first and second places need a simultaneous, matching, unrevised maturity',()=>{
 const receipt=rank=>({record:{...record,model:rank===1?models.consensus:models.path,
  values:[100,...Array(20).fill(rank===1?110:103)],periodRank:{symbol:'NDX',horizon:20,asOf:rows[0].date,rank,n:12,hits:8,points:70-rank}},
  status:'일치',date:rows.at(-1).date,close:100,checked:'2026-04-30T00:00:00.000Z'});
 const a=receipt(1),b=receipt(2);
 const check=()=>decide({symbol:'NDX',kind:'rankUpset',horizon:20},{indices:new Map([['NDX',rows]])},[],new Date('2026-05-01'),[],[b,a]);
 assert.equal(check().focusModel,a.record.model);
 assert.equal(check().hit,true);
 const pairs=rankPairs([b,a]);
 assert.equal(pairSummary([...pairs,...pairs])[0].secondWins,1);
 assert.equal(rankPairs([a,b,b]).length,0);
 b.status='게시값 변경';
 assert.equal(check().hit,false);
 b.status='일치';
 b.record.periodRank.rank=1;
 assert.equal(check().hit,false);
 b.record.periodRank.rank=2;
 b.record.created=record.date+'T22:00:01.000Z';
 assert.equal(check().hit,false);
});
test('five candidate archive comparison keeps common origins and direct counts separate',()=>{
 for(const g of Object.values(archiveLeaders))for(const {h,common:c} of g.periods){
  assert.ok(c.n>0&&c.n<=5280/h&&c.falls+c.up<=c.n);
  assert.equal(new Set(c.scores.map(s=>s.id)).size,5);
  assert.ok(c.scores.every((s,i)=>s.hits<=c.n&&s.fallHits<=c.falls&&(!i||s.error>=c.scores[i-1].error)));
  assert.ok(Object.values(c.usage).every(n=>n>0&&n<=c.n));
 }
});

import {issuePairs,pairInputs} from '../src/phase25/rank-pairs.mjs';
test('opposing rank alert requires a fresh simultaneous issue and matching base',()=>{
 const a={...record,model:models.consensus,periodRank:{symbol:'NDX',horizon:20,asOf:rows[0].date,rank:1,n:12,hits:8,points:70}};
 const b={...a,model:models.path,periodRank:{...a.periodRank,rank:2,points:69},values:[100,...Array(20).fill(90)]};
 const hit=(stamp=a.created)=>decide({symbol:'NDX',horizon:20,kind:'rankSplit'},
  {indices:new Map([['NDX',rows.slice(0,2)]])},[],new Date(stamp),[a,b]).hit;
 assert.equal(hit(),true);
 assert.equal(pairInputs(issuePairs([a,b])[0]),null);
 assert.equal(hit(a.date+'T21:59:59Z'),false);
 assert.equal(hit(rows[2].date+'T17:00:00Z'),false);
 b.values[20]=100;
 assert.equal(hit(),false);
 b.values[20]=90;
 b.values[0]=101;
 assert.equal(hit(),false);
 b.values[0]=100;
 b.periodRank.points=70;
 assert.equal(hit(),false);
 b.periodRank.points=69;
 b.created=a.date+'T22:00:01.000Z';
 assert.equal(hit(b.created),false);
});
test('each eligible historical pair has a shared index and one direction group',()=>{
 for(const g of Object.values(archiveLeaders))for(const {h,pair:p} of g.periods){
  const n=Object.values(p.directions).reduce((s,v)=>s+v.n,0);
  assert.equal(n+p.skipped,5280/h);
  assert.ok(Object.values(p.shared).includes(n));
  const v=p.directions.opposite;
  assert.equal(v.first+v.second+v.bothMissed,v.n);
 }
});

test('joint bullish miss uses only matching first-observed closes for both places',()=>{
 const receipts=[1,2].map(rank=>({record:{...record,model:rank===1?models.consensus:models.path,
  periodRank:{symbol:'NDX',horizon:20,asOf:rows[0].date,rank,n:12,hits:8,points:70-rank}},
  status:'일치',date:rows.at(-1).date,close:95,checked:'2026-04-30T00:00:00.000Z'}));
 const check=(close=95)=>decide({symbol:'NDX',kind:'pairFall',horizon:20},
  {indices:new Map([['NDX',[...rows.slice(0,-1),{...rows.at(-1),close}]]])},[],new Date('2026-05-01'),[],receipts);
 assert.equal(check().hit,true);
 assert.equal(pairSummary(rankPairs(receipts))[0].missedFalls,1);
 assert.equal(check(96).hit,false);
 receipts[1].status='게시값 변경';
 assert.equal(check().hit,false);
 receipts[1].status='일치';
 receipts[1].record.values=[100,...Array(20).fill(100)];
 assert.equal(check().hit,false);
 assert.equal(pairSummary(rankPairs(receipts))[0].missedFalls,0);
});

import {factorArchive} from '../src/analysis/factor-archive.mjs';
test('archived factor study compares four candidates at shared disjoint maturities',()=>{
 for(const symbol of ['NDX','SPX']){
  assert.deepEqual(factorArchive[symbol].periods.map(v=>v.h),[20,60,120,240]);
  for(const v of factorArchive[symbol].periods){
   assert.equal(new Set(v.scores.map(s=>s.id)).size,4);
   assert.ok(v.n>0&&v.falls<=v.n&&v.n<=2880/v.h);
   assert.ok(v.scores.every((s,i)=>s.hits<=v.n&&s.fallHits<=Math.min(v.falls,s.hits)&&(!i||s.error>=v.scores[i-1].error)));
   for(const r of v.usage){
    assert.ok(r.primary<=720/v.h&&r.extended<=720/v.h&&r.total>=v.n&&r.total<=2880/v.h);
    assert.ok(!r.inputs.includes('gold')&&r.inputs.includes('us10y'));
   }
  }
 }
});

test('both ranked issues must strictly lose to the frozen base at maturity',()=>{
 const receipts=[1,2].map(rank=>({record:{...record,model:rank===1?models.consensus:models.path,
  periodRank:{symbol:'NDX',horizon:20,asOf:rows[0].date,rank,n:12,hits:8,points:70-rank}},
  status:'일치',date:rows.at(-1).date,close:103,checked:'2026-04-30T00:00:00.000Z'}));
 const check=()=>decide({symbol:'NDX',kind:'pairLoss',horizon:20},
  {indices:new Map([['NDX',[...rows.slice(0,-1),{...rows.at(-1),close:103}]]])},[],new Date('2026-05-01'),[],receipts);
 assert.equal(check().hit,true);
 assert.equal(pairSummary(rankPairs(receipts))[0].bothLost,1);
 receipts[1].record.values=[100,...Array(20).fill(106)];
 assert.equal(check().hit,false);
 assert.equal(pairSummary(rankPairs(receipts))[0].better2,0);
 receipts[1].record.values[20]=105;
 assert.equal(pairSummary(rankPairs(receipts))[0].better2,1);
 receipts[1].status='게시값 변경';
 assert.equal(rankPairs(receipts).length,0);
 assert.equal(check().hit,false);
});

test('nine model comparison is a subset of four factor origins with shared index evidence',()=>{
 for(const symbol of ['NDX','SPX'])for(const v of factorArchive[symbol].periods){
  const c=v.comparison;
  assert.ok(c.n>0&&c.n<=v.n&&c.falls<=v.falls);
  assert.equal(new Set(c.scores.map(s=>s.id)).size,9);
  assert.equal(c.usage[symbol==='NDX'?'nasdaq100':'sp500'],c.n);
  assert.ok(Object.values(c.usage).every(n=>n>0&&n<=c.n));
  assert.ok(c.scores.every((s,i)=>s.better<=c.n&&s.hits<=c.n&&s.fallHits<=c.falls&&(!i||s.error>=c.scores[i-1].error)));
 }
});

import {caseBalance,caseLabel} from '../src/phase25/case-balance.mjs';
test('saved case outcomes retain flat observations and exclude disputed counts',()=>{
 const cases=[0,5,2].map(v=>({futurePathPct:Array(20).fill(v)}));
 const r={...record,model:models.consensus,caseBalance:caseBalance(cases,20),
  periodRank:{symbol:'NDX',horizon:20,asOf:rows[0].date,rank:1,n:12,hits:8,points:70}};
 assert.match(caseLabel(r),/상승 2 .*하락 0 .*보합 1/);
 const alert=(issue,now=r.created)=>decide({symbol:'NDX',horizon:20,kind:'noFallCase'},
  {indices:new Map([['NDX',rows.slice(0,2)]])},[],new Date(now),[issue]).hit;
 assert.equal(alert(r),true);
 assert.equal(alert(r,rows[2].date+'T17:00:00Z'),false);
 assert.equal(alert({...r,caseBalance:{n:3,up:2,down:1}}),false);
 assert.equal(alert({...r,caseBalance:{n:3,up:4,down:0}}),false);
 const copy=restoredIssues(JSON.stringify([r,{...r,caseBalance:undefined}])).records[0];
 assert.equal(alert(copy),false);
 const summary=issue=>maturitySummary([{record:issue,close:90,date:rows.at(-1).date,checked:'2026-06-01T00:00:00.000Z',status:'일치'}],{nonOverlapping:true})[0];
 assert.equal(summary(r).noFallMiss,1);
 assert.equal(summary(copy).documented,undefined);
});
test('shared model outcomes distinguish minority cases and false alarms',()=>{
 for(const symbol of ['NDX','SPX'])for(const {comparison:c} of factorArchive[symbol].periods){
  for(const s of c.scores){
   const a=s.audit;
   assert.ok(a.calls>=s.fallHits&&a.calls+a.flat<=c.n);
   assert.ok(a.none+a.minority<=c.falls&&a.peak>=0&&a.peak<=1);
   assert.ok(a.upHits<=a.up&&a.up+c.falls<=c.n);
  }
  for(const [id,n] of Object.entries(c.short))assert.ok(n+(c.usage[id]??0)<=c.n);
 }
});

import {rankWindow,savedWindow,splitTop} from '../src/phase25/rank-window.mjs';
import {shiftedArchive} from '../src/analysis/shifted-archive.mjs';
test('offset windows stay separate and never supply later evidence to an old issue',()=>{
 for(const symbol of ['NDX','SPX'])for(const {h,comparison:c,asOf} of shiftedArchive[symbol].periods){
  assert.ok(c.n>0&&c.n<=2880/h&&c.scores.length===9);
  for(const row of c.scores){
   assert.equal(rankWindow(symbol,h,row.id,asOf),undefined);
   const w=rankWindow(symbol,h,row.id,'2026-12-29');
   assert.equal(w.earlier,asOf);
   assert.equal(w.m,c.n);
   assert.ok(w.b>=1&&w.b<=9);
  }
  for(const [key,n] of Object.entries(c.short))assert.ok(n+(c.usage[key]??0)<=c.n);
 }
});
test('only frozen top-three disagreement triggers an alert and a separate maturity count',()=>{
 const r={...record,model:models.consensus,periodRank:{symbol:'NDX',horizon:20,asOf:rows[0].date,rank:1,n:12,hits:8,points:70}};
 const w={symbol:r.symbol,h:r.horizon,model:r.model,date:r.date,asOf:rows[0].date,earlier:'2026-02-13',a:3,b:4,n:100,m:101};
 const issue={...r,rankWindow:w};
 const check=(v,stamp=r.created)=>decide({symbol:'NDX',kind:'windowSplit',horizon:20},
  {indices:new Map([['NDX',rows.slice(0,2)]])},[],new Date(stamp),[v]).hit;
 assert.equal(check(issue),true);
 assert.equal(check(r),false);
 assert.equal(check(issue,rows[2].date+'T17:00:00Z'),false);
 assert.equal(check({...issue,rankWindow:{...w,b:3}}),false);
 assert.equal(check({...issue,rankWindow:{...w,asOf:rows[2].date}}),false);
 const restored=restoredIssues(JSON.stringify([issue,{...issue,rankWindow:{...w,a:5}}])).records[0];
 assert.equal(splitTop(savedWindow(restored)),false);
 assert.deepEqual(restored.periodRank,r.periodRank);
 const receipt={record:issue,close:90,date:rows.at(-1).date,checked:'2026-06-01T00:00:00.000Z',status:'일치'};
 const [g]=firstRankSummary([receipt,receipt]);
 assert.deepEqual([g.n,g.windows,g.split,g.splitLoss],[1,1,1,1]);
});

import {rrpOverlap} from '../scripts/phase25-rrp-overlap.mjs';
import {rrpReview} from '../src/analysis/rrp-review.mjs';
import {bothBetter,holdMargins} from '../src/phase25/rank-window.mjs';

test('weekly balance checks keep unmatched days and breaks out of comparisons',()=>{
 const days=['2026-01-07','2026-01-14','2026-01-21','2026-01-28'];
 const awards=days.map((date,i)=>({date,value:i+1,estimated:false,sourceUrl:'https://fred.stlouisfed.org/series/RRPONTSYD'}));
 const csv=['series_id,date,value',...days.map((day,i)=>'WLRRAOL,'+day+','+(i===1?3:i+1))].join('\n');
 const r=rrpOverlap(csv,[awards[0],awards[1],awards[3]]);
 assert.deepEqual([r.matched,r.equal,r.pairs,r.same],[3,2,1,1]);
 assert.throws(()=>rrpOverlap(csv.replace('2026-01-14','2026-01-15'),awards));
 assert.deepEqual(rrpReview.differences,[{date:'2024-10-16',delta:43}]);
});

test('two archived advantages must both be positive and frozen before a maturity alert',()=>{
 const group=error=>({hold:2,scores:[{id:'trend',error}]});
 const r={...record,model:models.trend,periodRank:{symbol:'NDX',horizon:20,asOf:rows[0].date,rank:1,n:12,hits:8,points:70}};
 const w={symbol:r.symbol,h:r.horizon,model:r.model,date:r.date,asOf:rows[0].date,earlier:'2026-02-13',a:1,b:4,n:100,m:101};
 r.rankWindow=w;
 const v={record:r,close:100,date:rows.at(-1).date,checked:'2026-04-30T00:00:00.000Z',status:'일치'};
 const check=()=>decide({symbol:'NDX',horizon:20,kind:'windowLoss'},{indices:new Map([['NDX',rows]])},[],new Date('2026-05-01'),[],[v]).hit;
 assert.equal(check(),false);
 w.margins=holdMargins(group(1),group(2),'trend');
 assert.equal(check(),false);
 w.margins=holdMargins(group(1),group(1.99),'trend');
 assert.equal(bothBetter(w),true);
 assert.equal(check(),true);
 const [g]=firstRankSummary([v,v]);
 assert.deepEqual([g.compared,g.bothBetter,g.bothReversed],[1,1,1]);
 v.status='게시값 변경';
 assert.equal(check(),false);
});

import {priorArchive} from '../src/analysis/prior-archive.mjs';
import {separateHistory,fallRecord} from '../src/phase25/rank-window.mjs';

test('earlier maturities end at the first base origin and exclude the shifted window',()=>{
 for(const symbol of ['NDX','SPX'])for(const {h,comparison:c,asOf} of priorArchive[symbol].periods){
  assert.equal(asOf,'2015-07-16');
  assert.equal(c.scores.length,9);
  for(const s of c.scores){
   const w=rankWindow(symbol,h,s.id,'2026-12-29');
   assert.equal(w.history.boundary,asOf);
   const history=separateHistory(w);
   assert.equal(history.n,c.n+w.n);
   assert.equal(history.hits,s.fallHits+w.history.recent.hits);
   if(h===240)assert.deepEqual([history.n,history.hits],[symbol==='NDX'?23:22,0]);
   assert.equal(fallRecord({...w,history:undefined}),'');
   assert.equal(separateHistory({...w,history:{...w.history,boundary:w.asOf}}),undefined);
   assert.equal(separateHistory({...w,history:{...w.history,past:{hits:1,falls:0}}}),undefined);
  }
  for(const [key,n] of Object.entries(c.short))assert.ok(n+(c.usage[key]??0)<=c.n);
 }
});

test('new issue warning requires observed declines, no hits and a nonnegative outlook',()=>{
 const r={...record,model:models.consensus,periodRank:{symbol:'NDX',horizon:20,asOf:rows[0].date,rank:1,n:12,hits:8,points:70}};
 const history={from:'2004-02-05',boundary:'2015-07-16',n:110,rank:5,past:{hits:0,falls:2},recent:{hits:0,falls:0}};
 r.rankWindow={symbol:r.symbol,h:20,model:r.model,date:r.date,asOf:rows[0].date,earlier:'2026-02-13',a:3,b:4,n:100,m:101,history};
 const check=(stamp=r.created)=>decide({symbol:'NDX',kind:'missedAll',horizon:20},
  {indices:new Map([['NDX',rows.slice(0,2)]])},[],new Date(stamp),[r]).hit;
 assert.equal(check(),true);
 assert.equal(check(rows[2].date+'T17:00:00Z'),false);
 history.past.hits=1;
 assert.equal(check(),false);
 history.past={hits:0,falls:0};
 assert.equal(check(),false);
 history.past.falls=1;
 r.values=[100,...Array(20).fill(95)];
 assert.equal(check(),false);
});

import {earlyIndex} from '../scripts/phase25-early-index.mjs';
import {pooledStudy,frozenPool} from '../src/phase25/rank-window.mjs';

test('early closes require concordance at both ends and stop at the original series',()=>{
 const days=['2006-06-28','2006-06-29','2006-06-30','2006-07-03'];
 const data=new Map(days.map((date,i)=>[date,100+i]));
 const edge={date:days[3],value:103};
 const r=earlyIndex(days,[data,data,new Map([[days[1],101.01]])],edge,'DJI',()=>42);
 assert.equal(r.used,3);
 assert.equal(r.pairs,1);
 assert.equal(r.read(days[2]),undefined);
 assert.deepEqual(r.read(days[3]).signs,[1]);
 assert.equal(r.read('2006-07-05'),42);
 assert.throws(()=>earlyIndex(days,[data,data],{...edge,value:102},'DJI',()=>42));
});

test('pooled ranks weight the two disjoint samples and are frozen for alerts and receipts',()=>{
 for(const symbol of ['NDX','SPX'])for(const {h,comparison:c} of priorArchive[symbol].periods){
  const pool=pooledStudy(symbol,h);
  assert.ok(c.usage.dow>0&&c.usage.nasdaq>0);
  for(const score of pool.scores){
   const w=rankWindow(symbol,h,score.id,'2026-12-29');
   assert.equal(frozenPool(w).error,score.error);
   assert.equal(pool.n,c.n+w.n);
  }
 }
 const r={...record,model:models.consensus,periodRank:{symbol:'NDX',horizon:20,asOf:rows[0].date,rank:1,n:12,hits:8,points:70}};
 const history={from:'2004-02-05',boundary:'2015-07-16',n:110,rank:5,past:{hits:0,falls:2},recent:{hits:0,falls:0}};
 r.rankWindow={symbol:r.symbol,h:20,model:r.model,date:r.date,asOf:rows[0].date,earlier:'2026-02-13',a:3,b:4,n:100,m:101,history};
 const check=()=>decide({symbol:'NDX',kind:'outsidePool',horizon:20},
  {indices:new Map([['NDX',rows.slice(0,2)]])},[],new Date(r.created),[r]).hit;
 assert.equal(check(),false);
 history.pooled={rank:3,error:3.1,hold:3,hits:130};
 assert.equal(check(),false);
 history.pooled.rank=4;
 assert.equal(check(),true);
 const receipt={record:r,date:rows.at(-1).date,status:'일치',close:90,checked:'2026-04-30T00:00:00.000Z'};
 const [s]=firstRankSummary([receipt,receipt]);
 assert.deepEqual([s.rankedLong,s.outside,s.outsideLoss],[1,1,1]);
 history.pooled.hits=210;
 assert.equal(check(),false);
});

import {fallMean,fallComparison} from '../src/phase25/rank-window.mjs';

test('TNX retains thousandths and drops changes adjoining disputed observations',()=>{
 const days=['1999-12-29','1999-12-30','1999-12-31','2000-01-03'];
 const m=new Map(days.map((d,i)=>[d,[6.541,6.542,6.547,6.548][i]]));
 const r=earlyIndex(days,[m,m,new Map([[days[1],6.543]])],{date:days[3],value:6.548},'TNX',()=>null,1000);
 assert.equal(r.read(days[2]),undefined);
 assert.deepEqual(r.read(days[3]).signs,[1]);
 assert.deepEqual(r.read(days[3]).fields,[6.548]);
});

test('decline-only error uses decline counts and requires frozen hold and candidate evidence',()=>{
 assert.equal(fallMean(1,3,10,2),4);
 assert.equal(fallMean(0,2,null,7),7);
 assert.equal(fallMean(1,3,null,7),undefined);
 assert.equal(fallMean(0,0,null,null),undefined);
 const r={...record,model:models.consensus,periodRank:{symbol:'NDX',horizon:20,asOf:rows[0].date,rank:1,n:12,hits:8,points:70}};
 const pooled={rank:1,error:3,hold:3.2,hits:127};
 const history={from:'2004-02-05',boundary:'2015-07-16',n:110,rank:5,past:{hits:1,falls:20},recent:{hits:0,falls:10},pooled};
 r.rankWindow={symbol:r.symbol,h:20,model:r.model,date:r.date,asOf:rows[0].date,earlier:'2026-02-13',a:3,b:4,n:100,m:101,history};
 const check=()=>decide({symbol:'NDX',kind:'fallReversal',horizon:20},
  {indices:new Map([['NDX',rows.slice(0,2)]])},[],new Date(r.created),[r]).hit;
 assert.equal(check(),false);
 pooled.fallError=5;
 pooled.fallHold=5;
 assert.equal(check(),false);
 pooled.fallHold=4;
 assert.equal(check(),true);
 const receipt={record:r,date:rows.at(-1).date,status:'일치',close:90,checked:'2026-04-30T00:00:00.000Z'};
 const [s]=firstRankSummary([receipt,receipt]);
 assert.deepEqual([s.weakFalls,s.weakLoss],[1,1]);
 pooled.fallError=90;
 assert.equal(fallComparison(r.rankWindow),undefined);
 assert.equal(check(),false);
});

test('same-time restored input conflicts preserve prices but not a preferred attribution',()=>{
 const roles=modelRoles('NDX','risk',{estimates:[1]});
 const a={...record,directIds:['nasdaq100'],roleSnapshot:freezeRoles(roles,new Map([['nasdaq100','보고']]))};
 const b={...a,roleSnapshot:freezeRoles(roles,new Map([['nasdaq100','추정']]))};
 for(const pair of [[a,b],[b,a]]){
  const [r]=restoredIssues(JSON.stringify(pair)).records;
  assert.deepEqual(r.values,a.values);
  assert.equal(r.inputConflict,true);
  assert.equal(issuedRoles(r),null);
 }
 const evidence=inputEvidence('NDX',{actual:rows,estimates:[1],model:'consensus',
  coverage:{used:[{id:'nasdaq100',source:'지수',previousDate:rows[0].date,date:rows[1].date}]}},new Map());
 assert.match(evidence.get('nasdaq100'),/Yahoo Finance NDX.*방향 가중.*지수/);
});

test('disjoint historical ranks are taken from the issue and settled once',()=>{
 const history={from:'2004-02-05',boundary:'2015-07-16',n:110,rank:5,past:{hits:1,falls:20},recent:{hits:0,falls:10},pooled:{rank:5,error:3,hold:3.2,hits:127}};
 const r={...record,model:models.consensus,periodRank:{symbol:'NDX',horizon:20,asOf:rows[0].date,rank:1,n:12,hits:8,points:70}};
 r.rankWindow={symbol:r.symbol,h:20,model:r.model,date:r.date,asOf:rows[0].date,earlier:'2026-02-13',a:6,b:1,n:100,m:101,history};
 const receipt={record:r,date:rows.at(-1).date,status:'일치',close:90,checked:'2026-04-30T00:00:00.000Z'};
 const [s]=firstRankSummary([receipt,receipt]);
 assert.deepEqual([s.bothOutside,s.bothOutsideLoss],[1,1]);
 const check=()=>decide({symbol:'NDX',kind:'outsidePool',horizon:20},{indices:new Map([['NDX',rows.slice(0,2)]])},[],new Date(r.created),[r]);
 assert.match(check().reason,/이전 5위 → 기준 6위/);
 delete r.rankWindow.history;
 assert.equal(check().hit,false);
 assert.equal(firstRankSummary([receipt])[0].bothOutside,undefined);
});

import {directionSplit,frozenSplit} from '../src/phase25/rank-window.mjs';
test('balance disjoint realized groups without crediting a flat prediction as an increase',()=>{
 assert.deepEqual(directionSplit({n:10,hits:7,falls:2,fallHits:1}),{other:8,correct:6,rate:62.5});
 for(const falls of [0,10,11,-1])assert.equal(directionSplit({n:10,hits:7,falls,fallHits:0}),undefined);
 assert.equal(directionSplit({n:10,hits:9,falls:2,fallHits:0}),undefined);
 const w=rankWindow('NDX',240,'risk','2026-12-29');
 assert.match(frozenSplit(w),/하락 적중 0\/3건.*20\/20건.*50.0%/);
 delete w.history.pooled;
 assert.equal(frozenSplit(w),'');
});

import {restoredMaturities} from '../scripts/phase25-daily-inputs.mjs';
import {closedBy,validReceipt as validDatedReceipt} from '../src/phase25/records.mjs';
test('restored forecasts select earlier origin even if next overlapping prediction is better',()=>{
 const forecasts=new Map([[rows[0].date,115],[rows[1].date,100],[rows[2].date,99]]);
 const r=restoredMaturities(rows,20,forecasts);
 assert.deepEqual([r.matured,r.pending,r.n,r.error,r.hold],[2,1,1,15,0]);
 assert.equal(r.windows[0].through,rows[20].date);
 for(const terms of Object.values(dailyInputs))for(const term of terms){
  const study=term.heldStudy;
  assert.ok(study.n<=study.held&&study.held<=720/term.h);
  assert.equal(study.pending,0);
  for(const id of new Set([...Object.keys(study.usage),...Object.keys(study.reference)])){
   assert.ok(term.usage[id],id);
   assert.ok((study.usage[id]??0)+(study.reference[id]??0)<=study.n);
  }
  assert.equal(study.usage[terms===dailyInputs.NDX?'nasdaq100':'sp500'],study.n);
  if(!term.restored)continue;
  const a=term.restored.settlement;
  assert.equal(a.matured+a.pending,term.restored.days);
  assert.ok(a.windows.every((v,i)=>v.through<=term.through&&(!i||a.windows[i-1].through<=v.date)));
 }
});
test('do not freeze intraday quotes or trigger maturity alerts before the New York close',()=>{
 for(const [day,hour] of [['2026-12-24',18],['2026-11-27',18],['2026-12-29',21],['2026-03-31',20]]){
  assert.equal(closedBy(day,day+'T'+(hour-1)+':59:59.999Z'),false);
  assert.equal(closedBy(day,day+'T'+hour+':00:00.000Z'),true);
 }
 const date=rows.at(-1).date,indices=new Map([['NDX',rows]]);
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const check=now=>decide({symbol:'NDX',model:'A',kind:'maturity',threshold:1,horizon:20},{indices},[],now,[record]);
 const before=new Date(date+'T19:59:59.999Z'),after=new Date(date+'T20:00:00Z');
 assert.equal(settleIssues(store,[record],indices,before).length,0);
 assert.equal(data.size,0);
 assert.equal(check(before).hit,false);
 const [v]=settleIssues(store,[record],indices,after);
 assert.equal(validDatedReceipt(v),true);
 assert.equal(validDatedReceipt({...v,checked:before.toISOString()}),false);
 assert.equal(check(after).hit,true);
 assert.equal(settleIssues(store,[record],indices,before).length,0);
});

test('preserve pre-close legacy data while restoring the earliest post-close quote',()=>{
 const date=rows.at(-1).date;
 const id=JSON.stringify([record.symbol,record.model,record.date,record.horizon,record.created]);
 const old={date,close:103,checked:date+'T17:00:00.000Z',revisions:[
  {checked:date+'T18:00:00.000Z',close:99},{checked:date+'T20:01:00.000Z',close:102}]};
 let saved=JSON.stringify({[id]:old});
 const store={getItem:()=>saved,setItem:(k,v)=>saved=v};
 const read=()=>settleIssues(store,[record],new Map([['NDX',rows]]),new Date(date+'T21:00:00Z'))[0];
 assert.equal(read().close,102);
 assert.equal(read().revisions.length,1);
 assert.deepEqual(JSON.parse(saved)[id].beforeClose,old);
 assert.equal(read().status,'게시값 변경');
});

import {startStudy} from '../src/analysis/start-study.mjs';
import {startMonths} from '../scripts/phase25-start-months.mjs';
import {freezeStartRisk,issuedStartRisk,startWarning} from '../src/phase25/start-risk.mjs';
test('shifted starts are separate, anchored before outcomes and reconcile all tracker roles',()=>{
 for(const symbol of ['NDX','SPX'])for(const [h,cohorts] of Object.entries(startStudy[symbol])){
  assert.equal(cohorts.length,h/20);
  for(const [i,c] of cohorts.entries()){
   assert.equal(c.offset,i*20);
   assert.equal(c.scheduled,Math.floor((5760-c.offset)/h));
   assert.ok(c.n<=c.scheduled&&c.fallHits<=c.falls&&c.hits-c.fallHits<=c.n-c.falls);
   if(+h===240)assert.equal(c.declines.length,c.falls);
   const roles=dailyInputs[symbol][0].usage;
   for(const id of new Set([...Object.keys(c.direct),...Object.keys(c.ref)])){
    assert.ok(roles[id]&&(c.direct[id]??0)+(c.ref[id]??0)<=c.n);
   }
  }
 }
 const [one]=startMonths(rows,'NDX',20,history=>{
  assert.equal(history.at(-1).date,rows[1].date);
  return {inputs:[],held:[],predicted:110};
 },20);
 assert.equal(one.error,10);
 assert.equal(one.fallError,null);
});

test('v3 downside alert requires frozen evidence and maturity uses only original issue',()=>{
 const path=[{date:'2026-12-29',close:100}];
 while(path.length<=20)path.push({date:nextIndexSession(path.at(-1).date),close:90});
 const model=models.consensus,date=path[0].date;
 const r={...record,model,date,created:date+'T23:00:00.000Z',startRisk:freezeStartRisk('NDX',20,model,date)};
 const check=v=>decide({symbol:'NDX',kind:'v3FallRisk',horizon:20},{indices:new Map([['NDX',path.slice(0,1)]])},[],new Date(r.created),[v]);
 assert.equal(check(r).hit,true);
 assert.equal(check({...r,startRisk:undefined}).hit,false);
 assert.equal(freezeStartRisk('NDX',20,model,'2026-12-28'),undefined);
 assert.equal(issuedStartRisk({...r,startRisk:{...r.startRisk,eligible:2}}),undefined);
 assert.equal(startWarning({...r,values:[100,90]}),false);
 const other={...r,startRisk:{...r.startRisk,weaker:0}};
 for(const pair of [[r,other],[other,r]])assert.equal(check(restoredIssues(JSON.stringify(pair)).records[0]).hit,false);
 const receipt={record:r,date:path.at(-1).date,close:90,checked:path.at(-1).date+'T23:00:00.000Z',status:'일치'};
 const [g]=maturitySummary([receipt,receipt],{nonOverlapping:true});
 assert.deepEqual([g.warned,g.warnedFalls,g.warnedLoss],[1,1,1]);
});

import {blockReview,blockWarning,freezeBlockRank} from '../src/phase25/block-rank.mjs';

test('disjoint common blocks reconcile both archives and carry only the previous winner',()=>{
 for(const symbol of ['NDX','SPX'])for(const h of [20,60,120,240]){
  const {blocks,checks}=blockReview(symbol,h);
  assert.equal(blocks.length,8);
  for(const [i,source] of [priorArchive,factorArchive].entries()){
   const c=source[symbol].periods.find(p=>p.h===h).comparison;
   const group=blocks.slice(4*i,4*i+4);
   assert.equal(group.reduce((a,b)=>a+b.up,0),c.scores[0].audit.up);
   for(const key of ['n','falls'])assert.equal(group.reduce((a,b)=>a+b[key],0),c[key]);
   for(const {id} of trackerDefinitions){
    assert.equal(group.reduce((n,b)=>n+(b.usage[id]??0),0),c.usage[id]??0);
    assert.equal(group.reduce((n,b)=>n+(b.reference[id]??0),0),c.short[id]??0);
   }
   for(const s of c.scores)for(const key of ['hits','fallHits'])
    assert.equal(group.reduce((a,b)=>a+b.scores.find(v=>v.id===s.id)[key],0),s[key]);
   for(const b of group){
    assert.equal(b.scores.length,9);
    assert.ok(b.n<=720/h);
    for(const id of Object.keys(b.usage))assert.ok(b.usage[id]+(b.reference[id]??0)<=b.n);
   }
  }
  for(const {next,row} of checks){
   const prev=blocks[blocks.indexOf(next)-1];
   assert.equal(prev.through,next.from);
   assert.deepEqual(prev.scores.filter(s=>s.rank===1).map(s=>s.id),[row.id]);
   assert.ok(next.scores.includes(row));
  }
 }
});

test('a saved common rank mismatch alerts before maturity and settles once',()=>{
 const date='2026-12-29',path=[{date,close:100}];
 while(path.length<=20)path.push({date:nextIndexSession(path.at(-1).date),close:90});
 const snapshot=d=>freezeBlockRank('NDX',20,'consensus',d);
 const r={...record,model:models.consensus,date,created:date+'T23:00:00.000Z',periodRank:{symbol:'NDX',horizon:20,asOf:date,rank:1,n:30,hits:21,points:73.767,error:3.393,hold:3.454,up:21},blockRank:snapshot(date)};
 const hit=v=>decide({symbol:'NDX',kind:'blockSplit',horizon:20},{indices:new Map([['NDX',path.slice(0,1)]])},[],new Date(r.created),[v]).hit;
 assert.equal(snapshot('2026-12-28'),undefined);
 // A stored rank from before the H.10 cutoff correction survives reranking.
 assert.equal(hit({...r,periodRank:freezeRank('NDX',20,'consensus',date)}),false);
 assert.equal(hit(r),true);
 assert.equal(blockWarning({...r,blockRank:{...r.blockRank,asOf:'2026-12-30'}}),false);
 const other={...r,blockRank:undefined};
 for(const pair of [[r,other],[other,r]])assert.equal(hit(restoredIssues(JSON.stringify(pair)).records[0]),false);
 const receipt={record:r,date:path.at(-1).date,close:90,checked:path.at(-1).date+'T23:00:00.000Z',status:'일치'};
 const [s]=firstRankSummary([receipt,receipt]);
 assert.deepEqual([s.blockN,s.blockSplit,s.blockLoss],[1,1,1]);
});

import {weightStudy} from '../src/analysis/weight-study.mjs';
import {downsideWeight} from '../src/phase25/case-balance.mjs';
import {weightLabel,weightWarning} from '../src/phase25/weighted-cases.mjs';

test('weighted downside keeps case order, ignores intermediate returns and rejects invalid weights',()=>{
 const cases=[1,-1,0].map(n=>({futurePathPct:[-1,n]}));
 assert.equal(downsideWeight(cases,2,[1,2,1]),5000);
 for(const weights of [[1,0,1],[2,1],[1,Infinity,1]])assert.equal(downsideWeight(cases,2,weights),undefined);
});

test('v3 weighted diagnostics reconcile the independent archive and 1.5 origin counts',()=>{
 assert.equal(weightStudy.asOf,archiveWindow.asOf);
 for(const symbol of ['NDX','SPX'])for(const p of weightStudy[symbol]){
  const periods=archiveWindow[symbol][p.h].periods;
  for(const [v,other] of [[p.public,periods[0]],[p.archive,periods[2]]]){
   assert.equal(v.n,other.n);
   assert.ok(v.alerts<=v.rises&&v.rises<=v.n&&v.falls<=v.riseFalls&&v.losses<=v.alerts);
   assert.ok(v.hits+v.falls<=v.alerts);
   for(const [id,n] of Object.entries(other.frequency))assert.equal(v.usage[id],n);
   for(const [id,n] of Object.entries(v.alertUsage))assert.ok(n<=v.usage[id]&&n<=v.alerts);
   for(const [id,n] of Object.entries(v.reference))assert.ok(n+(v.usage[id]??0)<=v.n);
  }
 }
});

test('original v3 downside share alerts only on rises and is settled once',()=>{
 const r={...record,model:models.consensus,caseBalance:{n:23,down:9,up:14},downsideWeight:4038};
 const hit=v=>decide({symbol:'NDX',kind:'weightRise',horizon:20},{indices:new Map([['NDX',rows.slice(0,2)]])},[],new Date(r.created),[v]).hit;
 assert.match(weightLabel(r),/39.13%.*40.38%/);
 assert.equal(hit(r),true);
 assert.equal(weightWarning({...r,values:[100,90]}),false);
 for(const downsideWeight of [undefined,3913,-1,10001,3.7])assert.equal(hit({...r,downsideWeight}),false);
 const legacy={...r,downsideWeight:undefined};
 for(const pair of [[legacy,r],[r,legacy]])assert.equal(hit(restoredIssues(JSON.stringify(pair)).records[0]),false);
 const receipt={record:r,date:rows.at(-1).date,status:'일치',close:90,checked:'2026-04-30T00:00:00.000Z'};
 const [s]=maturitySummary([receipt,receipt],{nonOverlapping:true});
 assert.deepEqual([s.riseWeighted,s.heavier,s.heavierFalls,s.heavierLoss],[1,1,1,1]);
});

import {historyFloor,inputDepth,depthText} from '../src/phase25/input-depth.mjs';
import {fixedStudy} from '../src/analysis/fixed-study.mjs';

test('fixed windows respect the v3 input floor and reconcile disjoint long maturities',()=>{
 assert.deepEqual(historyFloor(120,1254),{floor:1420,required:10,capacity:8,short:166});
 assert.deepEqual(historyFloor(240,1254),{floor:2620,required:10,capacity:4,short:1366});
 for(const symbol of ['NDX','SPX'])for(const p of fixedStudy[symbol]){
  const ref=startStudy[symbol][p.h][0];
  assert.equal(p.through,startStudy.asOf);
  assert.equal(p.scheduled,p.caseShort+p.inputShort+p.fixed.n);
  if(historyFloor(p.h,p.width).short)assert.equal(p.fixed.n,0);
  assert.equal(p.common.hold,p.extended.hold);
  assert.equal(p.common.n,p.extended.n);
  assert.equal(p.scheduled,p.fixed.n+p.restored.n+p.unresolved);
  for(const key of ['n','hits','up','falls','fallHits'])assert.equal(ref[key],p.extended[key]+p.restored[key]);
  for(const g of [p.fixed,p.common,p.extended,p.restored]){
   assert.ok(g.partialLoss<=g.partial&&g.partial<=g.n);
   assert.ok(g.joint.short<=g.partial&&g.joint.thin<=g.partial);
   assert.ok(g.joint.all<=g.joint.complete&&g.joint.complete<=g.joint.cases);
   assert.equal(g.credit.length,g.direct.cdx_ig??0);
   for(const x of g.credit)assert.ok(x.id==='cdx_ig'&&x.previousDate<x.date&&x.date<x.origin&&x.comparable>=x.minimum);
   for(const [id,n] of Object.entries(g.direct))assert.ok(n+(g.ref[id]??0)<=g.n);
  }
 }
});

test('only original, complete v3 comparison counts can trigger partial coverage or settle it',()=>{
 const inputs=['sp500','us10y'];
 const r={...record,model:models.consensus,caseBalance:{n:23,down:9,up:14},inputs,evidence:inputs.map(id=>({id})),comparisons:[23,14]};
 const hit=v=>decide({symbol:'NDX',kind:'partialCases',horizon:20},{indices:new Map([['NDX',rows.slice(0,2)]])},[],new Date(r.created),[v]).hit;
 assert.equal(hit(r),true);
 assert.match(depthText(r),/14\/23/);
 for(const comparisons of [undefined,[23,23],[23,11],[23,24],[14],[23,14.1]])assert.equal(hit({...r,comparisons}),false);
 const other={...r,comparisons:[23,12]};
 for(const pair of [[r,other],[other,r]]){
  const [copy]=restoredIssues(JSON.stringify(pair)).records;
  assert.equal(inputDepth(copy),undefined);
  assert.deepEqual(copy.values,r.values);
 }
 const receipt={record:r,date:rows.at(-1).date,status:'일치',close:90,checked:'2026-04-30T00:00:00.000Z'};
 const [s]=maturitySummary([receipt,receipt],{nonOverlapping:true});
 assert.deepEqual([s.depthN,s.depthPartial,s.depthLoss],[1,1,1]);
});

import {originCheck} from '../scripts/phase25-fixed-history.mjs';
test('restored comparisons require both dates and the same reported series',()=>{
 const rows=['2023-01-03','2023-01-04','2023-01-05'].map(date=>({date}));
 const [a,b,c]=rows.map(r=>r.date);
 const f={actual:rows,cases:[{end:b}],coverage:{used:[{id:'wti',date:c,previousDate:b,signs:[1],shortHistory:{ends:[b]}}]}};
 const count=x=>originCheck(f,{cases:1},new Map([['wti',day=>day===c?
  {date:c,previousDate:b,signs:[1],estimated:false,source:'CL=F'}:
  {date:b,previousDate:a,estimated:false,source:'CL=F',...x}]]),rows)[0].matched;
 assert.equal(count({}),1);
 for(const x of [{previousDate:b},{estimated:true},{source:'spot'}])assert.equal(count(x),0);
});

import {outlookStudy} from '../src/analysis/outlook-study.mjs';
import {archiveOutlook} from '../scripts/phase25-outlook.mjs';
import {behindBoth,benchmarkText} from '../src/phase25/period-rank.mjs';
test('stored v3 estimates independently account for 47 roles at each horizon without serializing personal quotes',()=>{
 assert.equal(outlookStudy.asOf,startStudy.asOf);
 for(const symbol of ['NDX','SPX']){
  assert.deepEqual(outlookStudy[symbol].map(v=>v.h),[20,60,120,240]);
  for(const v of outlookStudy[symbol]){
   assert.ok(Number.isFinite(v.pct)&&v.groups>=2&&v.n>=v.minimum);
   assert.equal(v.roles.length,47);
   assert.equal(new Set(v.roles.map(x=>x.id)).size,47);
   for(const x of v.roles){
    assert.ok(['직접 입력','참고','보류'].includes(x.role)&&x.reason);
    assert.ok(!('value' in x)&&!('fields' in x));
    if(x.date)assert.ok(x.previous<x.date&&x.date<=outlookStudy.asOf&&x.source&&typeof x.estimated==='boolean');
    if(x.published)assert.ok(x.published<=outlookStudy.asOf);
    if(x.role==='직접 입력'&&x.date)assert.ok(x.comparable>=v.minimum);
   }
  }
 }
 const late={id:'srf',date:'2026-12-28',previousDate:'2026-12-24',published:'2026-12-30'};
 assert.throws(()=>archiveOutlook('NDX',{date:outlookStudy.asOf},120,{inputs:[],held:[late],predicted:null}),/시점/);
});

test('both benchmark losses must be strict and original before alerting and counting a settled issue',()=>{
 const periodRank={symbol:'NDX',horizon:20,rank:1,asOf:record.date,hits:17,n:30,up:18,error:2.694,hold:2.671,points:75};
 const r={...record,periodRank};
 const hit=v=>decide({symbol:'NDX',kind:'behindBoth',horizon:20},{indices:new Map([['NDX',rows.slice(0,2)]])},[],new Date(r.created),[v]).hit;
 assert.ok(hit(r)&&behindBoth(r));
 assert.match(benchmarkText(r),/17\/30/);
 for(const part of [{rank:2},{up:17},{error:2.671},{up:undefined},{asOf:'2099-12-31'}])
  assert.equal(hit({...r,periodRank:{...periodRank,...part}}),false);
 const other={...r,periodRank:undefined};
 for(const pair of [[r,other],[other,r]])assert.equal(hit(restoredIssues(JSON.stringify(pair)).records[0]),false);
 const receipt={record:r,date:rows.at(-1).date,status:'일치',close:90,checked:'2026-04-30T00:00:00.000Z'};
 const [s]=firstRankSummary([receipt,receipt]);
 assert.deepEqual([s.benchN,s.behindN,s.behindLoss,s.behindHits,s.behindUp],[1,1,1,0,0]);
});

import {priorInterval} from '../scripts/phase25-outlook.mjs';
test('prior term replay cannot see the outcome, and a missing forecast is not filled',()=>{
 const input=[{date:'2026-11-30',close:100}];
 while(input.length<=20)input.push({date:nextIndexSession(input.at(-1).date),close:90});
 assert.equal(priorInterval('NDX',[...input.slice(0,20),input[19]],20,()=>assert.fail()),null);
 const out=priorInterval('NDX',input,20,(history,h)=>{
  assert.equal(history.length,1);
  assert.equal(h,20);
  return {predicted:99,groups:2,cases:20,minimum:10,held:[],inputs:['nasdaq100','us10y'].map(id=>({
   id,source:'test',estimated:false,date:'2026-11-30',previousDate:'2026-11-27',comparable:20
  }))};
 });
 assert.deepEqual([out.pct,out.actual,out.hit,out.error],[-1,-10,true,10]);
 assert.equal(priorInterval('SPX',input,20,()=>({predicted:null})),null);
});

test('replayed inputs and realized intervals cover the same 720 sessions without overlap',()=>{
 for(const symbol of ['NDX','SPX'])for(const p of outlookStudy[symbol]){
  const dates=[...p.trail,p.prior];
  assert.equal(dates.length*p.h,720);
  assert.equal(p.prior.through,outlookStudy.asOf);
  for(const [i,t] of dates.entries()){
   if(i)assert.equal(t.from,dates[i-1].through);
   assert.ok(t.from<t.through&&t.n>0);
   const ids=[...t.direct,...t.reference];
   assert.equal(new Set(ids).size,ids.length);
   assert.ok(ids.every(id=>p.roles.some(r=>r.id===id)));
   for(const [id,source,a,b,release,estimated,count] of t.evidence){
    assert.ok(ids.includes(id)&&outlookStudy.sources[source]&&a<b&&b<=t.from);
    assert.ok(!release||release<=t.from);
    assert.equal(typeof estimated,'boolean');
    assert.ok(count>=0&&count<=t.n);
   }
   assert.ok(t.direct.includes(symbol==='NDX'?'nasdaq100':'sp500'));
   assert.ok(Math.abs(t.error-Math.abs(t.pct-t.actual)/(1+t.actual/100))<0.0003);
  }
 }
});

test('restored history cannot move the input alert baseline or invent one for a first issue',()=>{
 const make=(i,key)=>{
  const roles=modelRoles('NDX','risk',{estimates:[1]}).map(v=>({...v,role:v.id===key?'직접 입력':'참고'}));
  return {...record,model:models.consensus,date:rows[i].date,created:rows[i].date+'T22:00:00.000Z',
   directIds:[key],roleSnapshot:freezeRoles(roles,new Map([[key,'보고']]))};
 };
 const first=make(0,'us10y'),inserted=make(1,'wti');
 const last={...make(2,'wti'),previousIssue:{date:first.date,created:first.created}};
 const hit=issues=>decide({kind:'inputChange',symbol:'NDX',model:last.model,horizon:20},
  {indices:new Map([['NDX',rows.slice(0,3)]])},[],new Date('2026-06-01'),issues);
 assert.ok(hit([first,inserted,last]).hit);
 assert.ok(!hit([inserted,last]).hit);
 const other={...last,previousIssue:null};
 assert.ok(!hit([first,other]).hit);
 for(const pair of [[last,other],[other,last]]){
  const issues=restoredIssues(JSON.stringify([first,...pair])).records;
  assert.equal(issues.length,2);
  assert.match(hit(issues).reason,/충돌/);
 }
});

import {jointCoverage} from '../src/phase25/joint-coverage.mjs';
import {scoreDirections as compareVotes} from '../src/phase25/tracker-model.mjs';

test('distinct joint coverage survives equal marginal counts, flat observations and missing editions',()=>{
 const matches=Array.from({length:20},(_,i)=>({end:String(i)}));
 const read=offset=>d=>({source:d==='now'||(Number(d)+offset)%20<12?'same':'other',estimated:false,signs:[0]});
 const ids=['us10y','sp500'];
 const run=k=>compareVotes(new Map(),matches,'now',true,new Map([[ids[0],read(0)],[ids[1],read(k)]]));
 const together=run(0),apart=run(8);
 assert.deepEqual(apart.weights,together.weights);
 assert.deepEqual(apart.used.map(v=>v.comparable),[12,12]);
 const make=result=>({...record,model:models.consensus,caseBalance:{n:20,down:8,up:12},
  inputs:ids,evidence:ids.map(id=>({id})),comparisons:[12,12],caseMasks:result.caseMasks});
 const issue=make(apart),other=make(together);
 const alert=r=>decide({symbol:'NDX',kind:'jointShort',horizon:20},{indices:new Map([['NDX',rows.slice(0,2)]])},[],new Date(record.created),[r]).hit;
 assert.equal(inputDepth(issue).joint.complete,4);
 assert.equal(inputDepth(other).joint.complete,12);
 assert.ok(alert(issue)&&!alert(other));
 for(const caseMasks of [undefined,[],[4095,4095+2**20],[4095,-1],[4095,3]])assert.ok(!alert({...issue,caseMasks}));
 for(const pair of [[issue,other],[other,issue]]){
  const [r]=restoredIssues(JSON.stringify(pair)).records;
  assert.ok(!alert(r)&&inputDepth(r).partial.length===2);
 }
 const receipt={record:issue,date:rows.at(-1).date,checked:rows.at(-1).date+'T23:00:00Z',close:102};
 const [g]=maturitySummary([receipt,receipt],{nonOverlapping:true});
 assert.deepEqual([g.n,g.jointN,g.jointShort,g.thinCases],[1,1,1,1]);
 assert.equal(jointCoverage(ids,[30,30],[2**30-1,2**30-1],30).all,30);
});

test('archive joint counts only use eligible groups at each origin',()=>{
 for(const symbol of ['SPX','NDX'])for(const p of outlookStudy[symbol])for(const t of [p,...p.trail,p.prior]){
  const j=t.joint;
  assert.ok(j.n===t.n&&j.groups>=2&&j.all<=j.complete&&j.complete+j.thin<=j.n);
  assert.ok(j.min>=0&&j.min<=j.groups);
 }
});

import {readStoredIssues,archiveKey as receiptArchive} from '../src/phase25/records.mjs';
import {flowContext} from '../src/phase25/flow-context.mjs';
import {gapText} from '../src/phase25/joint-coverage.mjs';

test('restored values cannot reuse the first receipt of a different forecast',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const key=receiptArchive+'.maturity';
 const run=r=>settleIssues(store,[r],new Map([['NDX',rows]]),new Date('2026-06-01'));
 const save=r=>m.set(receiptArchive,JSON.stringify([r]));
 save(record);
 assert.equal(run(record).length,1);
 const original=m.get(key);
 for(const i of [0,20]){
  const other=structuredClone(record);
  other.values[i]++;
  save(other);
  assert.equal(run(other).length,0);
  assert.equal(readStoredIssues(store).conflicts.length,1);
  assert.deepEqual(readStoredIssues(store).conflicts[0].differences,[{label:i?'만기 전망값':'기준 종가',saved:record.values[i],current:other.values[i]}]);
  assert.equal(readStoredIssues(store).records.length,0);
  assert.equal(m.get(key),original);
 }
 const changed={...record,created:new Date(Date.parse(record.created)+1000).toISOString()};
 save(changed);
 assert.equal(run(changed).length,0);
 assert.equal(readStoredIssues(store).conflicts[0].differences[0].label,'발행 시각');
 assert.equal(m.get(key),original);
 save(record);
 assert.equal(readStoredIssues(store).records.length,1);
 const old=JSON.parse(original);
 delete Object.values(old)[0].issuePrices;
 m.set(key,JSON.stringify(old));
 assert.equal(readStoredIssues(store).legacyReceipts,1);
 assert.equal(run(record).length,1);
 assert.equal(m.get(key),JSON.stringify(old));
 m.set(key,'!');
 assert.ok(readStoredIssues(store).receiptError);
 assert.equal(readStoredIssues(store).records.length,0);
});
test('dated flow estimates are reference-only and group gaps count cases, not indicators',()=>{
 assert.equal(flowContext('algo_buying','2026-11-21').length,0);
 assert.equal(flowContext('algo_buying','2026-12-10').length,1);
 assert.equal(flowContext('algo_buying','2026-12-11').length,2);
 const g=jointCoverage(['us10y','wti','sp500'],[2,2,4],[3,6,15],4);
 assert.deepEqual(g.gaps,{rates:1});
 assert.match(gapText(g),/금리.*1건/);
});

import {nextBlockTopThree} from '../src/phase25/block-rank.mjs';
test('rank slots are frozen before the next block and share the same maturities',()=>{
 for(const symbol of ['NDX','SPX'])for(const h of [20,60,120,240]){
  const {blocks,checks}=blockReview(symbol,h);
  const t=nextBlockTopThree(blocks);
  assert.equal(t.n,checks.reduce((n,c)=>n+c.next.n,0));
  assert.equal(t.slots[0].hits,checks.reduce((n,c)=>n+c.row.hits,0));
  for(const w of t.windows){
   const prev=blocks.find(b=>b.through===w.from);
   assert.deepEqual(w.results.map(r=>prev.scores.find(v=>v.id===r.id).rank),[1,2,3]);
  }
  for(const s of t.slots){
   assert.ok(s.fallHits<=t.falls&&s.hits<=t.n);
   const sum=t.windows.reduce((n,w)=>n+w.n*w.results[s.rank-1].error,0);
   assert.equal(s.error,sum/t.n);
   const loss=t.windows.reduce((n,w)=>n+(w.falls?w.falls*w.results[s.rank-1].fallError:0),0);
   assert.equal(s.fallError,t.falls?loss/t.falls:null);
   assert.equal(t.fallHold,t.falls?t.windows.reduce((n,w)=>n+(w.falls?w.falls*w.fallHold:0),0)/t.falls:null);
  }
  const [a,b]=structuredClone(blocks.slice(-2));
  a.scores.find(v=>v.rank===4).rank=3;
  assert.equal(nextBlockTopThree([a,b]),null);
 }
});

test('SRF exercise dates require independent overnight evidence, with no term subtraction',()=>{
 const days=['2025-08-20','2025-08-21','2025-08-22','2026-10-20'];
 const url='https://www.newyorkfed.org/markets/desk-operations/repo';
 const stored={url,unit:'USD 백만',basis:'모든 담보 overnight repo 낙찰 합계 · 시험 포함',
  rows:days.map((date,i)=>({date,value:i===1?1:0,sourceUrl:url,estimated:false}))};
 const ops=days.slice(0,2).flatMap((operationDate,i)=>[0,i*1e6].map(totalAmtAccepted=>({
  operationDate,term:'Overnight',operationType:'Repo',totalAmtAccepted})));
 const zero={accepted_amount_usd_bn:0,alert_eligible_accepted_amount_usd_bn:0};
 const v={date:days[3],classification_complete:true,technical_exercise:false,has_technical_exercise:false,
  operation_count:2,exercise_operation_count:0,exercise_accepted_amount_usd_bn:0,
  released_at:days[3]+'T17:46:00Z',...zero,breakdown:{treasury:zero,agency_debt:zero,agency_mbs:zero}};
 const run=()=>srfHistory({metric_id:'srf_accepted',unit:'USD bn',source:{source_id:'nyfed_markets'},observations:[v]},
  ops,days,days.at(-1),[],null,stored);
 assert.equal(run().stats.separateTerm,0);
 ops.push({...ops[3],term:'Term',totalAmtAccepted:61e6});
 assert.equal(run().stats.separateTerm,1);
 assert.equal(run().read(days[1]),undefined);
 assert.deepEqual(run().read(days[2]).signs,[1]);
 assert.equal(run().stats.zeroBound,1);
 stored.rows[1].value=62;
 stored.rows[3].estimated=true;
 assert.equal(run().stats.separateTerm,0);
 assert.equal(run().stats.zeroBound,0);
 stored.rows[3].estimated=false;
 v.classification_complete=false;
 assert.equal(run().stats.zeroBound,0);
});

import {ntmReference} from '../src/phase25/ntm-reference.mjs';
import {matureInputs} from '../scripts/phase25-daily-inputs.mjs';
test('NTM citations cannot be used before the dated edition',()=>{
 assert.deepEqual(ntmReference('sox_forward_pe','2026-11-05'),[]);
 assert.match(ntmReference('sox_forward_pe','2026-12-29')[0].detail,/SOX 21.89배.*원본 미대조/);
 assert.match(ntmReference('nasdaq100_forward_pe','2026-12-29')[0].detail,/NDX 21.36배/);
 assert.deepEqual(ntmReference('sp500_forward_pe','2026-12-29'),[]);
});
test('common maturity calendar truncates each replay before the outcome',()=>{
 const history=Array.from({length:480},(_,i)=>({date:new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),close:i+100}));
 for(const h of [20,60,120,240]){
  let n=0;
  const m=matureInputs(history,'NDX',h,prefix=>{
   assert.equal(prefix.at(-1).date,history[240-h+n++].date);
   return {predicted:prefix.at(-1).close+1,inputs:[],held:[]};
  });
  assert.equal(m.settlement.n,240/h);
  assert.equal(m.firstMaturity,history[240].date);
  assert.equal(m.lastMaturity,history.at(-1).date);
  assert.equal(m.settlement.pending,0);
  assert.equal(m.sources[0].n,240);
 }
});
test('a changed intermediate close can alter path errors without changing the low or maturity',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const run=close=>settleIssues(store,[record],new Map([['NDX',rows.map((v,i)=>({...v,close:i===4?80:i===6?close:100}))]]),new Date('2026-06-01'))[0];
 const first=run(100),snapshot=[...m.values()][0];
 assert.equal(first.interim.n,19);
 assert.equal(first.interim.date,rows[4].date);
 assert.equal(first.changedInterim,null);
 const changed=run(105);
 assert.equal(changed.changedLow,null);
 assert.equal(changed.status,'일치');
 assert.deepEqual(changed.interim,first.interim);
 assert.ok(changed.changedInterim.error<first.interim.error);
 assert.equal([...m.values()][0],snapshot);
 assert.equal(run(100).changedInterim,null);
});

import {sameEndForecasts} from '../src/phase25/common-maturity.mjs';
import {commonCalendar} from '../scripts/phase25-common-calendar.mjs';
test('common maturity replays hide future closes and exclude every term of an incomplete set',()=>{
 const history=Array.from({length:481},(_,i)=>({date:new Date(Date.UTC(2023,0,1+i)).toISOString().slice(0,10),close:i+100}));
 const result=commonCalendar(history,'NDX',(prefix,h)=>{
  const end=prefix.length-1+h;
  assert.ok([240,480].includes(end));
  return {predicted:end===240&&h===60?null:prefix.at(-1).close+1,cases:3,groups:2,inputs:[],held:[]};
 },480);
 assert.equal(result.skipped.length,1);
 assert.equal(result.skipped[0].missing[0].h,60);
 for(const p of result.periods){
  assert.equal(p.n,1);
  assert.equal(p.direct.nasdaq100,1);
  assert.equal(p.cases[0].date,history[480].date);
  assert.equal(p.cases[0].from,history[480-p.h].date);
 }
});
test('same maturity uses distinct issue bases and withholds mismatched, duplicated or pending receipts',()=>{
 const history=[{date:'2026-01-02'}];
 while(history.length<=60)history.push({date:nextIndexSession(history.at(-1).date)});
 const receipt=(horizon,base)=>{
  const date=history[60-horizon].date;
  return {record:{...record,horizon,date,created:date+'T22:00:00.000Z',values:[base,...Array(horizon).fill(105)]},
   date:history[60].date,checked:history[60].date+'T23:00:00.000Z',close:101,status:'일치'};
 };
 const a=receipt(20,110),b=receipt(60,100),run=(...list)=>sameEndForecasts(list,new Date('2026-06-01'));
 assert.deepEqual(run(a,b)[0].points.map(v=>v.hit),[true,true]);
 assert.equal(run(a,{...b,close:102})[0].points[0].error,undefined);
 assert.match(run(a,b,b)[0].held,/중복/);
 assert.ok(run(a,{...b,status:'재대조 보류'})[0].held);
 assert.equal(run(a,{...b,checked:'2026-08-01T23:00:00Z'}).length,0);
 assert.equal(run(a,{...b,record:{...b.record,model:'B'}}).length,0);
});

import {commonStudy} from '../src/analysis/common-calendar.mjs';
test('all archived terms share the same dates and carry dated direct or reference evidence',()=>{
 for(const [symbol,study] of Object.entries(commonStudy)){
  const index=symbol==='NDX'?'nasdaq100':'sp500';
  for(const p of study.periods){
   assert.deepEqual(p.cases.map(v=>v.date),study.periods[0].cases.map(v=>v.date));
   assert.equal(p.n+study.skipped.length,study.scheduled);
   assert.equal(p.direct[index],p.n);
   for(const id of Object.keys(p.direct))if(id!==index)assert.ok(p.latest[id].date<=p.latest[id].asOf);
   for(const [id,n] of Object.entries(p.reference)){
    assert.ok(n+(p.direct[id]??0)<=p.n);
    assert.ok(p.nearest[id].comparable<p.nearest[id].minimum);
   }
  }
 }
});

import {stackReferences} from '../src/phase25/hbm-stack.mjs';
import {annualComparison,pendingAnnual} from '../src/phase25/common-maturity.mjs';
test('approximate HBM4 stack estimates are dated and reference-only',()=>{
 assert.deepEqual(stackReferences('2026-09-03'),[]);
 assert.equal(stackReferences('2026-09-04').length,1);
 const refs=stackReferences('2026-09-17');
 assert.equal(refs.length,2);
 assert.ok(refs.every(r=>r.detail.includes('방향 판정 제외')));
});
test('later forecasts with one maturity distinguish current drawdown and forward risk',()=>{
 const series=[{date:'2025-12-01',close:100}];
 while(series.length<241)series.push({date:nextIndexSession(series.at(-1).date),close:100});
 const issue=(horizon,target)=>{
  const date=series[240-horizon].date;
  return {...record,horizon,date,created:date+'T22:00:00.000Z',values:[series[240-horizon].close,...Array(horizon).fill(target)]};
 };
 series[120].close=90;
 const y=issue(240,106),half=issue(120,95),q=issue(60,93),month=issue(20,103);
 const run=(i,list)=>pendingAnnual(list,new Map([['NDX',series.slice(0,i+1)]]),new Date(series[i].date+'T23:00Z'));
 assert.equal(run(120,[y,half,q])[0].alreadyBelow,true);
 assert.equal(run(180,[y,half,q])[0].alreadyBelow,false);
 assert.equal(run(180,[y,half,q])[0].firstBelowAtIssue,series[120].date);
 assert.equal(run(180,[y,half,q])[0].latestClose,100);
 assert.equal(run(220,[y,half,q,month]).length,0);
 assert.equal(run(220,[y,half,q,{...month,values:[101,...month.values.slice(1)]}]).length,0);
 assert.equal(run(240,[y,half,q]).length,0);
 assert.equal(run(180,[y,half,q,q]).length,0);
 assert.equal(run(180,[y,{...q,model:'B'}]).length,0);
 assert.equal(run(180,[issue(240,98),q]).length,0);
 assert.equal(annualComparison([{h:20,base:80,predicted:90}]).length,0);
});
test('the same-end replay preserves direct counts, disjoint roles and annual outcomes',()=>{
 for(const study of Object.values(commonStudy)){
  const years=study.annual.filter(v=>v.declined);
  assert.equal(years.length,study.periods.find(p=>p.h===240).falls);
  for(const p of study.periods){
   const direct={},reference={};
   for(const v of study.annual){
    const point=v.points.find(x=>x.h===p.h);
    assert.ok(point.from<v.date);
    for(const id of point.direct)direct[id]=(direct[id]??0)+1;
    for(const id of point.reference){
     assert.ok(!point.direct.includes(id));
     reference[id]=(reference[id]??0)+1;
    }
   }
   assert.deepEqual(direct,p.direct);
   assert.deepEqual(reference,p.reference);
  }
 }
});
test('annual baseline recovery is distinct from a new downside warning',()=>{
 const q={h:60,base:90,predicted:102};
 const y={h:240,base:100,predicted:101};
 const [review]=annualComparison([q,y]);
 assert.equal(review.below,false);
 assert.equal(review.alreadyBelow,true);
 assert.ok(Math.abs(review.relative-2)<1e-10);
 assert.equal(annualComparison([{...y,predicted:99},q]).length,0);
});

import {shiftedStudy} from '../src/analysis/shifted-calendar.mjs';
import {beforeCloseIssues} from '../src/phase25/records.mjs';
import {targetEvidence} from '../src/phase25/fixed-targets.mjs';
test('alternate annual schedules keep comparable term cohorts and dated input roles',()=>{
 for(const study of Object.values(shiftedStudy)){
  assert.deepEqual(study.map(p=>p.h),[20,60,120,240]);
  for(const {runs,usage} of study){
   assert.equal(runs.length,12);
   assert.deepEqual(runs.map(v=>[v.offset,v.asOf,v.n]),study[0].runs.map(v=>[v.offset,v.asOf,v.n]));
   assert.equal(Object.keys(usage).length,47);
   for(const v of Object.values(usage)){
    assert.ok(v.min<=v.max&&v.max<=23&&v.active<=12&&v.reference<=12);
    if(v.latest)assert.ok(v.latest.source&&v.latest.date<=v.latest.asOf&&v.latest.asOf<=runs[0].asOf);
   }
  }
 }
});
test('restored pre-close issues cannot settle or become scheduled results',()=>{
 const early={...record,created:record.date+'T15:00:00.000Z'};
 assert.deepEqual(beforeCloseIssues([early,record]),[early]);
 const store={getItem:()=>null,setItem:()=>assert.fail('unexpected settlement')};
 assert.deepEqual(settleIssues(store,[early],new Map([['NDX',rows]]),new Date('2026-06-01')),[]);
 assert.deepEqual(pendingMaturities([early],new Map([['NDX',rows.slice(0,3)]])),[]);
});
test('institutional calendar match identifies missing base, pending, broken and complete closes',()=>{
 const t={index:'NDX',source:'A',level:105,date:rows[0].date,published:rows[0].date,target:rows.at(-1).date};
 assert.match(targetEvidence(t,rows.slice(2)),/기준 종가 미확보/);
 assert.match(targetEvidence(t,rows.slice(0,-1)),/만기 종가 대기/);
 assert.match(targetEvidence(t,rows.filter((_,i)=>i!==3)),/거래일 누락/);
 assert.match(targetEvidence(t,rows),/대조 가능/);
 assert.match(targetEvidence({...t,precision:'year-end'},rows),/연말 목표/);
});

import {replayWithMonthly} from '../scripts/phase25-forward-pe.mjs';
test('weekly PE fallback requires comparable monthly history and never mutates the readers',()=>{
 const id='sp500_forward_pe',weekly=()=>1,monthly=()=>2,readers=new Map([[id,weekly]]);
 const base={minimum:15,held:[{id,comparable:14}],inputs:[]};
 const run=n=>replayWithMonthly(rows,120,readers,monthly,(_,h,r)=>r.get(id)===weekly?base:
  {minimum:15,inputs:[{id,comparable:n}]});
 assert.equal(run(14),base);
 assert.equal(run(15).inputs[0].id,id);
 assert.equal(readers.get(id),weekly);
 base.held[0].comparable=15;
 assert.equal(run(16),base);
});
test('a restored role change cannot borrow the original settlement even with unchanged prices',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const run=r=>settleIssues(store,[r],new Map([['NDX',rows]]),new Date('2026-06-01'));
 const roles=modelRoles('NDX','risk',{estimates:[1]});
 const r={...record,directIds:['nasdaq100'],roleSnapshot:freezeRoles(roles,new Map([['nasdaq100','보고']]))};
 assert.equal(run(r).length,1);
 const key=receiptArchive+'.maturity',saved=m.get(key);
 r.roleSnapshot.groups.reverse();
 assert.equal(run(r).length,1);
 r.roleSnapshot.groups.find(v=>v.role==='참고').role='보류';
 m.set(receiptArchive,JSON.stringify([r]));
 assert.equal(run(r).length,0);
 const v=readStoredIssues(store);
 assert.equal(v.records.length,0);
 assert.equal(v.conflicts[0].differences[0].saved,'참고');
 assert.equal(v.conflicts[0].differences[0].current,'보류');
 assert.equal(m.get(key),saved);
});

test('first maturity protects the middle of legacy issue paths without rewriting the receipt',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const run=r=>settleIssues(store,[r],new Map([['NDX',rows]]),new Date('2026-06-01'));
 assert.equal(run(record).length,1);
 const key=receiptArchive+'.maturity',saved=m.get(key);
 const r=structuredClone(record);
 r.values[7]++;
 m.set(receiptArchive,JSON.stringify([r]));
 assert.equal(run(r).length,0);
 assert.match(readStoredIssues(store).conflicts[0].differences[0].label,/중간 전망 경로/);
 assert.equal(m.get(key),saved);
});

import {sxmCitations} from '../src/phase25/gpu-months.mjs';
test('SXM5 reference respects the dated archive and excludes PCIe comparisons',()=>{
 assert.deepEqual(sxmCitations('2026-12-01'),[]);
 assert.deepEqual(sxmCitations(null),[]);
 assert.match(sxmCitations('2026-12-02')[0].detail,/11,700 USD 보고.*PCIe 비교와 모델 입력 제외/);
});
test('daily forward multiple evidence is dated and sums to actual uses',()=>{
 for(const terms of Object.values(dailyInputs))for(const t of terms)for(const run of [t,t.extended]){
  const p=run.usage.sp500_forward_pe;
  assert.equal((p.editions??[]).reduce((s,e)=>s+e.n,0),p.n);
  for(const e of p.editions??[]){
   assert.ok(e.date<=e.published&&e.published<=e.asOf&&e.asOf<=run.through);
   assert.ok(e.comparable>=e.minimum&&e.source&&e.estimated===true);
  }
 }
});

test('independent periods add only complete forecasts outside the shared dates',()=>{
 for(const s of Object.values(commonStudy)){
  for(const p of s.independent){
   const shared=s.periods.find(v=>v.h===p.h);
   assert.equal(p.n,shared.n+p.extra.length);
   assert.equal(p.hits,shared.hits+p.extra.filter(v=>v.hit).length);
   assert.deepEqual(p.extra.map(v=>v.date),s.skipped.filter(v=>!v.missing.some(m=>m.h===p.h)).map(v=>v.date));
   for(const v of p.extra){
    const direct=new Set(v.inputs.map(x=>x.id));
    assert.equal(direct.size,v.inputs.length);
    assert.ok(v.reference.every(id=>!direct.has(id)));
    assert.ok(v.inputs.every(x=>x.source&&typeof x.estimated==='boolean'&&x.date<=v.from&&(!x.published||x.published<=v.from)));
   }
   const cases=[...shared.cases,...p.extra].sort((a,b)=>a.date.localeCompare(b.date));
   cases.forEach((v,i)=>assert.ok(v.from<v.date&&(!i||cases[i-1].date<=v.from)));
   for(const {id} of trackerDefinitions)assert.ok((p.direct[id]??0)+(p.reference[id]??0)<=p.n);
  }
  for(const a of s.annual)if(a.firstBelow)assert.ok(a.firstBelow>a.points[0].from&&a.firstBelow<a.date);
 }
});
test('first interim breach excludes maturity and survives a revised earlier close',()=>{
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const run=i=>settleIssues(store,[record],new Map([['NDX',rows.map((r,j)=>({...r,close:j===i||j===rows.length-1?90:100}))]]),new Date('2026-06-01'))[0];
 assert.equal(run(-1).interim.firstBelow,null);
 const edited=run(4);
 assert.equal(edited.interim.firstBelow,null);
 assert.equal(edited.changedInterim.firstBelow,rows[4].date);
 assert.equal(run(-1).changedInterim,null);
});

test('baseline recovery includes equality and keeps the first relapse across cycles',()=>{
 const path=[100,90,100,95,105,80].map((close,i)=>({date:rows[i+1].date,close}));
 assert.deepEqual(baselinePath(100,path),{firstBelow:rows[2].date,firstRecovery:rows[3].date,firstRelapse:rows[4].date,belowDays:3});
});
test('a revised recovery does not replace the original or backfill legacy receipts',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const run=close=>settleIssues(store,[record],new Map([['NDX',rows.map((v,i)=>({...v,close:i===3||i===5?90:i===4?close:100}))]]),new Date('2026-06-01'))[0];
 const first=run(100),[key,snapshot]=[...m][0];
 assert.equal(first.interim.firstRecovery,rows[4].date);
 assert.equal(first.interim.firstRelapse,rows[5].date);
 const revised=run(95);
 assert.deepEqual(revised.interim,first.interim);
 assert.equal(revised.changedInterim.firstRecovery,rows[6].date);
 assert.equal(revised.changedInterim.firstRelapse,null);
 assert.equal(m.get(key),snapshot);
 const old=JSON.parse(snapshot);
 for(const k of ['firstRecovery','firstRelapse','belowDays'])delete Object.values(old)[0].interim[k];
 m.set(key,JSON.stringify(old));
 const legacy=run(100);
 assert.equal(legacy.changedInterim,null);
 assert.equal(legacy.interim.firstRecovery,undefined);
});
test('independent paths exclude maturity and short samples retain dated evidence',()=>{
 for(const study of Object.values(commonStudy))for(const p of study.independent){
  assert.equal(p.paths.length,p.n);
  for(const v of p.paths){
   const dates=[v.from,v.firstBelow,v.firstRecovery,v.firstRelapse,v.date].filter(Boolean);
   assert.ok(dates.every((d,i)=>!i||dates[i-1]<d));
   assert.ok(v.belowDays>=0&&v.belowDays<p.h);
  }
  for(const v of p.extra){
   assert.deepEqual(new Set(v.short.map(x=>x.id)),new Set(v.reference));
   assert.ok(v.short.every(x=>x.date<=v.from&&(!x.published||x.published<=v.from)&&x.source&&typeof x.estimated==='boolean'&&x.comparable<x.minimum));
  }
 }
});

import {consecutiveStudy} from '../src/analysis/consecutive-calendar.mjs';
test('consecutive maturities include annual slots and use only earlier inputs',()=>{
 for(const [symbol,series] of Object.entries(consecutiveStudy)){
  for(const p of series){
   const annual=commonStudy[symbol].independent.find(v=>v.h===p.h);
   assert.ok(p.n>=annual.n&&p.n<=p.scheduled);
   const c=p.comparison;
   assert.ok(c.n>0&&c.n<=p.n);
   assert.equal(new Set(c.scores.map(v=>v.id)).size,5);
   assert.ok(c.scores.every((v,i)=>v.hits<=c.n&&(!i||c.scores[i-1].error<=v.error)));
   if(c.n===p.n){
    const v=c.scores.find(x=>x.id==='consensus');
    assert.deepEqual([v.hits,v.error,c.hold],[p.hits,p.error,p.hold]);
   }
   if(p.h===240)for(const k of ['n','hits','up','error','hold'])assert.equal(p[k],annual[k]);
   for(const {id} of trackerDefinitions){
    const d=p.direct[id]??0,r=p.reference[id]??0;
    assert.ok(d+r<=p.n);
    if(r)assert.ok(p.nearest[id].comparable<p.nearest[id].minimum);
    for(const x of [p.latest[id],p.nearest[id]].filter(Boolean))
     assert.ok(x.source&&x.date<=x.asOf&&(!x.published||x.published<=x.asOf)&&x.asOf<p.asOf);
   }
  }
 }
});
test('observed close check excludes maturity and does not fabricate legacy differences',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const run=(a,b)=>settleIssues(store,[record],new Map([['NDX',rows.map((v,i)=>({...v,close:i===4?a:i===21?b:100}))]]),new Date('2026-06-01'))[0];
 const first=run(95,100);
 assert.equal(run(95,110).observedChanged,false);
 const edit=run(96,110);
 assert.equal(edit.observedChanged,true);
 assert.deepEqual(edit.interim,first.interim);
 const [key,value]=[...m][0],old=JSON.parse(value);
 delete Object.values(old)[0].interim.observedCheck;
 m.set(key,JSON.stringify(old));
 assert.equal(run(95,110).changedInterim,null);
});

import {priorErrorReview} from '../scripts/phase25-common-calendar.mjs';
import {ppiEditions} from '../src/analysis/ppi-editions.mjs';
test('published PPI references retain edition differences and never fill missing months from revisions',()=>{
 assert.equal(ppiEditions.length,59);
 const pairs=ppiEditions.filter(v=>v.direction);
 assert.equal(pairs.length,51);
 assert.deepEqual(pairs.filter(v=>v.direction.reported!==v.direction.saved).map(v=>v.period),['2023-09','2024-05','2024-09','2026-01','2026-10']);
 assert.deepEqual(ppiEditions.filter(v=>v.saved===null).map(v=>v.period),['2022-01','2023-01','2024-01']);
 assert.equal(ppiEditions.filter(v=>v.saved!==null&&v.saved!==v.reported).length,45);
});
test('a late reversal cannot choose its own winner and a joint lead is skipped',()=>{
 const ids=['a','b'];
 function run(tie=false){
  const series=ids.map(id=>({id,samples:Array.from({length:6},(_,i)=>({
   asOf:rows[i].date,date:rows[i+1].date,actual:i===5?80:110,base:100,predicted:id==='a'||tie?110:80
  }))}));
  return priorErrorReview(series,ids,20);
 }
 assert.equal(run().hits,0);
 assert.equal(run().selected[0].n,1);
 assert.equal(run(true).tied,1);
 for(const periods of Object.values(consecutiveStudy))for(const p of periods){
  const c=p.comparison,a=c.prior;
  assert.equal(a.n+a.tied+5,c.n);
  assert.equal(a.n,a.selected.reduce((n,v)=>n+v.n,0));
  assert.ok(c.scores.every(v=>v.fallHits<=c.falls&&v.fallHits<=v.hits));
  for(const {id} of trackerDefinitions){
   assert.ok((c.direct[id]??0)<=(p.direct[id]??0));
   assert.ok((c.reference[id]??0)<=(p.reference[id]??0));
  }
 }
});
test('missing intermediate data holds recheck without overwriting the original receipt',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const run=data=>settleIssues(store,[record],new Map([['NDX',data]]),new Date('2026-06-01'))[0];
 const receipt=run(rows),snapshot=[...m.values()][0];
 const gap=run(rows.filter((_,i)=>i!==4));
 assert.ok(gap.interimPending);
 assert.deepEqual(gap.interim,receipt.interim);
 assert.equal(gap.changedInterim,null);
 assert.equal([...m.values()][0],snapshot);
 assert.equal(run(rows).interimPending,false);
});

import {pathConflicts} from '../src/phase25/maturity-revisions.mjs';
test('different forecast paths can share observed prices but mismatched receipts are flagged as a group',()=>{
 const a={record,date:rows[21].date,interim:{observedCheck:0}};
 const b={...a,record:{...record,model:'다른 후보'},interim:{observedCheck:1}};
 const other={...b,record:{...record,symbol:'SPX'}};
 assert.equal(pathConflicts([a,other,{...b,interim:null}]).count,0);
 assert.equal(pathConflicts([a,{...b,interim:a.interim}]).count,0);
 const g=pathConflicts([a,b,other]);
 assert.equal(g.count,1);
 assert.deepEqual(g.affected,new Set([a,b]));
});
test('later PPI editions retain date provenance and never bridge the missing October release',()=>{
 assert.equal(ppiEditions.filter(x=>x.calendarMatch).length,20);
 assert.equal(ppiEditions.filter(x=>x.calendarMatch===false).length,3);
 assert.equal(ppiEditions.find(x=>x.period==='2025-11').direction,null);
});
test('nine candidates compare only intersecting maturities with verified factor inputs',()=>{
 for(const periods of Object.values(consecutiveStudy))for(const p of periods){
  const c=p.nine;
  assert.ok(c.n>0&&c.n<=p.comparison.n);
  assert.equal(c.scores.length,9);
  assert.equal(new Set(c.scores.map(v=>v.id)).size,9);
  for(const [i,row] of c.scores.entries()){
   assert.ok(row.available>=c.n&&row.available<=p.n&&row.fallHits<=c.falls);
   if(i)assert.ok(c.scores[i-1].error<=row.error);
   if(row.id!=='consensus')assert.ok(row.inputs.length&&row.inputs.every(id=>id==='gold'||trackerDefinitions.some(v=>v.id===id)));
  }
  assert.equal(c.prior.n+c.prior.tied+Math.min(c.n,5),c.n);
  for(const {id} of trackerDefinitions){
   assert.ok((c.direct[id]??0)<=(p.comparison.direct[id]??0));
   assert.ok((c.reference[id]??0)<=(p.comparison.reference[id]??0));
  }
 }
});

import {matchedLeaders} from '../src/phase25/matched-leaders.mjs';
import {cpiEditions} from '../src/analysis/cpi-editions.mjs';
test('reported CPI confirms stored precision without joining across the annual gap',()=>{
 for(const i of [0,1]){
  const checks=cpiEditions.map(v=>v.checks[i]).filter(Boolean);
  assert.equal(checks.length,58);
  assert.ok(checks.every(v=>+v.saved.toFixed(1)===v.reported));
  assert.equal(checks.filter(v=>v.savedDirection!==v.publishedDirection).length,[5,12][i]);
  assert.equal(checks.filter(v=>v.savedDirection!=null).length,55);
  assert.equal(checks.at(-1).savedDirection,undefined);
 }
});
test('same-maturity leaders compare the subset on the nine-way sample',()=>{
 for(const series of Object.values(consecutiveStudy))for(const p of series){
  assert.equal(matchedLeaders(p.comparison),undefined);
  const v=matchedLeaders(p.nine);
  assert.ok(v.errorGain>=0);
  assert.ok(v.prior.every(r=>p.nine.scores.includes(r)));
  assert.equal(v.superior.length,0);
 }
 const annual=matchedLeaders(consecutiveStudy.NDX[3].nine);
 assert.equal(annual.errorGain,0.4785);
 assert.equal(annual.hitChange,-2);
});
test('annual preview stays out of roles before its publication day has ended',()=>{
 const role=date=>modelRoles('NDX','trend',{estimates:[1],actual:[{date}]}).find(v=>v.id==='sp500_growth_margin');
 assert.equal(role('2026-12-18').role,'보류');
 assert.ok(!role('2026-12-17').reason.includes('16.4'));
 assert.equal(role('2026-12-21').role,'참고');
});
test('first receipt protects the evidence, including auxiliary inputs, independent of key order',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const roles=modelRoles('NDX','risk',{estimates:[1]});
 const r={...record,directIds:['nasdaq100'],roleSnapshot:freezeRoles(roles,new Map([['nasdaq100','보고'],['gold','금 보고']]))};
 const run=()=>settleIssues(store,[r],new Map([['NDX',rows]]),new Date('2026-06-01'));
 assert.equal(run().length,1);
 r.roleSnapshot.sources={gold:'금 보고',nasdaq100:'보고'};
 assert.equal(run().length,1);
 const prior=m.get(receiptArchive+'.maturity');
 r.roleSnapshot.sources.gold='금 추정';
 assert.equal(run().length,0);
 m.set(receiptArchive,JSON.stringify([r]));
 assert.equal(readStoredIssues(store).conflicts[0].differences[0].label,'발행 당시 지표 출처·근거 불일치');
 assert.equal(m.get(receiptArchive+'.maturity'),prior);
});
test('the same role label cannot hide a restored change to a reported input value',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const roles=modelRoles('NDX','risk',{estimates:[1]});
 const r={...record,directIds:['nasdaq100'],roleSnapshot:freezeRoles(roles,new Map([['nasdaq100','보고']])),
  evidence:[{id:'nasdaq100',display:'100',estimated:false}]};
 const run=()=>settleIssues(store,[r],new Map([['NDX',rows]]),new Date('2026-06-01'));
 assert.equal(run().length,1);
 r.evidence[0].display='101';
 assert.equal(run().length,0);
 r.evidence[0].display='100';
 assert.equal(run().length,1);
 r.evidence[0].estimated=true;
 assert.equal(run().length,0);
});
import {balancedRanks} from '../src/phase25/matched-leaders.mjs';
test('matched direction ranks require two directions and exclude ambiguous flat outcomes',()=>{
 const c={up:8,falls:2,n:10,scores:[{id:'a',hits:8,fallHits:0},{id:'b',hits:7,fallHits:2},{id:'c',hits:5,fallHits:1}]};
 const ranks=balancedRanks(c);
 assert.equal(ranks.get('a').place,2);
 assert.equal(ranks.get('c').place,2);
 assert.equal(ranks.get('b').percent,'81.3');
 assert.equal(balancedRanks({...c,n:11}),undefined);
 assert.equal(balancedRanks({...c,falls:0,n:8}),undefined);
});
test('v3 first maturity detects a shifted case even when all counts remain equal',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const r={...record,model:models.consensus,inputs:['nasdaq100','sp500'],comparisons:[12,12],caseMasks:[4095,4095],caseBalance:{n:13,up:9,down:4}};
 const run=()=>settleIssues(store,[r],new Map([['NDX',rows]]),new Date('2026-06-01'));
 assert.equal(run().length,1);
 const receipt=m.get(receiptArchive+'.maturity');
 r.caseMasks[0]=4095+4096-1;
 m.set(receiptArchive,JSON.stringify([r]));
 assert.equal(run().length,0);
 assert.equal(readStoredIssues(store).conflicts[0].differences[0].label,'발행 당시 지표별 비교 사례 불일치');
 assert.equal(m.get(receiptArchive+'.maturity'),receipt);
});
test('a dated SOX estimate remains held and cannot enter earlier reasons',()=>{
 const role=date=>modelRoles('NDX','consensus',{estimates:[1],actual:[{date}]}).find(v=>v.id==='sox_forward_pe');
 assert.doesNotMatch(role('2026-11-03').reason,/16배/);
 assert.match(role('2026-11-04').reason,/16배/);
 assert.equal(role('2026-11-04').role,'보류');
});
test('a backup that reordered source keys keeps the last direct input date and reason',()=>{
 const roles=modelRoles('NDX','risk',{estimates:[1]});
 const r={...record,directIds:['nasdaq100'],roleSnapshot:freezeRoles(roles,new Map([['nasdaq100','보고'],['gold','금 보고']]))};
 const copy=structuredClone(r);
 copy.roleSnapshot.sources={gold:'금 보고',nasdaq100:'보고'};
 const {records}=readStoredIssues({getItem:k=>k===receiptArchive?JSON.stringify([r,copy]):null});
 const row=roleHistory(records).rows[0];
 assert.equal(row.lastDirect,r.date);
 assert.equal(row.latest.source,'보고');
 assert.ok(row.latest.reason);
});
import {caseStudy} from '../src/analysis/case-reuse.mjs';
test('v3 reconstruction uses the same non-overlapping maturities and counts repeated cases separately',()=>{
 for(const symbol of ['NDX','SPX'])for(const [i,v] of caseStudy[symbol].entries()){
  const p=consecutiveStudy[symbol][i];
  assert.deepEqual([v.h,v.n,v.asOf],[p.h,p.n,p.asOf]);
  assert.ok(v.total>=v.distinct&&v.total>=v.all&&v.repeatOrigins<=v.n&&v.max<=v.n);
 }
});
test('v3 preserves case dates across first maturity and excludes a changed outcome date',t=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 Object.defineProperty(globalThis,'localStorage',{value:store,configurable:true});
 t.after(()=>original?Object.defineProperty(globalThis,'localStorage',original):delete globalThis.localStorage);
 const result={actual:[rows[1]],model:'consensus',estimates:rows.slice(2),caseBalance:{n:1,up:1,down:0},
  coverage:{used:[],caseMasks:[],caseWindows:[['2025-02-03','2025-03-03','2025-03-31']]}};
 saveIssue('NDX',rows.slice(0,2),new Date(record.created),result,{},new Map());
 const [r]=JSON.parse(m.get(receiptArchive));
 const run=()=>settleIssues(store,[r],new Map([['NDX',rows]]),new Date('2026-06-01'));
 assert.equal(run().length,1);
 const prior=m.get(receiptArchive+'.maturity');
 assert.equal(Object.values(JSON.parse(prior))[0].windowCheck,r.windowCheck);
 r.caseWindows[0][2]='2025-04-01';
 m.set(receiptArchive,JSON.stringify([r]));
 assert.equal(readStoredIssues(store).conflicts[0].differences[0].label,'발행 당시 유사사례 기간 불일치');
 assert.equal(run().length,0);
 assert.equal(m.get(receiptArchive+'.maturity'),prior);
});
import {caseChanges,caseChangeLabel} from '../src/phase25/input-changes.mjs';
import {weakestCases} from '../src/phase25/input-depth.mjs';
test('input comparisons follow exact intervals and indicator ids across changes in rank',()=>{
 const a=['2022-01-03','2022-02-01','2022-03-02'],b=['2023-01-03','2023-02-01','2023-03-02'];
 const before={...record,windowCheck:1,caseBalance:{n:2},caseWindows:[a,b],inputs:['sp500','us10y'],caseMasks:[1,3]};
 const after={...before,date:'2026-03-05',caseWindows:[b,a],inputs:['us10y','sp500'],caseMasks:[3,2]};
 assert.deepEqual(caseChanges(before,after),{retained:2,added:0,removed:0,common:2,lost:0,gained:0});
 after.caseMasks=[2,3];
 const c=caseChanges(before,after);
 assert.equal(c.lost,1);
 assert.equal(c.gained,1);
 assert.match(caseChangeLabel(c),/같은 사례 2건/);
 assert.equal(caseChanges({...before,windowCheck:undefined},after),undefined);
 assert.equal(caseChanges(before,{...after,horizon:60}),undefined);
});
test('partial case warnings show only dated issue evidence, with latest tie first',()=>{
 const r={...record,windowCheck:1,model:models.consensus,caseBalance:{n:20,up:10,down:10},
  caseWindows:Array.from({length:20},(_,i)=>[String(2000+i)+'-01-03',String(2000+i)+'-02-01',String(2000+i)+'-03-01']),
  inputs:['nasdaq100','us10y'],evidence:[{id:'nasdaq100'},{id:'us10y'}],comparisons:[20,12],caseMasks:[2**20-1,4095]};
 assert.match(weakestCases(r),/1\/2개 · 해당 사례 8건 · 최근 2019-01-03/);
 assert.equal(weakestCases({...r,windowCheck:undefined}),'');
});
test('extended final demand releases enter only eligible historical v3 windows after publication',()=>{
 const periods=Object.values(consecutiveStudy).flat();
 const direct=new Set(periods.flatMap(p=>Object.keys(p.direct)));
 const reference=new Set(periods.flatMap(p=>Object.keys(p.reference)).filter(id=>!direct.has(id)));
 assert.equal(direct.size,27);
 assert.equal(reference.size,11);
 for(const id of ['ppi_headline','ppi_core']){
  assert.deepEqual(periods.map(p=>p.direct[id]??0),[11,1,0,0,2,0,0,0]);
  for(const p of periods){
   const x=p.latest[id];
   if(x)assert.ok(x.date<x.published&&x.published<x.asOf&&x.source.startsWith('BLS WPUFD'));
  }
 }
});
import {widthStudy} from '../src/analysis/history-width.mjs';
test('archive widths follow the case floor, never realized accuracy',()=>{
 for(const s of ['NDX','SPX'])for(const p of widthStudy[s]){
  const base=fixedStudy[s].find(x=>x.h===p.h).width;
  assert.equal(p.width,base*Math.ceil(historyFloor(p.h,base).floor/base));
  assert.equal(p.scheduled,p.fixed.n+p.restored.n+p.unresolved);
  assert.equal(p.common.n,p.extended.n);
  assert.equal(p.common.hold,p.extended.hold);
  for(const [id,n] of Object.entries(p.fixed.direct))assert.ok(n+(p.fixed.ref[id]??0)<=p.fixed.n);
  if(p.h===20){
   const v=p.fixed.earlyCnn;
   assert.ok(v.n<=p.fixed.direct.cnn_fear_greed&&v.comparable>=v.minimum&&v.previous<v.observed&&v.observed<v.date);
  }
 }
});
test('receipt close, time and date edits stay out of scores while published revisions preserve the original',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 m.set(receiptArchive,JSON.stringify([record]));
 const run=prices=>settleIssues(store,[record],new Map([['NDX',prices]]),new Date('2026-06-01'));
 const [first]=run(rows);
 const key=receiptArchive+'.maturity';
 const raw=m.get(key);
 for(const patch of [{close:first.close+1},{checked:'2026-05-01T22:00:00.000Z'},{date:'2026-04-03'}]){
  const copy=JSON.parse(raw);
  Object.assign(Object.values(copy)[0],patch);
  m.set(key,JSON.stringify(copy));
  assert.equal(readStoredIssues(store).conflicts[0].differences[0].label,'최초 만기일·종가·확인 시각 불일치');
  assert.equal(run(rows).length,0);
  assert.equal(maturitySummary([{...first,...patch}]).length,0);
 }
 m.set(key,raw);
 const prices=structuredClone(rows);
 prices.at(-1).close++;
 const [updated]=run(prices);
 assert.equal(updated.close,first.close);
 assert.equal(updated.status,'게시값 변경');
 assert.equal(updated.maturityCheck,first.maturityCheck);
});
test('restored revisions retain order, time and close even after a return to the first price',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const key=receiptArchive+'.maturity';
 m.set(receiptArchive,JSON.stringify([record]));
 const run=(delta,day)=>{
  const prices=structuredClone(rows);
  prices.at(-1).close+=delta;
  return settleIssues(store,[record],new Map([['NDX',prices]]),new Date('2026-06-0'+day));
 };
 run(0,1);run(2,2);
 const [back]=run(0,3);
 assert.equal(back.status,'일치');
 assert.equal(back.revisionsChecked,true);
 const raw=m.get(key);
 for(const change of [v=>v.reverse(),v=>v.pop(),v=>v[0].close++,v=>v[0].checked='2026-06-02T01:00:00Z',v=>v.length=0]){
  const copy=JSON.parse(raw);
  change(Object.values(copy)[0].revisions);
  m.set(key,JSON.stringify(copy));
  assert.equal(readStoredIssues(store).conflicts[0].differences[0].label,'만기 정정 이력 불일치');
  assert.equal(run(0,4).length,0);
  assert.equal(m.get(key),JSON.stringify(copy));
 }
 const old=JSON.parse(raw);
 delete Object.values(old)[0].revisionCheck;
 m.set(key,JSON.stringify(old));
 assert.equal(run(0,4)[0].revisionsChecked,false);
 assert.equal(m.get(key),JSON.stringify(old));
});

import {offsetStudy} from '../src/analysis/width-offsets.mjs';
test('offset calendars reconcile with original origins and report only dated policy evidence',async()=>{
 const {trackerDefinitions}=await import('../src/phase25/tracker-model.mjs');
 const ids=new Set(trackerDefinitions.map(x=>x.id));
 for(const k of ['NDX','SPX'])for(const p of offsetStudy[k]){
  const base=widthStudy[k].find(x=>x.h===p.h);
  assert.equal(p.gaps.length,base.scheduled-base.fixed.n);
  assert.equal(p.gaps.filter(x=>!x.restored).length,base.unresolved);
  assert.deepEqual(p.runs[0].direct,Object.keys(base.fixed.direct));
  assert.deepEqual(p.runs.map(r=>r.offset),[0,1,2,3].map(i=>i*p.h/4));
  for(const [i,r] of p.runs.entries()){
   assert.ok(r.n<=p.scheduled&&r.n>=r.hits&&r.n>=r.up&&r.error>0&&r.hold>0);
   assert.ok(r.direct.every(x=>ids.has(x)));
   assert.ok(!i||r.through<p.runs[i-1].through);
   for(const x of r.policy)assert.ok(x.previousDate<x.date&&x.date<x.origin&&x.origin<r.through&&x.comparable>=x.minimum&&!x.estimated);
  }
  for(const [id,x] of Object.entries(p.nearest))assert.ok(ids.has(id)&&x.missing>0&&x.date>=x.observed&&x.source&&typeof x.estimated==='boolean');
 }
});

import {annualDepth} from '../src/analysis/annual-depth.mjs';
test('longer annual windows reuse the same maturity grid with a separate denominator',()=>{
 for(const k of ['SPX','NDX']){
  const calendar=offsetStudy[k].find(v=>v.h===240);
  for(const {base,extra,offset} of annualDepth[k]){
   assert.equal(extra.width-base.width,260);
   assert.equal(extra.from,base.from);
   assert.equal(extra.through,base.through);
   assert.equal(extra.through,calendar.runs.find(r=>r.offset===offset).through);
   for(const r of [base,extra]){
    assert.equal(r.n+new Set(r.held).size,20);
    assert.ok(r.held.every(day=>day>=r.from&&day<r.through));
    assert.ok(r.n>=r.hits&&r.n>=r.up&&r.error>0&&r.hold>0);
   }
  }
 }
});

import {pairedDepth} from '../src/analysis/paired-depth.mjs';
import {sparseStudy} from '../src/analysis/sparse-audit.mjs';
test('matched depth comparisons separate additional maturities and sparse daily coverage',()=>{
 for(const k of ['SPX','NDX']){
  const annual=annualDepth[k].find(p=>p.offset===180).extra;
  assert.deepEqual(pairedDepth[k].map(x=>x.h),[20,60,120,240]);
  for(const {through,h,scheduled,fixed,all,restored,gaps} of pairedDepth[k]){
   assert.equal(through,annual.through);
   assert.equal(scheduled*h,4800);
   assert.equal(fixed.n+gaps.length,scheduled);
   assert.equal(all.n,fixed.n);
   assert.equal(all.up,fixed.up);
   assert.equal(all.hold,fixed.hold);
   assert.equal(restored.n,gaps.filter(x=>x.restored).length);
   if(h===240){
    assert.equal(fixed.error,annual.error);
    assert.deepEqual(gaps.map(v=>v.date),annual.held);
   }
   for(const g of gaps)assert.ok(g.date<g.end&&g.end<=through);
  }
  for(const {closest:x,eligible,direct,source} of sparseStudy[k]){
   assert.ok(eligible>0&&direct<=eligible&&source);
   assert.ok(x.previous<x.observed&&x.observed<x.origin&&x.comparable<x.minimum);
  }
 }
});
test('daily close snapshots isolate data revisions, local damage and unrecorded older paths',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 m.set(receiptArchive,JSON.stringify([record]));
 const key=receiptArchive+'.maturity';
 const run=prices=>settleIssues(store,[record],new Map([['NDX',prices]]),new Date('2026-06-01'));
 const [first]=run(rows);
 assert.deepEqual(first.pathEdits,[]);
 const original=m.get(key),changed=structuredClone(rows);
 for(const i of [2,7,20])changed[i].close++;
 assert.deepEqual(run(changed)[0].pathEdits,[2,7,20].map(i=>({date:rows[i].date,initial:rows[i].close,close:changed[i].close})));
 assert.equal(m.get(key),original);
 assert.equal(run(rows.slice(0,-1))[0].pathEdits,null);
 const data=JSON.parse(original),v=Object.values(data)[0];
 v.observedCloses[1]++;
 m.set(key,JSON.stringify(data));
 assert.equal(readStoredIssues(store).conflicts[0].differences[0].label,'최초 중간 종가 저장값 불일치');
 assert.equal(run(rows).length,0);
 delete v.observedCloses;
 delete v.snapshotCheck;
 m.set(key,JSON.stringify(data));
 assert.equal(run(changed)[0].pathEdits,null);
 assert.equal(m.get(key),JSON.stringify(data));
});

test('new issue identity is fixed before maturity without rewriting older issues',()=>{
 const previous=globalThis.localStorage;
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 globalThis.localStorage=store;
 try{
  recordBatch('NDX',rows.slice(0,2),new Date(record.created),[{model:'trend',actual:[rows[1]],estimates:rows.slice(2)}]);
  const [issued]=readStoredIssues(store).records;
  assert.ok(Number.isInteger(issued.identityCheck));
  assert.equal(store.getItem(issueKey+'.maturity'),undefined);
  for(const patch of [{created:new Date(Date.parse(issued.created)+1000).toISOString()},{symbol:'SPX'},{model:'다른 후보'}]){
   const copy={...issued,...patch};
   store.setItem(issueKey,JSON.stringify([copy]));
   const state=readStoredIssues(store);
   assert.equal(state.records.length,0);
   assert.ok(state.conflicts[0].differences.some(x=>x.label==='발행 시각·지수·모델·기간 저장값 불일치'));
   assert.equal(settleIssues(store,[copy],new Map([[copy.symbol,rows]]),new Date('2026-06-01')).length,0);
   assert.equal(store.getItem(issueKey+'.maturity'),undefined);
  }
  delete issued.identityCheck;
  store.setItem(issueKey,JSON.stringify([issued]));
  assert.equal(readStoredIssues(store).records.length,1);
 }finally{globalThis.localStorage=previous}
});
test('reported used module observations appear only after archive date with different windows marked',()=>{
 assert.equal(sxmCitations('2026-12-04').length,1);
 const [,entry]=sxmCitations('2026-12-05');
 assert.match(entry.detail,/180일 판매 14건.*17,025.*16건.*21,275.*등락 산출 제외/);
});

import {splitNine} from '../src/analysis/split-nine.mjs';
test('earlier and later nine-candidate samples keep distinct outcome windows and 47 role counts',async()=>{
 const {trackerDefinitions}=await import('../src/phase25/tracker-model.mjs');
 for(const symbol of ['NDX','SPX']){
  assert.deepEqual(splitNine[symbol].map(v=>v.h),[20,60,120,240]);
  for(const {h,periods:[a,b]} of splitNine[symbol]){
   assert.equal(a.asOf,b.from);
   assert.equal(b.asOf,'2026-12-29');
   for(const c of [a,b]){
    assert.equal(c.scheduled*h,2400);
    assert.ok(c.n<=c.scheduled&&c.n===c.falls+c.up);
    if(!c.n)continue;
    assert.ok(c.first>=c.from&&c.last<=c.asOf);
    assert.equal(new Set(c.scores.map(v=>v.id)).size,9);
    for(const [i,x] of c.scores.entries()){
     assert.ok(x.available>=c.n&&x.hits<=c.n&&x.fallHits<=c.falls);
     if(i)assert.ok(c.scores[i-1].error<=x.error);
    }
    for(const {id} of trackerDefinitions)assert.ok((c.direct[id]??0)+(c.reference[id]??0)<=c.n);
    assert.equal(c.direct[symbol==='NDX'?'nasdaq100':'sp500'],c.n);
   }
  }
 }
});

import {bridgeStudy} from '../src/analysis/input-bridge.mjs';
test('v3 저장본과 보강 모의의 지표 근거 및 공통 만기 일치',()=>{
 for(const symbol of ['NDX','SPX']){
  const periods=bridgeStudy[symbol];
  assert.deepEqual(periods.map(p=>p.h),[20,60,120,240]);
  for(const p of periods){
   const [local,extra]=p.latest;
   assert.equal(local.cases,extra.cases);
   assert.deepEqual(Object.keys(local.evidence).sort(),trackerDefinitions.map(x=>x.id).sort());
   assert.equal(Object.keys(local.evidence).length,47);
   for(const v of p.latest){
    assert.equal(new Set(v.direct).size,v.direct.length);
    for(const id of v.direct)assert.ok(v.evidence[id]);
   }
   for(const v of p.common){
    for(const key of ['n','up','hold'])assert.equal(v[key],p.common[0][key]);
    assert.equal(v.error===null,!v.n);
   }
   if(p.origin==='2026-12-29'){
    assert.equal(local.direct.length,p.h===20?4:0);
    if(p.h<=60)assert.ok(extra.direct.length>local.direct.length);
    else assert.equal(p.common[0].n,0);
   }
  }
 }
});

test('발행 누락 만기만 별도 표시하고 원본 복구 전까지 집계하지 않음',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const r={...record,model:models.trend};
 const save=items=>m.set(receiptArchive,JSON.stringify(items));
 const read=()=>readStoredIssues(store);
 const run=()=>settleIssues(store,read().records,new Map([['NDX',rows]]),new Date('2026-06-01'));
 save([r]);
 assert.equal(run().length,1);
 const raw=m.get(receiptArchive+'.maturity');
 save([]);
 const {symbol,model,date,horizon,created}=r;
 assert.deepEqual(read().unmatched,[{symbol,model,date,horizon,created}]);
 assert.equal(run().length,0);
 save([{...r,created:date+'T23:00:00.000Z'}]);
 assert.equal(read().conflicts.length,1);
 assert.equal(read().unmatched,undefined);
 save([r]);
 assert.equal(read().unmatched,undefined);
 assert.equal(run().length,1);
 assert.equal(m.get(receiptArchive+'.maturity'),raw);
});

import {weeklyFx} from '../scripts/phase25-input-bridge.mjs';
test('보관 H.10은 전주 관측 쌍만 두 번째 거래일부터 사용하고 휴장·공백·출처를 구분한다',()=>{
 const history=['2026-12-28','2026-12-29','2026-12-30','2027-01-04','2027-01-05'].map(date=>({date}));
 const pair={previousDate:'2026-12-23',date:'2026-12-24',source:'Federal Reserve H.10 DEXKOUS',estimated:false};
 const read=(change={},days=history)=>weeklyFx(d=>d===pair.date?{...pair,...change}:null,days);
 assert.equal(read()('2026-12-28'),undefined);
 assert.equal(read()('2026-12-29').date,pair.date);
 assert.equal(read({},history.slice(1))('2026-12-29'),undefined);
 assert.equal(read()('2027-01-05'),undefined);
 const holiday=weeklyFx(d=>d==='2026-10-09'?{...pair,previousDate:'2026-10-08',date:d}:null,
  ['2026-10-12','2026-10-13','2026-10-14'].map(date=>({date})));
 assert.equal(holiday('2026-10-13'),undefined);
 assert.equal(holiday('2026-10-14').date,'2026-10-09');
 for(const change of [{estimated:true},{source:'Yahoo Finance KRW=X'},{previousDate:'2026-12-18'},{date:'2026-12-29'}])
  assert.equal(read(change)('2026-12-29'),undefined);
 for(const symbol of ['NDX','SPX']){
  const [short,quarter]=bridgeStudy[symbol];
  if(short.origin!=='2026-12-29')continue;
  assert.ok(short.latest[1].direct.includes('usdkrw'));
  assert.ok(!quarter.latest[1].direct.includes('usdkrw'));
  assert.match(short.latest[1].evidence.usdkrw,/가정.*2026-12-23 → 2026-12-24.*보고/);
 }
});

test('만기 키·값 손상은 해당 묶음만 격리하고 최초 대조 재생성을 차단한다',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const issues=[models.trend,models.risk].map(model=>({...record,model}));
 m.set(receiptArchive,JSON.stringify(issues));
 const run=()=>settleIssues(store,issues,new Map([['NDX',rows]]),new Date('2026-06-01'));
 assert.equal(run().length,2);
 const key=receiptArchive+'.maturity',raw=m.get(key);
 const [[id,v],[other,ok]]=Object.entries(JSON.parse(raw));
 for(const [bad,value] of [[id,null],[id,{}],[' '+id,v],[id,{...v,close:-1}],[JSON.stringify(JSON.parse(id).slice(0,4)),v]]){
  const original=JSON.stringify({[bad]:value,[other]:ok});
  m.set(key,original);
  const result=readStoredIssues(store);
  assert.equal(result.records.length,1);
  assert.match(result.conflicts[0].differences[0].label,/형식 손상/);
  assert.equal(run().length,1);
  assert.equal(m.get(key),original);
 }
 const legacy={close:v.close,checked:v.checked,date:record.date};
 m.set(key,JSON.stringify({[id]:legacy,[other]:ok}));
 assert.equal(readStoredIssues(store).conflicts[0].differences[0].label,'이전 기록의 만기 거래일 불일치');
 assert.equal(run().length,1);
 m.set(key,raw);
 assert.equal(run().length,2);
});

import {h10ReleaseFloor} from '../src/analysis/h10-cutoff.mjs';
test('연준 전주분 공표 전에는 금요일 환율을 월요일 종가에 연결하지 않는다',()=>{
 assert.equal(h10ReleaseFloor('2026-12-24'),'2026-12-28');
 assert.equal(h10ReleaseFloor('2026-10-09'),'2026-10-13');
 assert.equal(h10ReleaseFloor('2026-01-13'),'2026-01-20');
 assert.equal(h10ReleaseFloor('2026-05-22'),'2026-05-26');
 assert.equal(h10ReleaseFloor('2026-09-04'),'2026-09-08');
 assert.equal(h10ReleaseFloor('2026-12-28'),'2027-01-04');
});
test('추가 구간 47종 분류와 비중복 4,800거래일 만기 집계 일치',()=>{
 for(const p of [...bridgeStudy.NDX,...bridgeStudy.SPX]){
  const {past,combined,rolesById,scheduled}=p.extension;
  assert.equal((scheduled+p.scheduled)*p.h,4800);
  assert.equal(Object.keys(rolesById).length,47);
  for(const {id} of trackerDefinitions){
   const [d,r]=rolesById[id];
   assert.ok(d>=0&&r>=0&&d+r<=scheduled);
   assert.equal(past.direct.includes(id),d>0);
  }
  for(const k of ['n','hits','up'])assert.equal(combined[k],past[k]+p.totals[2][k]);
  for(const k of ['error','hold'])assert.ok(Math.abs(combined[k]-(past[k]*past.n+p.totals[2][k]*p.totals[2].n)/combined.n)<.00011);
 }
});
test('식별 불능 만기 키 복구 전에는 정상 기록만 읽고 누락분을 다시 쓰지 않는다',()=>{
 const m=new Map(),store={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 const issues=[models.trend,models.risk].map(model=>({...record,model}));
 m.set(receiptArchive,JSON.stringify(issues));
 const run=()=>settleIssues(store,issues,new Map([['NDX',rows]]),new Date('2026-06-01'));
 assert.equal(run().length,2);
 const key=receiptArchive+'.maturity',raw=m.get(key);
 const [[id,v],[other,ok]]=Object.entries(JSON.parse(raw));
 for(const broken of [id.slice(1),'[]','null','["NDX","A","bad",20]']){
  const original=JSON.stringify({[broken]:v,[other]:ok});
  m.set(key,original);
  assert.equal(readStoredIssues(store).unidentified,1);
  assert.equal(run().length,1);
  assert.equal(m.get(key),original);
 }
 m.set(key,raw);
 assert.equal(run().length,2);
});
