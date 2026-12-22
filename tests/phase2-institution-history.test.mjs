import test from 'node:test';import assert from 'node:assert/strict';
import {summarizeInstitutionCoverage,buildInstitutionHistory,summarizeInstitutionHorizonErrors,summarizeInstitutionRevisionErrors,summarizeInstitutionRevisionDirections,reviewInstitutionDropTiming,reviewInstitutionEventTiming,reviewInstitutionEventPaths,reviewInstitutionEventPerformance,auditInstitutionEventPerformance,buildInstitutionEventResearch,buildInstitutionPerformanceSummary,readExternalAnalystPacket,compareExternalAnalystForecasts,appendExternalAnalystStatement,listExternalAnalystStatements,reviewForecastEvidenceReadiness} from '../src/analysis/phase2-institution-history.mjs';
const a={id:'a',groupId:'g',institution:'fixture',ticker:'SPX',publishedAt:'2024-01-01T12:00:00Z',target:'2024-06-28',precision:'day',scenario:'base',unit:'index_points',value:100,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'fixture'};
const b={...a,id:'b',publishedAt:'2024-03-01T12:00:00Z',value:110};
const opts={ticker:'SPX',asOf:'2024-07-01T00:00:00Z',observations:[{date:'2024-06-28',close:105}]};
const view=(rows=[a,b],o={})=>buildInstitutionHistory(rows,{...opts,...o});
test('preserve first and revisions; outcome error signed forecast minus actual',()=>{const h=view().histories[0];assert.equal(h.firstSuppliedId,'a');assert.equal(h.latestSuppliedId,'b');assert.deepEqual(h.entries.map(e=>e.error),[-5,5]);assert.equal(h.entries[1].change,10);assert.equal(h.forecastPath,null);assert.equal(h.modelEligible,false);});
test('publication filter does not relabel first record; cutoff excludes later statement',()=>{const h=view([a,b,{...b,id:'c',publishedAt:'2024-08-01T00:00:00Z'}],{since:'2024-02-01T00:00:00Z'}).histories[0];assert.equal(h.entries[0].visible,false);assert.equal(h.firstSuppliedId,'a');assert.equal(h.entries[1].role,'latest-supplied');assert.equal(h.entries.length,2);});
test('no day close substitution or arbitrary year/month-end conversion',()=>{assert.equal(view([{...a,target:'2024',precision:'year'}]).histories[0].entries[0].outcomeStatus,'target-precision-unresolved');assert.equal(view([a],{observations:[{date:'2024-06-27',close:105}]}).histories[0].entries[0].outcomeStatus,'target-close-missing');assert.equal(view([a],{asOf:'2024-06-28T23:59:59Z'}).histories[0].entries[0].outcomeStatus,'target-not-completed');});
test('same-time ambiguity and post-target publications not evaluated',()=>{const r=view([a,{...a,id:'x',value:111},b]);assert.equal(r.histories[0].firstSuppliedId,null);assert.equal(r.histories[0].entries[2].change,null);assert.equal(r.histories[0].entries[0].outcomeStatus,'ambiguous-publication');assert.equal(view([{...a,publishedAt:'2024-06-28T12:00:00Z'}]).histories[0].entries[0].outcomeStatus,'not-prior-day-publication');});
test('returns require exact supplied observed baseline, separate target and units',()=>{const r={...a,unit:'return_pct',value:7,baseDate:'2023-12-29',baseValue:100};const x=view([r],{unit:'return_pct',observations:[{date:'2023-12-29',close:100},{date:'2024-06-28',close:105}]});assert.ok(Math.abs(x.histories[0].entries[0].error-2)<1e-8);assert.equal(view([r],{unit:'return_pct'}).histories[0].entries[0].outcomeStatus,'baseline-unconfirmed');assert.equal(view([a,{...b,target:'2024-07-31'}]).histories.length,2);});
test('duplicate IDs, invalid cutoff, wrong dates and out-of-scope data',()=>{assert.throws(()=>view([a,a]));assert.throws(()=>view([a],{asOf:'2024-07-01'}));assert.equal(view([a],{ticker:'NDX'}).histories.length,0);assert.equal(view([a],{since:'2024-02-01T00:00:00Z'}).histories.length,0);});

test('same-day base close is not assumed available before publication',()=>{const r={...a,unit:'return_pct',value:7,baseDate:'2024-01-01',baseValue:100};const v=view([r],{unit:'return_pct',observations:[{date:'2024-01-01',close:100},{date:'2024-06-28',close:105}]});assert.equal(v.histories[0].entries[0].outcomeStatus,'baseline-unconfirmed');});

test('horizon buckets count one latest per target and do not rescue ambiguous or missing outcomes',()=>{
 const r={...a,target:'2024-06-28',publishedAt:'2024-06-01T12:00:00Z',value:110};
 const earlier={...r,id:'earlier',publishedAt:'2024-05-31T12:00:00Z',value:105};
 const long={...r,id:'long',publishedAt:'2024-04-01T12:00:00Z',value:100};
 const pending={...r,id:'pending',target:'2024-07-20',publishedAt:'2024-06-25T12:00:00Z'};
 const result=summarizeInstitutionHorizonErrors(view([r,earlier,long,pending]));
 const [short,medium]=result.groups[0].bands;
 assert.equal(short.candidates,2);assert.equal(short.n,1);assert.equal(short.rows.find(x=>x.target==='2024-06-28').recordId,'a');assert.equal(short.rows.find(x=>x.target==='2024-07-20').status,'target-not-completed');assert.ok(Math.abs(short.meanAbsoluteErrorPct-100*5/105)<1e-10);assert.equal(medium.n,1);
 assert.equal(result.actualEvaluatedPairs,0);assert.equal(result.modelEligible,false);assert.equal(result.rankingAllowed,false);
 const bad=summarizeInstitutionHorizonErrors(view([r,earlier,{...r,id:'conflict',value:120}])).groups[0].bands[0];
 assert.equal(bad.n,0);assert.equal(bad.rows[0].status,'ambiguous-publication');assert.equal(bad.meanAbsoluteErrorPct,null);
});
test('UTC horizon boundary, visible period, and department/scenario separation',()=>{
 const r={...a,publishedAt:'2024-05-30T01:00:00+09:00',target:'2024-06-28'};
 const groups=summarizeInstitutionHorizonErrors(view([r,{...r,id:'x',scenario:'risk'},{...r,id:'y',institution:'other'}])).groups;
 assert.equal(groups.length,3);assert.equal(groups[0].bands[0].rows[0].days,30);
 assert.equal(summarizeInstitutionHorizonErrors(view([r],{since:'2024-06-01T00:00:00Z'})).groups.length,0);
 assert.equal(summarizeInstitutionHorizonErrors(view([{...a,target:'2024',precision:'year'}])).groups.length,0);
});

