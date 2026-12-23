import test from 'node:test';import assert from 'node:assert/strict';
import {reviewInstitutionPremises,reviewRelease,findEarlierPolicyCases,reviewRiskPaths,PREMISE_FORMAT,RELEASE_FORMAT,RISK_PATH_FORMAT} from '../src/analysis/phase2-evidence-crosschecks.mjs';
const opts={consent:true,asOf:'2024-04-01T00:00:00Z'},url='https://example.org/synthetic';
const a={id:'a',groupId:'g',institution:'fixture',ticker:'SPX',publishedAt:'2024-01-01T12:00:00Z',target:'2024-12-31',precision:'day',scenario:'base',unit:'index_points',value:100,baseDate:null,baseValue:null,sourceUrl:url,sourceTitle:'synthetic'};
const b={...a,id:'b',publishedAt:'2024-02-01T12:00:00Z',value:110};
const note=(statementId,topic,premise,availableAt)=>({statementId,topic,premise,revisionReason:'declared reason',sourceUrl:url,availableAt});
test('compare same target and statement-time premises only, ambiguous publications excluded',()=>{const p={format:PREMISE_FORMAT,notes:[note('a','rates','higher','2024-01-01T10:00:00Z'),note('b','rates','lower','2024-02-01T11:00:00Z'),note('b','credit','late','2024-02-02T00:00:00Z')]};const r=reviewInstitutionPremises(p,[a,b,{...b,id:'other',target:'2025-12-31'}],opts);assert.equal(r.rows.length,1);assert.equal(r.rows[0].change,10);assert.equal(r.rows[0].premises[0].state,'changed');assert.equal(r.rows[0].premises.length,1);assert.equal(r.causalityVerified,false);assert.equal(reviewInstitutionPremises(p,[a,b,{...b,id:'duplicate'}],opts).rows.length,0);assert.throws(()=>reviewInstitutionPremises({...p,notes:[...p.notes,p.notes[0]]},[a,b],opts));});
const identity={seriesId:'fixture-cpi',period:'2024-01',unit:'percent'};
const release=(version,value,publishedAt,availableAt)=>({...identity,version,kind:version===1?'initial':'revision',value,publishedAt,availableAt,sourceUrl:url});
const plan={id:'plan',metric:'CPI',...identity,registeredAt:'2024-01-01T00:00:00Z',scheduledAt:'2024-02-01T13:30:00Z',expected:3,operator:'gte',threshold:3.2,hypothesis:'synthetic',sourceUrl:url};
const p={format:RELEASE_FORMAT,plan,consensus:{...identity,value:3.1,availableAt:'2024-02-01T13:00:00Z',sourceUrl:url},releases:[release(1,3.4,'2024-02-01T13:30:00Z','2024-02-01T13:31:00Z'),release(2,3.0,'2024-03-01T13:30:00Z','2024-03-01T13:31:00Z')],reactions:[{id:'yield',kind:'yield2y',unit:'percent',before:4,after:4.1,beforeAt:'2024-02-01T13:29:00Z',afterAt:'2024-02-01T13:35:00Z',availableAt:'2024-02-01T13:36:00Z',sourceUrl:url}],forecastChanges:[{id:'change',recordedAt:'2024-02-02T00:00:00Z',reason:'synthetic',sourceUrl:url}]};
test('initial surprise remains separate from revisions, cutoff and prerelease guards',()=>{const r=reviewRelease(p,opts);assert.ok(Math.abs(r.initial.vsExpected-.4)<1e-9);assert.ok(Math.abs(r.initial.vsConsensus-.3)<1e-9);assert.equal(r.initial.condition,true);assert.equal(r.revisions[0].condition,false);assert.ok(Math.abs(r.reactions[0].delta-10)<1e-9);assert.equal(r.forecastChanges.length,1);assert.deepEqual(reviewRelease(p,{...opts,asOf:'2024-02-02T00:00:00Z'}).initial,r.initial);assert.equal(reviewRelease(p,{...opts,asOf:'2024-02-02T00:00:00Z'}).revisions.length,0);assert.equal(reviewRelease({...p,consensus:{...p.consensus,availableAt:'2024-02-01T13:30:00Z'}},opts).consensus,null);assert.throws(()=>reviewRelease({...p,plan:{...plan,registeredAt:plan.scheduledAt}},opts));assert.throws(()=>reviewRelease({...p,releases:[p.releases[1]]},opts));assert.throws(()=>reviewRelease({...p,releases:[{...p.releases[0],unit:'points'}]},opts));});
test('prior policy case only same kind and completed prior NY day windows',()=>{const w=(endDate,observations)=>({status:'observed',endDate,observations,returnPct:1,maxDrawdownPct:-1});const c={id:'old',kind:'hold',publishedAt:'2024-01-01T18:00:00Z',status:'observed',windows:[w('2024-01-05',5),w('2024-02-01',20)],sourceUrl:url};const selected={...c,id:'now',publishedAt:'2024-02-02T01:00:00Z'};const r=findEarlierPolicyCases({cases:[c,selected,{...c,id:'cut',kind:'cut'},{...c,id:'later',publishedAt:'2024-03-01T00:00:00Z'}]},'now');assert.equal(r.length,1);assert.equal(r[0].id,'old');assert.equal(r[0].windows.length,1);assert.equal(r[0].windows[0].observations,5);});
const record=(i,value)=>({seriesId:'I13',sourceId:'synthetic',versionId:'v'+i,value,observationDate:'2024-01-0'+i,publishedAt:'2024-01-0'+i+'T12:00:00Z',availableAt:'2024-01-0'+i+'T13:00:00Z',evidenceRef:'e'+i,firstAvailableVerified:true});
const path=id=>({id,hypothesis:'synthetic hypothesis',transmission:'synthetic path',mitigation:'synthetic mitigation',positive:'synthetic alternative',conditions:[{indicatorId:'I13',direction:'increasing',role:'leading'}]});
test('shared risk evidence deduplicated across mapped paths; missing and alternative conditions preserved',()=>{const packet={format:RISK_PATH_FORMAT,cutoff:'2024-01-03T00:00:00Z',risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I13',sourceId:'synthetic',unit:'percent',maxAgeDays:30}],records:[record(1,2),record(2,3),record(3,0)]},paths:[path('ai-capex'),{...path('fed'),conditions:[{indicatorId:'I13',direction:'decreasing',role:'counter'},{indicatorId:'I08',direction:'decreasing',role:'mitigation'}]}]};const r=reviewRiskPaths(packet,opts);assert.equal(r.uniqueEvidenceCount,1);assert.equal(r.sharedEvidence.length,1);assert.deepEqual(r.paths[1].conditions.map(x=>x.state),['different','unknown']);assert.equal(r.impact,null);assert.equal(r.modelEligible,false);assert.throws(()=>reviewRiskPaths({...packet,paths:[path('oil')]},opts));assert.throws(()=>reviewRiskPaths(packet,{...opts,consent:false}));});

import {reviewInstitutionDirections,DIRECTION_FORMAT} from '../src/analysis/phase2-evidence-crosschecks.mjs';
test('589 explicit direction evidence bound to exact original, cutoff and unknown not inferred',()=>{
 const records=[a,b,...['neutral','down','missing','late','wrong','noquote','future'].map(id=>({...a,id,unit:'qualitative',value:'synthetic rising outlook',...(id==='future'?{publishedAt:'2025-01-01T00:00:00Z'}:{})}))];
 const n=(statementId,direction='up',over={})=>({statementId,direction,directionQuote:'declared synthetic direction',basis:'synthetic basis',conditions:'synthetic condition',uncertainty:'synthetic uncertainty',sourceUrl:url,availableAt:'2024-01-01T11:00:00Z',...over});
 const p={format:DIRECTION_FORMAT,notes:[n('a'),n('b',null,{directionQuote:null}),n('neutral','neutral'),n('down','down'),n('late','up',{availableAt:'2024-01-01T13:00:00Z'}),n('wrong','up',{sourceUrl:'https://example.org/other'}),n('noquote','up',{directionQuote:null}),n('future'),n('unlinked')]};
 const r=reviewInstitutionDirections(p,records,opts),at=id=>r.rows.find(x=>x.record.id===id);
 assert.deepEqual(r.counts,{up:1,neutral:1,down:1,unclassified:5});assert.equal(r.unlinkedNotes,1);assert.equal(r.futureStatements,1);
 assert.equal(at('a').evidence.conditions,'synthetic condition');assert.equal(at('b').direction,'unclassified');assert.equal(at('late').status,'late');assert.equal(at('late').evidence,null);assert.equal(at('wrong').status,'source-mismatch');assert.equal(at('noquote').direction,'unclassified');assert.equal(at('missing').status,'missing');assert.equal(r.modelEligible,false);assert.equal(r.sourceVerified,false);
 assert.throws(()=>reviewInstitutionDirections({...p,notes:[...p.notes,p.notes[0]]},records,opts));assert.throws(()=>reviewInstitutionDirections(p,records,{...opts,consent:false}));
});

import {reviewInstitutionPublishedPaths,PUBLISHED_PATH_FORMAT} from '../src/analysis/phase2-evidence-crosschecks.mjs';
test('594 source-published dated points and ranges preserve original values and refuse unrelated evidence',()=>{
 const n={statementId:'a',sourceUrl:url,availableAt:'2024-01-01T11:00:00Z',unit:'index_points',sourceQuote:'synthetic original',points:[{date:'2024-03-31',value:92},{date:'2024-12-31',value:100}],ranges:[{start:'2024-06-01',end:'2024-06-30',low:90,high:110}]};
 const packet=notes=>({format:PUBLISHED_PATH_FORMAT,notes}),run=(notes,rows=[a,b])=>reviewInstitutionPublishedPaths(packet(notes),rows,opts);
 const v=run([n]);assert.equal(v.rows[0].status,'declared-local');assert.deepEqual(v.rows[0].evidence.points,n.points);assert.deepEqual(v.rows[0].evidence.ranges,n.ranges);assert.equal(v.generatedPath,null);assert.equal(v.modelEligible,false);
 for(const [change,reason] of [[{statementId:'missing'},'unlinked'],[{sourceUrl:'https://example.org/other'},'source-mismatch'],[{availableAt:'2024-01-01T13:00:00Z'},'late-evidence'],[{points:[{date:'2025-01-01',value:100}]} ,'outside-target'],[{points:[{date:'2024-12-31',value:101}]},'target-value-mismatch'],[{ranges:[{start:'2024-12-01',end:'2024-12-31',low:101,high:120}]},'target-value-mismatch']]){const row=run([{...n,...change}]).rows[0];assert.equal(row.status,reason);assert.equal(row.evidence,null);}
 assert.throws(()=>run([n,n]));assert.throws(()=>run([{...n,points:[...n.points].reverse()}]));assert.throws(()=>run([{...n,ranges:[{start:'2024-06-01',end:'2024-06-30',low:110,high:90}]}]));
});

import {reviewInstitutionAvailability,AVAILABILITY_FORMAT} from '../src/analysis/phase2-evidence-crosschecks.mjs';
test('602 linked availability declarations never imply verified first access',()=>{
 const n={statementId:'a',sourceUrl:url,publishedAt:a.publishedAt,availableAt:'2024-01-01T13:00:00Z',evidenceRef:'synthetic acquisition evidence'};
 const run=(notes,rows=[a,b],options=opts)=>reviewInstitutionAvailability({format:AVAILABILITY_FORMAT,notes},rows,options),x=run([n]);assert.equal(x.rows[0].status,'declared-local');assert.equal(x.rows[0].evidence.availableAt,n.availableAt);assert.equal(x.rows[1].status,'missing');assert.equal(x.firstAvailabilityVerified,false);assert.equal(x.modelEligible,false);
 for(const [patch,status] of [[{sourceUrl:'https://example.org/other'},'source-mismatch'],[{publishedAt:'2024-01-01T11:00:00Z'},'publication-mismatch'],[{availableAt:'2024-01-01T11:59:59Z'},'before-publication'],[{availableAt:'2024-04-02T00:00:00Z'},'after-cutoff']]){const y=run([{...n,...patch}]).rows[0];assert.equal(y.status,status);assert.equal(y.evidence,null);}
 assert.equal(run([{...n,publishedAt:'2024-01-01T21:00:00+09:00'}]).rows[0].status,'declared-local');assert.equal(run([{...n,statementId:'other'}]).unlinkedNotes,1);assert.equal(run([n],[a,b,{...a,id:'future',publishedAt:'2024-05-01T12:00:00Z'}]).futureStatements,1);assert.throws(()=>run([n,n]));assert.throws(()=>run([n],[a,b],{...opts,consent:false}));
});


test('603 explicit allocation and industry outlook text stays separate from numerical forecast and direction',()=>{
 const n={statementId:'a',direction:null,directionQuote:null,basis:null,conditions:null,uncertainty:null,sourceUrl:url,availableAt:'2024-01-01T11:00:00Z',allocationOutlook:'synthetic equity weight 60%',industryOutlook:'synthetic semiconductor outlook'};
 const run=(note)=>reviewInstitutionDirections({format:DIRECTION_FORMAT,notes:[note]},[a,b],opts),r=run(n),x=r.rows.find(x=>x.record.id==='a');
 assert.equal(x.direction,'unclassified');assert.equal(x.record.value,a.value);assert.equal(x.evidence.allocationOutlook,n.allocationOutlook);assert.equal(x.evidence.industryOutlook,n.industryOutlook);assert.equal(r.modelEligible,false);assert.equal(r.sourceVerified,false);
 assert.equal(run({...n,sourceUrl:'https://example.org/other'}).rows.find(x=>x.record.id==='a').evidence,null);
 assert.equal(run({...n,availableAt:'2024-01-01T13:00:00Z'}).rows.find(x=>x.record.id==='a').evidence,null);
 assert.throws(()=>run({...n,allocationOutlook:60}));assert.throws(()=>run({...n,industryOutlook:''}));
 const {allocationOutlook,industryOutlook,...legacy}=n;assert.equal(run(legacy).rows.find(x=>x.record.id==='a').direction,'unclassified');assert.throws(()=>run({...legacy,allocationOutlook}));
});

test('premise evidence must match each exact source and publication time; excluded text not surfaced',()=>{
 const r=reviewInstitutionPremises({format:PREMISE_FORMAT,notes:[
  note('a','rates','unchanged','2024-01-01T12:00:00Z'),
  note('b','rates','unchanged','2024-02-01T12:00:00Z'),
  {...note('a','credit','unrelated hidden text','2024-01-01T10:00:00Z'),sourceUrl:'https://example.org/other'},
  note('b','credit','valid credit','2024-02-01T11:00:00Z'),
  note('b','growth','late hidden text','2024-02-01T12:00:01Z'),
  note('unknown','other','unlinked hidden text','2024-01-01T00:00:00Z')
 ]},[a,b],opts),x=r.rows[0];
 assert.deepEqual(x.coverage,{compared:1,changed:0,unknown:7});
 assert.deepEqual(x.topicAudit.find(v=>v.topic==='credit'),{topic:'credit',beforeStatus:'source-mismatch',afterStatus:'declared',state:'unknown'});
 assert.deepEqual(x.topicAudit.find(v=>v.topic==='growth'),{topic:'growth',beforeStatus:'missing',afterStatus:'late',state:'unknown'});
 assert.equal(x.premises.find(v=>v.topic==='credit').before,null);assert.equal(x.premises.find(v=>v.topic==='credit').after.premise,'valid credit');
 assert.doesNotMatch(JSON.stringify(r),/hidden text/);assert.equal(r.unlinkedNotes,1);assert.equal(r.causalityVerified,false);
});
test('premise binding follows each successive statement URL, not the prior publication URL',()=>{
 const next={...b,sourceUrl:'https://example.org/new'};
 const valid={format:PREMISE_FORMAT,notes:[note('a','rates','first','2024-01-01T10:00:00Z'),{...note('b','rates','revised','2024-02-01T11:00:00Z'),sourceUrl:next.sourceUrl}]};
 assert.equal(reviewInstitutionPremises(valid,[a,next],opts).rows[0].premises[0].state,'changed');
 valid.notes[1].sourceUrl=a.sourceUrl;const r=reviewInstitutionPremises(valid,[a,next],opts).rows[0];assert.equal(r.premises[0].state,'unknown');assert.equal(r.topicAudit[0].afterStatus,'source-mismatch');assert.equal(r.coverage.changed,0);
});

test('894 common UTC-month premises: group deduplication, exact scope, unknowns and down-change denominator',()=>{
 const aa={...a,id:'aa',groupId:'g2',value:120},bb={...b,id:'bb',groupId:'g2',value:100},cc={...a,id:'cc',groupId:'g3'},dd={...b,id:'dd',groupId:'g3',value:80},ee={...dd,id:'ee',publishedAt:'2024-02-02T12:00:00Z'};
 const ff={...a,id:'ff',groupId:'g4',target:'2025-12-31'},gg={...b,id:'gg',groupId:'g4',target:'2025-12-31'};
 const xxx={...a,id:'xxx',groupId:'g5'},yyy={...b,id:'yyy',groupId:'g5'},zzz={...yyy,id:'zzz',value:95};
 const n=(id,topic,premise,availableAt)=>note(id,topic,premise,availableAt);
 const ns=[n('a','rates','high',a.publishedAt),n('b','rates','lower',b.publishedAt),n('aa','rates','higher',aa.publishedAt),n('bb','rates','lower',bb.publishedAt),n('aa','credit','one',aa.publishedAt),n('bb','credit','two','2024-02-02T00:00:00Z')];
 const r=reviewInstitutionPremises({format:PREMISE_FORMAT,notes:ns},[a,b,aa,bb,cc,dd,ee,ff,gg,xxx,yyy,zzz],opts);
 const w=r.commonTopicWindows.find(x=>x.target===a.target);assert.equal(w.month,'2024-02');assert.deepEqual([w.receivedGroups,w.comparableGroups,w.downGroups],[4,2,1]);
 assert.deepEqual(w.excluded.map(x=>x.groupId).sort(),['g3','g5']);const rates=w.topics.find(x=>x.topic==='rates'),credit=w.topics.find(x=>x.topic==='credit');
 assert.deepEqual([rates.changed,rates.compared,rates.unknown,rates.downAndChanged,rates.downCompared],[2,2,0,1,1]);assert.deepEqual([credit.changed,credit.compared,credit.unknown,credit.downCompared],[0,0,2,0]);
 assert.equal(r.commonTopicWindows.length,2);assert.equal(r.sourceVerified,false);assert.equal(r.modelEligible,false);
});

const premiseReview=(notes,o=opts)=>reviewInstitutionPremises({format:PREMISE_FORMAT,notes},[a,b],o);
test('premise timing uses UTC boundaries and only revised reasons',()=>{
 const x=premiseReview([
  note('a','rates','high',a.publishedAt),
  {...note('b','rates','low','2024-01-01T21:00:00+09:00'),revisionReason:null},
  note('b','credit','tight',b.publishedAt),
  note('a','credit','hidden','2024-01-01T12:00:01Z')
 ]).rows[0];
 assert.deepEqual(x.timing[0],{topic:'rates',window:'by-previous',reasonDeclared:false,delayedPrevious:false,changed:true});
 const c=x.timing.find(t=>t.topic==='credit');
 assert.equal(c.window,'between');assert.equal(c.delayedPrevious,true);assert.equal(c.changed,false);
 assert.doesNotMatch(JSON.stringify(x),/hidden/);
});
test('premise timing hides future contents, counts and status until available',()=>{
 const future=['b','unlinked'].map(id=>note(id,'rates','hidden future text','2024-02-02T00:00:00Z'));
 const cutoff={...opts,asOf:b.publishedAt};
 assert.deepEqual(premiseReview(future,cutoff),premiseReview([],cutoff));
 const r=premiseReview(future);
 assert.equal(r.unlinkedNotes,1);assert.equal(r.rows[0].timing[0].window,'after-revision');
 assert.equal(r.rows[0].timing[0].reasonDeclared,false);
 assert.doesNotMatch(JSON.stringify(r),/hidden future text/);
});
test('premise timing excludes mismatched sources and never backfills late prior notes',()=>{
 const r=premiseReview([note('a','rates','late','2024-02-01T12:00:01Z'),{...note('b','rates','hidden',b.publishedAt),sourceUrl:'https://example.org/wrong'}]);
 const t=r.rows[0].timing[0];
 assert.equal(t.window,'unknown');assert.equal(t.delayedPrevious,false);assert.equal(t.reasonDeclared,false);
});

const market={ticker:'SPX',consent:true,rows:[{date:'2024-12-30',close:109},{date:a.target,close:108}]};
function outcome(m=market,asOf='2025-01-01T00:00:00Z',revision=b){
 return premiseReviewWithRecords([a,revision],m,asOf).rows[0].outcome;
}
function premiseReviewWithRecords(records,market,asOf){
 return reviewInstitutionPremises({format:PREMISE_FORMAT,notes:[]},records,{asOf,market,consent:true});
}
test('premise outcome uses actual target only after UTC day and separates revision timing',()=>{
 assert.deepEqual(outcome(),{status:'paired',close:108,before:8,after:2,reduction:6});
 assert.deepEqual(outcome(market,'2024-12-31T23:59:59Z'),{status:'target-not-completed'});
 assert.equal(outcome(market,undefined,{...b,publishedAt:'2024-12-31T00:00:00Z'}).status,'not-prior-day-publication');
 assert.deepEqual(outcome({...market,rows:market.rows.slice(0,1)}),{status:'target-close-missing'});
});
test('premise outcome requires matching ticker and explicit local close consent',()=>{
 for(const m of [null,{...market,consent:false},{...market,ticker:'NDX'}])assert.deepEqual(outcome(m),{status:'unlinked'});
});
test('premise outcome uses adjacent revisions without changing topic eligibility',()=>{
 const r=premiseReviewWithRecords([a,b,{...b,id:'c',value:104,publishedAt:'2024-03-01T12:00:00Z'}],market,'2025-01-01T00:00:00Z');
 assert.deepEqual(r.rows.map(x=>[x.outcome.reduction,x.coverage.unknown]),[[6,8],[-2,8]]);
});

const third={...b,id:'c',publishedAt:'2024-03-01T12:00:00Z',value:104};
const trailPacket={format:PREMISE_FORMAT,notes:[a,b,third].map(r=>note(r.id,'rates',r===b?'low':'high',r.publishedAt))};
const trailReview=(records=[third,a,b],packet=trailPacket,asOf='2025-01-01T00:00:00Z')=>reviewInstitutionPremises(packet,records,{market,asOf,consent:true});
test('premise trail captures a restored original phrase once for the same target',()=>{
 const r=trailReview();
 assert.equal(r.rows.length,2);assert.equal(r.trails.length,1);
 const t=r.trails[0];
 assert.deepEqual(t.ids,['a','b','c']);
 assert.deepEqual(t.changes[0],{topic:'rates',state:'restored',revisions:['b','c']});
 assert.deepEqual(t.outcome,{status:'paired',close:108,before:8,after:4,reduction:4});
});
test('premise trail never bridges unavailable or simultaneous middle publications',()=>{
 const gap={...trailPacket,notes:trailPacket.notes.filter(n=>n.statementId!=='b')};
 assert.deepEqual(trailReview(undefined,gap).trails[0].changes[0],{topic:'rates',state:'unknown'});
 const t=trailReview([a,b,{...b,id:'duplicate'},third]).trails[0];
 assert.equal(t.status,'conflict');assert.ok(!t.changes&&!t.outcome);
});
test('premise trail excludes target-day, future and different-scenario revisions',()=>{
 const after={...third,id:'post',publishedAt:'2024-12-31T00:00:00Z'};
 assert.equal(trailReview([a,b,after]).trails.length,0);
 assert.equal(trailReview([a,b,{...third,scenario:'other'}]).trails.length,0);
 assert.equal(trailReview(undefined,undefined,b.publishedAt).trails.length,0);
 assert.deepEqual(trailReview([a,b,third,after]).trails,trailReview().trails);
});

import {transitionCohorts,reviewPolicyTransitions,compareTransitionSigns as comparePrior} from '../src/analysis/phase2-policy-transition.mjs';
const dateAt=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10);
function historical(events,mutate=i=>100){
 const rows=Array.from({length:115},(_,i)=>({date:dateAt(i),close:mutate(i)}));
 const packet={format:'INVESTLAB_POLICY_TRANSITION_LOCAL_V1',events:events.map(i=>({
  id:String(i),kind:'hold',publishedAt:dateAt(i)+'T19:00:00Z',decisionAt:null,
  preCloseDate:dateAt(i-1),firstAffectedDate:dateAt(i),sourceUrl:url
 }))};
 const review=reviewPolicyTransitions(packet,{consent:true,ticker:'NDX',rows,asOf:'2024-06-01T00:00:00Z'});
 return findEarlierPolicyCases(review,String(events.at(-1)));
}
test('retrospective link masks same-day results and later downturns, reselecting overlaps by horizon',()=>{
 const events=[20,25,40];
 const past=historical(events);
 assert.deepEqual(past,historical(events,i=>i>=40?50:100));
 assert.deepEqual(past.map(c=>c.id),['25','20']);
 const [a,b,c,d]=transitionCohorts({cases:past})[0].windows;
 assert.deepEqual(a.available.ids,['20']);
 assert.deepEqual(a.overlaps,[{id:'25',withId:'20'}]);
 assert.deepEqual(b.available.ids,['20']);
 assert.deepEqual(c.available.ids,['20']);
 assert.equal(c.incomplete,1);assert.equal(d.incomplete,2);
 assert.equal(d.available.median,null);
 assert.deepEqual(historical([20,39])[0].windows.map(x=>x.observations),[5,10]);
});
test('ten-case limit is by recent publication, not by successful outcome',()=>{
 const past=historical([5,10,15,20,25,30,35,40,45,50,55,56],i=>i<15?90:100);
 assert.equal(past.length,10);assert.equal(past[0].id,'55');assert.deepEqual(past[0].windows,[]);
 assert.equal(past.at(-1).id,'10');
});
test('prior policy signs use pre-event closes and never advance to the selected NY day',()=>{
 const compareTransition=(mutate,fixed=false)=>comparePrior({cases:historical([25,55,80],mutate)},
  {kind:'hold',observations:5,sign:'ma',fixed});
 const trend=i=>i<30?100+i:160-i;
 const x=compareTransition(trend);
 assert.deepEqual(x.yes.ids,['25']);assert.deepEqual(x.no.ids,['55']);
 assert.deepEqual(x,compareTransition(i=>i>=80?2000:trend(i)));
 const common=compareTransition(trend,true);
 assert.equal(common.incomplete,2);assert.equal(common.medianGap,null);
});
test('missing 21st close does not imply volatility expansion and short history stays out of common sample',()=>{
 const cases=historical([20,90,100]);
 const sign=comparePrior({cases},{kind:'hold',observations:5,sign:'volatility',fixed:true});
 assert.deepEqual(sign.missing,['20']);assert.equal(sign.incomplete,1);
 assert.deepEqual(sign.no.ids,[]);assert.deepEqual(sign.yes.ids,[]);
});
test('22-10 signed misses, first supplied premise, separate reasons and revision timing',()=>{
 const notes=[note('a','rates','prior',a.publishedAt),note('b','rates','later',b.publishedAt),
  note('b','earnings','reduced',b.publishedAt),{...note('a','credit','wrong',a.publishedAt),sourceUrl:'https://example.org/x'},
  note('b','credit','later',b.publishedAt),note('b','growth','late','2024-02-02T00:00:00Z')];
 const rows=[['2024-01-30',100],['2024-01-31',105],['2024-02-02',100],['2024-02-05',94]].map(([date,close])=>({date,close})).concat(market.rows);
 const run=m=>reviewInstitutionPremises({format:PREMISE_FORMAT,notes},[a,b],{market:m,asOf:'2025-01-01T00:00:00Z',consent:true}).rows[0].diagnosis;
 const x=run({...market,rows});
 assert.deepEqual(x.signed,[-8,2]);assert.deepEqual(x.changed,['rates']);assert.deepEqual(x.newEvidence,['earnings']);
 assert.deepEqual(x.statedReasons.map(t=>t.topic),['rates','earnings','credit']);
 assert.equal(x.moves[0].prior.date,'2024-01-31');assert.equal(x.moves[1].next.date,'2024-02-05');
 assert.equal(x.causeVerified,false);assert.equal(run(null).signed,null);assert.equal(run(null).moves,null);
});
test('17-4 negative returns and declared risk frequency use comparable revisions only',()=>{
 const records=[],notes=[];
 for(const [i,before,after,mention] of [[1,1,-2,true],[2,-1,-2,false],[3,2,0,undefined],[4,5,4,true]]){
  const groupId='g'+i,common={groupId,unit:'return_pct',baseDate:'2023-12-29',baseValue:100};
  records.push({...a,...common,id:'a'+i,value:before},{...b,...common,id:'b'+i,value:after});
  const n=note('b'+i,'rates','x',i===4?'2024-02-02T00:00:00Z':b.publishedAt);
  if(mention!==undefined)n.riskMentioned=mention;
  notes.push(n);
 }
 const run=()=>reviewInstitutionPremises({format:PREMISE_FORMAT,notes},records,opts).commonTopicWindows[0];
 assert.deepEqual(run().negative,{n:4,before:1,after:2,changePP:25,growthPct:100,entrants:['b1'],exits:[]});
 assert.deepEqual(run().topics.find(t=>t.topic==='rates').risk,{checked:2,mentioned:1,unknown:2,down:1,ids:['b1']});
 records[2].value=0;assert.equal(run().negative.growthPct,null);
 notes[1].riskMentioned='false';assert.throws(run);
});

import {reviewInstitutionWarnings,DROP_FORMAT} from '../src/analysis/phase2-evidence-crosschecks.mjs';
const declaration=r=>({id:r.id,publishedAt:r.publishedAt,availableAt:r.publishedAt,sourceUrl:r.sourceUrl,warning:true,basis:'fixture'});
function warnings(statements,rows,extra={}){
 return reviewInstitutionWarnings({format:DROP_FORMAT,ticker:'SPX',threshold:5,statements},[a,{...b,value:90}],
  {...opts,market:{...market,rows:rows.map(([date,close])=>({date,close}))},...extra}).groups[0];
}
test('17-9 a downward revision after the drop is never scored as advance warning even with another drop',()=>{
 const prices=[['2024-01-18',110],['2024-01-19',100],['2024-02-05',100],['2024-02-06',90]];
 const g=warnings([declaration(a),declaration(b)],prices);
 assert.deepEqual(g.rows.map(x=>x.status),['advance','after-drop']);
 assert.equal(g.rows[0].lead,18);assert.equal(g.rows[1].lead,null);
 assert.deepEqual(g.parts.map(x=>x.rate),[1,null]);
 const s=warnings([{...declaration(a),warning:false}],prices);
 assert.deepEqual(s.rows.map(x=>x.status),['miss','unknown']);
 assert.deepEqual(s.parts.map(x=>x.rate),[0,null]);
});
test('17-9 incomplete, overlapping and unbound evidence stays out of warning denominator',()=>{
 const rows=[['2024-01-31',100],['2024-02-02',90]];
 const one=declaration(b);
 assert.equal(warnings([one],rows).rows[1].status,'overlap');
 for(const change of [{sourceUrl:'https://example.org/other'},{availableAt:'2024-02-01T12:00:01Z'},{availableAt:'2025-02-01T12:00:01Z'}]){
  const r=warnings([{...one,...change}],rows);assert.equal(r.rows[1].basis,null);assert.equal(r.parts[1].n,0);
 }
 assert.equal(warnings([one],[['2024-02-05',100],['2024-02-06',99]]).rows[1].status,'unobserved');
 assert.equal(warnings([one],rows,{asOf:'2024-02-02T00:00:00Z'}).rows[1].status,'pending');
 assert.throws(()=>warnings([one,one],rows));assert.throws(()=>warnings([one],rows,{market:null}));
});
test('21-11 synchronized downgrades preserve separate explanations and withheld later disclosures',()=>{
 const c={...a,id:'c',groupId:'other'},d={...b,id:'d',groupId:'other',value:95};
 const notes=[note('a','rates','old',a.publishedAt),note('b','rates','new','2024-02-03T00:00:00Z'),note('d','credit','credit',d.publishedAt)];
 const w=reviewInstitutionPremises({format:PREMISE_FORMAT,notes},[a,{...b,value:92},c,d],opts).commonTopicWindows[0];
 assert.equal(w.downGroups,2);
 assert.equal(w.revisions.find(x=>x.id==='b').reasons[0].current,null);
 assert.equal(w.revisions.find(x=>x.id==='d').reasons[0].current,'declared reason');
});
test('21-5 and 27-25 count one risk source across topics, revisions and divisions without losing statements',()=>{
 const c={...b,id:'c',institution:'Other',groupId:'other'},records=[a,b,c];
 const n=(r,topic,reportId,version,originId)=>({...note(r.id,topic,'x',r.publishedAt),riskMentioned:true,citation:{reportId,version,originId}});
 const notes=[n(a,'rates','r','v1','source'),n(b,'credit','r','v2','source'),n(b,'rates','r','v2','source'),n(c,'rates','q','v1','source'),
  {...note('a','growth','unknown',a.publishedAt),riskMentioned:true},
  {...n(c,'growth','q','v1','hidden'),availableAt:'2024-02-02T12:00:00Z'}];
 const run=()=>reviewInstitutionPremises({format:PREMISE_FORMAT,notes},records,opts).citations;
 const x=run();
 assert.deepEqual([x.mentions,x.distinctOrigins,x.repeatReferences,x.unlinked],[5,1,3,1]);
 assert.deepEqual(x.reports[0].versions.map(v=>v.ids),[['a'],['b']]);
 assert.equal(x.origins[0].refs.at(-1).division,'Other');
 notes[2].citation.version='another';assert.throws(run);
 notes[2].citation.version='v2';notes[2].citation.originId='';assert.throws(run);
});
