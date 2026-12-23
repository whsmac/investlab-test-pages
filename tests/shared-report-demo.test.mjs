import "./report-archive-view.test.mjs";
import test from 'node:test';import assert from 'node:assert/strict';import {appendDemoShared} from '../src/analysis/shared-knowledge-demo.mjs';import {assembleSharedReport,reportPeriod,reportCandidates,appendReportVersion,readSharedReport,searchSharedReports} from '../src/analysis/shared-report-demo.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0'),base={entry_kind:'research',title:'금리',body:'합성 가설',topic:'rates',ticker:'NDX',source_module:'08',published_date:null,parent_ids:[]};
let records=[];for(const [n,date,extra] of [[1,'2026-12-01T00:00:00Z',{}],[2,'2026-12-13T15:00:00Z',{entry_kind:'feedback',parent_ids:[id(1)],body:'반론'}],[3,'2026-12-14T04:00:00Z',{}]])records=appendDemoShared(records,{...base,...extra,request_id:id(n+10)},{author:'A',id:id(n),now:date,consent:true}).records;
const opts={records,kind:'daily',end:'2026-12-14',asOf:'2026-12-14T03:00:00Z',id:'r',selectedIds:[id(2),id(1)],stances:{[id(2)]:'counter'},agenda:'검증 필요'};
test('KST period includes older original of new discussion and excludes future rows',()=>{assert.deepEqual(reportCandidates(records,opts).map(x=>x.id),[id(2),id(1)]);const r=assembleSharedReport(opts,{consent:true});assert.equal(r.rootCount,1);assert.equal(r.records.length,2);assert.equal(r.latestMarketReview,'insufficient');assert.equal(r.actualDelivery,false);assert.equal(r.stances[id(1)],'uncertain');assert.deepEqual(readSharedReport(r,{consent:true}),r);});
test('immutable version history, period conflict, exact snapshot and search',()=>{const r=assembleSharedReport(opts,{consent:true}),s=assembleSharedReport({...opts,version:2,agenda:'수정'},{consent:true});let a=appendReportVersion([],r);a=appendReportVersion(a,s);assert.equal(a[0].agenda,'검증 필요');assert.equal(searchSharedReports(a,{kind:'daily',query:'수정'}).length,1);assert.throws(()=>appendReportVersion(a,s));assert.throws(()=>readSharedReport({...r,rootCount:3},{consent:true}));});
test('explicit consent, no future selection, no actual or private reference',()=>{assert.throws(()=>assembleSharedReport(opts));assert.throws(()=>assembleSharedReport({...opts,selectedIds:[id(3)]},{consent:true}));assert.throws(()=>assembleSharedReport({...opts,records:[{...records[0],balance:100}]},{consent:true}));assert.throws(()=>assembleSharedReport({...opts,references:[{format:'INVESTLAB_RESEARCH_SCENARIO_REFERENCE_V1',ticker:'NDX',asOf:'2026-12-13',horizon:20,model:'A',historicalMedianPct:3,matchCount:20,sample:false}]},{consent:true}));});

import {makeReportOverviewReference} from '../src/analysis/shared-report-overview-reference.mjs';
test('optional overview path is preserved per version; legacy snapshots remain compatible',()=>{
 const snapshot={ticker:'NDX',asOf:'2026-12-13',close:100,recent:[{date:'2026-12-12',close:98},{date:'2026-12-13',close:100}],periods:[['short',20,20,10],['long',60,63,15],['half',120,126,20],['year',252,252,30]].map(([id,window,horizon,thresholdPct])=>({id,window,horizon,thresholdPct,status:'UNPAIRED_INSUFFICIENT_MATCHES',models:[{id:'A',count:id==='short'?20:0,medianPath:id==='short'?Array(horizon).fill(10):null,terminal:id==='short'?10:null,frequency:id==='short'?.2:null}]}))};
 const overview=makeReportOverviewReference(snapshot,{sample:true,consent:true,recordedAt:'2026-12-14T02:00:00Z'});
 const a=assembleSharedReport({...opts,overview},{consent:true});assert.deepEqual(readSharedReport(a,{consent:true}),a);assert.deepEqual(a.overview,overview);
 const b=assembleSharedReport({...opts,version:2},{consent:true});assert.equal(Object.hasOwn(b,'overview'),false);const history=appendReportVersion(appendReportVersion([],a),b);assert.equal(history[0].overview.snapshot.close,100);
 assert.throws(()=>assembleSharedReport({...opts,overview:{...overview,recordedAt:'2026-12-15T00:00:00Z'}},{consent:true}));assert.throws(()=>readSharedReport({...a,overview:{...overview,modelEligible:true}},{consent:true}));
});

