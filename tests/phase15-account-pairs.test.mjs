// Synthetic fixtures only. No account or provider calls.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBounds,parseQuarters,decodePair,pairedSeries} from '../src/market/phase15-account-pairs.mjs';
import {collectPairs,privateSql,reviewHbm} from '../scripts/phase15-account-collect.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
import {overviewModel,atObservation} from '../src/market/phase15-overview-model.mjs';
import {reportPoints,localReportPoints} from '../src/market/phase15-report-points.mjs';
const now=new Date('2026-12-29T03:00:00Z');
const make=(id,rows=[])=>({...byId.get(id),rows});
const response=body=>async url=>({url,body:Buffer.from(body),retrievedAt:now.toISOString()});
const chart=(field,n)=>'S&amp;P 500 members: '+field+'S&amp;P 500 index fund (SPY), own scalelatest 12% · median 5% since 2009 · '+n+' of 495 companies'+
 Array.from({length:13},(_,i)=>'<title>Q'+(1+(i+2)%4)+' '+(2023+Math.floor((i+2)/4))+': S&amp;P 500 members: '+field+' 12%</title>').join('');
const html='Membership is today’s carried back. fiscal quarters are assigned to calendar quarters by their midpoint. Revenue growth · year over year, percent Net margin · percent of revenue SEC 10-K and 10-Q as of December 28, 2026, matched to our companies by SEC registrant name. We hold statements for 494 of the 500 companies '+
 chart('net margin',470)+chart('revenue growth',471);
