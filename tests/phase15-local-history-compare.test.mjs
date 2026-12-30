import test from 'node:test';import assert from 'node:assert/strict';
import {LOCAL_HISTORY_SPECS as S,historyChunk,compareLocalHistory} from '../src/market/phase15-local-history-compare.mjs';
import {createLocalCumulativeCompare,CUMULATIVE_COMPARE_FORMAT} from '../src/market/phase15-local-cumulative-compare.mjs';
import {renderLocalHistoryCompare} from '../src/ui/phase15-local-history-compare-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const key='nq-b160',days=['2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-25','2026-12-28'];
const point=(k,date,value)=>({date,value,source:S[k].source,sourceUrl:S[k].url});
const track=(k,asOf,value,change={})=>({...S[k],asOf,values:[value],...change});
const chunk=(k,proof='exact-receipt',dates=days,base=123456)=>historyChunk(k,proof,dates.map((d,i)=>point(k,d,base+i)));
test('B162 specific source observation comparisons separate exact dates, duplicates/conflicts, invalid data and other definitions',()=>{
 const a=chunk(key),tracker=[track(key,days[0],123456),track(key,days[0],123456),track(key,days[1],999999),
  track(key,days[2],123458),track(key,days[2],999999),track(key,days[3],123459,{source:'different'}),
  track(key,days[4],123460,{values:[]}),track(key,'2026-12-18',999999)];
 const r=compareLocalHistory(tracker,[a]),g=r.groups[0];assert.deepEqual(g.counts,{same:1,different:1,conflict:1,invalid:1,basisGap:1,localOnly:1,trackerOnly:1});
 assert.equal(g.numericCompared,true);assert.equal(g.numericEligible,true);assert.equal(g.sourceRows,6);assert.equal(g.exceptionTotal,3);
 assert.ok(!JSON.stringify(r).includes('123456'));assert.ok(!JSON.stringify(r).includes('999999'));assert.equal(r.formalAccepted,0);assert.equal(r.merged,false);
});
test('native tracker-only conflicts and malformed dates are exceptions not ordinary missing local observations',()=>{
 const a=chunk(key,'exact-receipt',[days[0]]);
 const g=compareLocalHistory([
  track(key,days[0],123456),track(key,days[1],10),track(key,days[1],20),
  track(key,days[2],10,{values:[]}),track(key,days[3],10),
  track(key,days[4],10),track(key,days[4],10,{values:[]})
 ],[a]).groups[0];
 assert.deepEqual(g.counts,{same:1,different:0,conflict:1,invalid:2,basisGap:0,localOnly:0,trackerOnly:1});
 assert.equal(g.exceptionTotal,3);assert.equal(g.formalResult,null);
});
test('B162 same date with different source, label, unit, type, target, report date, date kind or source link is never numerically compared',()=>{
 const a=chunk(key),changes=[{source:'provider 2'},{label:'other definition'},{unit:'USD'},{kind:'forecast-estimate'},{target:'CY2027'},{sourceDate:'2026-12-24'},{dateKind:'보도일'},{url:'https://example.test'}];
 for(const bad of changes){const r=compareLocalHistory([track(key,days[0],123456,bad)],[a]),g=r.groups[0];assert.equal(g.counts.same+g.counts.different,0);assert.equal(g.counts.basisGap,1);assert.equal(g.numericCompared,false);}
 const e=compareLocalHistory([track(key,days[0],123456,{asOf:null,sourceDate:days[0]})],[a]).groups[0];assert.equal(e.counts.same,0);assert.equal(e.counts.basisGap,0);
});
test('B162 alternative NQ editions remain independent; VIX pair/unverified or wrong source file cannot produce numeric matches',()=>{
 const a=chunk(key),b=chunk('nq-b151','exact-receipt',days,222222),vix=chunk('vix-pair','paired-unverified'),unknown=chunk('fred-dow','unverified');
 const r=compareLocalHistory([track(key,days[0],123456),track('nq-b151',days[0],222222),track('vix-pair',days[0],123456),track('fred-dow',days[0],123456)],[a,b,vix,unknown]);
 assert.equal(r.groups.length,4);assert.equal(r.groups[0].counts.same,1);assert.equal(r.groups[1].counts.same,1);assert.equal(r.groups[2].numericEligible,false);assert.equal(r.groups[3].numericEligible,false);
 const malformed={...a,rows:a.rows.map(x=>({...x,source:'unknown'}))};assert.equal(compareLocalHistory([], [malformed]).groups[0].numericEligible,false);
 const duplicate=compareLocalHistory([track(key,days[0],123456)],[a,a]);assert.equal(duplicate.sourceGroups,1);assert.equal(duplicate.groups[0].numericEligible,false);
});
test('B162 no tracker input yields source coverage only, no comparison; bounded exception detail and direct API basis restricted',()=>{
 const r=compareLocalHistory([], [chunk(key)]);assert.equal(r.groups[0].numericEligible,true);assert.equal(r.numericComparedGroups,0);assert.equal(r.groups[0].counts.localOnly,days.length);
 const dates=Array.from({length:50},(_,i)=>new Date(Date.UTC(2026,9,1+i)).toISOString().slice(0,10));
 const out=compareLocalHistory(dates.map(d=>track(key,d,-1)),[chunk(key,'exact-receipt',dates)]).groups[0];assert.equal(out.counts.different,50);assert.equal(out.exceptions.length,30);
 assert.equal(compareLocalHistory([], [chunk('nq-b160','direct-api')]).groups[0].numericEligible,false);
 assert.equal(compareLocalHistory([], [chunk('btc-b147','direct-api')]).groups[0].numericEligible,true);
});
test('B162 existing report results remain independent; changed epoch invalidates pending comparison; UI no values',async()=>{
 const d=days[0],tracker=track(key,d,123456),raw=JSON.stringify({format:CUMULATIVE_COMPARE_FORMAT,rows:[tracker]});
 let existing={ready:true,epoch:'1:1',items:new Map(),supplemental:[],localHistory:()=>[chunk(key)]};
 const reader=createLocalCumulativeCompare({getExisting:()=>existing,now:()=>new Date('2026-12-29T01:00:00Z')});
 await reader.open({size:raw.length,text:async()=>raw});const r=reader.view().result;
 assert.equal(r.counts['tracker-only'],1);assert.equal(r.existingTotal,0);assert.equal(r.localHistory.groups[0].counts.same,1);assert.equal(r.formalAccepted,0);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{const n=renderLocalHistoryCompare(r.localHistory);assert.match(n.textContent,/동일 기준 일치 1/);assert.match(n.textContent,/공식 354칸과 별도/);assert.doesNotMatch(n.textContent,/123456/);assert.equal(descendants(n).filter(x=>x.tag==='section').length,1);}finally{globalThis.document=old;}
 let finish;const pending=reader.open({size:raw.length,text:()=>new Promise(res=>finish=res)});existing={...existing,epoch:'1:2',localHistory:()=>[]};finish(raw);await pending;assert.equal(reader.view().status,'idle');
});