test('paired revision errors compare only first supplied and latest strictly prior statement per exact target',()=>{
 const first={...a,value:120},middle={...b,id:'middle',value:105},last={...b,id:'last',publishedAt:'2024-06-20T12:00:00Z',value:110},late={...last,id:'late',publishedAt:'2024-06-28T01:00:00Z',value:105};
 const result=summarizeInstitutionRevisionErrors(view([first,middle,last,late]));
 const g=result.groups[0],row=g.rows[0];
 assert.equal(g.n,1);assert.equal(g.candidates,1);assert.equal(row.firstId,'a');assert.equal(row.revisionId,'last');assert.equal(row.postTargetCount,1);assert.equal(g.improved,1);assert.ok(Math.abs(g.meanImprovementPctPoints-100*10/105)<1e-10);
 assert.equal(result.actualEvaluatedPairs,0);assert.equal(result.advanceCrashPredictionVerified,false);assert.equal(result.modelEligible,false);
});
test('paired revision denominator excludes pending, no revision, missing outcome and ambiguous latest without fallback',()=>{
 const first={...a,value:120},last={...b,value:105};
 const g=summarizeInstitutionRevisionErrors(view([first,last,{...last,id:'conflict',value:101}])).groups[0];assert.equal(g.n,0);assert.equal(g.rows[0].status,'ambiguous-publication');assert.equal(g.firstMaePct,null);
 assert.equal(summarizeInstitutionRevisionErrors(view([first])).groups[0].rows[0].status,'no-prior-revision');
 assert.equal(summarizeInstitutionRevisionErrors(view([first,last],{observations:[]})).groups[0].rows[0].status,'target-close-missing');
 assert.equal(summarizeInstitutionRevisionErrors(view([first,last],{asOf:'2024-06-28T23:00:00Z'})).groups[0].rows[0].status,'target-not-completed');
 assert.equal(summarizeInstitutionRevisionErrors(view([first,last,{...last,id:'late',publishedAt:'2024-06-30T12:00:00Z'}],{since:'2024-06-01T00:00:00Z'})).groups[0].rows[0].status,'revision-outside-range');
});
test('paired comparison preserves earlier first outside display period, isolates departments/scenarios, and separates unchanged and worsened',()=>{
 const rows=[{...a,value:105},{...b,value:115},{...a,id:'r1',scenario:'risk',value:100},{...b,id:'r2',scenario:'risk',value:110},{...a,id:'d1',institution:'other',value:120},{...b,id:'d2',institution:'other',value:105}];
 const g=summarizeInstitutionRevisionErrors(view(rows,{since:'2024-02-01T00:00:00Z'})).groups;
 assert.equal(g.length,3);assert.equal(g.find(x=>x.institution==='fixture'&&x.scenario==='base').worsened,1);assert.equal(g.find(x=>x.scenario==='risk').unchanged,1);assert.equal(g.find(x=>x.institution==='other').improved,1);
});

test('paired directions use the same pre-first reference and never same-day or revision-date close',()=>{
 const rows=[{...a,value:90},{...b,value:110}];
 const observations=[{date:'2023-12-29',close:100},{date:'2024-01-01',close:80},{date:'2024-02-29',close:120},{date:'2024-06-28',close:105}];
 const result=summarizeInstitutionRevisionDirections(view(rows,{observations}),observations),g=result.groups[0],p=g.rows[0];
 assert.equal(g.n,1);assert.equal(g.errorPairedCount,1);assert.equal(p.baseDate,'2023-12-29');assert.equal(p.baseClose,100);assert.equal(p.actualDirection,'up');assert.equal(p.firstDirection,'down');assert.equal(p.revisionDirection,'up');assert.equal(g.firstHitRate,0);assert.equal(g.revisionHitRate,1);assert.deepEqual(g.byActualDirection[0],{direction:'up',n:1,firstHits:0,revisionHits:1});assert.equal(result.actualEvaluatedPairs,0);assert.equal(result.calendarVerified,false);assert.equal(result.modelEligible,false);
});
test('direction missing, explicit gap and stale baseline do not affect paired error count',()=>{
 for(const [base,status] of [[[],'direction-base-missing'],[[{date:'2023-12-28',close:100},{date:'2023-12-29',close:null}],'direction-base-gap'],[[{date:'2023-12-20',close:100}],'direction-base-stale']]){
  const observations=[...base,{date:'2024-06-28',close:105}],g=summarizeInstitutionRevisionDirections(view([a,b],{observations}),observations).groups[0];
  assert.equal(g.errorPairedCount,1);assert.equal(g.n,0);assert.equal(g.firstHitRate,null);assert.equal(g.rows[0].status,status);
 }
});
test('flat and down remain distinct; no pair and UTC offset baseline boundary preserved',()=>{
 const observations=[{date:'2023-12-24',close:105},{date:'2024-06-28',close:105}],rows=[{...a,value:105},{...b,value:100}];
 const flat=summarizeInstitutionRevisionDirections(view(rows,{observations}),observations).groups[0];assert.equal(flat.n,0);assert.equal(flat.rows[0].status,'direction-base-stale');
 const o=[{date:'2023-12-25',close:105},{date:'2024-06-28',close:105}],g=summarizeInstitutionRevisionDirections(view(rows,{observations:o}),o).groups[0];
 assert.equal(g.n,1);assert.equal(g.rows[0].actualDirection,'flat');assert.equal(g.firstHits,1);assert.equal(g.revisionHits,0);
 const down=[{date:'2023-12-29',close:120},{date:'2024-06-28',close:105}],d=summarizeInstitutionRevisionDirections(view(rows,{observations:down}),down).groups[0];assert.equal(d.rows[0].actualDirection,'down');assert.equal(d.revisionHits,1);
 const offset=[{...a,publishedAt:'2024-01-01T01:00:00+09:00'},b],od=[{date:'2023-12-30',close:99},{date:'2023-12-31',close:98},{date:'2024-06-28',close:105}];assert.equal(summarizeInstitutionRevisionDirections(view(offset,{observations:od}),od).groups[0].rows[0].baseDate,'2023-12-30');
 assert.equal(summarizeInstitutionRevisionDirections(view([a],{observations:o}),o).groups[0].rows[0].status,'no-prior-revision');
});

