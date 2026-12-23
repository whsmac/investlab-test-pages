import test from 'node:test';import assert from 'node:assert/strict';
import {patternWindow,patternWindowByDates,patternSearchFrom,revealPatternOutcome,overlayBounds,PATTERN_CASE_COUNTS} from '../src/analysis/phase2-pattern-window.mjs';
import {buildTechnicalFeatures,compareTechnicalPatterns} from '../src/analysis/technical-patterns.mjs';
import {prepareResearchView,validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
const rows=[];let d=new Date('2010-01-01'),p=100;for(let i=0;i<2400;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);p*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][i%10];rows.push({date:d.toISOString().slice(0,10),close:p});d.setUTCDate(d.getUTCDate()+1);}
test('extended history is opt-in, not a legacy default',()=>{const series=Array.from({length:7000},(_,i)=>({date:new Date(Date.UTC(1990,0,i+1)).toISOString().slice(0,10),close:100+i}));const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:series.at(-1).date,requestedFrom:series[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:series.length,first:series[0].date,last:series.at(-1).date,rows:series}}};assert.throws(()=>validateResearchDataset(data));assert.equal(validateResearchDataset(data,{maxRows:12000}),data);});
test('exact dates and sliding preserves observation length',()=>{let a=patternWindow(rows,{endIndex:1000,length:240});assert.equal(a.length,240);assert.deepEqual(patternWindowByDates(rows,a.start,a.end),a);assert.equal(patternWindow(rows,{endIndex:1001,length:240}).startIndex,a.startIndex+1);assert.throws(()=>patternWindowByDates(rows,'2010-01-02',a.end));assert.equal(patternSearchFrom('2020-01-01',40),'2000-01-01');});
test('count and cutoff are applied to actual matcher, no post-cutoff outcome used',()=>{const f=buildTechnicalFeatures(rows),at=rows[1600].date;for(const n of PATTERN_CASE_COUNTS){const r=compareTechnicalPatterns(f,{asOf:at,queryEnd:at,priceBasis:'index_close',window:20,horizon:20,maxMatches:n,minMatches:3,method:'price'});assert.equal(r.matches.length,n);assert.ok(r.matches.every(m=>m.outcomeEnd<r.queryStart));assert.deepEqual(r,compareTechnicalPatterns(f.slice(0,1601),{asOf:at,queryEnd:at,priceBasis:'index_close',window:20,horizon:20,maxMatches:n,minMatches:3,method:'price'}));}});
test('240-session window and outcome allowed, insufficient coverage never filled',()=>{const f=buildTechnicalFeatures(rows);const r=compareTechnicalPatterns(f,{asOf:rows[1800].date,window:240,horizon:240,priceBasis:'index_close',method:'price',maxMatches:20,minMatches:3});assert.ok(r.matches.length<20);assert.ok(r.matches.every(m=>m.futurePathPct.length===240&&m.outcomeEnd<r.queryStart));});
test('reveal only after completed historical match, full horizon or unavailable',()=>{const r={queryStart:rows[100].date,queryEnd:rows[119].date,horizon:20,matches:[{outcomeEnd:rows[99].date}]};assert.equal(revealPatternOutcome(rows,r).length,21);assert.equal(revealPatternOutcome(rows.slice(0,125),r),null);assert.throws(()=>revealPatternOutcome(rows,{...r,matches:[{outcomeEnd:rows[120].date}]}));});
test('view counts same selected cases and retains formal sample minimum separately',()=>{const data={asOf:rows.at(-1).date,series:{NDX:{status:'ok',rows,priceBasis:'index_close'}}};const r=prepareResearchView(data,'NDX',{method:'price',window:20,horizon:20,asOf:rows[1600].date,queryEnd:rows[1600].date,displayCount:5});assert.equal(r.matches.length,5);assert.equal(r.historySeries.length,6);assert.equal(r.formalSampleMinimum,20);assert.equal(r.modelEligible,false);assert.equal(r.queryEnd,rows[1600].date);assert.ok(r.statistics);assert.ok(overlayBounds(r.history,r.historySeries));});

