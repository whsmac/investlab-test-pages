import test from 'node:test';import assert from 'node:assert/strict';
import {parseDjiaPerformanceXls,readDjiaWorkbook,createDjiaLocalReader,DJIA_RECEIPT} from '../src/market/phase15-djia-local-history.mjs';
import {renderDjiaLocalHistory} from '../src/ui/phase15-djia-local-history-ui.mjs';
import {compareLocalHistory,LOCAL_HISTORY_SPECS,historyChunk} from '../src/market/phase15-local-history-compare.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const DAY='2026-12-29',serial=date=>(Date.parse(date+'T00:00:00Z')-Date.UTC(1899,11,30))/86400000;
const rec=(t,b=Buffer.alloc(0))=>{const h=Buffer.alloc(4);h.writeUInt16LE(t);h.writeUInt16LE(b.length,2);return Buffer.concat([h,b]);};
const bof=kind=>{const b=Buffer.alloc(16);b.writeUInt16LE(0x600);b.writeUInt16LE(kind,2);return rec(0x809,b);};
const text=s=>{const h=Buffer.alloc(3);h.writeUInt16LE(s.length);return Buffer.concat([h,Buffer.from(s)]);};
const label=(row,col,i)=>{const b=Buffer.alloc(10);b.writeUInt16LE(row);b.writeUInt16LE(col,2);b.writeUInt32LE(i,6);return rec(0xfd,b);};
const n=(row,col,value)=>{const b=Buffer.alloc(14);b.writeUInt16LE(row);b.writeUInt16LE(col,2);b.writeDoubleLE(value,6);return rec(0x203,b);};
// Synthetic spreadsheet, including continued disclaimer string, no vendor data.
// Only actual XLS file bytes from the public UI were used in offline checks.
function fixture({symbol='Dow Jones Industrial Average',duplicate=false,badValue=false,badFormula=false}={}){
 const dates=[];for(let ms=Date.parse('2024-01-02');ms<=Date.parse('2026-12-24');ms+=86400000){const d=new Date(ms);if(d.getUTCDay()>0&&d.getUTCDay()<6)dates.push(d.toISOString().slice(0,10));}
 const ws=[bof(0x10),label(3,0,1),label(3,1,3),label(6,0,0),label(6,1,4)];
 dates.forEach((day,i)=>{ws.push(n(i+7,0,serial(duplicate&&i===1?dates[0]:day)),n(i+7,1,badValue&&i===0?-1:100+i));});if(badFormula)ws.push(rec(6,Buffer.alloc(20)));
 ws.push(label(dates.length+10,0,2),rec(10));
 const sshead=Buffer.alloc(8);sshead.writeUInt32LE(5);sshead.writeUInt32LE(5,4);
 const disclaimer='Source: S&P Dow Jones Indices LLC. '+ 'x'.repeat(50),full=Buffer.concat([sshead,text('Effective date '),text('As of:'),text(disclaimer),text('Dec 24, 2026'),text(symbol)]);
 const split=70,bound=Buffer.alloc(25);bound[6]=17;bound.set(Buffer.from('Performance Graph'),8);
 const globals=[bof(5),rec(0x22,Buffer.alloc(2)),rec(0xfc,full.subarray(0,split)),rec(0x3c,Buffer.concat([Buffer.from([0]),full.subarray(split)])),rec(0x85,bound),rec(10)];
 bound.writeUInt32LE(globals.reduce((s,b)=>s+b.length,0));globals[4]=rec(0x85,bound);
 const wb=Buffer.concat([...globals,...ws]),sectors=Math.ceil(wb.length/512),nf=Math.ceil((sectors+1)/(128-1)),out=Buffer.alloc(512*(1+1+nf+sectors));
 Buffer.from([208,207,17,224,161,177,26,225]).copy(out);out.writeUInt16LE(3,26);out.writeUInt16LE(0xfffe,28);out.writeUInt16LE(9,30);out.writeUInt32LE(nf,44);out.writeUInt32LE(0,48);out.writeUInt32LE(4096,56);out.writeUInt32LE(0,72);
 for(let k=0;k<109;k++)out.writeUInt32LE(k<nf?1+k:0xffffffff,76+4*k);
 const entry=512,name=Buffer.from('Workbook\0','utf16le');name.copy(out,entry);out.writeUInt16LE(name.length,entry+64);out[entry+66]=2;out.writeUInt32LE(1+nf,entry+116);out.writeUInt32LE(wb.length,entry+120);
 for(let sid=0;sid<nf*128;sid++){const v=sid===0?0xfffffffe:sid<=nf?0xfffffffd:sid===nf+sectors?0xfffffffe:sid<nf+sectors?sid+1:0xffffffff;out.writeUInt32LE(v,1024+sid*4);}
 wb.copy(out,512*(2+nf));return {out,dates};
}
test('B172 bounded BIFF8 personal XLS supports actual shape and rejects unrelated label, duplicate, invalid value, formula and future',()=>{
 const {out,dates}=fixture();const rows=parseDjiaPerformanceXls(out,DAY);assert.equal(rows.length,dates.length);assert.equal(rows[0].date,dates[0]);assert.equal(rows.at(-1).date,dates.at(-1));
 for(const spec of [{symbol:'Dow Jones Industrial Average Total Return'},{duplicate:true},{badValue:true},{badFormula:true}])assert.throws(()=>parseDjiaPerformanceXls(fixture(spec).out,DAY));
 assert.throws(()=>parseDjiaPerformanceXls(out,'2026-12-23'));const truncated=out.subarray(0,out.length-512);assert.throws(()=>parseDjiaPerformanceXls(truncated,DAY));
 const corrupt=Buffer.from(out);corrupt.writeUInt32LE(1,1024);assert.throws(()=>parseDjiaPerformanceXls(corrupt,DAY));
});
test('B172 newly selected workbook stays unverified, no formal or exact numeric comparison; cancellation invalidates response',async()=>{
 const {out}=fixture(),f=new Blob([out]);const rd=createDjiaLocalReader({now:()=>new Date(DAY)});
 await rd.open(f);const s=rd.view('1m');assert.equal(s.status,'ready');assert.equal(s.summary.verified,false);assert.equal(s.view.latest.date,'2026-12-24');
 const c=rd.nativeHistory();assert.equal(c[0].proof,'unverified');assert.equal(compareLocalHistory([],c).numericEligibleGroups,0);
 const row={...LOCAL_HISTORY_SPECS['spdjia-b172'],asOf:c[0].rows[0].date,values:[c[0].rows[0].value]};
 const verified=historyChunk('spdjia-b172','exact-receipt',[{...c[0].rows[0],source:row.source,sourceUrl:row.url}]);assert.equal(compareLocalHistory([row],[verified]).groups[0].counts.same,1);assert.equal(compareLocalHistory([{...row,source:'S&P Dow Jones Indices LLC via FRED'}],[verified]).groups[0].counts.basisGap,1);
 let finish;const p=rd.open({size:out.length,arrayBuffer:()=>new Promise(r=>finish=r)});rd.clear();finish(await f.arrayBuffer());await p;assert.equal(rd.view('1m').status,'idle');
 await rd.open(new Blob([Buffer.alloc(DJIA_RECEIPT.bytes)]));assert.equal(rd.view('1m').status,'error');
});
test('B172 synthetic DOM graph reports unverified workbook and no automatic collection',async()=>{
 const rd=createDjiaLocalReader({now:()=>new Date(DAY)});await rd.open(new Blob([fixture().out]));
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const root=renderDjiaLocalHistory(rd,'1m');assert.match(root.textContent,/출처\/가격수익 판본 미대조/);assert.match(root.textContent,/자동 수집/);assert.ok(descendants(root).some(n=>n.tag==='svg'));}finally{globalThis.document=old;}
});