test('frozen selected discussion keeps feedback and AI reply, not future or unrelated records; legacy unchanged',()=>{
 let rr=records.slice(0,2);
 for(const [n,date,extra] of [[4,'2026-12-14T01:00:00Z',{entry_kind:'ai_answer',parent_ids:[id(2)],body:'합성 AI 답변'}],[5,'2026-12-14T02:00:00Z',{entry_kind:'research',body:'별개 원본'}],[6,'2026-12-14T02:30:00Z',{entry_kind:'feedback',parent_ids:[id(5)],body:'별개 의견'}],[7,'2026-12-14T04:00:00Z',{entry_kind:'feedback',parent_ids:[id(1)],body:'미래 의견'}]])rr=appendDemoShared(rr,{...base,...extra,request_id:id(n+10)},{author:'A',id:id(n),now:date,consent:true}).records;
 const legacy=assembleSharedReport({...opts,kind:'monthly',records:rr,selectedIds:[id(1)],stances:{}},{consent:true});
 assert.deepEqual(legacy.records.map(x=>x.id),[id(1)]);assert.equal(Object.hasOwn(legacy,'includeDiscussion'),false);
 const report=assembleSharedReport({...opts,records:rr,selectedIds:[id(1)],stances:{},includeDiscussion:true},{consent:true});
 assert.deepEqual(report.records.map(x=>x.id),[id(1),id(2),id(4)]);
 assert.deepEqual(report.selectedIds,[id(1)]);assert.equal(report.rootCount,1);
 assert.deepEqual(readSharedReport(report,{consent:true}),report);
 assert.deepEqual(readSharedReport(legacy,{consent:true}),legacy);
 // An old root selected only via in-period feedback must retain that candidate context on restoration.
 assert.throws(()=>readSharedReport({...report,records:[...report.records,rr[3]]},{consent:true}));
 assert.throws(()=>readSharedReport({...report,includeDiscussion:'true'},{consent:true}));
});

test('new report retains a minimal in-period derived witness for an older selected original',()=>{
 const a=records.slice(0,1);
 const rr=appendDemoShared(a,{...base,entry_kind:'derived',parent_ids:[id(1)],request_id:id(20),body:'기간 내 파생 연구'},{author:'B',id:id(10),now:'2026-12-14T01:00:00Z',consent:true}).records;
 const r=assembleSharedReport({...opts,records:rr,selectedIds:[id(1)],stances:{},includeDiscussion:true},{consent:true});
 assert.deepEqual(r.records.map(x=>x.id),[id(1),id(10)]);
 assert.deepEqual(r.selectedIds,[id(1)]);assert.equal(r.rootCount,1);
 assert.deepEqual(readSharedReport(r,{consent:true}),r);
});

test('25-25 weekly monthly custom period and KST candidate boundaries',()=>{
 const asOf='2026-12-14T03:00:00Z',end='2026-12-14';
 const weekly={kind:'weekly',end,asOf},monthly={kind:'monthly',end,asOf},custom={kind:'custom',start:'2026-12-14',end,asOf};
 assert.deepEqual(reportPeriod(weekly),{start:'2026-12-08',end});
 assert.deepEqual(reportPeriod(monthly),{start:'2026-12-01',end});
 assert.deepEqual(reportPeriod(custom),{start:end,end});
 let rr=[];
 for(const [n,date,extra] of [[21,'2026-11-30T14:59:00Z',{}],[22,'2026-11-30T15:00:00Z',{}],[23,'2026-12-07T14:59:00Z',{}],[24,'2026-12-07T15:00:00Z',{}],[25,'2026-12-13T15:00:00Z',{entry_kind:'feedback',parent_ids:[id(21)]}],[26,'2026-12-14T03:01:00Z',{}]])rr=appendDemoShared(rr,{...base,...extra,request_id:id(n+100)},{author:'A',id:id(n),now:date,consent:true}).records;
 assert.deepEqual(reportCandidates(rr,weekly).map(x=>x.id),[id(25),id(24),id(21)]);
 assert.deepEqual(reportCandidates(rr,monthly).map(x=>x.id),[id(25),id(24),id(23),id(22),id(21)]);
 const c=reportCandidates(rr,custom);assert.deepEqual(c.map(x=>x.id),[id(25),id(21)]);
 assert.equal(c[0].reason,'기간 내 등록');assert.equal(c[1].reason,'기간 내 토론의 원본');
 const snapshot=assembleSharedReport({records:rr,...custom,id:'custom-period',selectedIds:[id(21),id(25)]},{consent:true});
 assert.equal(snapshot.start,end);assert.equal(snapshot.end,end);assert.deepEqual(readSharedReport(snapshot,{consent:true}),snapshot);
 assert.throws(()=>reportPeriod({...custom,start:'2026-12-15'}));
 assert.throws(()=>reportPeriod({...custom,end:'2026-12-15'}));
 assert.throws(()=>reportPeriod({...custom,start:'2025-12-12'}));
 assert.throws(()=>reportPeriod({...custom,start:'2026-02-30'}));
});

