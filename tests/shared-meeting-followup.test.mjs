import test from 'node:test';import assert from 'node:assert/strict';
import {createMeetingFollowup} from '../src/analysis/shared-meeting-followup.mjs';
import {appendDemoShared} from '../src/analysis/shared-knowledge-demo.mjs';
import {assembleSharedReport} from '../src/analysis/shared-report-demo.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const source={request_id:id(10),entry_kind:'research',title:'합성 금리',body:'연구자료',topic:'rates',ticker:'NDX',source_module:'13',published_date:null,parent_ids:[]};
const records=appendDemoShared([],source,{author:'A',id:id(1),now:'2024-01-01T00:00:00Z',consent:true}).records;
const report=assembleSharedReport({records,kind:'monthly',end:'2024-01-31',asOf:'2024-02-01T00:00:00Z',id:'meeting-report',selectedIds:[id(1)]},{consent:true});
const mt={id:id(2),summary:'추가 연구 필요',recordedAt:'2024-02-02T00:00:00Z',consent:true},tk={id:id(3),title:'금리 영향',plan:'합성 사례 확인',sourceIds:[id(1)],recordedAt:'2024-02-02T01:00:00Z',consent:true};
function setup(){const j=createMeetingFollowup();j.record(report,mt);j.addTask(id(2),tk);return j;}
test('meeting binds saved version, task source and immutable snapshots',()=>{const j=setup(),s=j.list();assert.equal(s.meetings[0].reportVersion,1);assert.deepEqual(s.tasks[0].sourceIds,[id(1)]);s.tasks[0].history.length=0;assert.equal(j.list().tasks[0].history.length,1);assert.throws(()=>j.record(report,mt));assert.throws(()=>j.addTask(id(2),{...tk,id:id(4),sourceIds:[id(9)]}));});
test('research draft reuses shared input and progress links matching new evidence',()=>{const j=setup(),d=j.draft(id(3),{requestId:id(11),consent:true});assert.equal(d.entry_kind,'derived');assert.deepEqual(d.parent_ids,[id(1)]);assert.match(d.body,/연구과제 ID:/);const evidence=appendDemoShared(records,d,{author:'B',id:id(4),now:'2024-02-03T00:00:00Z',consent:true}).records;
 j.progress(id(3),{status:'in-progress',note:'자료 조사',recordedAt:'2024-02-03T01:00:00Z',consent:true});const r=j.progress(id(3),{status:'review-requested',note:'검토 요청',evidenceId:id(4),recordedAt:'2024-02-03T02:00:00Z',records:evidence,consent:true});assert.equal(r.history.length,3);assert.equal(r.history.at(-1).evidenceId,id(4));assert.equal(r.modelEligible,false);});
test('no approval, missing or unrelated evidence, reverse chronology and no consent rejected',()=>{const j=setup(),o={status:'review-requested',note:'확인',recordedAt:'2024-02-03T00:00:00Z',records,consent:true};assert.throws(()=>j.progress(id(3),o));assert.throws(()=>j.progress(id(3),{...o,evidenceId:id(1)}));assert.throws(()=>j.progress(id(3),{...o,status:'verified'}));assert.throws(()=>j.progress(id(3),{...o,status:'open',recordedAt:'2024-02-01T00:00:00Z'}));assert.throws(()=>j.draft(id(3),{requestId:id(11)}));j.reset();assert.deepEqual(j.list(),{meetings:[],tasks:[]});});