test('B174 exact B147 all-blank public source dates are held, not numeric matches or source-only gaps',()=>{
 const k='btc-b147',date='2024-01-15',rows=[track(k,date,0)];
 const a=chunk(k,'exact-receipt',[date],0),g=compareLocalHistory(rows,[a]).groups[0];
 assert.equal(g.sourceHeld,1);assert.equal(g.counts.same,0);assert.equal(g.counts.different,0);assert.equal(g.counts.localOnly,0);assert.equal(g.counts.trackerOnly,0);assert.equal(g.numericCompared,false);assert.equal(g.exceptionTotal,1);
 const direct=compareLocalHistory(rows,[chunk(k,'direct-api',[date],0)]).groups[0];
 assert.equal(direct.sourceHeld,0);assert.equal(direct.counts.same,1);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{assert.match(renderLocalHistoryCompare(compareLocalHistory(rows,[a])).textContent,/원천 공란으로 수치 대조 보류 1일/);}finally{globalThis.document=old;}
});
test('B186 direct API last zero is retained as held coordinate rather than numeric match or tracker-only',()=>{
 const key='btc-b147',s=S[key],row=d=>({date:d,value:d==='2026-12-24'?10:0,source:s.source,sourceUrl:s.url});
 const chunk=historyChunk(key,'direct-api',[row('2026-12-24'),row('2026-12-28')]);
 const result=compareLocalHistory([{...s,asOf:'2026-12-28',values:[0]}],[chunk]).groups[0];
 assert.equal(result.sourceHeld,1);assert.equal(result.counts.same,0);assert.equal(result.counts.trackerOnly,0);assert.equal(result.sourceRows,2);
});

test('B188 and B152 exact receipt withheld last date is not a numerical match or missing history',()=>{
 for(const key of ['cnn-b188','cnn-b152']){
  const a=chunk(key,'exact-receipt',['2026-12-24'],50),g=compareLocalHistory([track(key,'2026-12-24',50),track(key,'2026-12-28',52)], [a]).groups[0];
  assert.equal(g.counts.same,1);assert.equal(g.counts.different,0);assert.equal(g.counts.trackerOnly,0);assert.equal(g.sourceHeld,1);
  assert.deepEqual(g.exceptions,[{date:'2026-12-28',status:'source-unconfirmed'}]);
  const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
  try{const ui=renderLocalHistoryCompare({sourceGroups:1,groups:[g]});assert.match(ui.textContent,/마감 미확인으로 수치 대조 보류 1일/);assert.doesNotMatch(ui.textContent,/ETF 칸/);}finally{globalThis.document=old;}
 }
});

test('B196 sheet verification is scoped to the two 12/28 GIW series and never confers acceptance',()=>{
 for(const k of ['giw-nasdaq-b195','giw-sox-b195','giw-nasdaq-b171','nq-b160']){
  const r=compareLocalHistory([track(k,days[0],123456)],[chunk(k,'giw-sheet')]);
  assert.equal(r.groups[0].numericEligible,k.endsWith('-b195'));assert.equal(r.formalAccepted,0);
 }
});

test('restored source revision remains held even when an earlier edition has no row for the date',()=>{
 const key='fred-hy_spread-b194',date='2026-12-28',old='2026-12-24';
 const source=chunk(key,'exact-receipt',[old],3.5);
 const auto={chunks:[],heldFor:k=>k===key?new Set([date]):undefined};
 const tracker=[track(key,date,3.6),track(key,old,3.5)];
 const g=compareLocalHistory(tracker,[source],auto).groups[0];
 assert.equal(g.counts.same,1);assert.equal(g.counts.trackerOnly,0);
 assert.equal(g.sourceHeld,1);assert.equal(g.revisions,1);assert.equal(g.exceptionTotal,1);
 assert.deepEqual(g.exceptions,[{date,status:'source-revision'}]);
 assert.equal(g.formalResult,null);
 const independent=compareLocalHistory(tracker,[source],{chunks:[],heldFor:()=>undefined}).groups[0];
 assert.equal(independent.counts.trackerOnly,1);assert.equal(independent.sourceHeld,0);
});
