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
