import {releaseOutcomes} from '../src/phase25/release-outcomes.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {rateAdjustment,breadthAdjustment} from '../src/phase25/rate-events.mjs';
import {inputRoutes,routeCsv} from '../src/phase25/input-routes.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

function fixture(){
 const rows=[7,8,9,10,11,14,15,16,17,18].map((day,i)=>({date:'2026-12-'+String(day).padStart(2,'0'),close:100+i}));
 const item={...trackerDefinitions.find(r=>r.id==='us10y'),status:'정상',estimated:false,
  rows:rows.map(({date},i)=>({date,value:5-i*.01}))};
 const items=new Map([['us10y',item]]);
 const coverage={used:[{id:'us10y',date:rows.at(-1).date,source:'example'}],excluded:[]};
 return {rows,item,items,coverage};
}
test('v16 pairs observed closes and moves the evening release to the next session',()=>{
 const {rows,item,items,coverage}=fixture();
 const compute=()=>rateAdjustment(rows,[-1,0,1],items,coverage);
 assert.deepEqual(compute().factors,[.75,1,1]);
 assert.equal(compute().sessions.at(-1).date,'2026-12-18');
 item.rows.pop();
 assert.equal(compute().sessions.length,3);
 item.rows[6].breakBefore=true;
 assert.equal(compute(),null);
 item.private=true;
 assert.equal(compute(),null);
});
test('47 routes distinguish release-only evidence and never export private fields',()=>{
 const {rows,items,coverage}=fixture();
 coverage.events=rateAdjustment(rows,[1],items,coverage);
 coverage.used[0].privateField='DO_NOT_EXPORT';
 const routes=inputRoutes(coverage,true);
 assert.equal(new Set(routes.map(r=>r.route.id)).size,47);
 assert.equal(routes.find(r=>r.route.id==='fed_assets').role,'발표일만 사용');
 assert.equal(routes.find(r=>r.route.id==='us10y').role,'직접 입력');
 assert.ok(inputRoutes(coverage,false).every(r=>r.role==='미사용'));
 const file=routeCsv(routes,'NDX','2026-12-18','v16');
 assert.equal(file.trim().split('\r\n').length,48);
 assert.doesNotMatch(file,/DO_NOT_EXPORT/);
});

test('v18 requires aligned sessions, counts a joint release once and removes whole days',()=>{
 const {rows,items,coverage}=fixture();
 const peer={symbol:'SPX',rows:structuredClone(rows)};
 const compute=()=>breadthAdjustment(rows,[-1,0,1],items,coverage,peer);
 peer.rows[2].close=99;
 const r=compute();
 assert.equal(r.sessions.length,4);
 assert.deepEqual(r.factors,[.8125,1,1]);
 assert.equal(r.sessions[0].singleDirection,1);
 assert.equal(r.sessions[0].direction,0);
 assert.equal(r.sessions.at(-1).withoutClose,109*1.01);
 peer.rows.splice(1,1);
 assert.equal(compute().sessions.length,3);
 assert.equal(compute().sessions[0].withoutLast,undefined);
 peer.rows.splice(4,1);
 assert.equal(compute(),null);
});

test('v18 release outcomes stay within the issue date and stop at a break',()=>{
 const {rows,items,coverage}=fixture();
 const {sessions}=breadthAdjustment(rows,[1],items,coverage,{symbol:'NDX',rows});
 const read=()=>releaseOutcomes(sessions,rows,rows[7].date);
 assert.deepEqual(read()[0].outcomes.map(r=>r.session),[1,5]);
 assert.equal(read().length,3);
 assert.equal(read()[1].ids.length,2);
 rows[4].breakBefore=true;
 assert.deepEqual(read()[0].outcomes.map(r=>r.session),[1]);
 assert.equal(read()[1].outcomes.length,0);
});

test('1.5 B281 maps CDX and sentiment diagnostic aliases without leaking query strings',async()=>{
 const {parseIntakeAuditPreview}=await import('../src/market/phase15-intake-audit-preview.mjs');
 const blank={stored:false,formalOutcome:null};
 const completedAt='2026-12-29T14:25:00.000Z';
 const items=trackerDefinitions.map(({id})=>({...blank,id,checks:[]}));
 const add=(id,feed,url)=>items.find(r=>r.id===id).checks.push({feed,stored:false,status:'retry',
  kind:'보고',scope:'indicator',httpStatus:403,observation:null,sourceThrough:null,publishedOn:null,retrievedAt:null,sourceUrl:url});
 const url='https://irates.today/cds_series.json';
 add('cdx_ig','cdx_ig',url);
 add('cdx_hy','cdx-note',url+'?key=excluded');
 add('fear_greed','fng-source',null);
 const read=()=>parseIntakeAuditPreview({...blank,items,completedAt,format:'P15_TRACKER_INTAKE_AUDIT_1'},Date.parse(completedAt)).items;
 assert.equal(read().get('cdx_ig')[0].sourceUrl,url);
 assert.equal(read().get('cdx_hy')[0].sourceUrl,null);
 add('cdx_hy','cdx_ig',url);
 assert.throws(read);
});