test('drop timing separates prior decline, overlap, and strictly preceding revision without calling them warnings',()=>{
 const rows=[{...a,value:120},{...b,id:'before',publishedAt:'2024-06-10T12:00:00Z',value:119},{...b,id:'overlap',publishedAt:'2024-06-12T12:00:00Z',value:118},{...b,id:'after',publishedAt:'2024-06-14T12:00:00Z',value:117},{...b,id:'late',publishedAt:'2024-06-28T12:00:00Z',value:116}];
 const observations=[{date:'2024-06-12',close:100},{date:'2024-06-13',close:94},{date:'2024-06-14',close:94},{date:'2024-06-17',close:88},{date:'2024-06-28',close:90}];
 const x=reviewInstitutionDropTiming(view(rows,{observations}),observations,{asOf:opts.asOf,threshold:5}),g=x.groups[0];
 assert.equal(g.candidates,3);assert.equal(g.before,1);assert.equal(g.uncertain,1);assert.equal(g.after,1);
 assert.equal(g.rows[0].leadCalendarDays,3);assert.equal(g.rows[1].overlap.date,'2024-06-13');assert.equal(g.rows[2].lagCalendarDays,1);assert.equal(g.rows[2].next,null);assert.equal(g.rows[2].overlap.date,'2024-06-17');assert.equal(g.uniqueLinkedDropDates.length,2);
 const separated=[...observations.slice(0,3),{date:'2024-06-17',close:94},{date:'2024-06-18',close:88},observations.at(-1)];
 const after=reviewInstitutionDropTiming(view(rows,{observations:separated}),separated,{asOf:opts.asOf,threshold:5}).groups[0].rows[2];assert.equal(after.status,'after-observed-drop');assert.equal(after.next.date,'2024-06-18');assert.equal(after.overlap,null);
 assert.equal(x.actualEvaluatedWarnings,0);assert.equal(x.warningHitRate,null);assert.equal(x.falseAlarmRate,null);assert.equal(x.modelEligible,false);
});
test('thresholds separate, gaps never bridged, target and as-of boundaries enforced',()=>{
 const rows=[{...a,value:120},{...b,publishedAt:'2024-06-10T12:00:00Z',value:110}];
 const obs=[{date:'2024-06-11',close:100},{date:'2024-06-12',close:96},{date:'2024-06-13',close:null},{date:'2024-06-14',close:70},{date:'2024-06-24',close:50},{date:'2024-06-28',close:50},{date:'2024-07-01',close:40}];
 const h=view(rows,{observations:obs});const calc=(threshold,asOf=opts.asOf)=>reviewInstitutionDropTiming(h,obs,{threshold,asOf});
 assert.equal(calc(3).groups[0].before,1);assert.equal(calc(5).groups[0].unlinked,1);assert.equal(calc(5).observedDropCount,0);assert.equal(calc(3,'2024-06-12T23:59:00Z').observedDropCount,0);
 const later=[{date:'2024-06-28',close:100},{date:'2024-07-01',close:90}];assert.equal(reviewInstitutionDropTiming(view(rows,{observations:later,asOf:'2024-07-02T00:00:00Z'}),later,{asOf:'2024-07-02T00:00:00Z'}).groups[0].unlinked,1);
 assert.throws(()=>calc(4));
});
test('ambiguous revisions are unresolved, no fallback, no missing-observation false alarm',()=>{
 const rows=[{...a,value:120},{...b,value:110},{...b,id:'conflict',value:115},{...b,id:'next',publishedAt:'2024-06-10T12:00:00Z',value:100}];
 const g=reviewInstitutionDropTiming(view(rows),[],{asOf:opts.asOf}).groups[0];assert.equal(g.candidates,0);assert.equal(g.unresolvedChanges,3);
 const down=[{...a,value:120},{...b,value:110}];const x=reviewInstitutionDropTiming(view(down),[],{asOf:opts.asOf});assert.equal(x.groups[0].unlinked,1);assert.equal(x.coverageVerified,false);assert.equal(x.falseAlarmRate,null);
});

test('performance summary reuses exact detail denominators and never sums overlapping bands or ranks groups',()=>{
 const rows=[{...a,value:120},{...b,id:'revision',publishedAt:'2024-06-20T12:00:00Z',value:110},{...a,id:'pending',target:'2024-07-30',value:115},{...a,id:'other',institution:'another department',value:100}];
 const observations=[{date:'2023-12-29',close:115},{date:'2024-06-21',close:110},{date:'2024-06-24',close:100},{date:'2024-06-28',close:105}];
 const x=buildInstitutionPerformanceSummary(view(rows,{observations}),observations,{asOf:opts.asOf}),g=x.groups.find(g=>g.institution==='fixture');
 assert.equal(x.groups.length,2);assert.equal(g.exactTargetCount,2);assert.equal(g.revision.n,1);assert.equal(g.revision.candidates,2);assert.equal(g.direction.n,1);assert.equal(g.direction.firstHitRate,0);assert.equal(g.direction.revisionHitRate,1);assert.equal(g.revision.sampleStatus,'limited-pairs');
 assert.equal(g.horizonBands.filter(b=>b.n===1).length,2);assert.equal(g.dropTiming.length,2);assert.equal(g.dropTiming[1].before,1);assert.equal(g.dropTiming[1].uniqueLinkedDropCount,1);
 assert.equal(x.referenceSampleCount,50);assert.equal(x.referenceIsStatisticalSufficiency,false);assert.equal(x.independentSamplesVerified,false);assert.equal(x.actualEvaluatedPairs,0);assert.equal(x.actualEvaluatedWarnings,0);assert.equal(x.rankingAllowed,false);assert.equal(x.modelEligible,false);
 const empty=buildInstitutionPerformanceSummary(view(rows,{observations:[]}),[],{asOf:opts.asOf}).groups.find(g=>g.institution==='fixture');assert.equal(empty.revision.n,0);assert.equal(empty.revision.firstMaePct,null);assert.equal(empty.revision.sampleStatus,'no-pairs');assert.equal(empty.direction.firstHitRate,null);assert.equal(empty.dropTiming[1].unlinked,1);
});
test('performance reference count never implies verification even at 50 exact targets',()=>{
 const rows=[],observations=[{date:'2023-12-29',close:100}];
 for(let i=0;i<50;i++){const date=new Date(Date.UTC(2024,1,1+i)).toISOString().slice(0,10);rows.push({...a,id:'f'+i,target:date,value:110},{...a,id:'r'+i,target:date,publishedAt:'2024-01-02T12:00:00Z',value:106});observations.push({date,close:105});}
 const x=buildInstitutionPerformanceSummary(view(rows,{observations}),observations,{asOf:opts.asOf}),g=x.groups[0];
 assert.equal(g.exactTargetCount,50);assert.equal(g.revision.n,50);assert.equal(g.direction.n,50);assert.equal(g.revision.sampleStatus,'count-reference-met-unverified');assert.equal(g.independentlyVerifiedPairs,0);assert.equal(g.rankingAllowed,false);assert.equal(x.independentSamplesVerified,false);
});

const ext=(records)=>({format:'INVESTLAB_EXTERNAL_ANALYST_LOCAL_V1',selection:{institutionGroupId:'g',institution:'fixture',analystId:'individual',analyst:'External fixture',scenario:'base'},records:records.map(({groupId,institution,...x})=>({...x,analystId:'individual',analyst:'External fixture',platform:'youtube'}))});
test('external comparison fixes earliest common UTC day and exact target, separates source types',()=>{
 const rows=[{...a,value:120},{...b,value:105}],external=ext([{...a,id:'e',value:110},{...b,id:'e2',value:105}]),observations=[{date:'2023-12-29',close:115},{date:'2024-06-28',close:105}];
 const x=compareExternalAnalystForecasts(rows,external,observations,{consent:true,asOf:opts.asOf,ticker:'SPX'}),p=x.rows[0];
 assert.equal(x.n,1);assert.equal(x.directionN,1);assert.equal(p.institutionId,'a');assert.equal(p.analystId,'e');assert.equal(p.publicationDay,'2024-01-01');assert.equal(p.platform,'youtube');assert.equal(x.institutionDirectionRate,0);assert.equal(x.analystDirectionRate,1);assert.ok(Math.abs(x.analystMaePct-100*5/105)<1e-10);assert.equal(x.actualEvaluatedPairs,0);assert.equal(x.rankingAllowed,false);assert.equal(x.publicationTimeEquivalenceVerified,false);
 assert.throws(()=>readExternalAnalystPacket(external));assert.throws(()=>readExternalAnalystPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:rows},{consent:true}));
});
test('external ambiguity no fallback; unmatched day, precision, missing close and missing baseline separate',()=>{
 const rows=[a,b],external=ext([{...a,id:'e'},{...a,id:'duplicate'}, {...b,id:'later'}]),calc=(p,o=opts.observations)=>compareExternalAnalystForecasts(rows,p,o,{consent:true,asOf:opts.asOf,ticker:'SPX'});
 assert.equal(calc(external).rows[0].status,'ambiguous-publication');assert.equal(calc(ext([{...a,id:'e',publishedAt:'2024-01-02T12:00:00Z'}])).rows[0].status,'no-common-publication-day');
 assert.equal(calc(ext([{...a,id:'e',target:'2024',precision:'year'}])).excluded.analyst,1);
 const valid=ext([{...a,id:'e'}]);assert.equal(calc(valid,[]).rows[0].status,'target-close-missing');assert.equal(calc(valid).n,1);assert.equal(calc(valid).directionN,0);assert.equal(calc(valid).analystDirectionRate,null);
});