import {resizePatternWindow} from '../src/analysis/phase2-pattern-window.mjs';
test('direct boundary resizing clamps to 3–240 observed sessions and retains opposite edge',()=>{const rr=Array.from({length:500},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:100}));const w=patternWindow(rr,{endIndex:300,length:20});assert.equal(resizePatternWindow(rr,w,'start',-100).length,240);assert.equal(resizePatternWindow(rr,w,'start',300).length,3);assert.equal(resizePatternWindow(rr,w,'start',270).end,w.end);assert.equal(resizePatternWindow(rr,w,'end',100).length,3);assert.equal(resizePatternWindow(rr,w,'end',1000).endIndex,499);assert.equal(resizePatternWindow(rr,w,'end',310).start,w.start);assert.throws(()=>resizePatternWindow(rr,w,'x',20));assert.throws(()=>resizePatternWindow(rr,{...w,start:'wrong'},'start',20));});

test('search lookback clamps leap day rather than skipping February 28',()=>{assert.equal(patternSearchFrom('2024-02-29',5),'2019-02-28');assert.equal(patternSearchFrom('2002-02-28',5),'2000-01-01');});

import {reviewPatternCalendar} from '../src/analysis/phase2-pattern-window.mjs';
test('residual 89: observed boundaries, overlap and no post-cutoff or selected-window leakage',()=>{
 const p=[['2023-12-27',100],['2023-12-28',101],['2023-12-29',102],['2024-01-02',104],['2024-01-03',105],['2024-01-04',106],['2024-01-05',107]].map(([date,close])=>({date,close}));
 const o={ticker:'NDX',searchFrom:p[0].date,start:'2023-12-29',end:'2024-01-03'},r=reviewPatternCalendar(p,o);
 assert.equal(r.referenceEnd,'2023-12-28');assert.equal(r.referenceCount,0);assert.equal(r.currentCount,2);assert.equal(r.currentExcluded,1);
 assert.deepEqual(r.currentBoundaries.map(x=>x.flags),[['month-end','quarter-end','year-end'],['month-start']]);
 assert.equal(r.groups.find(x=>x.id==='year-end').current.count,1);assert.equal(r.groups[0].medianDifferencePctPoints,null);
 assert.deepEqual(r,reviewPatternCalendar(p.slice(0,5),o));assert.equal(r.causality,null);assert.equal(r.modelEligible,false);
 assert.throws(()=>reviewPatternCalendar(p,{...o,ticker:'BITU'}));
 const before=reviewPatternCalendar(p,{...o,end:'2023-12-29'});assert.equal(before.currentBoundaries.length,0);
});
test('residual 89: reference counts and median difference require sufficient observations; gaps omitted',()=>{
 const o={ticker:'SPX',start:rows[1800].date,end:rows[1820].date,searchFrom:rows[0].date};
 const r=reviewPatternCalendar(rows,o);assert.ok(r.ordinary.count>=10);assert.ok(r.groups[0].reference.count>=10);assert.ok(Number.isFinite(r.groups[0].medianDifferencePctPoints));assert.equal(r.referenceEnd,rows[1799].date);
 const gap=rows.filter((_,i)=>i<1790||i>1808);const g=reviewPatternCalendar(gap,{...o,start:rows[1809].date});assert.ok(g.currentExcluded>=2);assert.equal(g.calendarVerified,false);
});

