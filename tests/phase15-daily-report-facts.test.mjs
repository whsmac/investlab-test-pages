import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {projectDailyReportFacts,readDailyReportFacts,contractReportBand,compareDailyReportFact} from '../src/market/phase15-daily-report-facts.mjs';
import {contractCoverage,contractTable} from '../src/market/phase15-contracts.mjs';
const today=new Date('2026-12-28T23:00:00Z');
const owner='fixture-only',url='https://example.test/forecast',stamp='2026-12-27T23:00:00.000Z';
const row=(id,target,label,kind,values,unit,asOf,sourceDate)=>[id,target,label,kind,values,unit,asOf,sourceDate,'발표일','합성 시험 출처',url,'합성 시험 자료 – 실제 값 아님'];
const d1=row('dram','2026-Q2','서버 DRAM','reported-range',[1,2],'% QoQ',null,'2026-08-01');
const d2=row('ssd_nand','2026-Q4','NAND 전체','forecast-range',[3,4],'% QoQ',null,'2026-09-01');
const d3=row('ssd_nand','2026-Q4','NAND 전체','forecast-range',[5,6],'% QoQ',null,'2026-10-01');
const direction=row('dram','2027-Q1','일반 DRAM','forecast-direction',[],'% QoQ',null,'2026-12-01');
const spot=row('dram_price',null,'합성 현물','reported-spot',[7],'USD','2026-12-24',null);
function make(rows,collectedAt=stamp){
 const version=createHash('sha256').update(JSON.stringify(rows)).digest('hex'),retrievedOn=new Date(Date.parse(collectedAt)+9*3600000).toISOString().slice(0,10);
 const receipt={key:'phase15_daily_report_facts_'+retrievedOn.replaceAll('-','')+'_'+version.slice(0,16),count:rows.length,version,collectedAt,retrievedOn};
 const doc={user_id:owner,module:'research_reference',document_key:receipt.key,revision:1,payload:{format:'INVESTLAB_PHASE15_DAILY_REPORT_FACTS_V1',scope:'private-descriptive-only',modelEligible:false,historicalPointInTimeEligible:false,rows,version,collectedAt,retrievedOn}};
 return {receipt,doc};
}
const project=async batches=>projectDailyReportFacts(batches.map(b=>b.doc),{ownerId:owner,today,manifest:batches.map(b=>b.receipt)});
test('accumulated independent reports preserve prior edition, deduplicate repeated facts, do not manufacture raw ranges or observation dates',async()=>{
 const b1=make([d1,d2,spot]),b2=make([d2,d3,direction],'2026-12-28T00:00:00.000Z');
 const f=await project([b1,b2]);assert.equal(f.length,5);assert.equal(f.filter(x=>x.id==='ssd_nand').length,2);
 const band=contractReportBand(f),coverage=contractCoverage(band);
 assert.deepEqual(coverage,{expected:11,connected:2,reported:1,forecast:1,missing:9,unannounced:1});
 assert.equal(band[3].cells[1].lower,5);assert.equal(band[4].cells[0].lower,null);
 assert.equal(contractCoverage(contractTable()).connected,0);
 assert.equal(f.find(x=>x.id==='dram').asOf,null);
});
test('rejects wrong owner, tampered payload, false source date, and fabricated structural cell',async()=>{
 const b=make([d1]);await assert.rejects(projectDailyReportFacts([{...b.doc,user_id:'other'}],{ownerId:owner,today,manifest:[b.receipt]}));
 const tampered=structuredClone(b);tampered.doc.payload.rows[0][4][0]=999;await assert.rejects(project([tampered]));
 const bad=row('dram','2027-Q2','일반 DRAM','forecast-range',[1,2],'% QoQ',null,'2026-12-01');await assert.rejects(project([make([bad])]));
 await assert.rejects(project([make([row('dram_price',null,'합성 현물','reported-spot',[7],'USD',null,'2026-12-24')])]));
 await assert.rejects(project([make([d1],'2026-12-29T00:00:00.000Z')]));
});
test('one grouped owner-scoped read retains valid batch when another missing; cancellation fails closed',async()=>{
 const b1=make([d1]),b2=make([d2],'2026-12-28T00:00:00.000Z'),calls=[];
 const chain={select(){return this;},eq(k,v){calls.push([k,v]);return this;},in(k,v){calls.push([k,v]);return this;},limit(n){calls.push(['limit',n]);return Promise.resolve({data:[b1.doc],count:1});}};
 const client={from(t){calls.push(['table',t]);return chain;}};
 const r=await readDailyReportFacts(client,{ownerId:owner,today,manifest:[b1.receipt,b2.receipt]});
 assert.equal(r.facts.length,1);assert.equal(r.failed,1);assert.deepEqual(calls,[['table','investlab_phase2_documents'],['user_id',owner],['module','research_reference'],['document_key',[b1.receipt.key,b2.receipt.key]],['limit',3]]);
 await assert.rejects(readDailyReportFacts(client,{ownerId:owner,today,manifest:[b1.receipt],isCurrent:()=>false}));
});
test('compare only same date/definition/unit/target and distinguish latest same-date conflict',async()=>{
 const [f]=await project([make([spot])]);
 assert.equal(compareDailyReportFact({...f},f),'값 일치');
 assert.equal(compareDailyReportFact({...f,values:[9]},f),'값 차이');
 assert.equal(compareDailyReportFact({...f,asOf:'2026-12-25'},f),'기준/정의 대조 대기');
 assert.equal(compareDailyReportFact({...f,unit:'KRW'},f),'기준/정의 대조 대기');
 assert.equal(compareDailyReportFact({...f,source:'다른 제공처'},f),'기준/정의 대조 대기');
 assert.equal(compareDailyReportFact({...f,sourceDate:'2026-12-25'},f),'기준/정의 대조 대기');
 const [forecast]=await project([make([d2])]);assert.equal(compareDailyReportFact(forecast,forecast),'기준/정의 대조 대기');
 const conflicting=structuredClone(d3);conflicting[7]=d2[7];const rows=await project([make([d2,conflicting])]);
 assert.equal(contractCoverage(contractReportBand(rows)).connected,0);
});
test('separate supplemental display and update summary retain raw range coverage, link and revision trace',async()=>{
 const {Node,descendants}=await import('./helpers/phase15-dom-fixture.mjs');
 const {renderContractReportSupplement}=await import('../src/ui/phase15-daily-report-facts-ui.mjs');
 const {dailyReportSupplementSummary}=await import('../src/market/phase15-daily-report-facts.mjs');
 const facts=await project([make([d1,d2,d3,direction,spot])]);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const table=new Node('div'),band=new Node('div');
  renderContractReportSupplement(table,band,facts);
  assert.match(table.textContent,/개별 보도 누적 기록 \(4건\)/);
  assert.match(table.textContent,/수치 미공개/);assert.match(table.textContent,/실적 보도/);assert.match(table.textContent,/발표 전망/);
  assert.equal(descendants(table.children[0]).filter(e=>e.tag==='a').length,4);
  assert.match(table.textContent,/동일 정의 개별 보도·전망판 이력/);
  assert.equal(descendants(table.children[1]).filter(e=>e.tag==='a').length,2);
  assert.match(band.textContent,/공개 보도 범위 \(참고 · 원표 아님\)/);
  assert.match(band.textContent,/개별 보도 양쪽 범위 2\/11/);
  assert.equal(contractCoverage(contractTable()).connected,0);
  assert.match(dailyReportSupplementSummary('contracts_table',facts),/보도 양쪽 범위 2\/11/);
  assert.match(dailyReportSupplementSummary('dram_price',facts),/개별 보도 1건/);
  assert.equal(dailyReportSupplementSummary('gold',facts),null);
 }finally{globalThis.document=old;}
});
test('contract band with different provider or same-date forecast/realized nature does not silently select a source',async()=>{
 const a=structuredClone(d2),b=structuredClone(d3);b[9]='다른 시험 제공처';
 assert.equal(contractCoverage(contractReportBand(await project([make([a,b])]))).connected,0);
 const c=structuredClone(d2);c[3]='reported-range';
 assert.equal(contractCoverage(contractReportBand(await project([make([d2,c])]))).connected,0);
});
test('B140 reported close, index & signed flow are typed and dated; invalid definition fails closed',async()=>{
 const close=row('vix',null,'합성 종가','reported-close',[10],'포인트','2026-12-23','2026-12-24');
 const index=row('cnn_fear_greed',null,'합성 지수','reported-index',[48],'포인트','2026-12-23','2026-12-24');
 const flow=row('btc_etf',null,'합성 순유입','reported-flow',[-12],'USD 백만','2026-12-23','2026-12-24');
 assert.equal((await project([make([close,index,flow])])).length,3);
 for(const [original,mutate] of [[close,r=>{r[6]=null;}],[close,r=>{r[4]=[-2];}],[index,r=>{r[4]=[101];}],[flow,r=>{r[5]='USD';}],[flow,r=>{r[0]='gold';}]]){
  const r=structuredClone(original);mutate(r);await assert.rejects(project([make([r])]));
 }
});
test('B140 explicit published table ranges use only exact source edition; later direction does not overwrite prior published table',async()=>{
 const {PUBLIC_TABLE_EDITIONS,publicTableEvidence}=await import('../src/market/phase15-contract-public-editions.mjs');
 const inputs=PUBLIC_TABLE_EDITIONS.map((e,i)=>[e.series,e.quarter,e.label,e.kind,[i+1,i+2],'% QoQ',null,e.sourceDate,e.dateKind,e.source,e.article,'합성 원천 좌표 검증']);
 const facts=await project([make(inputs)]);
 const out=publicTableEvidence(facts);
 assert.deepEqual(out.coverage,{expected:11,connected:11,reported:2,forecast:9,missing:0,unannounced:1});
 assert.equal(out.exactTrackerTable,false);assert.ok(out.coordinates.every(c=>c.fact&&c.image.startsWith('https://img.trendforce.com/')));
 const latest={...facts.find(f=>f.id==='dram'&&f.target==='2027-Q1'),kind:'forecast-direction',values:[],sourceDate:'2026-12-23'};
 const delayed=publicTableEvidence([...facts,latest]);assert.equal(delayed.coverage.connected,11);assert.equal(delayed.coordinates.find(c=>c.series==='dram'&&c.quarter==='2027-Q1').newer,'2026-12-23');
 const bad={...facts[0],values:[777,888]};
 assert.equal(publicTableEvidence([...facts,bad]).coverage.connected,10);
 assert.equal(publicTableEvidence(facts.slice(1)).coverage.connected,10);
 assert.equal(publicTableEvidence(facts.map(f=>({...f,source:'unverified'}))).coverage.connected,0);
});
test('B140 source-linked public range chart does not generate continuous band across editions or change formal table',async()=>{
 const {PUBLIC_TABLE_EDITIONS}=await import('../src/market/phase15-contract-public-editions.mjs');
 const {Node,descendants}=await import('./helpers/phase15-dom-fixture.mjs');
 const {renderContractReportSupplement}=await import('../src/ui/phase15-daily-report-facts-ui.mjs');
 const {dailyReportSupplementSummary}=await import('../src/market/phase15-daily-report-facts.mjs');
 const facts=await project([make(PUBLIC_TABLE_EDITIONS.map((e,i)=>[e.series,e.quarter,e.label,e.kind,[i+1,i+2],'% QoQ',null,e.sourceDate,e.dateKind,e.source,e.article,'합성 원천 좌표 검증']))]);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const table=new Node('div'),band=new Node('div');renderContractReportSupplement(table,band,facts);
  assert.match(table.textContent,/공개 원천 발표표 확인 · 11\/11/);
  assert.equal(descendants(table).filter(x=>x.href?.startsWith('https://img.trendforce.com/')).length,11);
  assert.match(band.textContent,/판본 사이 보간·연속 밴드/);
  assert.equal(descendants(band.children[0]).filter(x=>['polygon','polyline'].includes(x.tag)).length,0);
  assert.equal(contractCoverage(contractTable()).connected,0);
  assert.match(dailyReportSupplementSummary('contracts_table',facts),/공개 원천 발표표 11\/11/);
 }finally{globalThis.document=old;}
});
test('B141 specific maturity, HY OAS and publication-edition forecasts stay distinct from continuous or actual series',async()=>{
 const {reportTimelines}=await import('../src/market/phase15-report-timelines.mjs');
 const nq=row('nasdaq100_futures','2027-03','NQH27 2027년 3월물 Yahoo 일별 Close','reported-close',[100],'지수 포인트','2026-12-23',null);nq[9]='Yahoo Finance · NQH27.CME';
 const hy=row('hy_spread',null,'합성 OAS','reported-spread',[3],'%', '2026-12-23',null);
 const pe=row('sp500_forward_pe',null,'합성 NTM P/E','reported-estimate',[10],'배',null,'2026-12-18');
 const earn=row('sp500_growth_margin','CY2027','합성 이익 성장','forecast-estimate',[10],'%',null,'2026-12-18');
 const facts=await project([make([nq,hy,pe,earn])]);
 const groups=reportTimelines(facts);assert.equal(groups.length,4);assert.ok(groups.every(g=>!g.continuous));
 assert.equal(groups.find(g=>g.id==='nasdaq100_futures').target,'2027-03');
 assert.equal(groups.find(g=>g.id==='sp500_forward_pe').axis,'report-edition');
 assert.equal(groups.find(g=>g.id==='sp500_growth_margin').forecast,true);
 for(const [original,mutate] of [[nq,r=>{r[1]=null;}],[nq,r=>{r[1]='2027-06';}],[nq,r=>{r[2]='연속선물';}],[nq,r=>{r[5]='USD';}],[hy,r=>{r[5]='bp';}],[hy,r=>{r[0]='gold';}],[hy,r=>{r[6]=null;r[7]='2026-12-24';}]]){
  const r=structuredClone(original);mutate(r);await assert.rejects(project([make([r])]));
 }
});
test('B142 same-basis ask snapshots and CTA scenario editions remain separate, with signed forecasts and no synthetic market history',async()=>{
 const {reportTimelines}=await import('../src/market/phase15-report-timelines.mjs');
 const ask=row('gpu_price',null,'H100 PCIe 80GB eBay 최저 추적 호가 (GPUDojo)','reported-ask',[10],'USD/H100 PCIe 80GB card','2026-12-21',null);ask[9]='GPUDojo';
 const ask2=structuredClone(ask);ask2[4]=[13];ask2[6]='2026-12-24';
 const cta=row('algo_buying',null,'미국 주식 향후 1주 CTA 순매수 전망 · 하락','scenario-estimate',[-3],'USD 십억',null,'2026-12-18');cta[9]='Goldman Sachs CTA 모델 · Neil K Sethi 보도';
 const cta2=structuredClone(cta);cta2[4]=[2];cta2[7]='2026-12-21';
 const up=structuredClone(cta2);up[2]='미국 주식 향후 1주 CTA 순매수 전망 · 상승';
 const facts=await project([make([ask,ask2,cta,cta2,up])]),groups=reportTimelines(facts);
 assert.equal(groups.length,3);assert.ok(groups.every(g=>!g.continuous));
 const a=groups.find(g=>g.id==='gpu_price'),c=groups.find(g=>g.label===cta[2]);
 assert.equal(a.points.length,2);assert.equal(a.axis,'observation-reference');assert.equal(a.forecast,false);
 assert.equal(c.points.length,2);assert.equal(c.axis,'report-edition');assert.equal(c.forecast,true);
 assert.equal(c.points[0].values[0],-3);
 for(const [original,mutate] of [[ask,r=>{r[5]='USD';}],[ask,r=>{r[4]=[0];}],[ask,r=>{r[2]='체결가';}],[ask,r=>{r[9]='Aliteq';}],[cta,r=>{r[6]='2026-12-18';}],[cta,r=>{r[2]='실제 순매수';}],[cta,r=>{r[5]='USD 백만';}],[cta,r=>{r[0]='btc_etf';}]]){
  const r=structuredClone(original);mutate(r);await assert.rejects(project([make([r])]));
 }
});