test('manual external statements append without overwriting and keep original chronological roles',()=>{
 const selection=ext([]).selection,statement={platform:'youtube',ticker:'SPX',publishedAt:a.publishedAt,target:a.target,value:120,sourceUrl:a.sourceUrl,sourceTitle:a.sourceTitle};
 const first=appendExternalAnalystStatement(null,selection,statement,{consent:true}),snapshot=JSON.stringify(first);
 const second=appendExternalAnalystStatement(first,selection,{...statement,publishedAt:b.publishedAt,value:110},{consent:true});
 assert.equal(JSON.stringify(first),snapshot);assert.equal(second.records.length,2);assert.equal(second.records[0].value,120);assert.equal(second.records[1].value,110);assert.notEqual(second.records[0].id,second.records[1].id);
 const list=listExternalAnalystStatements(second,{consent:true});assert.deepEqual(list.map(x=>x.role),['revision','first-supplied']);assert.equal(list[0].value,110);
 assert.throws(()=>appendExternalAnalystStatement(second,selection,{...statement,publishedAt:'2024-01-01T21:00:00+09:00'},{consent:true}));assert.throws(()=>appendExternalAnalystStatement(second,{...selection,analyst:'different'}, {...statement,publishedAt:'2024-04-01T00:00:00Z'},{consent:true}));assert.throws(()=>appendExternalAnalystStatement(null,selection,statement));
 assert.throws(()=>appendExternalAnalystStatement(second,selection,{...statement,sourceUrl:'http://example.org'},{consent:true}));assert.equal(readExternalAnalystPacket(JSON.parse(JSON.stringify(second)),{consent:true}).records.length,2);
});

test('evidence readiness distinguishes local completeness and independent verification, separate source identity',()=>{
 const observations=[{date:'2024-06-28',close:105}],external=ext([{...a,id:'a',value:110}]),rows=[a,b,{...a,id:'year',target:'2024',precision:'year'},{...a,id:'future',target:'2024-07-28'}];
 const x=reviewForecastEvidenceReadiness(rows,external,observations,{consent:true,asOf:opts.asOf,ticker:'SPX'});
 assert.equal(x.groups[0].records,4);assert.equal(x.groups[0].localOutcomeRecords,2);assert.equal(x.groups[1].records,1);assert.equal(x.groups[1].localOutcomeRecords,1);
 assert.equal(x.rows.filter(r=>r.id==='a').length,2);assert.equal(x.rows.find(r=>r.id==='year').outcomeStatus,'target-precision-unresolved');
 assert.ok(x.rows.every(r=>r.sourceStatus==='reference-supplied'&&r.publicationStatus==='timestamp-supplied'&&!r.originalVerified&&!r.publicationVerified&&!r.outcomeVerified&&!r.modelEligible));
 assert.equal(x.verifiedModelInputs,0);assert.equal(x.modelEligible,false);
 const empty=reviewForecastEvidenceReadiness(rows,null,[],{consent:true,asOf:opts.asOf,ticker:'SPX'});assert.equal(empty.groups[1].records,0);assert.equal(empty.groups[0].localOutcomeRecords,0);
 assert.throws(()=>reviewForecastEvidenceReadiness(rows,external,observations,{asOf:opts.asOf,ticker:'SPX'}));
});
test('evidence readiness rejects forged verification fields, preserves ambiguity and cutoff scope',()=>{
 const rows=[a,{...a,id:'duplicate'},b,{...a,id:'future-publication',publishedAt:'2024-08-01T00:00:00Z'}];
 const options={consent:true,asOf:opts.asOf,ticker:'SPX'};
 const x=reviewForecastEvidenceReadiness(rows,null,opts.observations,options);assert.equal(x.groups[0].ambiguousRecords,2);assert.equal(x.groups[0].localOutcomeRecords,1);assert.equal(x.groups[0].records,3);
 assert.ok(x.rows.find(r=>r.id==='a').blockers.includes('ambiguous-publication'));
 assert.throws(()=>reviewForecastEvidenceReadiness([{...a,modelEligible:true}],null,opts.observations,options));
 const forged=ext([a]);forged.records[0].originalVerified=true;assert.throws(()=>reviewForecastEvidenceReadiness(rows,forged,opts.observations,options));
 assert.equal(reviewForecastEvidenceReadiness(rows,null,opts.observations,{...options,since:'2024-02-01T00:00:00Z'}).groups[0].records,1);
});

test('first and all revision directions link independently to prior, overlapping and next moves',()=>{
 const rows=[{...a,publishedAt:'2024-06-10T12:00:00Z'},{...b,publishedAt:'2024-06-13T12:00:00Z',value:110},{...b,id:'c',publishedAt:'2024-06-14T12:00:00Z',value:110},{...b,id:'d',publishedAt:'2024-06-18T12:00:00Z',value:99},{...b,id:'post',publishedAt:'2024-06-28T12:00:00Z'}];
 const observations=[{date:'2024-06-07',close:100},{date:'2024-06-10',close:106},{date:'2024-06-12',close:100},{date:'2024-06-13',close:105},{date:'2024-06-14',close:99},{date:'2024-06-17',close:99},{date:'2024-06-18',close:105}];
 const r=reviewInstitutionEventTiming(view(rows,{observations}),observations,{asOf:opts.asOf}),g=r.groups[0];
 assert.equal(g.firstCount,1);assert.equal(g.revisionCount,3);assert.equal(g.excluded[0].reason,'not-prior-day-publication');
 assert.deepEqual(g.rows.map(x=>x.revisionDirection),[null,'up','unchanged','down']);
 assert.equal(g.rows[0].links[0].overlap.date,'2024-06-10');assert.equal(g.rows[0].links[0].next.date,'2024-06-13');
 assert.equal(g.rows[1].links[1].prior.date,'2024-06-12');assert.equal(g.rows[1].links[1].overlap.date,'2024-06-14');
 assert.equal(g.uniqueLinkedEventCount,5);assert.equal(r.actualEvaluatedWarnings,0);assert.equal(r.modelEligible,false);
});
test('event timing excludes ambiguous revisions, gaps, target-after events and cutoff-day close',()=>{
 const rows=[{...a,publishedAt:'2024-06-10T12:00:00Z'},{...b,publishedAt:'2024-06-11T12:00:00Z'},{...b,id:'dup',publishedAt:'2024-06-11T12:00:00Z'},{...b,id:'c',publishedAt:'2024-06-12T12:00:00Z'}];
 const observations=[{date:'2024-06-10',close:100},{date:'2024-06-20',close:90},{date:'2024-06-21',close:null},{date:'2024-06-24',close:100},{date:'2024-06-25',close:90},{date:'2024-06-28',close:90},{date:'2024-07-01',close:100}];
 const r=reviewInstitutionEventTiming(view(rows,{observations}),observations,{asOf:opts.asOf}),g=r.groups[0];
 assert.equal(g.firstCount,1);assert.equal(g.revisionCount,0);assert.equal(g.excluded.length,3);assert.equal(r.observedEventCount,1);assert.equal(g.rows[0].links[1].next.date,'2024-06-25');
 const x=reviewInstitutionEventTiming(view([rows[0]],{observations,asOf:'2024-07-02T00:00:00Z'}),observations,{asOf:'2024-07-02T00:00:00Z'});assert.equal(x.observedEventCount,2);assert.equal(x.groups[0].rows[0].links[0].next,null);
});