test('443-444 older original alone round trips without expanded discussion and keeps only deterministic eligibility context',()=>{
 let rr=records.slice(0,1);
 for(const [n,date,extra] of [
  [40,'2026-12-12T00:00:00Z',{entry_kind:'derived',parent_ids:[id(1)]}],
  [41,'2026-12-13T15:00:00Z',{entry_kind:'derived',parent_ids:[id(40)]}],
  [42,'2026-12-14T01:00:00Z',{entry_kind:'feedback',parent_ids:[id(1)]}],
  [43,'2026-12-14T02:00:00Z',{}],
  [44,'2026-12-14T04:00:00Z',{entry_kind:'feedback',parent_ids:[id(1)]}]
 ])rr=appendDemoShared(rr,{...base,...extra,request_id:id(n+100)},{author:'A',id:id(n),now:date,consent:true}).records;
 const input={...opts,records:rr,selectedIds:[id(1)],stances:{}};
 const r=assembleSharedReport(input,{consent:true});
 assert.deepEqual(r.records.map(x=>x.id),[id(1),id(40),id(41)]);
 assert.deepEqual(r.selectedIds,[id(1)]);assert.equal(r.rootCount,1);assert.equal(Object.hasOwn(r,'includeDiscussion'),false);
 assert.deepEqual(readSharedReport(r,{consent:true}),r);
 assert.deepEqual(appendReportVersion([],r),[r]);
 assert.throws(()=>readSharedReport({...r,records:r.records.slice(0,2)},{consent:true}));
 const v2=assembleSharedReport({...input,version:2,includeDiscussion:true},{consent:true});
 assert.deepEqual(v2.records.map(x=>x.id),[id(1),id(42)]);
 assert.deepEqual(v2.selectedIds,r.selectedIds);assert.deepEqual(readSharedReport(v2,{consent:true}),v2);
 const history=appendReportVersion(appendReportVersion([],r),v2);assert.deepEqual(history[0],r);assert.deepEqual(history[1],v2);
});