test('meeting archive replays evidence and report versions atomically; restore then continue',()=>{
 const j=setup(),d=j.draft(id(3),{requestId:id(11),consent:true}),evidence=appendDemoShared(records,d,{author:'B',id:id(4),now:'2024-02-03T00:00:00Z',consent:true}).records;
 j.progress(id(3),{status:'review-requested',note:'검토 요청',evidenceId:id(4),recordedAt:'2024-02-03T02:00:00Z',records:evidence,consent:true});
 const o={reports:[report],records:evidence,asOf:'2024-02-04T00:00:00Z',consent:true},raw=j.exportArchive(o),restored=createMeetingFollowup();
 assert.throws(()=>restored.restoreArchive(raw,{...o,reports:[]}));assert.deepEqual(restored.list(),{meetings:[],tasks:[]});
 for(const change of [x=>x.tasks[0].history[1].version=9,x=>x.tasks[0].modelEligible=true,x=>x.tasks[0].history[1].evidenceId=id(1),x=>x.meetings[0].recordedAt='2030-01-01T00:00:00Z']){
  const x=structuredClone(raw);change(x);assert.throws(()=>restored.restoreArchive(x,o));assert.deepEqual(restored.list(),{meetings:[],tasks:[]});
 }
 assert.throws(()=>restored.restoreArchive(raw,{...o,consent:false}));assert.throws(()=>restored.restoreArchive(raw,{...o,records}));
 assert.equal(restored.restoreArchive(raw,o).taskCount,1);assert.deepEqual(restored.list(),j.list());assert.throws(()=>restored.restoreArchive(raw,o));
 const t=restored.progress(id(3),{status:'in-progress',note:'보완',recordedAt:'2024-02-04T00:00:00Z',consent:true});assert.equal(t.history.length,3);
 const altered=structuredClone(evidence);altered.at(-1).body+=' 수정';assert.throws(()=>j.exportArchive({...o,records:altered}));
});


