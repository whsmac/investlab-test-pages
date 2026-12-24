import test from 'node:test';import assert from 'node:assert/strict';
import {rangeByCoordinates,rangeByDates,shiftRange,zoomRange,dailyMoveImportance,eventImportanceEvidence,groupVisibleMarkers,eventMarkerStyle,EVENT_MARKER_STYLES,filterDisplayMarkers,filterMarkerEvents,combineMarkerParts,markerParts} from '../src/analysis/phase2-display-range.mjs';
test('date range uses only supplied observations and preserves gap points',()=>{const r=[{date:'2024-01-01'},{date:'2024-01-03',close:null},{date:'2024-01-05'}];assert.deepEqual(rangeByDates(r,'2024-01-02','2024-01-05'),[1,2]);assert.equal(rangeByDates(r,'2024-01-04','2024-01-04'),null);assert.equal(rangeByDates(r,'2024-01-05','2024-01-01'),null);});
test('bounded shifts and zoom preserve range within data',()=>{assert.deepEqual(shiftRange(100,[20,39],100),[80,99]);assert.deepEqual(shiftRange(100,[20,39],-100),[0,19]);assert.deepEqual(zoomRange(100,[20,39],.5,0),[20,29]);assert.deepEqual(zoomRange(100,[20,39],.5,1),[30,39]);assert.deepEqual(zoomRange(100,[20,39],10),[0,99]);assert.deepEqual(zoomRange(3,[0,2],.5),[0,2]);assert.throws(()=>shiftRange(10,[3,12],1));});

test('one-session research importance uses separate NDX/SPX thresholds',()=>{assert.equal(dailyMoveImportance('NDX',[-2]).label,'일반 연구');assert.equal(dailyMoveImportance('NDX',[3]).label,'주요 연구');assert.equal(dailyMoveImportance('NDX',[-5]).label,'심층 연구');assert.equal(dailyMoveImportance('NDX',[7]).label,'특별 연구');assert.equal(dailyMoveImportance('SPX',[1.5]).label,'일반 연구');assert.equal(dailyMoveImportance('SPX',[2]).label,'주요 연구');assert.equal(dailyMoveImportance('SPX',[3]).label,'심층 연구');assert.equal(dailyMoveImportance('SPX',[-5]).label,'특별 연구');assert.equal(dailyMoveImportance('NDX',[]).label,'미확인');});

test('23-114 dense display groups split on expansion and retain original markers',()=>{const rows=Array.from({length:6},(_,i)=>({date:'d'+i})),markers=[{date:'d0',label:'a'},{date:'d1',label:'b'},{date:'d5',label:'c'},{date:'missing',label:'x'}];const narrow=groupVisibleMarkers(markers,rows,i=>i*10);assert.equal(narrow.length,2);assert.deepEqual(narrow[0].groupedMarkers,markers.slice(0,2));assert.deepEqual(groupVisibleMarkers(markers,rows,i=>i*50),markers.slice(0,3));assert.equal(markers.length,4);});

test('23-89 event marker families distinguish categories by symbol and color without implying risk',()=>{const kinds=['move','daily-ma','monthly-ma','ma-pair','first-decline','compound','other'];const styles=kinds.map(kind=>eventMarkerStyle([{kind}]));assert.equal(new Set(styles.map(s=>s.symbol)).size,7);assert.equal(new Set(styles.map(s=>s.color)).size,7);assert.equal(eventMarkerStyle([{kind:'ma-pair'},{kind:'ma-gap'}]).family,'structure');assert.equal(eventMarkerStyle([{kind:'move'},{kind:'daily-ma'}]).family,'mixed');assert.equal(eventMarkerStyle([]).family,'unknown');assert.equal(Object.keys(EVENT_MARKER_STYLES).length,12);});

test('610 daily evidence is identical for all surfaces, uses only selected one-day hits and earliest tied date',()=>{const e={kind:'move',ticker:'NDX',hits:[{window:5,returnPct:-15,date:'2024-01-01'},{window:1,returnPct:-5,date:'2024-01-05'},{window:1,returnPct:5,date:'2024-01-02'},{window:1,returnPct:NaN,date:'2024-01-01'}]};assert.deepEqual(eventImportanceEvidence(e),{label:'심층 연구',magnitude:5,date:'2024-01-02'});assert.equal(eventImportanceEvidence({...e,ticker:'SPX'}).label,'특별 연구');assert.deepEqual(eventImportanceEvidence({...e,hits:e.hits.slice(0,1)}),{label:'미확인',magnitude:null,date:null});assert.deepEqual(eventImportanceEvidence({...e,kind:'daily-ma'}),{label:'해당 없음',magnitude:null,date:null});for(const [ticker,limits] of [['NDX',[2,3,5,7]],['SPX',[1.5,2,3,5]]])for(const limit of limits){const label=n=>dailyMoveImportance(ticker,[n]).label;assert.equal(label(limit),label(-limit));assert.notEqual(label(limit-0.00001),label(limit));}});

test('756 move direction, manual and structural-risk have distinct shared symbols and colors',()=>{const cases=[[{kind:'move',direction:'up'},'move-up','↑'],[{kind:'move',direction:'down'},'move-down','↓'],[{kind:'surge'},'move-up','↑'],[{kind:'decline'},'move-down','↓'],[{kind:'manual-event'},'manual-event','●'],[{kind:'structural-risk-candidate'},'structural-risk','▣']];for(const [e,f,s] of cases){const style=eventMarkerStyle([e]);assert.equal(style.family,f);assert.equal(style.symbol,s);}assert.equal(new Set(cases.slice(0,2).concat(cases.slice(4)).map(([e])=>eventMarkerStyle([e]).color)).size,4);assert.equal(eventMarkerStyle([{kind:'surge'},{kind:'decline'}]).family,'mixed');assert.equal(eventMarkerStyle([{kind:'weekly_above'}]).family,'structure');assert.equal(eventMarkerStyle([{kind:'unrecognized'}]).family,'unknown');});