test('B158 both public release and legacy per-cell report charts isolate every source edition and show provenance',async()=>{
 const {PUBLIC_TABLE_EDITIONS,publicTableEvidence}=await import('../src/market/phase15-contract-public-editions.mjs');
 const {Node,descendants}=await import('./helpers/phase15-dom-fixture.mjs');
 const {renderContractReportSupplement}=await import('../src/ui/phase15-daily-report-facts-ui.mjs');
 const inputs=PUBLIC_TABLE_EDITIONS.map((e,i)=>[e.series,e.quarter,e.label,e.kind,[i+1,i+2],'% QoQ',null,e.sourceDate,e.dateKind,e.source,e.article,'합성 원천 좌표 검증']);
 const facts=await project([make(inputs)]),prior=JSON.stringify(facts),oldBand=contractReportBand(facts),exact=publicTableEvidence(facts);
 assert.equal(contractCoverage(oldBand).connected,11);assert.equal(exact.coverage.connected,11);
 assert.ok(oldBand.flatMap(r=>r.cells).filter(c=>c.lower!==null).every(c=>c.referenceEdition?.sourceDate&&c.referenceEdition.url));
 assert.ok(exact.table.flatMap(r=>r.cells).filter(c=>c.lower!==null).every(c=>c.referenceEdition?.printed));
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const table=new Node('div'),band=new Node('div');renderContractReportSupplement(table,band,facts);
  const charts=descendants(band).filter(x=>x.tag==='svg');assert.equal(charts.length,2);
  for(const c of charts){
   const all=descendants(c);assert.equal(all.filter(x=>['polygon','polyline'].includes(x.tag)).length,0);
   assert.equal(all.filter(x=>x.tag==='circle').length,11);assert.equal(all.filter(x=>x.tag==='title').length,11);
   assert.ok(all.filter(x=>x.tag==='title').every(t=>/TrendForce/.test(t.textContent)&&/발표일 2026-/.test(t.textContent)&&/산술평균/.test(t.textContent)));
  }
  assert.match(band.textContent,/발표판 사이 연결 없음/);
  assert.equal(JSON.stringify(facts),prior);assert.equal(contractCoverage(contractTable()).connected,0);
 }finally{globalThis.document=old;}
});
test('B158 legacy reference range cannot silently pick a same-day different URL; all facts and exact public table rules stay separate',async()=>{
 const a=structuredClone(d2),b=structuredClone(d2);b[10]='https://example.test/other-edition';
 const facts=await project([make([a,b])]);assert.equal(facts.length,2);
 assert.equal(contractCoverage(contractReportBand(facts)).connected,0);
 assert.equal(contractCoverage(contractTable()).connected,0);
});
test('B158 approved single table still supports comparable bands, reportOnly cannot recreate them',async()=>{
 const {Node,descendants}=await import('./helpers/phase15-dom-fixture.mjs');
 const {renderContractBand}=await import('../src/ui/phase15-contracts-ui.mjs');
 const {contractLabel}=await import('../src/market/phase15-contracts.mjs');
 const rows=contractTable(['2026-Q1','2026-Q2'].map(q=>({series:'dram',quarter:q,label:contractLabel('dram',q),forecast:false,lower:1,upper:2,source:'합성 승인판',sourceUrl:'https://example.test/one-table',asOf:'2026-12-24',version:'fixture',estimated:false})));
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const formal=new Node('div'),report=new Node('div');renderContractBand(formal,rows);renderContractBand(report,rows,{reportOnly:true,pointsOnly:false});
  assert.equal(descendants(formal).filter(x=>x.tag==='polygon').length,1);assert.equal(descendants(formal).filter(x=>x.tag==='polyline').length,1);
  assert.equal(descendants(report).filter(x=>['polygon','polyline'].includes(x.tag)).length,0);assert.equal(descendants(report).filter(x=>x.tag==='circle').length,2);
  assert.equal(contractCoverage(rows).connected,2);
 }finally{globalThis.document=old;}
});