import {reviewPatternContext,PATTERN_CONTEXT_FORMAT} from '../src/analysis/phase2-pattern-window.mjs';
function contextFixture(){
 const result={queryStart:'2024-02-01',queryEnd:'2024-02-20',matches:[{start:'2024-01-05',end:'2024-01-10',outcomeEnd:'2024-01-20'}]};
 const st=(id,publishedAt,value)=>({id,groupId:'fixture',institution:'Synthetic institution',ticker:'NDX',publishedAt,target:'2024-12-31',precision:'day',scenario:'base',unit:'index_points',value,baseDate:null,baseValue:null,sourceUrl:'https://example.org/report',sourceTitle:'synthetic'});
 const records=[st('first','2024-01-03T12:00:00Z',100),st('late','2024-01-08T12:00:00Z',110),st('future','2024-02-20T12:00:00Z',999)];
 const riskRecord=(date,value)=>({seriesId:'I10',sourceId:'synthetic',versionId:'v1',value,observationDate:date,publishedAt:date+'T12:00:00Z',availableAt:date+'T13:00:00Z',evidenceRef:date,firstAvailableVerified:true});
 const packet={format:PATTERN_CONTEXT_FORMAT,ticker:'NDX',institution:{format:'INVESTLAB_INSTITUTION_LOCAL_V1',records},availability:[{id:'first',availableAt:'2024-01-03T13:00:00Z',evidenceRef:'a'},{id:'late',availableAt:'2024-01-11T13:00:00Z',evidenceRef:'b'},{id:'future',availableAt:'2024-02-20T13:00:00Z',evidenceRef:'c'}],risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I10',sourceId:'synthetic',unit:'points',maxAgeDays:20}],records:[riskRecord('2024-01-03',10),riskRecord('2024-01-08',15),riskRecord('2024-01-17',20),riskRecord('2024-02-20',999)]}};
 return {result,packet};
}
const contextOpt={ticker:'NDX',asOf:'2024-03-01T00:00:00Z',consent:true};
test('residual 90: availability gates revisions, selected historical followup separated, risk raw differences and no future use',()=>{
 const {packet,result}=contextFixture(),r=reviewPatternContext(packet,result,contextOpt);
 assert.deepEqual(r.snapshots.map(s=>s.statementCount),[1,1,2,2,2]);
 assert.deepEqual(r.snapshots.map(s=>s.latest[0].record.id),['first','first','late','late','late']);
 assert.equal(r.snapshots[2].latest[0].change,10);assert.ok(r.snapshots.every(s=>s.domains.length===16));
 assert.equal(r.comparisons[0].indicators.find(i=>i.id==='I10').change,5);
 assert.equal(r.comparisons[2].indicators.find(i=>i.id==='I10').change,null);
 assert.equal(r.causality,null);assert.equal(r.modelEligible,false);
 packet.institution.records.pop();packet.availability.pop();packet.risk.records.pop();assert.deepEqual(reviewPatternContext(packet,result,contextOpt),r);
});
test('aligned comparisons exclude later historical releases and do not carry stale endpoints',()=>{
 const {packet,result}=contextFixture();
 const read=()=>reviewPatternContext(packet,result,contextOpt).aligned;
 assert.deepEqual(read().map(x=>[x.from,x.to]),[['historical-start','current-start'],['historical-end','current-end']]);
 const values=()=>read().map(x=>x.indicators.find(i=>i.id==='I10'));
 assert.deepEqual(values().map(i=>[i.from,i.to,i.change]),[[10,20,10],[15,null,null]]);
 packet.risk.bindings[0].maxAgeDays=60;
 assert.deepEqual(values().map(i=>[i.from,i.to,i.change]),[[10,20,10],[15,20,5]]);
});
test('residual 90: consent, exact availability metadata, cutoff, matching index and historical separation required',()=>{
 const {packet,result}=contextFixture();
 assert.throws(()=>reviewPatternContext(packet,result,{...contextOpt,consent:false}));
 assert.throws(()=>reviewPatternContext(packet,result,{...contextOpt,ticker:'SPX'}));
 assert.throws(()=>reviewPatternContext(packet,result,{...contextOpt,asOf:'2024-02-01T00:00:00Z'}));
 assert.throws(()=>reviewPatternContext(packet,{...result,matches:[{...result.matches[0],outcomeEnd:result.queryStart}]},contextOpt));
 assert.throws(()=>reviewPatternContext({...packet,availability:packet.availability.slice(1)},result,contextOpt));
 packet.availability[1].availableAt='2024-01-01T00:00:00Z';assert.throws(()=>reviewPatternContext(packet,result,contextOpt));
});

import {makePatternCase,readPatternCase,appendPatternCase} from '../src/analysis/pattern-knowledge-case.mjs';
test('residual 91: pattern summary uses selected case and omits raw institutional text and risk references',()=>{
 const result={queryStart:rows[1800].date,queryEnd:rows[1819].date,horizon:20,matches:[{start:rows[800].date,end:rows[819].date,outcomeEnd:rows[839].date,distancePct:2,forwardReturnPct:3,maxDrawdownPct:-4}]};
 const {packet:contextPacket}=contextFixture();
 const date=rows[700].date;contextPacket.institution.records=[{...contextPacket.institution.records[0],unit:'qualitative',value:'EXCLUDED_TEXT',sourceUrl:'https://example.org/?secret=EXCLUDED_TOKEN',publishedAt:date+'T12:00:00Z'}];
 contextPacket.availability=[{id:'first',availableAt:date+'T13:00:00Z',evidenceRef:'EXCLUDED_REF'}];
 const opt={ticker:'NDX',searchFrom:rows[0].date,asOf:'2024-03-01T00:00:00.000Z',consent:true};
 const r=makePatternCase(result,rows,{...opt,contextPacket}),p=r.packet;
 assert.equal(p.case.context.length,5);assert.equal(p.case.context[0].statementCount,1);assert.equal(p.case.selected.forwardReturnPct,3);
 assert.doesNotMatch(JSON.stringify(p),/EXCLUDED|sourceUrl|records|holdings/);assert.equal(r.modelEligible,false);
 assert.equal(makePatternCase(result,rows,opt).packet.case.context,null);
 const now=opt.asOf,x=appendPatternCase([],p,{consent:true,id:'note1',now});assert.equal(x.records[0].visibility,'private_tab');assert.equal(x.records[0].modelEligible,false);
 assert.equal(appendPatternCase(x.records,p,{consent:true,id:'note2',now}).duplicate,true);
 assert.throws(()=>readPatternCase({...p,approved:true},opt));assert.throws(()=>readPatternCase({...p,case:{...p.case,account:'private'}},opt));
 assert.throws(()=>readPatternCase(p,{...opt,consent:false}));assert.throws(()=>readPatternCase(p,{...opt,asOf:'2010-01-01T00:00:00Z'}));
});

// Requirement 20-3: distinct window and outcome horizons, exact observed dates, never pad.
test('20-3 independent comparison and follow-up periods',()=>{const features=buildTechnicalFeatures(rows),at=rows[1800].date,index=new Map(rows.map((r,i)=>[r.date,i]));for(const [window,horizon] of [[10,20],[20,5],[20,60],[60,20],[120,240]]){const r=compareTechnicalPatterns(features,{asOf:at,queryEnd:at,priceBasis:'index_close',window,horizon,method:'price',maxMatches:5,minMatches:3});assert.equal(r.queryStart,rows[1801-window].date);assert.equal(r.queryEnd,at);assert.equal(r.horizon,horizon);assert.ok(r.matches.length>0);for(const m of r.matches){assert.equal(index.get(m.end)-index.get(m.start)+1,window);assert.equal(index.get(m.outcomeEnd)-index.get(m.end),horizon);assert.equal(m.futurePathPct.length,horizon);assert.ok(m.outcomeEnd<r.queryStart);}}});

// Requirement 20-1: actual shortfall is not padded, and under-minimum statistics remain null.
test('20-1 insufficient actual cases never padded to requested count',()=>{const f=buildTechnicalFeatures(rows),at=rows[99].date;for(const n of PATTERN_CASE_COUNTS){const r=compareTechnicalPatterns(f,{asOf:at,queryEnd:at,priceBasis:'index_close',window:20,horizon:20,method:'price',maxMatches:n,minMatches:3});assert.equal(r.status,'INSUFFICIENT_MATCHES');assert.ok(r.matchCount>0&&r.matchCount<3);assert.equal(r.matches.length,r.matchCount);assert.equal(r.statistics,null);assert.ok(r.matches.every(m=>m.outcomeEnd<r.queryStart));}});

import {reviewPatternEpisodeContext} from '../src/analysis/phase2-pattern-window.mjs';
import {freezePatternSnapshot} from '../src/analysis/phase2-pattern-tracking.mjs';
function intervalFixture(){const {packet}=contextFixture(),config={ticker:'NDX',priceBasis:'index_close',window:3,horizon:3,caseCount:3,method:'price',maProfile:'requested',lookback:40,threshold:10,distanceLimit:8,source:'Yahoo Finance unofficial chart endpoint'},matches=[0,1,2].map((i)=>({rank:i+1,start:'202'+i+'-01-01',end:'202'+i+'-01-03',outcomeEnd:'202'+i+'-01-06',distancePct:1,forwardReturnPct:0,worstFromStartPct:-1,maxDrawdownPct:-1,historyPathPct:[0,0,0],futurePathPct:[0,0,0]})),baseline=freezePatternSnapshot({status:'RESEARCH_ONLY',queryStart:'2024-01-05',queryEnd:'2024-01-07',window:3,horizon:3,displayCount:3,method:'price',priceBasis:'index_close',maxDistancePct:8,crashThresholdPct:10,queryPathPct:[0,0,0],periods:[],volumeUsed:false,weights:{price:1,gap:0,slope:0,order:0,volume:0},matches,statistics:{},future:[{median:0,p10:0,p90:0},...Array.from({length:3},()=>({median:0,p10:-2,p90:2}))]},config),prices=[['2024-01-05',100],['2024-01-06',100],['2024-01-07',100],['2024-01-08',90],['2024-01-10',80],['2024-01-12',100]].map(([date,close])=>({date,close})),opt={ticker:'NDX',priceBasis:'index_close',source:config.source,asOf:'2024-01-12',consent:true};return {packet,baseline,prices,opt};}
test('episode context uses only evidence available before each observed day and excludes later release',()=>{const {packet,baseline,prices,opt}=intervalFixture();const out=reviewPatternEpisodeContext(packet,baseline,prices,opt);assert.deepEqual(out.snapshots.map(s=>s.role),['baseline','episode-start','episode-maximum','episode-last-outside','next-observation']);assert.deepEqual(out.snapshots.map(s=>s.statementCount),[1,1,1,1,2]);assert.deepEqual(out.snapshots.map(s=>s.latest[0].record.id),['first','first','first','first','late']);assert.equal(out.snapshots[1].indicators.find(i=>i.id==='I10').value,10);assert.equal(out.snapshots[2].indicators.find(i=>i.id==='I10').value,15);const evidence=out.snapshots[2].indicators.find(i=>i.id==='I10');assert.equal(evidence.observationDate,'2024-01-08');assert.equal(evidence.publishedAt,'2024-01-08T12:00:00Z');assert.equal(evidence.availableAt,'2024-01-08T13:00:00Z');assert.equal(evidence.versionId,'v1');assert.equal(evidence.evidenceRef,'2024-01-08');assert.equal(evidence.sourceId,'synthetic');assert.equal(evidence.ageDays,2);const absent=out.snapshots[2].indicators.find(i=>i.id!=='I10');assert.equal(absent.status,'unbound-source');assert.equal(absent.value,null);assert.equal(absent.evidenceRef,null);assert.equal(absent.availableAt,null);assert.equal(out.snapshots[2].indicators.length,40);assert.equal(out.causality,null);assert.equal(out.alertEnabled,false);const partial=reviewPatternEpisodeContext(packet,baseline,prices,{...opt,asOf:'2024-01-10'});assert.equal(partial.snapshots.length,4);
 const {opening,later}=out.evidence;
 assert.deepEqual(opening,partial.evidence.opening);
 assert.equal(opening.domains.length,16);
 assert.equal(opening.domains.reduce((n,d)=>n+d.total,0),40);
 assert.deepEqual(later.map(x=>x.releases),[0,1]);
 assert.equal(opening.releases,0);
 assert.equal(opening.topics.length,6);
 assert.ok(opening.topics.every(t=>!t.moved.length));
 assert.deepEqual(later[0].topics.flatMap(t=>t.moved.map(i=>i.id)),['I10']);
 const revised=structuredClone(packet);
 Object.assign(revised.risk.records[1],{observationDate:'2024-01-03',versionId:'v2'});
 const changes=reviewPatternEpisodeContext(revised,baseline,prices,opt).evidence.later[0].topics;
 assert.equal(changes.flatMap(t=>t.moved).length,0);
 assert.equal(changes.flatMap(t=>t.revised)[0].revision,5);
 
 assert.equal(partial.evidence.later.length,1);
 assert.deepEqual(later[0].roles,['episode-maximum','episode-last-outside']);
 assert.equal(later[0].domains.reduce((n,d)=>n+d.newObservations,0),1);
 assert.equal(later[0].comparison.indicators.find(i=>i.id==='I10').change,5);
 const firstDay=reviewPatternEpisodeContext(packet,baseline,prices,{...opt,asOf:'2024-01-08'});
 assert.deepEqual(firstDay.evidence,{opening,later:[]});
 for(const point of [opening,...later])for(const d of point.domains){
  assert.equal(d.total,d.missing+d.newObservations+d.revisions+d.newlyAvailable+d.blocked+d.reused);
 }
 assert.equal(partial.episode.endReason,'as-of-ended');assert.throws(()=>reviewPatternEpisodeContext(packet,baseline,prices,{...opt,consent:false}));assert.throws(()=>reviewPatternEpisodeContext(packet,baseline,prices,{...opt,episodeIndex:1}));});

test('382 calendar research cannot use returns crossing the declared reference floor',()=>{
 const series=[['1999-12-30',50],['1999-12-31',60],['2000-01-03',100],['2000-01-04',101],['2000-01-05',102],['2000-01-06',103],['2000-01-07',104],['2000-01-10',105],['2000-01-11',106]].map(([date,close])=>({date,close}));
 const opt={ticker:'NDX',searchFrom:'2000-01-03',start:'2000-01-10',end:'2000-01-11'};
 const r=reviewPatternCalendar(series,opt);
 assert.deepEqual(r,reviewPatternCalendar(series.slice(2),opt));
 assert.equal(r.referenceCount,3);assert.equal(r.referenceExcluded,2);
 assert.equal(r.groups[0].reference.count,0);assert.equal(r.ordinary.count,3);
 assert.throws(()=>reviewPatternCalendar(series,{...opt,searchFrom:'1999-12-31'}));
 const current=reviewPatternCalendar(series,{...opt,start:'2000-01-03'});
 assert.equal(current.currentBoundaries.length,0);
 assert.equal(current.currentExcluded,2);assert.equal(current.referenceCount,0);
 assert.equal(current.calendarVerified,false);assert.equal(current.modelEligible,false);
});

import {reviewOutcomeRepeat} from '../src/analysis/phase2-pattern-window.mjs';
test('calendar periods require both boundaries, reject gaps and ignore later closes',()=>{
 const p=Array.from({length:368},(_,i)=>({date:new Date(Date.UTC(2023,11,31+i)).toISOString().slice(0,10),close:100+i}));
 const run=(rows,end='2025-01-01')=>reviewPatternCalendar(rows,{ticker:'SPX',start:'2024-01-01',searchFrom:p[0].date,end}).periods;
 const all=run(p);
 assert.deepEqual(all.map(g=>g.periods.length),[12,4,1]);
 assert.equal(all[2].periods[0].returnPct,366);
 assert.equal(all[0].periods[0].confirmed,'2024-02-01');
 assert.deepEqual(run(p,'2024-12-31').map(g=>g.periods.length),[11,3,0]);
 assert.deepEqual(run(p.filter((_,i)=>i<10||i>20)).map(g=>g.periods.length),[11,3,0]);
});
test('reveal only, disjoint cases, small samples and peak drawdown',()=>{
 const matches=[1,2,3].map(i=>({start:'2023-0'+i+'-01',end:'2023-0'+i+'-02',outcomeEnd:'2023-0'+i+'-04',futurePathPct:[i,i-2]}));
 const r={matches,queryStart:'2024-01-01',queryEnd:'2024-01-02',horizon:2};
 const actual=[0,10,-1].map((actual,i)=>({date:'2024-01-0'+(i+2),actual}));
 assert.equal(reviewOutcomeRepeat(r,null),null);
 const last=reviewOutcomeRepeat(r,actual).steps.at(-1);
 assert.equal(last.same,1);assert.equal(last.difference,-1);assert.ok(Math.abs(last.drawdown+10)<1e-9);
 assert.equal(reviewOutcomeRepeat({...r,matches:matches.slice(1)},actual).steps[0].medianPct,null);
 assert.throws(()=>reviewOutcomeRepeat({...r,queryStart:matches[2].outcomeEnd},actual));
 assert.throws(()=>reviewOutcomeRepeat({...r,matches:[matches[0],matches[0]]},actual));
 assert.throws(()=>reviewOutcomeRepeat(r,[...actual.slice(0,2),{date:'2024-01-12',actual:1}]));
});
test('flat outcomes are distinct from losses and incomplete observations',()=>{
 const matches=[1,2,3].map(i=>({start:'2023-0'+i+'-01',end:'2023-0'+i+'-02',outcomeEnd:'2023-0'+i+'-03',futurePathPct:[i-2]}));
 const r={matches,queryStart:'2024-01-01',queryEnd:'2024-01-02',horizon:1};
 const rows=[{date:r.queryEnd,close:50},{date:'2024-01-03',close:50},{date:'2024-01-04',close:5}];
 assert.equal(reviewOutcomeRepeat(r,revealPatternOutcome(rows.slice(0,1),r)),null);
 const step=reviewOutcomeRepeat(r,revealPatternOutcome(rows,r)).steps[0];
 assert.deepEqual([step.same,step.value,step.medianPct,step.drawdown],[1,0,0,0]);
});
test('same observation is not a new move, revision appears only after availability',()=>{
 const {packet,result}=contextFixture();
 const compare=()=>reviewPatternContext(packet,result,contextOpt).comparisons[0].indicators.find(i=>i.id==='I10');
 const first=packet.risk.records[0];
 packet.risk.records=[first];
 assert.equal(compare().basis,'reused');assert.equal(compare().change,null);
 packet.risk.records.push({...first,versionId:'v2',evidenceRef:'revision',value:17,publishedAt:'2024-01-08T12:00:00Z',availableAt:'2024-01-10T00:00:01Z'});
 assert.equal(compare().basis,'reused');
 packet.risk.records[1].availableAt='2024-01-10T00:00:00Z';
 const revised=compare();
 assert.equal(revised.basis,'revision');assert.equal(revised.change,null);assert.equal(revised.revision,7);
 packet.risk.records[1].firstAvailableVerified=false;
 assert.equal(compare().basis,'reused');
});

test('manual dates report only adjacent available dates, never snap or reorder',()=>{
 const days=['2024-02-28','2024-02-29','2024-03-01','2024-03-04'].map(date=>({date}));
 assert.equal(patternWindowByDates(days,'2024-02-29','2024-03-04').length,3);
 assert.throws(()=>patternWindowByDates(days,'2024-02-28','2024-03-03'),/2024-03-01 \/ 2024-03-04/);
 assert.throws(()=>patternWindowByDates(days,'2024-02-30','2024-03-04'),/정확히/);
 assert.throws(()=>patternWindowByDates(days,'2024-03-04','2024-02-28'),/빠릅니다/);
 assert.throws(()=>patternWindowByDates(days,'2024-02-27','2024-03-04'),/가까운 관측일 2024-02-28$/);
 assert.throws(()=>patternWindowByDates(days,'2024-02-28','2024-03-05'),/가까운 관측일 2024-03-04$/);
});

import {patternPeriod,patternDayLabel} from '../src/analysis/phase2-pattern-window.mjs';
test('all six presets preserve the chosen end and never advance a short series',()=>{
 for(const n of [5,10,20,60,120,240]){
  assert.deepEqual(patternPeriod(rows,480,n),patternWindow(rows,{endIndex:480,length:n}));
  assert.throws(()=>patternPeriod(rows,n-2,n),/부족/);
 }
 assert.throws(()=>patternPeriod(rows,480,17),/선택/);
});
test('bounded date hints distinguish missing observations from closures',()=>{
 assert.deepEqual(['2025-01-09','2026-11-27','2026-11-28','2026-12-18',''].map(patternDayLabel),['휴장 예정일','조기 종료일','주말','예정표 범위 밖','']);
});
test('episode interval does not repeat the same release across later checkpoints',()=>{
 const {packet,baseline,prices,opt}=intervalFixture();
 const {opening,later}=reviewPatternEpisodeContext(packet,baseline,prices,opt).evidence;
 assert.equal(new Set(opening.topics.flatMap(t=>t.domainIds)).size,16);
 assert.deepEqual(later.map(p=>[p.interval.from,p.interval.to,p.interval.newCount,p.interval.reused]),[
  ['2024-01-08','2024-01-10',1,0],['2024-01-10','2024-01-12',0,1]]);
 assert.equal(later[1].comparison.indicators.find(x=>x.id==='I10').basis,'new-observation');
 assert.equal(later[1].interval.releases,1);
});
test('episode interval keeps a later correction out of earlier evidence and includes valuation',()=>{
 const {packet,baseline,prices,opt}=intervalFixture();
 packet.risk.bindings[0].seriesId='I21';
 packet.risk.records=packet.risk.records.slice(0,2).map(x=>({...x,seriesId:'I21'}));
 const run=()=>reviewPatternEpisodeContext(packet,baseline,prices,opt).evidence;
 const before=run();
 packet.risk.records.push({...packet.risk.records[1],value:13,versionId:'v2',publishedAt:'2024-01-10T12:00:00Z',availableAt:'2024-01-11T01:00:00Z'});
 const after=run();
 assert.deepEqual(after.opening,before.opening);assert.deepEqual(after.later[0],before.later[0]);
 assert.equal(after.later[0].topics.find(t=>t.label==='기업 실적').moved[0].id,'I21');
 const revision=after.later[1].interval.domains.find(d=>d.id==='R07').items[0];
 assert.equal(revision.kind,'revision');assert.equal(revision.revision,-2);assert.equal(revision.change,null);
});
test('episode interval separates expiry and newly available observations',()=>{
 const {packet,baseline,prices,opt}=intervalFixture();
 packet.risk.bindings[0].maxAgeDays=2;
 const {later}=reviewPatternEpisodeContext(packet,baseline,prices,opt).evidence;
 assert.equal(later[0].interval.gained,1);assert.equal(later[1].interval.lost,1);
 assert.equal(later[1].interval.newCount,0);
 assert.equal(later[1].interval.domains.flatMap(d=>d.items).find(i=>i.id==='I10').current.status,'stale-observation');
});

import {patternSessionCoverage} from '../src/analysis/phase2-pattern-window.mjs';
test('20-7 holiday input cannot cancel a missing scheduled observation in an equal-length selection',()=>{
 const data=['2024-07-02','2024-07-04','2024-07-05'].map(date=>({date}));
 const x=patternSessionCoverage(data,patternWindow(data,{length:3}));
 assert.equal(x.expected,3);assert.deepEqual(x.missing,['2024-07-03']);assert.deepEqual(x.conflicts,['2024-07-04']);
 assert.equal(x.calendarVerified,false);
});
test('20-7 schedule coverage stops at the calendar boundary without changing the requested dates',()=>{
 const data=['2026-12-03','2026-12-04','2026-12-07','2026-12-08','2026-12-09'].map(date=>({date}));
 const r=patternWindow(data,{length:5}),x=patternSessionCoverage(data,r);
 assert.equal(x.partial,true);assert.equal(x.expected,2);assert.equal(x.last,'2026-12-04');assert.equal(r.end,'2026-12-09');
 assert.equal(patternSessionCoverage(data,patternWindow(data,{length:3})),null);
});

import './phase2-advanced-pattern-factors.test.mjs';

import {episodeChangeLedger} from '../src/analysis/phase2-pattern-window.mjs';
test('19-15 and 19-16 count interval moves once and never move a later revision to the opening',()=>{
 const {packet,baseline,prices,opt}=intervalFixture();
 const read=()=>episodeChangeLedger(reviewPatternEpisodeContext(packet,baseline,prices,opt).evidence);
 const before=read();
 assert.deepEqual(before.map(x=>x.moved),[0,1,0]);
 assert.deepEqual(before[1].domains,['R03']);
 assert.deepEqual(before.map(x=>x.releases),[0,0,1]);
 packet.risk.records=packet.risk.records.slice(0,2);
 packet.risk.records.push({...packet.risk.records[1],versionId:'other',value:80,publishedAt:'2024-01-11T01:00:00Z',availableAt:'2024-01-11T01:00:00Z'});
 const after=read();assert.deepEqual(after.slice(0,2),before.slice(0,2));
 assert.equal(after[2].revised,1);assert.equal(after[2].moved,0);
 const e=reviewPatternEpisodeContext(packet,baseline,prices,opt).evidence;
 e.later[0].topics[1].domainIds.push('R03');
 const x=episodeChangeLedger(e)[1];assert.equal(x.moved,1);
 assert.equal(x.rows.find(r=>r.id==='I10').questions.length,2);
});
test('public investment plans require both availability times and retain the precise earlier report after revision',()=>{
 const {packet,result}=contextFixture();
 const p={statementId:'first',groupId:'fixture',ticker:'NDX',plan:'synthetic',sourceUrl:'https://example.org/plan',publishedAt:'2024-01-03T00:00:00Z',availableAt:'2024-01-06T00:00:00Z'};
 const run=publicPlans=>reviewPatternContext({...packet,publicPlans},result,contextOpt).snapshots;
 const rows=run([p]);
 assert.deepEqual(rows.map(x=>x.linkedPlans[0]?.status),[undefined,'current','historical','historical','historical']);
 assert.equal(rows[4].linkedPlans[0].statementId,'first');
 assert.ok(run([{...p,statementId:'future'}]).every(x=>!x.linkedPlans.length));
 for(const override of [{groupId:'other'},{ticker:'SPX'},{sourceUrl:'javascript:void(0)'},{statementId:'unknown'},{availableAt:p.publishedAt.slice(0,10)}]){
  assert.throws(()=>run([{...p,...override}]));
 }
 assert.throws(()=>run([p,p]));
});