test('market event task binds exact report version, draft marker, evidence and archive replay',()=>{
 const packet={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'weekly',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-31',first_observation:'2020-01-01',last_observation:'2024-01-31',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'MA-2024-01-12',observation_date:'2024-01-12',context_cutoff_date:'2024-01-15',kind:'weekly_above'}]};
 const r=assembleSharedReport({records,kind:'monthly',end:'2024-01-31',asOf:'2024-02-01T00:00:00Z',id:'event-report',selectedIds:[id(1)],marketContext:{sample:true,events:[packet],cases:[]}},{consent:true});
 const j=createMeetingFollowup();j.record(r,mt);const key='NDX|MA-2024-01-12';assert.throws(()=>j.eventOptions(id(2)));assert.equal(j.eventOptions(id(2),{consent:true})[0].key,key);
 assert.throws(()=>j.addTask(id(2),{...tk,eventKey:'SPX|MA-2024-01-12'}));const t=j.addTask(id(2),{...tk,eventKey:key});assert.equal(t.eventRef.reportVersion,1);assert.equal(t.eventRef.confirmationDate,'2024-01-15');assert.equal(t.eventRef.synthetic,true);assert.equal(t.modelEligible,false);
 assert.throws(()=>j.addTask(id(2),{...tk,id:id(8),eventKey:key}));const d=j.draft(id(3),{requestId:id(11),consent:true});assert.equal(d.ticker,'NDX');assert.match(d.body,/시장 이벤트 참조: NDX\|MA-2024-01-12/);
 const at='2024-02-03T00:00:00Z',opts={status:'review-requested',note:'검토 요청',evidenceId:id(4),recordedAt:'2024-02-03T02:00:00Z',consent:true};
 const unrelated=appendDemoShared(records,{...d,body:'연구과제 ID: '+id(3)},{author:'B',id:id(4),now:at,consent:true}).records;assert.throws(()=>j.progress(id(3),{...opts,records:unrelated}));
 const evidence=appendDemoShared(records,d,{author:'B',id:id(4),now:at,consent:true}).records;assert.equal(j.progress(id(3),{...opts,records:evidence}).history.length,2);
 const o={reports:[r],records:evidence,asOf:'2024-02-04T00:00:00Z',consent:true},raw=j.exportArchive(o),fresh=createMeetingFollowup();const forged=structuredClone(raw);forged.tasks[0].eventRef.confirmationDate='2024-01-13';assert.throws(()=>fresh.restoreArchive(forged,o));assert.deepEqual(fresh.list(),{meetings:[],tasks:[]});assert.equal(fresh.restoreArchive(raw,o).taskCount,1);assert.deepEqual(fresh.list(),j.list());
});


test('meeting briefing uses KST activity periods and historical status, never future changes or approval',()=>{
 const j=setup();j.progress(id(3),{status:'in-progress',note:'후속 조사',recordedAt:'2024-02-03T15:00:00Z',consent:true});
 const q=(end,asOf='2024-02-05T00:00:00Z',kind='daily')=>j.briefing({kind,end,asOf,consent:true});
 const day=q('2024-02-02');assert.equal(day.synthetic,true);assert.equal(day.modelEligible,false);assert.equal(day.meetings[0].reportVersion,1);assert.equal(day.meetings[0].tasks[0].status,'open');assert.equal(day.meetings[0].tasks[0].version,1);
 assert.equal(q('2024-02-03').meetings.length,0);
 const later=q('2024-02-04');assert.equal(later.meetings[0].meetingInPeriod,false);assert.equal(later.meetings[0].tasks[0].status,'in-progress');
 assert.throws(()=>q('2024-02-04','2024-02-03T14:59:59Z','daily'));assert.throws(()=>j.briefing({kind:'daily',end:'2024-02-02',asOf:'2024-02-05T00:00:00Z'})); const weekly=q('2024-02-04','2024-02-05T00:00:00Z','weekly');assert.equal(weekly.meetings[0].tasks[0].version,2);weekly.meetings[0].tasks[0].title='변조';assert.equal(j.list().tasks[0].title,tk.title);j.reset();assert.equal(q('2024-02-04').meetings.length,0);
});

test('follow-up evidence must preserve the selected report original and exact task marker',()=>{
 const j=setup(),d=j.draft(id(3),{requestId:id(11),consent:true});
 const at='2024-02-03T00:00:00Z',o={status:'review-requested',note:'검토 요청',evidenceId:id(4),recordedAt:'2024-02-03T02:00:00Z',consent:true};
 const altered=structuredClone(records);altered[0].body+=' 변경';
 const bad=appendDemoShared(altered,d,{author:'B',id:id(4),now:at,consent:true}).records;
 assert.throws(()=>j.progress(id(3),{...o,records:bad}),/회의 선택 원본/);
 const forged=appendDemoShared(records,{...d,body:d.body.replace('연구과제 ID: '+id(3),'연구과제 ID: '+id(3)+'-other')},{author:'B',id:id(4),now:at,consent:true}).records;
 assert.throws(()=>j.progress(id(3),{...o,records:forged}),/과제와 원본 계보/);
 assert.equal(j.list().tasks[0].history.length,1);
 const good=appendDemoShared(records,d,{author:'B',id:id(4),now:at,consent:true}).records;
 assert.equal(j.progress(id(3),{...o,records:good}).history.length,2);
 const opts={reports:[report],records:good,asOf:'2024-02-04T00:00:00Z',consent:true};
 const restored=createMeetingFollowup();assert.equal(restored.restoreArchive(j.exportArchive(opts),opts).taskCount,1);
 assert.deepEqual(restored.list(),j.list());
});

test('467 daily reports remain screen only and cannot enter meeting journal or restore',()=>{
 const daily=assembleSharedReport({records,kind:'daily',end:'2024-01-01',asOf:'2024-01-01T03:00:00Z',id:'daily-report',selectedIds:[id(1)]},{consent:true});
 const j=createMeetingFollowup();assert.throws(()=>j.record(daily,mt),/일간 자료는 화면 열람 전용/);assert.deepEqual(j.list(),{meetings:[],tasks:[]});
 for(const kind of ['weekly','monthly','custom']){const r=assembleSharedReport({records,kind,end:'2024-01-01',...(kind==='custom'?{start:'2024-01-01'}:{}),asOf:'2024-01-01T03:00:00Z',id:'meeting-'+kind,selectedIds:[id(1)]},{consent:true});const journal=createMeetingFollowup();journal.record(r,mt);assert.equal(journal.list().meetings.length,1);}
 const raw={format:'INVESTLAB_MEETING_FOLLOWUP_LOCAL_V1',reports:[daily],researchPacket:{format:'INVESTLAB_SHARED_DEMO_LOOKUP_V1',records},meetings:[{id:mt.id,reportId:daily.id,reportVersion:daily.version,reportAsOf:daily.asOf,period:daily.start+' ~ '+daily.end,summary:mt.summary,recordedAt:mt.recordedAt,sourceIds:[id(1)]}],tasks:[]};
 assert.throws(()=>j.restoreArchive(raw,{reports:[daily],records,asOf:'2024-02-04T00:00:00Z',consent:true}),/일간 자료는 화면 열람 전용/);assert.deepEqual(j.list(),{meetings:[],tasks:[]});
});

import {captureForecastReferences} from '../src/analysis/phase2-forecast-references.mjs';
import {emptyNotebook,appendNotebook} from '../src/analysis/phase2-event-notebook.mjs';
const long=(months,ticker='NDX')=>{const o={asOf:'2024-02-01T00:00:00Z',consent:true},context={id:'long-meeting',ticker,baseDate:'2024-01-12',months,cutoff:'2024-01-12T20:00:00Z',indexAssumptions:{optimistic:20,base:5,pessimistic:-15}},first={researchId:'study',version:1,action:'create',recordedAt:'2024-01-01T00:00:00Z',event:{id:'event',ticker,date:'2020-03-01'},title:'raw title',reason:'initial',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/raw-source',sourceVersion:'v1',publishedAt:'2023-12-01T00:00:00Z',availableAt:'2023-12-02T00:00:00Z',claim:'raw claim',stance:'supports'}],relatedId:null};return captureForecastReferences(context,[{researchId:'study',version:1,disposition:'used',impact:'downward',reason:'raw reason'}],appendNotebook(emptyNotebook(),first,o),o);};
const scenarioReport=(version,months,events=[])=>assembleSharedReport({records,kind:'monthly',end:'2024-01-31',asOf:'2024-02-01T00:00:00Z',id:'scenario-report',version,selectedIds:[id(1)],marketContext:{sample:true,events,cases:[],longScenarios:[long(months),long(months,'SPX')]}},{consent:true});
const scenarioKey=JSON.stringify(['NDX','long-meeting']);
test('794 meeting long scenario binds frozen report, duplicate protection and version-specific options',()=>{const a=scenarioReport(1,24),b=scenarioReport(2,36),j=createMeetingFollowup();j.record(a,mt);j.record(b,{...mt,id:id(20)});assert.throws(()=>j.scenarioOptions(id(2)));assert.equal(j.scenarioOptions(id(2),{consent:true}).find(x=>x.key===scenarioKey).months,24);assert.equal(j.scenarioOptions(id(20),{consent:true}).find(x=>x.key===scenarioKey).months,36);assert.throws(()=>j.addTask(id(2),{...tk,scenarioKey:'missing'}));const s=j.addTask(id(2),{...tk,scenarioKey});assert.equal(s.scenarioRef.reportVersion,1);assert.equal(s.scenarioRef.months,24);assert.throws(()=>j.addTask(id(2),{...tk,id:id(8),scenarioKey}));j.addTask(id(20),{...tk,id:id(21),scenarioKey});const d=j.draft(id(3),{requestId:id(11),consent:true});assert.match(d.body,/중장기 전망 참조: .*24개월.*보고서 scenario-report v1/);assert.equal(d.ticker,'NDX');for(const s of ['raw title','raw claim','raw reason','raw-source'])assert.ok(!d.body.includes(s));assert.equal(j.list().tasks[0].modelEligible,false);});
test('794 exact evidence marker, ticker and atomic archive replay; briefing includes reference only when activity in period',()=>{const r=scenarioReport(1,24),j=createMeetingFollowup();j.record(r,mt);j.addTask(id(2),{...tk,scenarioKey});const d=j.draft(id(3),{requestId:id(11),consent:true}),at='2024-02-03T00:00:00Z',o={status:'review-requested',note:'검토 요청',evidenceId:id(4),recordedAt:'2024-02-03T02:00:00Z',consent:true};
 for(const patch of [{body:d.body.replace('24개월','36개월')},{ticker:'SPX'},{body:'연구과제 ID: '+id(3)}]){const wrong=appendDemoShared(records,{...d,...patch},{author:'B',id:id(4),now:at,consent:true}).records;assert.throws(()=>j.progress(id(3),{...o,records:wrong}));}
 const evidence=appendDemoShared(records,d,{author:'B',id:id(4),now:at,consent:true}).records;j.progress(id(3),{...o,records:evidence});const opts={reports:[r],records:evidence,asOf:'2024-02-04T00:00:00Z',consent:true},raw=j.exportArchive(opts),fresh=createMeetingFollowup();for(const edit of [x=>x.tasks[0].scenarioRef.months=36,x=>x.tasks[0].scenarioRef.reportVersion=2,x=>x.tasks[0].scenarioRef.indexAssumptions.base=99]){const v=structuredClone(raw);edit(v);assert.throws(()=>fresh.restoreArchive(v,opts));assert.deepEqual(fresh.list(),{meetings:[],tasks:[]});}
 assert.equal(fresh.restoreArchive(raw,opts).taskCount,1);assert.deepEqual(fresh.list(),j.list());const brief=fresh.briefing({kind:'daily',end:'2024-02-03',asOf:opts.asOf,consent:true});assert.equal(brief.meetings[0].tasks[0].scenarioRef.months,24);assert.equal(brief.meetings[0].tasks[0].status,'review-requested');});
test('794 reject mixed tickers of report event and long scenario',()=>{const e={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'SPX',mode:'weekly',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-31',first_observation:'2020-01-01',last_observation:'2024-01-31',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'MA-2024-01-12',observation_date:'2024-01-12',context_cutoff_date:'2024-01-15',kind:'weekly_above'}]};const r=scenarioReport(1,24,[e]),j=createMeetingFollowup();j.record(r,mt);assert.throws(()=>j.addTask(id(2),{...tk,scenarioKey,eventKey:'SPX|MA-2024-01-12'}));const t=j.addTask(id(2),{...tk,scenarioKey, eventKey:null});assert.equal(t.scenarioRef.ticker,'NDX');});


test('796 meeting recall requires exact saved contents, selected source and consent; returned report immutable',()=>{
 const j=setup(),o={reports:[report],selectedId:id(1),consent:true};
 assert.deepEqual(j.reviewReport(id(2),o),report);
 const copy=j.reviewReport(id(2),o);copy.records[0].body='changed outside journal';assert.deepEqual(j.reviewReport(id(2),o),report);
 for(const patch of [{consent:false},{selectedId:id(99)},{reports:[]},{reports:[report,report]},{reports:[{...report,agenda:'same ID, version and date; changed content'}]},{reports:[{...report,version:2}]}])assert.throws(()=>j.reviewReport(id(2),{...o,...patch}));
 assert.throws(()=>j.reviewReport(id(99),o));
});

test('회의 요약은 안건과 집계만 기본 제공하고 선택한 회의결과만 추가한다',()=>{
 const j=setup(),options={reports:[report],consent:true};
 j.record(report,{...mt,id:id(5),summary:'별도 회의결과'});
 j.addTask(id(5),{...tk,id:id(6),title:'다른 연구'});
 const minimal=j.meetingText(mt.id,options);
 assert.match(minimal,/중립·미확인 1건/);
 assert.doesNotMatch(minimal,/추가 연구 필요|금리 영향|합성 금리|연구자료|00000000/);
 j.progress(tk.id,{status:'in-progress',note:'비공개 메모',recordedAt:'2024-02-03T01:00:00Z',consent:true});
 const full=j.meetingText(mt.id,{...options,includeResults:true});
 assert.match(full,/추가 연구 필요/);
 assert.match(full,/금리 영향 · 연구 중 · 2024-02-03/);
 assert.doesNotMatch(full,/별도 회의결과|다른 연구|비공개 메모|합성 사례 확인|00000000/);
});
test('회의 요약은 동의·단일 원본·정확한 내용과 명시적 포함 선택을 확인한다',()=>{
 const j=setup();
 for(const options of [{reports:[report]},{reports:[report,report],consent:true},{reports:[{...report,agenda:'변경'}],consent:true},{reports:[report],consent:true,includeResults:'false'}])
  assert.throws(()=>j.meetingText(mt.id,options));
});