test('B189 same product, period, date kind and report class only; adjacent editions differ without replacing anchor',async()=>{
 const {PUBLIC_TABLE_EDITIONS,publicTableEvidence}=await import('../src/market/phase15-contract-public-editions.mjs');
 const e=PUBLIC_TABLE_EDITIONS.find(e=>e.series==='ssd_nand'&&e.quarter==='2026-Q4'),base={id:e.series,target:e.quarter,label:e.label,kind:e.kind,unit:'% QoQ',asOf:null,sourceDate:e.sourceDate,dateKind:e.dateKind,source:e.source,url:e.article,values:[10,20]};
 const prev={...base,sourceDate:'2026-09-30',url:'https://www.trendforce.com/presscenter/news/20260930-13258.html',values:[7,12]};
 const next={...base,sourceDate:'2026-12-01',url:'https://www.trendforce.com/presscenter/news/fixture-dec.html',values:[11,18]};
 const later={...base,kind:'forecast-direction',values:[],sourceDate:'2026-12-23',dateKind:'보고서 수정일',url:'https://www.trendforce.com/research/download/fixture'};
 const wrong=[{...later,sourceDate:'2026-12-24',label:'기업용 SSD'},{...later,sourceDate:'2026-12-25',unit:'USD'},{...later,sourceDate:'2026-12-26',source:'other'},{...later,sourceDate:'2026-12-27',url:'https://example.test'},{...later,sourceDate:'2026-12-30',asOf:'2026-12-29'},{...later,sourceDate:'2026-99-99'}];
 const otherKind={...next,sourceDate:'2026-11-25',kind:'reported-range',values:[3,4]};
 const otherDateKind={...next,sourceDate:'2026-11-26',dateKind:'보고서 수정일',values:[4,5]};
 const r=publicTableEvidence([base,prev,prev,next,later,otherKind,otherDateKind,...wrong]),c=r.coordinates.find(c=>c.series===e.series&&c.quarter===e.quarter);
 assert.equal(c.newer,'2026-12-23');assert.deepEqual(c.review.latestEvidence.kinds,['forecast-direction']);
 assert.deepEqual(c.review.priorRange.delta,[3,8]);assert.deepEqual(c.review.nextRange.delta,[1,-2]);
 assert.deepEqual(c.fact.values,[10,20]);assert.equal(r.coverage.connected,1);assert.equal(r.exactTrackerTable,false);
 assert.equal(contractCoverage(contractTable()).connected,0);
});
test('B189 conflicting or unverified original and adjacent dates are held; different date kind is not numeric revision',async()=>{
 const {PUBLIC_TABLE_EDITIONS,publicTableEvidence}=await import('../src/market/phase15-contract-public-editions.mjs');
 const e=PUBLIC_TABLE_EDITIONS.find(e=>e.series==='dram'&&e.quarter==='2026-Q4'),a={id:e.series,target:e.quarter,label:e.label,kind:e.kind,unit:'% QoQ',asOf:null,sourceDate:e.sourceDate,dateKind:e.dateKind,source:e.source,url:e.article,values:[5,6]};
 const prev={...a,sourceDate:'2026-09-30',url:'https://www.trendforce.com/presscenter/news/20260930-13258.html',values:[2,3]};
 const get=rows=>publicTableEvidence(rows).coordinates.find(c=>c.series===e.series&&c.quarter===e.quarter);
 assert.equal(get([prev]).review.priorRange.state,'anchor-missing');assert.equal(get([prev]).review.priorRange.delta,null);
 for(const extra of [{...prev,values:[3,4]},{...prev,url:'https://www.trendforce.com/presscenter/news/other.html'},{...prev,values:[3,2]}]){
  const c=get([a,prev,extra]);assert.equal(c.review.priorRange.state,'conflict');assert.equal(c.review.priorRange.delta,null);assert.ok(c.fact);
 }
 const c=get([a,{...a,values:[6,7]},prev]);assert.equal(c.fact,null);assert.equal(c.review.priorRange.delta,null);
 assert.equal(get([a,{...prev,dateKind:'보고서 수정일'}]).review.priorRange,null);
 assert.equal(get([a,{...prev,kind:'reported-range'}]).review.priorRange,null);
});
test('B189 public source UI labels forecast direction, early range change and missing anchor without promoting reference',async()=>{
 const {PUBLIC_TABLE_EDITIONS}=await import('../src/market/phase15-contract-public-editions.mjs');
 const {Node}=await import('./helpers/phase15-dom-fixture.mjs');
 const {renderContractReportSupplement}=await import('../src/ui/phase15-daily-report-facts-ui.mjs');
 const e=PUBLIC_TABLE_EDITIONS.find(e=>e.series==='ssd_nand'&&e.quarter==='2026-Q4');
 const a=[e.series,e.quarter,e.label,e.kind,[10,20],'% QoQ',null,e.sourceDate,e.dateKind,e.source,e.article,'합성 기준'];
 const p=[...a];p[4]=[7,12];p[7]='2026-09-30';p[10]='https://www.trendforce.com/presscenter/news/20260930-13258.html';
 const d=[...a];d[3]='forecast-direction';d[4]=[];d[7]='2026-12-23';d[8]='보고서 수정일';d[10]='https://www.trendforce.com/research/download/fixture';
 const original=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  let table=new Node('div'),band=new Node('div');
  renderContractReportSupplement(table,band,await project([make([a,p,d])]));
  assert.match(table.textContent,/직전 동일 보고구분 범위/);assert.match(table.textContent,/시간순 양끝 차이 \+3 \/ \+8 pp/);
  assert.match(table.textContent,/보고서 수정일 · 방향 전망/);assert.match(table.textContent,/원표 대체 아님/);
  table=new Node('div');band=new Node('div');renderContractReportSupplement(table,band,await project([make([p,d])]));
  assert.match(table.textContent,/공개 원천 발표표 확인 · 0\/11/);assert.match(table.textContent,/기준 공개 발표표 미복원 · 차이 미계산/);
  assert.doesNotMatch(band.textContent,/공개 원천 발표표의 개별 범위/);
 }finally{globalThis.document=original;}
});

