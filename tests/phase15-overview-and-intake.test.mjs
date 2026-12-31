// Deliberately synthetic unit data only. No network or owner documents in the repository.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {INDICATORS,PERIODS,SECTIONS,byId} from '../src/market/phase15-registry.mjs';
import {PUBLIC_SCALAR_HISTORY} from '../src/market/phase15-public-scalar-history.mjs';
import {overviewModel,atObservation} from '../src/market/phase15-overview-model.mjs';
import {DAILY,closeDay,dailyUrl,validRecord} from '../src/market/phase15-account-daily.mjs';
import {readReleases,reconcileReleases} from '../src/market/phase15-account-history.mjs';
import {parseFeed,collect,privateSql} from '../scripts/phase15-account-collect.mjs';
const asDate='2026-12-28',now=new Date('2026-12-29T01:30:00Z');
const make=(id,rows=[])=>({...byId.get(id),rows});
const rows=[{date:'2026-12-23',value:10},{date:'2026-12-24',value:11}];
const source={key:'fred-nasdaq',proof:'exact-receipt',rows};
const loader=data=>async(k,end)=>({url:dailyUrl(k,end),body:Buffer.from(data[k]||'unexpected'),retrievedAt:now.toISOString()});
const comp='observation_date,NASDAQCOM\n2026-12-25,.\n2026-12-28,12\n';
const vix='DATE,OPEN,HIGH,LOW,CLOSE\n12/28/2026,10,12,9,11\n';
const fred='observation_date,VIXCLS\n2026-12-28,11\n';
test('B198 inventory, periods, and original body stay available without new observations',async()=>{
 assert.equal(INDICATORS.length-1,47);assert.equal(INDICATORS.filter(r=>r.id==='gold').length,1);
 assert.equal((INDICATORS.length-1+SECTIONS.length)*6,354);
 for(const {id} of PERIODS)for(const item of INDICATORS){
  const m=overviewModel({...item,rows:[]},id);
  assert.equal(m.item.id,item.id);if(item.id==='tga'){assert.ok(m.points.length>=1);assert.equal(m.view.latest.date,'2026-12-23');}else if(PUBLIC_SCALAR_HISTORY[item.id]){assert.equal(m.publicHistory,true);assert.equal(m.view.latest.date,PUBLIC_SCALAR_HISTORY[item.id].rows.at(-1).date);assert.ok(m.points.every(r=>PUBLIC_SCALAR_HISTORY[item.id].rows.some(p=>p.date===r.date&&p.value===r.value)));}else assert.deepEqual(m.points,[]);
 }
 const html=await readFile(new URL('../market-trends.html',import.meta.url),'utf8');
 for(const selector of ['il-quick','indicatorGrid','indicatorPeriod','phase15LocalBatchFiles','phase15Briefings','accountHistoryStatus','il-sample'])
  assert.equal(html.split('id="'+selector+'"').length,2);
 assert.match(html,/class="il-info" hidden/);
});
test('B198 exact date selection never fills missing days, never mutates primary or compares across sources',()=>{
 const input=make('nasdaq'),m=overviewModel(input,'1d',[source]);
 assert.equal(m.reference,true);assert.equal(m.view.change.value,10);
 assert.equal(atObservation(m,'2026-12-22').row,null);
 assert.equal(atObservation(m,'2026-12-23').change,null);
 assert.equal(atObservation(m,'2026-12-24').change.value,10);
 assert.deepEqual(input.rows,[]);
 for(const variant of [{...source,proof:'unverified'},{...source,proof:'paired-unverified'},{...source,rows:rows.toReversed()}])
  assert.equal(overviewModel(input,'1d',[variant]).points.length,0);
 assert.equal(overviewModel(make('dow'),'1d',[source]).view.latest,null);
 assert.equal(overviewModel(make('nasdaq',rows),'1d',[source]).reference,false);
});
test('B198 automatic intake closes in New York, keeps series identity across export windows and skips stored rows',async()=>{
 assert.equal(closeDay(new Date('2026-12-28T20:59:00Z')),'2026-12-27');
 assert.equal(closeDay(new Date('2026-07-17T20:00:00Z')),'2026-07-17');
 const cfg={feeds:['comp','sox','djia'],now,load:loader({comp}),reuse:['djia']};
 const {documents,audit}=await collect(cfg);
 assert.equal(audit.find(a=>a.feed==='djia').status,'phase1-reuse');
 assert.equal(audit.find(a=>a.feed==='sox').status,'retry');
 assert.equal(documents.length,1);
 const d=documents[0];assert.equal(d.payload.published,null);
 assert.equal(d.payload.asOf,asDate);assert.equal(validRecord(d.document_key,d.payload),true);
 assert.equal((await collect({...cfg,seen:documents})).documents.length,0);
 const m=overviewModel(make('nasdaq'),'1d',[source],[d.payload]);
 assert.equal(m.view.latest.date,asDate);assert.equal(m.points.length,2);
 const {append,verify}=privateSql(documents);
 assert.match(append,/on conflict do nothing/i);assert.match(append,/pilot_owner/);
 assert.match(verify,/as verified/);assert.doesNotMatch(append,/\b(update|delete|alter|grant)\b/i);
 assert.throws(()=>privateSql([d,d]));
 assert.throws(()=>privateSql([{...d,payload:{...d.payload,value:99}}]));
});
test('B198 conflicted VIX, single source and matched remain separate, complete evidence required',async()=>{
 const run=vixfred=>collect({now,feeds:['vix'],load:loader({vix,vixfred})});
 const one=(await run('')).documents[0],both=(await run(fred)).documents[0];
 assert.equal(one.payload.state,'single');assert.equal(both.payload.state,'matched');
 assert.equal((await run(fred.replace(',11',',12'))).documents.length,0);
 assert.equal(validRecord(both.document_key,{...both.payload,compareReceipt:null}),false);
 assert.equal(validRecord(both.document_key,{...both.payload,compareValue:0}),false);
 assert.deepEqual(reconcileReleases([one.payload,both.payload]),[both.payload]);
 const chunk={key:'vix-pair',proof:'paired-unverified',rows:[{date:'2026-12-08',value:10}]};
 assert.equal(overviewModel(make('vix'),'1m',[chunk],[one.payload]).view.latest.date,'2026-12-08');
 assert.equal(overviewModel(make('vix'),'1m',[chunk],[both.payload]).view.latest.date,asDate);
});
test('B198 NQ correction candidate keeps last history intact and breaks the line, unrelated units excluded',()=>{
 const base={key:'nq-b160',rows,proof:'exact-receipt'};
 const next={...DAILY.nq,feed:'nq',asOf:asDate,value:13,state:'observation'};
 const correction={...next,state:'revision',value:12,asOf:DAILY.nq.through};
 const m=overviewModel(make('nasdaq100_futures'),'1m',[base],[correction,next]);
 assert.equal(m.view.change,null);assert.equal(m.points.at(-1).breakBefore,true);
 assert.equal(m.points[1].value,11);
 assert.equal(overviewModel(m.item,'1m',[base],[{...next,unit:'other'}]).points.length,2);
 assert.ok(reconcileReleases([next,{...next,value:15}]).every(r=>r.state==='revision'));
});
test('B198 reject duplicate, wrong series, non-numeric, weekend or future observations independently',async()=>{
 for(const csv of [comp+comp.split('\n')[2],comp.replace('NASDAQCOM','NASDAQSOX'),comp.replace(',12',',NaN'),comp.replace(asDate,'2026-12-26'),comp.replace(asDate,'2026-12-29')]){
  await assert.rejects(parseFeed('comp',Buffer.from(csv),asDate));
 }
 // Yahoo VIX is a separately approved source route, not an additional tracker indicator.
 assert.deepEqual(Object.keys(DAILY).sort(),['comp','sox','djia','hy','yvix','vix','btc','nq','sentiment','trader','giwcomp','giwsox'].sort());
 assert.equal(DAILY.yvix.id,'vix');assert.equal(DAILY.vix.id,'vix');
});
test('B198 account refresh isolates a damaged row, stale sessions and other owners cannot supply history',async()=>{
 const {documents:[d]}=await collect({now,feeds:['comp'],load:loader({comp})});
 const good={...d,user_id:'x',module:'research_reference',revision:1};
 const stub=records=>({auth:{getUser:async()=>({data:{user:{id:'x'}}})},from(){
  return {select(){return this},eq(){return this},like(_,q){this.q=q;return this},order(){return this},range(){const data=this.q==='p15obs%'?records:[];return {data,count:data.length}}};
 }});
 let invalid=0;
 const bad={...good,document_key:good.document_key.slice(0,-24)+'0'.repeat(24)};
 const out=await readReleases(stub([bad,good]),()=>true,{onInvalid:()=>invalid++,now:+now});
 assert.equal(invalid,1);assert.deepEqual(out,[d.payload]);
 await assert.rejects(readReleases(stub([good]),()=>false));
 await assert.rejects(readReleases(stub([{...good,user_id:'y'}]),()=>true));
});