test('757 marker-only choices preserve untyped graph landmarks, immutable sources and exact mixed references',()=>{
 const events=[{kind:'decline',key:'down'},{kind:'surge',key:'up'},{kind:'weekly_below',key:'weekly'}],date='2024-01-01',landmark={date,label:'고점'},mi=combineMarkerParts(date,markerParts(events,e=>e.key));const before=JSON.stringify(events),hidden=new Set(['move-down','structure']);
 assert.deepEqual(filterMarkerEvents(events,hidden).map(e=>e.key),['up']);const result=filterDisplayMarkers([landmark,mi],hidden);assert.equal(result[0],landmark);assert.equal(result[1].family,'move-up');assert.deepEqual(result[1].eventKeys,['up']);assert.equal(result[1].label,'up');assert.deepEqual(filterDisplayMarkers([landmark,mi],new Set(['move-down','move-up','structure'])),[landmark]);assert.equal(filterDisplayMarkers([mi],new Set())[0].family,'mixed');assert.equal(JSON.stringify(events),before);assert.deepEqual(mi.eventKeys,['down','up','weekly']);
});

 test('838 exact mixed date/D+n coordinates use input order rather than lexical dates',()=>{const rows=['2024-01-02','2024-01-03','D+1','D+2','D+10'].map(date=>({date}));assert.deepEqual(rangeByCoordinates(rows,'D+2','D+10'),[3,4]);assert.deepEqual(rangeByCoordinates(rows,'2024-01-03','D+2'),[1,3]);assert.equal(rangeByCoordinates(rows,'D+10','D+2'),null);assert.equal(rangeByCoordinates(rows,'2024-01-04','D+2'),null);assert.equal(rangeByCoordinates([...rows,rows[0]],'2024-01-02','D+2'),null);});

import {displayRangeHistory} from '../src/analysis/phase2-display-range.mjs';
test('10 zooming in cannot broaden a short manual selection, even with an edge anchor',()=>{
 for(let n=1;n<=15;n++)for(let left=0;left<n;left++)for(let right=left;right<n;right++){
  for(const anchor of [0,.5,1]){
   const original=[left,right];
   const [a,b]=zoomRange(n,original,.65,anchor),[c,d]=zoomRange(n,original,1.5,anchor);
   assert.ok(left<=a&&a<=b&&b<=right);
   assert.ok(c<=left&&d>=right&&c>=0&&d<n);
   assert.deepEqual(zoomRange(n,original,1,anchor),original);
   if(right-left<5)assert.deepEqual([a,b],original);
  }
 }
});
test('10 chart history respects empty periods, duplicate input and independent branches',()=>{
 const history=displayRangeHistory(null),other=displayRangeHistory([0,5]);
 const input=[3,8];history.apply(input);input[0]=0;
 history.apply([3,8]);assert.equal(history.move(-1),null);
 assert.ok(!history.canUndo&&history.canRedo);
 const restored=history.move(1);assert.deepEqual(restored,[3,8]);restored[0]=1;
 history.apply([4,9]);assert.deepEqual(history.move(-1),[3,8]);
 history.apply([3,8]);assert.equal(history.canRedo,true);
 history.apply([2,7]);assert.equal(history.canRedo,false);
 assert.equal(other.canUndo,false);
});
test('10 slider movement coalesces into one step and retained history is bounded',()=>{
 const h=displayRangeHistory([0,4]);
 for(let i=1;i<=10;i++)h.apply([i,i+4],true);
 h.finish();
 assert.deepEqual(h.move(-1),[0,4]);assert.equal(h.canUndo,false);
 assert.deepEqual(h.move(1),[10,14]);
 h.apply([11,15],true);h.apply([10,14],true);h.finish();
 assert.deepEqual(h.move(-1),[0,4]);
 for(let i=1;i<=40;i++)h.apply([i,i+4]);
 for(let i=0;i<30;i++)h.move(-1);
 assert.equal(h.canUndo,false);assert.deepEqual(h.move(1),[11,15]);
});

import {chartDateAxis,calendarRangeRows} from '../src/ui/phase2-event-range-chart.mjs';
test('23-116 long display spans keep original dates and bounded zoom ticks',()=>{
 const start='2000-01-01',after=n=>new Date(Date.parse(start)+86400000*n).toISOString().slice(0,10);
 assert.equal(chartDateAxis([start,after(11999)],'달력').rows.length,12000);
 assert.throws(()=>calendarRangeRows(start,after(12000)));
 for(const end of [after(12000),'9999-12-31']){
  const dates=Object.freeze([end,start,after(1),start]);
  const {rows,coordinateLabel}=chartDateAxis(dates,'달력');
  assert.match(coordinateLabel,/보조 눈금/);
  assert.ok(rows.length>3&&rows.length<=1003);
  assert.deepEqual(rows.slice(0,2),[{date:start},{date:after(1)}]);
  assert.deepEqual(rows.at(-1),{date:end});
  assert.deepEqual(rangeByDates(rows,start,after(1)),[0,1]);
  assert.ok(zoomRange(rows.length,[0,rows.length-1],.5)[0]>0);
 }
});