test('partial report batches request only missing exact keys and retain verified data independent of returned display edits',async()=>{
 const b1=make([d1]),b2=make([d2],'2026-12-28T00:00:00.000Z'),manifest=[b1.receipt,b2.receipt],calls=[];
 const client=docs=>({from(){let keys;const q={select(){return q;},eq(){return q;},in(k,v){keys=v;calls.push(v);return q;},limit(){const data=docs.filter(d=>keys.includes(d.document_key));return Promise.resolve({data,count:data.length});}};return q;}});
 const first=await readDailyReportFacts(client([b1.doc]),{ownerId:owner,today,manifest});assert.equal(first.failed,1);
 first.facts[0].values[0]=999;
 const next=await readDailyReportFacts(client([b2.doc]),{ownerId:owner,today,manifest,resume:first});
 assert.equal(next.failed,0);assert.equal(next.facts.length,2);assert.deepEqual(next.facts.find(f=>f.id==='dram').values,[1,2]);
 assert.deepEqual(calls,[[b1.receipt.key,b2.receipt.key],[b2.receipt.key]]);
 await assert.rejects(readDailyReportFacts(client([b2.doc]),{ownerId:'other',today,manifest,resume:first}));
 await assert.rejects(readDailyReportFacts(client([b2.doc]),{ownerId:owner,today,manifest,resume:{}}));
});

test('foreign supplemental document stops a scoped read rather than returning previous facts as a partial success',async()=>{
 const b1=make([d1]),b2=make([d2],'2026-12-28T00:00:00.000Z'),manifest=[b1.receipt,b2.receipt];
 const client=rows=>({from:()=>({select(){return this},eq(){return this},in(){return this},limit(){return {data:rows,count:rows.length};}})});
 const first=await readDailyReportFacts(client([b1.doc]),{ownerId:owner,today,manifest});
 assert.equal(first.failed,1);assert.equal(first.facts.length,1);
 await assert.rejects(readDailyReportFacts(client([{...b2.doc,user_id:'foreign'}]),{ownerId:owner,today,manifest,resume:first}),/소유자 또는 모듈/);
});