test('event paths exclude publication day and event interval, pair equal windows, and measure peak recovery',()=>{
 const rows=[{...a,publishedAt:'2024-06-10T12:00:00Z'},{...b,publishedAt:'2024-06-14T12:00:00Z'}];
 const observations=[{date:'2024-06-10',close:100},{date:'2024-06-11',close:110},{date:'2024-06-12',close:99},{date:'2024-06-13',close:110},{date:'2024-06-14',close:80},{date:'2024-06-17',close:100},{date:'2024-06-18',close:90},{date:'2024-06-19',close:95},{date:'2024-06-20',close:100},{date:'2024-06-21',close:110},{date:'2024-06-24',close:112}];
 const r=reviewInstitutionEventPaths(view(rows,{observations}),observations,{asOf:opts.asOf}),g=r.groups[0],w=g.statements[1].windows[1];
 assert.equal(w.status,'paired-local');assert.equal(w.before.to,'2024-06-13');assert.equal(w.after.from,'2024-06-17');assert.ok(Math.abs(w.before.maxDrawdownPct+10)<1e-9);assert.equal(w.before.recoveryDate,'2024-06-13');assert.equal(w.after.recoveryDate,'2024-06-20');
 assert.equal(g.statements[1].windows[4].status,'both-unavailable');
 const e=g.events.find(x=>x.baseDate==='2024-06-13'&&x.date==='2024-06-14');assert.ok(e);assert.equal(e.windows[0].before.to,e.baseDate);assert.equal(e.windows[0].after.from,e.date);assert.equal(r.actualEvaluatedPairs,0);assert.equal(r.modelEligible,false);
});
test('event paths do not bridge explicit gaps or use observations beyond target or cutoff',()=>{
 const rows=[{...a,publishedAt:'2024-06-12T12:00:00Z',target:'2024-06-17'}];
 const observations=[{date:'2024-06-10',close:100},{date:'2024-06-11',close:101},{date:'2024-06-12',close:null},{date:'2024-06-13',close:100},{date:'2024-06-14',close:90},{date:'2024-06-17',close:95},{date:'2024-06-18',close:100}];
 let g=reviewInstitutionEventPaths(view(rows,{observations}),observations,{asOf:opts.asOf}).groups[0];assert.equal(g.statements[0].windows[0].status,'anchor-gap');
 const continuous=observations.map(x=>x.close===null?{...x,close:100}:x);
 g=reviewInstitutionEventPaths(view(rows,{observations:continuous}),continuous,{asOf:'2024-06-17T23:00:00Z'}).groups[0];assert.equal(g.statements[0].windows[0].status,'paired-local');assert.equal(g.statements[0].windows[1].status,'both-unavailable');assert.equal(g.statements[0].windows[1].after,null);
});

test('event-conditioned exact-target performance uses identical error and direction pairs',()=>{
 const rows=[{...a,publishedAt:'2024-06-10T12:00:00Z',value:120},{...b,publishedAt:'2024-06-14T12:00:00Z',value:101},{...b,id:'post',publishedAt:'2024-06-28T12:00:00Z',value:100}];
 const observations=[{date:'2024-06-07',close:110},{date:'2024-06-10',close:110},{date:'2024-06-13',close:110},{date:'2024-06-17',close:110},{date:'2024-06-18',close:100},{date:'2024-06-24',close:100},{date:'2024-06-28',close:100}];
 const r=reviewInstitutionEventPerformance(view(rows,{observations}),observations,{asOf:opts.asOf}),g=r.results.find(x=>x.threshold===5&&x.eventDirection==='down').groups[0],s=g.segments.find(x=>x.category==='revision-before-event');
 assert.equal(g.candidates,1);assert.equal(g.errorPairs,1);assert.equal(g.directionPairs,1);assert.equal(s.errorPairs,1);assert.equal(s.firstMaePct,20);assert.equal(s.revisionMaePct,1);assert.equal(s.meanImprovementPctPoints,19);assert.equal(s.firstHitRate,0);assert.equal(s.revisionHitRate,1);assert.equal(g.rows[0].revisionId,'b');assert.equal(s.uniqueLinkedEvents,1);
 assert.equal(g.segments.reduce((n,x)=>n+x.candidates,0),g.candidates);assert.equal(r.actualEvaluatedPairs,0);assert.equal(r.modelEligible,false);assert.equal(r.retrospectiveOnly,true);
});
test('event performance preserves overlap, insufficient outcomes and distinct direction denominators',()=>{
 const rows=[{...a,publishedAt:'2024-06-10T12:00:00Z',value:120},{...b,publishedAt:'2024-06-14T12:00:00Z',value:100}];
 const observations=[{date:'2024-06-13',close:110},{date:'2024-06-14',close:100},{date:'2024-06-17',close:100},{date:'2024-06-24',close:100},{date:'2024-06-28',close:100}];
 const h=view(rows,{observations}),run=(obs=observations,asOf=opts.asOf)=>reviewInstitutionEventPerformance(h,obs,{asOf}).results.find(x=>x.threshold===5&&x.eventDirection==='down').groups[0];
 const g=run();assert.equal(g.rows[0].category,'overlapping-event');assert.equal(g.errorPairs,1);assert.equal(g.directionPairs,0);assert.equal(g.rows[0].firstHit,null);
 assert.equal(run(observations,'2024-06-28T23:59:00Z').rows[0].category,'outcome-unavailable');assert.equal(run(observations.slice(0,-1)).errorPairs,0);
 const noEvent=observations.map(x=>({...x,close:100}));assert.equal(run(noEvent).rows[0].category,'no-linked-event');
});

