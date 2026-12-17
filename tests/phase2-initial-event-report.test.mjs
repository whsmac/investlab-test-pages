import test from 'node:test';
import assert from 'node:assert/strict';
import {initialEventReport,initialEventReportText} from '../src/analysis/phase2-initial-event-report.mjs';
const rows=Array.from({length:246},(_,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close:100+i}));
const e={id:'selected',ticker:'NDX',kind:'move',direction:'up',date:rows[239].date,lastDate:rows[241].date};
const ex=(id,date,other={})=>({id,ticker:'NDX',kind:'move',direction:'up',date,...other});
test('753 initial report is exact-event, observation-only, and excludes subsequent returns and candidate knowledge',()=>{
 const priors=[ex('old',rows[10].date),ex('new',rows[238].date),ex('overlap',rows[100].date,{confirmationDate:e.date}),ex('wrong-index',rows[237].date,{ticker:'SPX'}),ex('wrong-kind',rows[236].date,{kind:'daily-ma'}),ex('wrong-direction',rows[236].date,{direction:'down'}),ex('same',e.date),ex('future',rows[241].date),ex('ancient','1999-12-31')];
 const args={legacy:{indicators:[{id:'I10',status:'descriptive-unverified',observationDate:rows[238].date,value:99999},{id:'I08',status:'descriptive-unverified',observationDate:e.date},{id:'I01',status:'related-metric-only',observationDate:rows[1].date,documentDate:e.date}]},priorCandidates:priors,volume:{rows:[{date:e.date,status:'available',volume:200,changePct:50,baselineCount:20},{date:rows[241].date,status:'available',volume:99999}]},notebook:{connected:true,active:1,completed:2}};
 const r=initialEventReport(e,rows,239,args);
 assert.equal(r.close,339);assert.equal(r.returns[0].value,100*(339/338-1));assert.ok(Math.abs(r.averages[3].mean-219.5)<1e-9);assert.equal(r.event.identificationThrough,e.lastDate);assert.deepEqual(r.priorExamples.map(x=>x.id),['new','old']);assert.equal(r.priorCount,2);assert.equal(r.domains.length,16);assert.equal(r.domains.reduce((n,x)=>n+x.total,0),40);assert.equal(r.domains.reduce((n,x)=>n+x.candidates,0),1);assert.equal(r.domains.reduce((n,x)=>n+x.relatedOnly,0),0);assert.equal(r.volume.changePct,50);assert.deepEqual(r.notebook,{active:1,completed:2});assert.equal(r.modelEligible,false);assert.equal(r.causeVerified,false);
 const text=initialEventReportText(r);assert.match(text,/사건일 이후 확인 포함/);assert.match(text,/촉발 원인: 자동 외부 확보 없음/);assert.doesNotMatch(text,/99999/);assert.deepEqual(initialEventReport(e,rows.slice(0,240),239,args),r);
});
test('753 incomplete segment, missing data, wrong identity and pre-2000 observations fail closed',()=>{
 const x={...e,date:rows[2].date,lastDate:rows[2].date};const r=initialEventReport(x,rows.slice(2),0);assert.ok(r.returns.every(x=>x.value===null));assert.ok(r.averages.every(x=>x.mean===null));assert.equal(r.volume,null);assert.equal(r.notebook,null);assert.equal(r.priorCount,0);
 assert.throws(()=>initialEventReport(x,rows,1));assert.throws(()=>initialEventReport({...x,date:'1999-12-31'},[{date:'1999-12-31',close:10}],0));
 const old=initialEventReport({...x,date:'2000-01-01'},[{date:'1999-12-31',close:100},{date:'2000-01-01',close:110}],1);assert.equal(old.returns[0].value,null);assert.match(initialEventReportText(old),/미연결/);
});