test('quarter basis, coverage and calendars must agree within one vintage',()=>{
 const p=parseQuarters('spx',html);
 assert.deepEqual(p.coverage,[494,500,495,470,471]);
 assert.deepEqual(p.rows.at(-1),['2026-Q3',12,12]);
 for(const broken of [html.replace('net margin 12%','net margin -%'),html.replace('Q3 2023','Q2 2023'),html.replace('today’s','historical'),html.replace('latest 12','latest 3'),html.replace('December 28','February 31')])
  assert.throws(()=>parseQuarters('spx',broken));
 assert.throws(()=>parseQuarters('ndx',html));
});
test('only new releases are staged, malformed peers are isolated and numeric tampering fails',async()=>{
 const opts={now,reuse:['bounds'],load:response(html)};
 const {documents,audit}=await collectPairs(opts);
 assert.equal(documents.length,1);
 assert.equal(audit.find(x=>x.feed==='ndx').status,'retry');
 assert.equal(audit.find(x=>x.feed==='spx').sampleDifference,true);
 assert.match(privateSql(documents).append,/on conflict do nothing/);
 assert.equal((await collectPairs({...opts,seen:documents,load:response(html.replace('December 28','December 27'))})).documents.length,0);
 assert.equal((await collectPairs({...opts,seen:documents,load:response(html.replace('470 of','469 of'))})).documents.length,1);
 const doc={...documents[0],revision:1};
 await assert.rejects(decodePair(doc,+now-1));
 const rel=pairedSeries([await decodePair(doc,+now)]);
 assert.match(rel[0].series,/모집단 차이/);
 for(const [p,n] of [['6m',3],['1y',5],['3y',13]]){
  const m=overviewModel(make('sp500_growth_margin'),p,[],rel);
  assert.ok(m.reference&&m.paired);
  assert.equal(m.view.points.length,n);
 }
 assert.ok(!overviewModel(make('sp500_growth_margin'),'1m',[],rel).paired);
 doc.payload.rows[0][1]++;
 assert.throws(()=>privateSql(documents));
 await assert.rejects(decodePair(doc,+now));
});
const days=Array.from({length:1124},(_,i)=>new Date(Date.parse('2023-12-01')+86400000*i).toISOString().slice(0,10));
const csv=(suffix,value)=>'observation_date,DFEDTAR'+suffix+'\n'+days.map(d=>d+','+value).join('\n');
const low=csv('L',4),high=csv('U',4.25),end=days.at(-1);
test('no synthetic rates for trailing unmatched days, gaps or reversed bounds',()=>{
 assert.equal(parseBounds(low,high,end).pending,false);
 const late=parseBounds(low+'\n2026-12-29,4',high,'2026-12-29');
 assert.ok(late.pending);assert.equal(late.rows.length,1124);
 assert.throws(()=>parseBounds(high,low,end));
 assert.throws(()=>parseBounds(low.replace('2024-02-29,4\n',''),high,end));
 assert.throws(()=>parseBounds(low,high.replace('4.25','3.75'),end));
});
test('a step view retains exact daily probes and stops at conflicts',()=>{
 const p={feed:'bounds',rows:parseBounds(low,high,end).rows,retrievedAt:now.toISOString(),upperAt:now.toISOString()};
 const rel=pairedSeries([p]),item=make('fed_target_range');
 const m=overviewModel(item,'3y',[],rel);
 assert.ok(m.paired&&m.view.step);assert.equal(m.view.points.length,2);assert.equal(m.dailyPair.length,1097);
 assert.deepEqual(atObservation(m,'2024-02-29').row.value,{lower:4,upper:4.25});
 assert.ok(atObservation(m,'2023-12-22').nearest);assert.equal(atObservation(m,'2023-12-22').row.date,m.dailyPair[0].date);
 assert.equal(pairedSeries([p,{...p,rows:[[days[755],4,5]]}])[0].pair.length,755);
 const event={date:end,value:{lower:3,upper:3.25}};
 assert.ok(!overviewModel({...item,rows:[event]},'3y',[],rel).paired);
});
test('HBM with no record, a SKU lead or a stale report cannot produce a price',async()=>{
 const page='<link rel="canonical" href="https://semixclub.com/report/2026-12-29">SEMIX-MR-20261229-01<tr><td>HBM3E Chip</td><td>posted</td><td>No Record</td></tr>';
 for(const [body,status] of [[page,'no-new-quote'],[page.replace('No Record','changed'),'check-sku'],[page.replace('20261229','20261228'),'retry']]){
  const r=await reviewHbm({now,load:response(body)});
  assert.equal(r.status,status);assert.ok(!r.candidates);
 }
});
test('Goldman one-week flat estimates remain sparse, peer sources and conflicts cannot fill gaps',()=>{
 const reader=rows=>({view:()=>({status:'ready',rows})});
 const row=(day,url)=>({url,publishedOn:'2026-11-'+day,scenarios:[{scenario:'up',valueUsdBillion:100},{scenario:'flat',valueUsdBillion:-1}]});
 const local=localReportPoints({localCtaPriorReader:reader([row('10','https://www.tickmill.com/a'),row('17','https://www.tickmill.com/b'),row('24','https://example.org')]),
  localCtaAdditionalReader:reader([]),localSoxPublicPeReader:reader([])});
 const item=make('algo_buying'),m=reportPoints(item,'3y',[local],[]);
 assert.deepEqual(m.points.map(r=>r.value),[-1,-1]);assert.ok(m.points.every(r=>r.breakBefore));assert.equal(m.view.change,null);
 assert.equal(reportPoints(item,'1m',[local],[]),null);
 local.reports.push({...local.reports[0],value:9});
 assert.equal(reportPoints(item,'3y',[local],[]),null);
});
test('SOX reports require matching forward horizon, source and publication dates',()=>{
 const item=make('sox_forward_pe');
 const r={id:item.id,file:'SOX_forward_PE_public_reports_20261229.json',series:'SOX · Bloomberg NTM 컨센서스 · Corgi 보도',unit:'배',url:'https://corgiam.com/a',kind:'추정',asOf:'2026-05-01',published:'2026-05-02',value:15};
 const next={...r,asOf:'2026-06-01',published:'2026-06-04'};
 assert.equal(reportPoints(item,'3y',[],[r,next]).points.at(-1).date,next.asOf);
 for(const bad of [{series:'TTM'},{url:'https://corgiam.com.invalid/a'},{published:'2026-05-31'},{value:0},{kind:'관측'}])
  assert.equal(reportPoints(item,'3y',[],[r,{...next,...bad}]),null);
});
import {structuredValue} from '../src/ui/phase15-structured-ui.mjs';
import {observationGroups} from '../src/market/phase15-account-history.mjs';
test('quarterly revenue cannot be mistaken for earnings and ranges never join scalar paths',()=>{
 const [r]=pairedSeries([parseQuarters('spx',html)]);
 const label=structuredValue(make(r.id),r.pair[0]);
 assert.match(label,/매출 전년비/);
 assert.match(label,/순이익률/);
 const sample={kind:'관측',pair:[{}],url:'https://example.org',value:'4 ~ 5'};
 assert.deepEqual(observationGroups([{...sample,asOf:'2026-11-01'},{...sample,asOf:'2026-11-02'}]),[]);
});