test('event audit detects reused events and overlapping target intervals across groups',()=>{
 const first={...a,publishedAt:'2024-06-10T12:00:00Z',value:120},rev={...b,publishedAt:'2024-06-14T12:00:00Z',value:101};
 const rows=[first,rev,{...first,id:'a2',groupId:'g2',target:'2024-06-27'},{...rev,id:'b2',groupId:'g2',target:'2024-06-27'},{...first,id:'no',groupId:'g3'}];
 const observations=[{date:'2024-06-07',close:110},{date:'2024-06-10',close:110},{date:'2024-06-13',close:110},{date:'2024-06-17',close:110},{date:'2024-06-18',close:100},{date:'2024-06-24',close:100},{date:'2024-06-27',close:100},{date:'2024-06-28',close:100}];
 const r=auditInstitutionEventPerformance(view(rows,{observations}),observations,{asOf:opts.asOf}),p=r.panels.find(x=>x.threshold===5&&x.eventDirection==='down');
 assert.equal(p.candidateCount,3);assert.equal(p.pairedCount,2);assert.equal(p.overlapPairCount,2);assert.equal(p.sharedEventPairCount,2);assert.equal(p.uniqueEventCount,1);assert.equal(p.repeatedEventCount,1);assert.equal(p.excludedReasons['no-prior-revision'],1);assert.equal(p.chronologyFailureCount,0);assert.equal(p.coverageCounts['target-or-cutoff-truncated'],2);assert.equal(r.modelEligible,false);assert.equal(r.independenceVerified,false);
});
test('event audit distinguishes supplied range from missing coverage, never verifies source availability',()=>{
 const rows=[{...a,publishedAt:'2024-02-01T12:00:00Z'},{...b,publishedAt:'2024-03-01T12:00:00Z'}];
 const observations=Array.from({length:160},(_,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close:100}));observations.push({date:'2024-06-28',close:100});
 const run=obs=>auditInstitutionEventPerformance(view(rows,{observations:obs}),obs,{asOf:opts.asOf}).panels[0];
 let p=run(observations);assert.equal(p.coverageCounts['continuous-supplied-range'],1);assert.equal(p.pairs[0].publicationAvailabilityVerified,false);assert.equal(p.sharedEventPairCount,0);
 const gap=observations.map(x=>x.date==='2024-03-15'?{...x,close:null}:x);p=run(gap);assert.equal(p.coverageCounts['input-range-or-gap'],1);assert.equal(p.chronologyFailureCount,0);
});

test('integrated event research equals individual local reviews and does not sum panels',()=>{
 const rows=[{...a,publishedAt:'2024-06-10T12:00:00Z',value:120},{...b,publishedAt:'2024-06-14T12:00:00Z',value:101}];
 const observations=[{date:'2024-06-07',close:110},{date:'2024-06-10',close:110},{date:'2024-06-13',close:110},{date:'2024-06-17',close:110},{date:'2024-06-18',close:100},{date:'2024-06-24',close:100},{date:'2024-06-28',close:100}];
 const h=view(rows,{observations}),o={asOf:opts.asOf},r=buildInstitutionEventResearch(h,observations,o);
 assert.deepEqual(r.timing,[3,5].map(threshold=>reviewInstitutionEventTiming(h,observations,{...o,threshold})));
 assert.deepEqual(r.paths,reviewInstitutionEventPaths(h,observations,o));assert.deepEqual(r.performance,reviewInstitutionEventPerformance(h,observations,o));assert.deepEqual(r.audit,auditInstitutionEventPerformance(h,observations,o));
 assert.equal(r.overview.exactTargetCandidates,1);assert.equal(r.overview.errorPairs,1);assert.equal(r.overview.directionPairs,1);assert.equal(r.overview.observedCloseCount,7);assert.equal(r.overview.actualEvaluatedPairs,0);assert.equal(r.modelEligible,false);
 const empty=buildInstitutionEventResearch(view(rows,{observations:[]}),[],o);assert.equal(empty.overview.observedCloseCount,0);assert.equal(empty.overview.errorPairs,0);assert.equal(empty.overview.directionPairs,0);
});

test('754 native revision labels withheld after declared target end or same-day original return baseline',()=>{
 const r=view([a,{...b,id:'late',publishedAt:'2024-06-29T12:00:00Z'}]).histories[0];assert.equal(r.entries.at(-1).change,null);
 const first={...a,unit:'return_pct',value:7,baseDate:'2024-01-01',baseValue:100},next={...first,id:'next',value:10,publishedAt:'2024-02-01T12:00:00Z'};
 const v=view([first,next],{unit:'return_pct'}).histories[0];assert.equal(v.entries.at(-1).change,null);
});

test('895 same target across horizon bands uses common completed observations only',()=>{
 const short={...a,id:'short',publishedAt:'2024-06-01T12:00:00Z',value:110},medium={...a,id:'medium',publishedAt:'2024-04-01T12:00:00Z',value:100};
 const other={...short,id:'other',target:'2024-06-27',value:200};
 const pending={...short,id:'pending',target:'2024-07-10',publishedAt:'2024-06-20T12:00:00Z'};
 const g=summarizeInstitutionHorizonErrors(view([short,medium,other,pending],{observations:[{date:'2024-06-27',close:100},{date:'2024-06-28',close:105}]})).groups[0];
 const w=g.commonBandPairs.find(x=>x.leftBand==='1-30'&&x.rightBand==='31-90');
 assert.deepEqual([w.candidates,w.n],[3,1]);assert.ok(Math.abs(w.leftMaePct-500/105)<1e-10);assert.ok(Math.abs(w.rightMaePct-500/105)<1e-10);
 assert.equal(w.rows.find(x=>x.target==='2024-06-27').rightStatus,'missing-band');assert.equal(w.rows.find(x=>x.target==='2024-07-10').leftErrorPct,null);
 const conflict=summarizeInstitutionHorizonErrors(view([short,medium,{...short,id:'ambiguous',value:109}])).groups[0].commonBandPairs[0];assert.equal(conflict.n,0);assert.equal(conflict.leftMaePct,null);assert.equal(conflict.rows[0].leftStatus,'ambiguous-publication');
});
test('drop window separates both sides, overlapping returns and known follow-up',()=>{
 const rows=[{...a,value:120},{...b,value:110,publishedAt:'2024-06-10T08:00:00Z'}];
 const obs=['06','07','10','11','12','13'].map((day,i)=>({date:'2024-06-'+day,close:[100,90,90,90,80,70][i]}));
 const asOf='2024-06-13T20:00:00Z';
 const x=reviewInstitutionDropTiming(view(rows,{observations:obs,asOf}),obs,{asOf}).groups[0].rows[0];
 assert.equal(x.bothSides,true);assert.equal(x.status,'after-observed-drop');
 assert.deepEqual(x.window,{end:'2024-06-12',elapsed:2,priorIntervals:1,nextIntervals:1,pending:true,targetLimited:true});
});
test('drop interval crossing start boundary, gap and post-target day are not comparable',()=>{
 const rows=[{...a,value:120},{...b,value:110,publishedAt:'2024-06-27T08:00:00Z'}];
 const obs=['2024-05-27','2024-05-28','2024-06-27','2024-06-28','2024-06-29'].map((date,i)=>({date,close:100-i*10}));
 const x=reviewInstitutionDropTiming(view(rows,{observations:obs}),obs,{asOf:opts.asOf}).groups[0].rows[0];
 assert.equal(x.prior,null);assert.equal(x.window.nextIntervals,0);assert.equal(x.window.priorIntervals,0);
 assert.equal(x.window.end,'2024-06-28');assert.equal(x.window.pending,false);
});