test('456-457 weekly and monthly draft retains explicit order, selected evidence, manual agenda and cutoff without auto publication',()=>{for(const kind of ['weekly','monthly']){const q=assembleSharedReport({...opts,kind,includeDiscussion:true,agenda:'합성 토의 안건',selectedIds:[id(2),id(1)],stances:{[id(2)]:'counter',[id(1)]:'support'}},{consent:true});assert.deepEqual(q.selectedIds,[id(2),id(1)]);assert.deepEqual(q.records.map(x=>x.id),[id(1),id(2)]);assert.equal(q.records[1].body,'반론');assert.equal(q.agenda,'합성 토의 안건');assert.equal(q.rootCount,1);assert.equal(q.synthetic,true);assert.equal(q.actualDelivery,false);assert.equal(q.modelEligible,false);assert.deepEqual(readSharedReport(q,{consent:true}),q);const empty=assembleSharedReport({...opts,kind,selectedIds:[],stances:{},agenda:''},{consent:true});assert.equal(empty.records.length,0);assert.equal(empty.rootCount,0);assert.equal(empty.agenda,'');assert.equal(empty.latestMarketReview,'insufficient');assert.equal(empty.actualDelivery,false);}});
import {readDailyHeadlines} from '../src/analysis/shared-report-demo.mjs';
test('25-47 daily registration uses KST, separating discussion and an older selected original',()=>{
 const r=assembleSharedReport(opts,{consent:true});
 const view=readDailyHeadlines(r,{consent:true});
 assert.deepEqual(view.items.map(x=>[x.id,x.type,x.day,x.published]),[[id(2),'followup','2026-12-14',null],[id(1),'earlier','2026-12-01',null]]);
 assert.throws(()=>readDailyHeadlines(r));
 assert.throws(()=>readDailyHeadlines({...r,actualDelivery:true},{consent:true}));
 assert.throws(()=>readDailyHeadlines(assembleSharedReport({...opts,kind:'weekly'},{consent:true}),{consent:true}));
});
test('26-2 latest dated references are scoped by index, horizon and model, never averaged on conflict',()=>{
 const ref={format:'INVESTLAB_RESEARCH_SCENARIO_REFERENCE_V1',ticker:'NDX',model:'A',horizon:20,asOf:'2024-01-10',historicalMedianPct:3,matchCount:20,sample:true};
 const later={...ref,asOf:'2024-01-11',historicalMedianPct:5};
 const references=[ref,{...ref,ticker:'SPX'},{...ref,horizon:63},{...ref,model:'B'},later,later];
 const read=refs=>readDailyHeadlines(assembleSharedReport({...opts,references:refs},{consent:true}),{consent:true}).latest;
 assert.equal(read(references).length,4);
 assert.equal(read(references)[0].historicalMedianPct,5);
 for(const list of [references,[...references].reverse()]){
  const x=read([...list,{...later,matchCount:22}]).find(x=>x.ticker==='NDX'&&x.horizon===20&&x.model==='A');
  const weekly=assembleSharedReport({...opts,kind:'weekly',references:[...list,{...later,matchCount:22}]},{consent:true});
  assert.deepEqual(latestReportReferences(weekly),read(weekly.references));
  assert.equal(x.conflict,true);assert.equal(x.historicalMedianPct,null);assert.equal(x.matchCount,null);
 }
});
import {alignReportPriorities} from '../src/analysis/shared-report-demo.mjs';
test('weekly and monthly feedback counts exclude future entries and never award priority to changed ancestors',()=>{
 const input=appendDemoShared(records,{...base,entry_kind:'feedback',parent_ids:[id(1)],request_id:id(30)},{author:'A',id:id(20),now:'2026-12-14T05:00:00Z',consent:true}).records;
 for(const kind of ['weekly','monthly']){
  const rows=reportCandidates(input,{...opts,kind});
  assert.equal(rows.find(c=>c.id===id(1)).directFeedback,1);
  assert.equal(rows.find(c=>c.id===id(2)).directFeedback,0);
  const transfer={records:structuredClone(input),selection:{candidates:[{entryId:id(2)},{entryId:id(20)}]}};
  assert.deepEqual(alignReportPriorities(rows,input,transfer),{ranked:[{entryId:id(2)}],unmatched:0});
  transfer.records[0].body='different';
  assert.deepEqual(alignReportPriorities(rows,input,transfer),{ranked:[],unmatched:1});
 }
});

import {latestReportReferences} from '../src/analysis/shared-report-demo.mjs';
import {meetingEvidence} from '../src/analysis/shared-report-discussion-summary.mjs';
test('회의 안건에서 같은 최초 원본의 연구와 반론을 보존하고 독립 근거로 세지 않는다',()=>{
 const r=assembleSharedReport({...opts,stances:{[id(1)]:'support',[id(2)]:'counter'}},{consent:true});
 const view=meetingEvidence(Object.freeze(r));
 assert.deepEqual(view.sharedRoots,[id(1)]);
 assert.deepEqual(view.missing,['uncertain']);
 assert.equal(view.groups[1].rows[0].body,'반론');
 assert.equal(view.groups[1].rows[0].kind,'feedback');
 assert.equal(view.independentEvidenceCount,null);
 assert.equal(view.modelEligible,false);
});
test('한쪽만 선택해도 연결 의견은 미분류로 유지하고 미보존 의견은 제외한다',()=>{
 for(const includeDiscussion of [true,false]){
  const r=assembleSharedReport({...opts,selectedIds:[id(1)],stances:{[id(1)]:'support'},includeDiscussion},{consent:true});
  const view=meetingEvidence(r);
  assert.deepEqual(view.missing,['counter','uncertain']);
  assert.deepEqual(view.unclassified.map(x=>x.id),includeDiscussion?[id(2)]:[]);
  assert.deepEqual(view.sharedRoots,[]);
  assert.equal(view.manualAgenda,opts.agenda);
 }
});
test('근거 분류 안에서 사용자 지정 순서 보존',()=>{
 const view=meetingEvidence(assembleSharedReport({...opts,stances:{}},{consent:true}));
 assert.deepEqual(view.groups[2].rows.map(x=>x.id),opts.selectedIds);
 assert.deepEqual(view.missing,['support','counter']);
});
