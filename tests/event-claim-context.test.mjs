import test from 'node:test';import assert from 'node:assert/strict';import {saveDraft} from '../src/analysis/knowledge-drafts.mjs';import {buildBriefing} from '../src/analysis/knowledge-briefing.mjs';import {annotate} from '../src/analysis/briefing-evidence.mjs';import {emptyArchive,makeBatch,appendBatch,fingerprint} from '../src/analysis/briefing-review-archive.mjs';import {eventClaims,validateAnchors,validateMacroBatch,researchEventChoices,researchMacroSeries,researchMacroObservationTiming} from '../src/analysis/event-claim-context.mjs';
const packet={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'weekly',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2026-12-20',first_observation:'2020-01-01',last_observation:'2026-12-20',observation_count:1500,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'MA-2026-12-08',observation_date:'2026-12-08',context_cutoff_date:'2026-12-10',kind:'weekly_below'}]};
const base={kind:'news',topic:'credit',tickers:['NDX'],title:'claim',body:'source text',sourceUrl:'https://example.org/a',author:'',publishedDate:'2026-12-09',observedDate:'',expiresDate:'',evidence:'',counterargument:''};
let records=[];for(const [id,date,d] of [['prior','2026-12-09',{}],['late','2026-12-11',{}],['same','2026-12-10',{publishedDate:'2026-12-10'}],['unknown','2026-12-09',{publishedDate:''}],['other','2026-12-09',{tickers:['SPX']}],['broad','2026-12-09',{tickers:[]}]])records=saveDraft(records,{...base,...d,title:id},{id,now:date+'T01:00:00.000Z'});
async function archive(){let a=emptyArchive();for(const [end,reviewedAt] of [['2026-12-09','2026-12-09T03:00:00.000Z'],['2026-12-10','2026-12-10T03:00:00.000Z'],['2026-12-11','2026-12-11T03:00:00.000Z']]){const r=buildBriefing(records,{end});let l={};for(const x of r.sections.news)l=annotate(r,l,{key:x.id+'|'+x.version,signal:'lending_standards',claim:'reported_fact',direction:'risk_increase'});a=await appendBatch(a,await makeBatch(r,l,reviewedAt),records);}return a;}
test('confirmation cutoff strict, prior and late claims separate, unknown and same day excluded',async()=>{const x=await eventClaims(packet,packet.events[0].id,await archive(),records,{days:7});assert.equal(x.start,'2026-12-03');assert.equal(x.cutoff,'2026-12-10');assert.equal(x.rows.length,3);assert.equal(x.priorDateCandidateVersions,2);assert.equal(x.retrospectiveOrUnknownVersions,1);assert.equal(x.sameDayExcludedVersions,1);assert.equal(x.undatedVersions,1);assert.equal(x.rows.find(r=>r.title==='late').labels[0].timing,'retrospective_or_unknown');assert.equal(x.rows.find(r=>r.title==='broad').broadScope,true);assert.equal(x.backtestEligible,false);});
test('registration basis does not treat late registration as prior; missing publication not verified',async()=>{const x=await eventClaims(packet,packet.events[0].id,await archive(),records,{basis:'registered'});assert.equal(x.rows.some(r=>r.title==='late'),false);assert.equal(x.rows.find(r=>r.title==='unknown').labels[0].timing,'retrospective_or_unknown');});
test('anchor scope, same-day and fake approval rejected',()=>{for(const p of [{...packet,ticker:'TQQQ'},{...packet,backtest_eligible:true},{...packet,events:[{...packet.events[0],context_cutoff_date:'2026-12-08'}]},{...packet,events:[{...packet.events[0],price:100}]}])assert.throws(()=>validateAnchors(p));});
async function macro(){const e=packet.events[0],o={series:'BEA_PROFIT_QOQ',period_end:'2026-09-30',document_date:'2026-12-09',value:'-0.3',unit:'percent',edition_date:'2026-12-09',source:'https://www.bea.gov/example',date_basis:'synthetic',evidence_hash:'0'.repeat(64),first_available_verified:false,publication_time_verified:false,backtest_eligible:false};const flags={first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,actual_evaluated_windows:0,database_writes:0,requests:0,risk_score:null};return {format:'INVESTLAB_EVENT_CONTEXT_BATCH_V1',ticker:packet.ticker,mode:packet.mode,packet_hash:await fingerprint(packet),event_count:1,...flags,events:[{event:e,context:{format:'INVESTLAB_EVENT_MACRO_CONTEXT_V1',event_date:e.context_cutoff_date,same_day_excluded:true,mode:'dated_document_descriptive_not_point_in_time',...flags,series:{BEA_PROFIT_QOQ:{status:'dated_document_context_only',observation:o,model_input:null,document_age_days:1,observation_age_days:71}}}}]};}
test('macro exchange exact packet hash, cutoff, values and null model inputs',async()=>{const m=await macro();assert.equal(await validateMacroBatch(m,packet),m);for(const mutate of [x=>x.packet_hash='0'.repeat(64),x=>x.events[0].context.series.BEA_PROFIT_QOQ.observation.document_date='2026-12-10',x=>x.events[0].context.series.BEA_PROFIT_QOQ.model_input=1,x=>x.events[0].context.series.BEA_PROFIT_QOQ.document_age_days=0]){const x=structuredClone(m);mutate(x);await assert.rejects(validateMacroBatch(x,packet));}});


test('474 archive accepts original dates but event claims exclude pre-2000 events and evidence under both date bases',async()=>{
 const p={...packet,first_observation:'1999-01-01',last_observation:'2000-01-05',data_as_of:'2000-01-05',observation_count:200,events:[{id:'MA-1999-12-31',observation_date:'1999-12-31',context_cutoff_date:'2000-01-01',kind:'weekly_below'},{id:'MA-2000-01-01',observation_date:'2000-01-01',context_cutoff_date:'2000-01-03',kind:'weekly_above'}]};
 const original=structuredClone(p);assert.equal(validateAnchors(p),p);await assert.rejects(eventClaims(p,p.events[0].id,emptyArchive(),[],{days:7}),/2000년 이전/);
 let rs=[];for(const [id,publishedDate,observedDate] of [['old','1999-12-31',''],['old-observation','2000-01-01','1999-12-31'],['boundary','2000-01-01','2000-01-01']])rs=saveDraft(rs,{...base,title:id,publishedDate,observedDate},{id,now:'2000-01-02T01:00:00.000Z'});
 const report=buildBriefing(rs,{end:'2000-01-02'});let labels={};for(const x of report.sections.news)labels=annotate(report,labels,{key:x.id+'|'+x.version,signal:'lending_standards',claim:'reported_fact',direction:'risk_increase'});const saved=await appendBatch(emptyArchive(),await makeBatch(report,labels,'2000-01-02T03:00:00.000Z'),rs);const before=structuredClone(saved);
 for(const basis of ['published','registered']){const r=await eventClaims(p,p.events[1].id,saved,rs,{days:7,basis});assert.equal(r.start,'2000-01-01');assert.deepEqual(r.rows.map(x=>x.title),['boundary']);assert.equal(r.outsideVersions,2);assert.equal(r.backtestEligible,false);}
 assert.deepEqual(p,original);assert.deepEqual(saved,before);assert.equal(rs.length,3);
});

test('475 event selection excludes pre-2000 observations while preserving original anchor identity and hash',async()=>{
 const p={...packet,first_observation:'1999-01-01',last_observation:'2000-01-05',data_as_of:'2000-01-05',observation_count:200,events:[{id:'MA-1999-12-31',observation_date:'1999-12-31',context_cutoff_date:'2000-01-01',kind:'weekly_below'},{id:'MA-2000-01-01',observation_date:'2000-01-01',context_cutoff_date:'2000-01-03',kind:'weekly_above'}]};
 const hash=await fingerprint(p),choices=researchEventChoices(p);assert.deepEqual(choices,[p.events[1]]);choices[0].id='changed';assert.equal(await fingerprint(p),hash);assert.equal(p.events.length,2);assert.deepEqual(researchEventChoices({...p,events:[p.events[0]]}),[]);assert.throws(()=>researchEventChoices({...p,backtest_eligible:true}));
});

test('485 old macro observation is archived but excluded from research; exact boundary and unresolved conflict preserved',async()=>{
 const m=await macro(),c=m.events[0].context,v=c.series.BEA_PROFIT_QOQ;
 const original=structuredClone(v),old={...original.observation,period_end:'1999-12-31'};
 const dated=o=>({...original,observation:o,document_age_days:(Date.parse(c.event_date)-Date.parse(o.document_date))/86400000,observation_age_days:(Date.parse(c.event_date)-Date.parse(o.period_end))/86400000});
 const remap=(s,o)=>({...o,series:s});
 c.series.BEA_PROFIT_QOQ=dated(old);
 c.series.BOUNDARY=dated(remap('BOUNDARY',{...old,period_end:'2000-01-01'}));
 c.series.OLD_CONFLICT={status:'conflicting_documents',observation:null,model_input:null,evidence:[remap('OLD_CONFLICT',old),remap('OLD_CONFLICT',{...old,value:'0.2'})]};
 c.series.MIXED_CONFLICT={status:'conflicting_documents',observation:null,model_input:null,evidence:[remap('MIXED_CONFLICT',old),remap('MIXED_CONFLICT',{...old,period_end:'2000-01-01'})]};
 c.series.MISSING={status:'no_prior_document',observation:null,model_input:null};
 assert.equal(await validateMacroBatch(m,packet),m);const before=await fingerprint(m),r=researchMacroSeries(c);
 assert.deepEqual(r.BEA_PROFIT_QOQ,{status:'outside_research_period',observation:null,model_input:null});
 assert.equal(r.OLD_CONFLICT.status,'outside_research_period');assert.equal(r.OLD_CONFLICT.observation,null);
 assert.equal(r.BOUNDARY.observation.period_end,'2000-01-01');assert.equal(r.MIXED_CONFLICT.status,'conflicting_documents');assert.equal(r.MIXED_CONFLICT.observation,null);assert.equal(r.MISSING.status,'no_prior_document');
 r.BOUNDARY.observation.value='123';assert.equal(await fingerprint(m),before);
});

test('916 weekly confirmation window is not pre-observation information; same-day and later reviews never promote it',async()=>{
 const a=await archive(),before=await fingerprint(a),x=await eventClaims(packet,packet.events[0].id,a,records,{days:7});
 assert.equal(x.observationDateCandidateVersions,0);assert.equal(x.observationToConfirmationVersions,2);
 assert.equal(x.rows.find(r=>r.title==='prior').labels[0].observationTiming,'observation_to_confirmation_context');
 assert.equal(x.rows.find(r=>r.title==='late').labels[0].observationTiming,'retrospective_or_unknown');
 const e={...packet.events[0],id:'MA-2026-12-10',observation_date:'2026-12-10',context_cutoff_date:'2026-12-11'},p={...packet,events:[e]};
 const y=await eventClaims(p,e.id,a,records,{days:7});assert.ok(y.rows.find(r=>r.title==='prior').labels.some(l=>l.observationTiming==='before_observation_candidate'));
 assert.equal(await fingerprint(a),before);
});
test('917 dated macro document at or after observation remains confirmation context, no prior edition fabricated',async()=>{
 const m=await macro();await validateMacroBatch(m,packet);const e=m.events[0].event,c=m.events[0].context,v=c.series.BEA_PROFIT_QOQ,b=structuredClone(v);
 c.series.BEFORE={...b,observation:{...b.observation,series:'BEFORE',document_date:'2026-12-07',edition_date:'2026-12-07'},document_age_days:3};
 c.series.SAME={...b,observation:{...b.observation,series:'SAME',document_date:'2026-12-08',edition_date:'2026-12-08'},document_age_days:2};
 c.series.MISSING={status:'no_prior_document',observation:null,model_input:null};await validateMacroBatch(m,packet);const before=await fingerprint(m),r=researchMacroObservationTiming(c,e);
 assert.equal(r.BEFORE.observationTiming,'before_observation_candidate');assert.equal(r.SAME.observationTiming,'observation_to_confirmation_context');assert.equal(r.BEA_PROFIT_QOQ.observationTiming,'observation_to_confirmation_context');
 assert.equal(r.MISSING.observationTiming,'unavailable_or_ambiguous');assert.equal(r.BEA_PROFIT_QOQ.firstAvailableVerified,false);assert.equal(r.BEA_PROFIT_QOQ.model_input,null);
 assert.throws(()=>researchMacroObservationTiming(c,{...e,context_cutoff_date:'2026-12-11'}));assert.equal(await fingerprint(m),before);
});