test('revision trail compares each version against the same observed close without inflating the sample',()=>{
 const mid={...a,id:'mid',publishedAt:'2024-02-01T12:00:00Z',value:105};
 const late={...a,id:'late',publishedAt:'2024-06-28T01:00:00Z',value:105};
 const trail=(options={})=>summarizeInstitutionRevisionErrors(view([late,b,a,mid],options),{includeTrail:true}).groups[0];
 const g=trail(),r=g.rows[0];
 assert.equal(g.n,1);assert.equal(r.postTargetCount,1);
 assert.deepEqual(r.steps.map(s=>s.id),['a','mid','b']);
 assert.equal(r.steps[1].absoluteErrorPct,0);
 assert.equal(r.steps[2].fromFirstPP,0);assert.ok(r.steps[2].fromPriorPP<0);
 assert.equal(r.steps[2].hoursSincePrior,29*24);
 const filtered=trail({since:'2024-02-02T00:00:00Z'}).rows[0];
 assert.deepEqual(filtered.steps.map(s=>s.id),['b']);
 assert.equal(filtered.steps[0].priorVisible,false);
 assert.equal(filtered.steps[0].fromPriorPP,r.steps[2].fromPriorPP);
 assert.equal(trail({observations:[]}).rows[0].steps,undefined);
});
test('ambiguous intermediate releases interrupt adjacent changes, not the endpoint comparison',()=>{
 const mid={...a,id:'mid',publishedAt:'2024-02-01T12:00:00Z',value:105};
 const r=summarizeInstitutionRevisionErrors(view([a,mid,{...mid,id:'other',value:90},b]),{includeTrail:true}).groups[0].rows[0];
 assert.equal(r.steps[1].absoluteErrorPct,null);assert.equal(r.steps[2].absoluteErrorPct,null);
 assert.equal(r.steps[3].fromPriorPP,null);assert.equal(r.steps[3].hoursSincePrior,null);
 assert.equal(r.steps[3].fromFirstPP,0);
});

test('coverage counts visible publications before pagination without backfilling dates',()=>{
 const records=[a,b,{...b,id:'m',precision:'month',target:'2024-06'},{...b,id:'y',precision:'year',target:'2024'},
  {...b,id:'missing',target:'2024-06-27'},{...b,id:'future',publishedAt:'2024-08-01T00:00:00Z'}];
 const result=summarizeInstitutionCoverage(view(records,{since:b.publishedAt}).histories);
 assert.deepEqual(result,{total:4,precision:{day:2,month:1,year:1},comparable:1,pending:{'target-precision-unresolved':2,'target-close-missing':1}});
 const many=Array.from({length:25},(_,i)=>({...a,id:'x'+i,groupId:'g'+i}));
 assert.equal(summarizeInstitutionCoverage(view(many).histories).comparable,25);
 assert.equal(summarizeInstitutionCoverage([]).total,0);
});
test('coverage separates simultaneous, late and unfinished statements from zero error',()=>{
 const r=view([a,{...a,id:'x'}, {...b,value:105},{...a,id:'late',publishedAt:'2024-06-28T12:00:00Z'},{...b,id:'later',target:'2024-07-01'}]);
 assert.deepEqual(summarizeInstitutionCoverage(r.histories),{total:5,precision:{day:5,month:0,year:0},comparable:1,pending:{'ambiguous-publication':2,'not-prior-day-publication':1,'target-not-completed':1}});
});

test('publication windows require both prior closes to be inside thirty days for either direction and threshold',()=>{
 const records=[a,{...b,value:90,publishedAt:'2024-06-01T12:00:00Z'}];
 for(const threshold of [3,5])for(const side of [1,-1]){
  const observations=[{date:'2024-05-01',close:100},{date:'2024-05-02',close:100+side*threshold}];
  const read=()=>reviewInstitutionEventTiming(view(records,{observations}),observations,{asOf:opts.asOf,threshold}).groups[0].rows[1];
  assert.equal(read().window.priorIntervals,0);
  assert.ok(read().links.every(link=>link.prior===null));
  observations[0].date='2024-05-02';observations[1].date='2024-05-03';
  const row=read();
  assert.equal(row.links.find(link=>link.direction===(side===1?'up':'down')).prior.baseDate,'2024-05-02');
  assert.equal(row.window.priorIntervals,1);
  assert.equal(row.window.targetLimited,true);
  assert.equal(row.window.end,'2024-06-28');
 }
});
test('event observation counts omit overlapping, gapped and cutoff-day returns',()=>{
 const observations=['2024-05-29','2024-05-30','2024-06-01','2024-06-02','2024-06-03','2024-06-12','2024-06-13'].map(date=>({date,close:100}));
 const asOf='2024-06-13T10:00:00Z';
 const h=view([{...a,publishedAt:'2024-06-01T00:00:00Z'}],{observations,asOf});
 const w=reviewInstitutionEventTiming(h,observations,{asOf}).groups[0].rows[0].window;
 assert.deepEqual([w.priorIntervals,w.nextIntervals,w.end,w.pending],[1,1,'2024-06-12',true]);
});

