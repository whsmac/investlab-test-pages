import test from 'node:test';import assert from 'node:assert/strict';
import {validateSequential,VALIDATION_FORMAT} from '../src/analysis/phase2-sequential-validation.mjs';
const date=i=>new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10);
const data={series:{NDX:{status:'ok',rows:Array.from({length:36},(_,i)=>({date:date(i),close:[7,19,25].includes(i)?80:100}))}}};
const records=[];for(let i=0;i<36;i++){for(const id of ['I10','I13'])records.push({seriesId:id,sourceId:'synthetic',versionId:'v'+i,value:id==='I10'?i:(i===5||i===23?-1:i),observationDate:date(i),publishedAt:date(i)+'T10:00:00Z',availableAt:date(i)+'T11:00:00Z',evidenceRef:'fixture-'+i,firstAvailableVerified:true});}
const p={format:VALIDATION_FORMAT,ticker:'NDX',start:date(6),split:date(18),end:date(35),horizon:5,thresholdPct:10,outcome:'decline',baseline:{indicatorId:'I10',direction:'increasing'},additional:[{indicatorId:'I13',direction:'increasing'}],risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:['I10','I13'].map(seriesId=>({seriesId,sourceId:'synthetic',unit:'points',maxAgeDays:3})),records},hikes:null,hikeLookbackDays:null};
const opt={consent:true,asOf:'2024-04-01T00:00:00Z'};
test('non-overlapping partitions, paired confusion metrics and lead',()=>{const r=validateSequential(p,data,opt),[a,b]=r.partitions;assert.equal(r.rows.length,5);assert.equal(a.paired,2);assert.equal(b.paired,3);assert.deepEqual([a.baseline.tp,a.baseline.fp,a.baseline.tn,a.baseline.fn],[1,1,0,0]);assert.deepEqual([a.combined.tp,a.combined.fp,a.combined.tn,a.combined.fn],[0,1,0,1]);assert.equal(a.combined.missRate,1);assert.equal(a.baseline.meanLeadObservations,1);assert.equal(a.baseline.meanLeadCalendarDays,1);assert.equal(b.baseline.tp,2);assert.equal(b.combined.tp,1);assert.equal(b.combined.fn,1);assert.equal(r.modelEligible,false);assert.equal(r.calendarVerified,false);assert.equal(r.operationalAlert,false);});
test('split boundary, explicit gaps, missing vintage and same-day exclusion',()=>{const x=validateSequential({...p,split:date(17)},data,opt);assert.equal(x.partitions[0].incomplete,1);assert.ok(x.rows.filter(r=>r.part==='development').every(r=>!r.endDate||r.endDate<date(17)));const missing={...p,risk:{...p.risk,records:records.filter(r=>r.seriesId!=='I13')}};const m=validateSequential(missing,data,opt);assert.equal(m.partitions[0].paired,0);assert.equal(m.partitions[0].unknownSignal,2);assert.equal(m.partitions[0].combined.accuracy,null);const d={series:{NDX:{status:'ok',rows:data.series.NDX.rows.map((r,i)=>i===8?{...r,close:null}:r)}}};assert.ok(validateSequential(p,d,opt).partitions[0].incomplete>0);const late={...p,risk:{...p.risk,records:records.map(r=>r.observationDate>=date(6)?{...r,value:999}:r)}};assert.deepEqual(validateSequential(late,data,opt).rows[0].states,validateSequential(p,data,opt).rows[0].states);});
test('declared hike restriction and alternate rise outcome, invalid config guarded',()=>{const hikes={format:'INVESTLAB_POLICY_HIKE_LOCAL_V1',events:[{id:'h1',publishedAt:date(5)+'T19:00:00Z',previousUpperPct:1,newUpperPct:1.25,sourceUrl:'https://example.org/synthetic',preCloseDate:date(4),firstAffectedDate:date(6)}]};const r=validateSequential({...p,hikes,hikeLookbackDays:10},data,opt);assert.equal(r.hikeRestricted,true);assert.equal(r.rows.length,2);assert.ok(r.rows.every(x=>x.hikeId==='h1'));assert.equal(validateSequential({...p,outcome:'rise'},data,opt).partitions[0].baseline.tp,0);assert.throws(()=>validateSequential({...p,split:p.start},data,opt));assert.throws(()=>validateSequential(p,data,{...opt,consent:false}));assert.throws(()=>validateSequential({...p,additional:[p.baseline]},data,opt));});
const event=(i,first=i+1)=>({id:'h'+i,publishedAt:date(i)+'T19:00:00Z',previousUpperPct:1,newUpperPct:1.25,sourceUrl:'https://example.org/synthetic',preCloseDate:date(i-1),firstAffectedDate:date(first)});
const packet=(...events)=>({...p,hikes:{format:'INVESTLAB_POLICY_HIKE_LOCAL_V1',events},hikeLookbackDays:60});
test('one hike cannot supply both partitions even across disjoint windows',()=>{
 const [a,b]=validateSequential(packet(event(5)),data,opt).partitions;
 assert.deepEqual([a.paired,a.pairedHikeCount,b.paired,b.pairedHikeCount,b.excludedHikes.carryover],[2,1,0,0,3]);
 assert.equal(b.deltaAccuracy,null);
 assert.equal(b.baseline.falseAlarmRate,null);
});
test('new hike on split day only enters later grid, no fallback before first affected date',()=>{
 const r=validateSequential(packet(event(18,25),event(5)),data,opt);
 assert.deepEqual(r.partitions[1].excludedHikes,{carryover:1,pending:1});
 assert.deepEqual(r.rows.map(x=>[x.date,x.hikeId]),[[date(6),'h5'],[date(12),'h5'],[date(30),'h18']]);
 assert.equal(r.partitions[1].pairedHikeCount,1);
});
test('pre-split events unseen during development stay excluded, same-day pre-close rejected',()=>{
 assert.equal(validateSequential(packet(event(17)),data,opt).rows.length,0);
 assert.throws(()=>validateSequential(packet({...event(5),preCloseDate:date(5)}),data,opt),/매핑/);
 const r=validateSequential(packet(event(5,12)),data,opt);
 assert.equal(r.partitions[0].excludedHikes.pending,1);
 assert.equal(r.rows[0].date,date(12));
});
test('hike-balanced accuracy and single omission range separate long and short event exposure',()=>{
 const v=validateSequential({...packet(event(5),event(11)),split:date(24)},data,opt);
 const [a,b]=v.partitions;
 assert.ok(Math.abs(a.deltaAccuracy+1/3)<1e-10);
 assert.equal(a.byHike.delta,-0.5);
 assert.deepEqual(a.byHike.omissionRange,[-1,0]);
 assert.deepEqual(a.byHike.events.map(e=>[e.n,e.missed,e.lostLead]),[[1,1,1],[2,0,null]]);
 assert.equal(b.byHike.delta,null);assert.equal(b.byHike.omissionRange,null);
 assert.equal(v.modelEligible,false);
});
test('one avoided false alarm can offset a miss without hiding either',()=>{
 const risk={...p.risk,records:records.map(x=>x.seriesId==='I13'&&x.observationDate===date(11)?{...x,value:-2}:x)};
 const a=validateSequential({...packet(event(5)),risk},data,opt).partitions[0].byHike;
 assert.equal(a.delta,0);assert.equal(a.omissionRange,null);
 assert.equal(a.events[0].avoided,1);assert.equal(a.events[0].missed,1);
 assert.equal(validateSequential(p,data,opt).partitions[0].byHike,null);
});
