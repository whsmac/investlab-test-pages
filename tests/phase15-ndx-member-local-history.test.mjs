import test from 'node:test';import assert from 'node:assert/strict';
import {parseNdxMemberHistory,ndxMemberPeriod,createNdxMemberLocalReader,NDX_MEMBER_RECEIPT as r,NDX_MEMBER_URL} from '../src/market/phase15-ndx-member-local-history.mjs';
import {renderNdxMemberLocalHistory} from '../src/ui/phase15-ndx-member-local-history-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
// Synthetic figures only; the actual personal file is not committed.
const fixture=()=>JSON.stringify({format:'INVESTLAB_NDX_MEMBER_QUARTERLY_V1',source:NDX_MEMBER_URL,publisher:'Filings Report',membershipAsOf:r.membershipAsOf,statementExtractAsOf:r.statementExtractAsOf,publishedOn:null,retrievedAt:r.retrievedAt,unit:'percent',status:'reported-derived',basis:'current-members-backcast',coveredCompanies:90,totalCompanies:99,latestMarginCompanies:88,latestGrowthCompanies:87,precision:'provider-displayed',forecast:false,rows:Array.from({length:69},(_,i)=>({quarter:Math.floor((2009*4+2+i)/4)+'-Q'+((2009*4+2+i)%4+1),netMarginPct:10+i/100,revenueGrowthPct:i/10}))});
test('B153 parser retains quarters and reported-derived classification, rejects forecast, gaps or duplicate quarters',()=>{
 const rows=parseNdxMemberHistory(fixture());assert.equal(rows.length,69);assert.equal(rows[0].quarter,r.first);assert.equal(rows.at(-1).quarter,r.last);
 for(const patch of [j=>j.forecast=true,j=>j.basis='point-in-time',j=>j.publishedOn='2026-12-23',j=>j.coveredCompanies=99,j=>j.rows[2].quarter=j.rows[1].quarter,j=>j.rows[2].netMarginPct=null,j=>j.rows.pop()]){
  const j=JSON.parse(fixture());patch(j);assert.throws(()=>parseNdxMemberHistory(JSON.stringify(j)));
 }
});
test('B153 quarterly periods preserve source facts and do not imply short-term values or returns',()=>{
 const rows=parseNdxMemberHistory(fixture());
 for(const p of ['1d','1w','1m','toString'])assert.equal(ndxMemberPeriod(rows,p).margin.points.length,0);
 for(const [p,n] of [['6m',3],['1y',5],['3y',13],['all',69]]){
  const s=ndxMemberPeriod(rows,p);assert.equal(s.rows.length,n);assert.equal(s.margin.points.at(-1).date,'2026-09-30');assert.equal(s.revenue.points.at(-1).value,rows.at(-1).revenueGrowthPct);assert.equal(s.margin.change,null);assert.equal(s.revenue.change,null);
 }
});
test('B153 unverified file cannot appear as actual data; pending read invalidated by clear',async()=>{
 const rd=createNdxMemberLocalReader(),bad=new Uint8Array(r.jsonBytes);
 await rd.open({size:bad.length,arrayBuffer:async()=>bad.buffer});assert.equal(rd.view('3y').status,'error');assert.equal(rd.summary(),null);rd.clear();assert.equal(rd.view('3y').status,'idle');
 let resolve;const pending=rd.open({size:bad.length,arrayBuffer:()=>new Promise(r=>resolve=r)});rd.clear();resolve(bad.buffer);await pending;assert.equal(rd.view('3y').status,'idle');
});
test('B153 separate reference charts and full quarterly table retain methodological and date warnings',()=>{
 const rows=parseNdxMemberHistory(fixture()),reader={view:p=>({status:'ready',message:'synthetic',readAt:'test',rows,period:ndxMemberPeriod(rows,p)})},old=globalThis.document;
 globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const root=renderNdxMemberLocalHistory(reader,'3y'),nodes=descendants(root);assert.equal(nodes.filter(n=>n.tag==='svg').length,2);assert.equal(nodes.filter(n=>n.tag==='tr').length,70);assert.match(root.textContent,/공식 지수 실적, CY2027 전망이 아님/);assert.match(root.textContent,/생존편향/);assert.match(root.textContent,/발표일 미확인/);
  const short=renderNdxMemberLocalHistory(reader,'1m');assert.equal(descendants(short).filter(n=>n.tag==='svg').length,0);assert.match(short.textContent,/분기 자료 미지원/);
 }finally{globalThis.document=old;}
});