function jointCase(first,revision,base=100){
 const observations=[{date:'2023-12-29',close:base},...opts.observations];
 const history=view([{...a,value:first},{...b,value:revision}],{observations});
 return buildInstitutionPerformanceSummary(history,observations,{asOf:opts.asOf}).groups[0].joint;
}
test('joint revision keeps a smaller miss with lost direction separate from a gain',()=>{
 const x=jointCase(120,99),y=jointCase(99,120);
 assert.equal(x.cells[0].lost,1);
 assert.equal(y.cells[2].gained,1);
 assert.deepEqual(x.rows,[{target:a.target,firstId:'a',revisionId:'b',error:'smaller',outcome:'lost'}]);
});
test('joint revision preserves equal distances and flat outcomes',()=>{
 assert.equal(jointCase(100,110).cells[1].gained,1);
 assert.equal(jointCase(105,105,105).cells[1].bothHit,1);
 assert.equal(jointCase(90,95).cells[0].bothMiss,1);
});
test('joint revision excludes explicit baseline gaps without changing error eligibility',()=>{
 const x=jointCase(115,110,null);
 assert.equal(x.n,0);assert.equal(x.missingDirection,1);assert.deepEqual(x.rows,[]);
});
test('revision improvement followed by reversal remains one target and excludes hidden and late steps',()=>{
 const mid={...a,id:'middle',publishedAt:'2024-02-01T12:00:00Z',value:105};
 const late={...a,id:'late',publishedAt:'2024-06-28T00:00:00Z',value:105};
 const summary=o=>summarizeInstitutionRevisionErrors(view([b,late,mid,a],o),{includeTrail:true}).groups[0];
 const g=summary({}),x=g.rows[0].trailSummary;
 assert.equal(g.n,1);assert.equal(g.unchanged,1);
 assert.deepEqual([x.usable,x.improved,x.worsened,x.tied,x.unpaired],[3,1,1,0,0]);
 assert.equal(x.firstBestAt,mid.publishedAt);
 assert.ok(Math.abs(x.lastGapPP-500/105)<1e-10);
 const y=summary({since:b.publishedAt}).rows[0].trailSummary;
 assert.equal(y.firstBestAt,null);assert.equal(y.lastGapPP,null);assert.equal(y.worsened,0);
 assert.equal(summary({observations:[]}).rows[0].trailSummary,undefined);
});
test('tied errors preserve earliest time and an ambiguous middle interrupts all adjacent comparisons',()=>{
 const m={...a,id:'middle',publishedAt:'2024-02-01T12:00:00Z',value:105};
 const read=rows=>summarizeInstitutionRevisionErrors(view(rows),{includeTrail:true}).groups[0].rows[0].trailSummary;
 const tied=read([b,a]);
 assert.equal(tied.firstBestAt,a.publishedAt);assert.equal(tied.bestCount,2);assert.equal(tied.tied,1);
 const x=read([a,m,{...m,id:'other',value:106},b]);
 assert.deepEqual([x.usable,x.unpaired,x.improved,x.worsened,x.tied],[2,3,0,0,0]);
});
test('missing wording is marked without changing target or horizon comparisons',()=>{
 const late={...b,publishedAt:'2024-06-20T12:00:00Z',scenarioCondition:'new'};
 const h=view([a,late]),e=h.histories[0].entries[1];
 assert.equal(e.change,10);assert.equal(e.error,5);
 const g=summarizeInstitutionRevisionErrors(h,{includeTrail:true}).groups[0];
 assert.equal(g.n,1);assert.equal(g.rows[0].wording,'missing');
 const pair=summarizeInstitutionHorizonErrors(h).groups[0].commonBandPairs.find(x=>x.candidates&&x.rightBand==='91-180'&&x.leftBand==='1-30');
 assert.equal(pair.n,1);assert.equal(pair.rows[0].wording,'missing');
 assert.ok(pair.rows[0].leftErrorPct>0);
});
test('temporary wording change is visible even when cropped, post-target text cannot enter',()=>{
 const mid={...a,id:'mid',publishedAt:'2024-02-01T12:00:00Z',scenarioCondition:'temporary'};
 const rows=[a,b].map(x=>({...x,scenarioCondition:'original'}));
 const compare=m=>summarizeInstitutionRevisionErrors(view([...rows,m],{since:b.publishedAt})).groups[0].rows[0];
 assert.equal(compare(mid).wording,'different');
 assert.equal(compare(mid).status,'paired-local');
 assert.equal(compare({...mid,publishedAt:'2024-06-28T00:00:00Z'}).wording,'same');
});
test('external pair review keeps unselected claims separate and withholds direction without a base',()=>{
 const external=ext([{...a,id:'e',value:110},{...b,id:'e2',value:105}]);
 const x=compareExternalAnalystForecasts([a,b],external,opts.observations,{consent:true,asOf:opts.asOf,ticker:'SPX'});
 assert.deepEqual(x.errorWins,{institution:0,analyst:0,tie:1});
 assert.deepEqual(Object.values(x.directionHits),[0,0,0,0]);
 const pick=id=>x.localReview.records.find(r=>r.claim.id===id);
 assert.equal(pick('e').outcome.analystHit,null);
 assert.equal(pick('e').evidence.title,a.sourceTitle);
 assert.equal(pick('e2').verification.status,'not-selected');
 assert.equal(pick('e2').outcome,null);
});
test('matched error gap reverses on exchange and target-day outcomes remain hidden',()=>{
 const score=(left,right,asOf=opts.asOf)=>compareExternalAnalystForecasts([{...a,value:left}],ext([{...a,id:'e',value:right}]),[{date:'2023-12-29',close:115},...opts.observations],{consent:true,asOf,ticker:'SPX'});
 const x=score(120,110),y=score(110,120);
 assert.equal(x.directionHits.analystOnly,1);
 assert.equal(y.directionHits.institutionOnly,1);
 assert.equal(x.rows[0].absoluteErrorGap,-y.rows[0].absoluteErrorGap);
 const early=score(120,110,'2024-06-28T23:59:59Z');
 assert.equal(early.n,0);
 assert.equal(early.localReview.records[0].outcome,null);
 assert.equal(early.localReview.records[0].verification.status,'target-not-completed');
});

test('27 closed target excludes both external scores and evidence availability but preserves sources',()=>{
 const r={...a,target:'2024-06-19'},packet=ext([{...r,id:'external'}]);
 for(const observations of [[],[{date:r.target,close:105}]]){
  const status=observations.length?'closed-date-conflict':'closed-target',options={consent:true,asOf:opts.asOf,ticker:'SPX'};
  const result=compareExternalAnalystForecasts([r],packet,observations,options);
  assert.equal(result.n,0);
  assert.equal(result.rows[0].status,status);
  assert.equal(result.localReview.records[0].outcome,null);
  assert.equal(result.localReview.records[0].evidence.url,r.sourceUrl);
  const audit=reviewForecastEvidenceReadiness([r],packet,observations,options);
  assert.deepEqual(audit.rows.map(x=>[x.outcomeStatus,x.localOutcomeAvailable]),[[status,false],[status,false]]);
 }
});
test('27 invalid direction baseline does not suppress valid errors or fall back to older closes',()=>{
 const r={...a,publishedAt:'2024-06-20T12:00:00Z'},later={...b,publishedAt:'2024-06-24T12:00:00Z'};
 const observations=[{date:'2024-06-18',close:99},{date:'2024-06-19',close:101},...opts.observations];
 const group=summarizeInstitutionRevisionDirections(view([r,later],{observations}),observations).groups[0];
 assert.equal(group.n,0);assert.equal(group.errorPairedCount,1);
 assert.equal(group.rows[0].status,'direction-base-closed');
 const x=compareExternalAnalystForecasts([r],ext([{...r,id:'e'}]),observations,{consent:true,asOf:opts.asOf,ticker:'SPX'});
 assert.equal(x.n,1);assert.equal(x.directionN,0);
 assert.equal(x.rows[0].directionStatus,'direction-base-closed');
 assert.equal(x.localReview.records[0].outcome.baseDate,null);
});

import {boundedSessions} from '../src/analysis/phase2-bounded-sessions.mjs';
test('27 closed price breaks both event directions, drop timing and path anchors without bridging',()=>{
 const observations=[{date:'2024-06-18',close:110},{date:'2024-06-19',close:70},{date:'2024-06-21',close:100},{date:'2024-06-28',close:100}];
 const rows=[a,{...b,publishedAt:'2024-06-20T12:00:00Z'}],h=view(rows,{observations,calendar:boundedSessions});
 const result=buildInstitutionEventResearch(h,observations,opts);
 assert.equal(result.overview.closedCloseCount,1);
 assert.equal(result.overview.observedCloseCount,3);
 assert.deepEqual(result.timing.map(t=>t.observedEventCount),[0,0]);
 assert.equal(reviewInstitutionDropTiming(h,observations,opts).observedDropCount,0);
 assert.equal(result.paths.groups[0].statements.find(s=>s.recordId==='b').windows[0].status,'anchor-gap');
 assert.equal(result.overview.errorPairs,1);
 assert.equal(observations[1].close,70);
});
test('27 session exclusions respect cutoff, explicit gaps and early closes',()=>{
 const observations=[{date:'2024-07-02',close:100},{date:'2024-07-03',close:95},{date:'2024-07-04',close:null},{date:'2024-07-05',close:110},{date:'2024-07-06',close:60},{date:'2024-07-07',close:50}];
 const asOf='2024-07-07T12:00:00Z',h=view([a],{calendar:boundedSessions,asOf,observations});
 const x=buildInstitutionEventResearch(h,observations,{asOf});
 assert.equal(x.overview.observedCloseCount,3);
 assert.equal(x.overview.closedCloseCount,1);
 assert.deepEqual(x.timing.map(t=>t.observedEventCount),[1,1]);
 assert.equal(reviewInstitutionDropTiming(h,observations,{asOf}).observedDropCount,1);
});
