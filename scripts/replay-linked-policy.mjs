// Offline only. Feed research/history.json via stdin. Emit aggregate counts only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const raw=readFileSync(0);
const audit=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),audit.archive.historySha256);
const data=JSON.parse(raw);
import {prepareResearchView} from '../src/analysis/pattern-research-view.mjs';
import {makePatternCase} from '../src/analysis/pattern-knowledge-case.mjs';
import {reviewHikeCases} from '../src/analysis/phase2-rate-hike-study.mjs';
import {POLICY_PATTERN} from '../src/analysis/phase2-policy-pattern.mjs';
import {comparePolicyPricePaths,comparePolicyEnvironments,joinPolicyStudy,readPolicyStudy,matchPolicyReference,POLICY_REFERENCE_FORMAT} from '../src/analysis/phase2-policy-contrast.mjs';
const records=JSON.parse(readFileSync(new URL('../docs/phase2/fomc-source-samples-20261215.json',import.meta.url))).records.filter(r=>r.action==='hike');
const opts={consent:true,asOf:'2026-12-23T00:00:00Z'};
const risk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[],records:[]};
for(const ticker of ['NDX','SPX']){
 const {rows}=data.series[ticker],searchFrom=rows[0].date;
 const events=records.map(r=>{
  const firstAffectedDate=r.publishedAt.slice(0,10);
  const i=rows.findIndex(x=>x.date===firstAffectedDate);
  assert.ok(i>0);
  return {id:'FOMC-'+firstAffectedDate,publishedAt:r.publishedAt,sourceUrl:r.statementUrl,
   preCloseDate:rows[i-1].date,firstAffectedDate,newUpperPct:r.upperPct,previousUpperPct:r.upperPct-r.changeBp/100};
 });
 const review=reviewHikeCases({format:'INVESTLAB_POLICY_HIKE_LOCAL_V1',events},{...opts,ticker,rows});
 const ends=rows.filter((r,i)=>r.date>='2024-01-01'&&(i===rows.length-1||(['03','06','09','12'].includes(r.date.slice(5,7))&&r.date.slice(0,7)!==rows[i+1].date.slice(0,7))));
 const counts=Object.fromEntries(events.map(e=>[e.id,0]));
 let total=0;
 const stats={complete:0,pending:0,distinctAnchors:0,differentDirection:0,matchedDates:new Set()};
 const index=new Map(rows.map((r,i)=>[r.date,i]));
 function measure(start){
  const segment=rows.slice(index.get(start),index.get(start)+21);
  assert.equal(segment.length,21);
  let peak=segment[0].close,loss=0;
  for(const x of segment){
   peak=Math.max(peak,x.close);
   loss=Math.min(loss,100*(x.close-peak)/peak);
  }
  return {loss,change:100*(segment.at(-1).close-segment[0].close)/segment[0].close};
 }
 for(const {date:baseDate} of ends){
  const series={status:'ok',rows:rows.filter(r=>r.date<=baseDate),priceBasis:'index_close'};
  const result=prepareResearchView({series:{[ticker]:series},asOf:baseDate},ticker,{window:60,horizon:20,method:'price',displayCount:20,asOf:baseDate,queryEnd:baseDate,searchFrom});
  total+=result.matches.length;
  for(const [caseIndex,m] of result.matches.entries()){
   for(const e of events.filter(x=>m.start<=x.firstAffectedDate&&x.firstAffectedDate<=m.end)){
    const reference={format:POLICY_REFERENCE_FORMAT,ticker,researchId:ticker+'-'+baseDate+'-'+e.id,dataVersion:audit.archive.historySha256,caseIds:[e.id],baseDate,cutoff:opts.asOf};
    const pattern=makePatternCase(result,series.rows,{...opts,ticker,caseIndex,searchFrom}).packet;
    const input={format:POLICY_PATTERN,pattern,researchId:reference.researchId,dataVersion:reference.dataVersion,eventId:e.id};
    const comparison=comparePolicyEnvironments(review,risk,reference,opts);
    const raw=joinPolicyStudy(comparison,input,opts);
    const restored=readPolicyStudy(JSON.parse(JSON.stringify(raw)),opts);
    assert.equal(restored.linked.eventDate,e.firstAffectedDate);
    assert.equal(restored.linked.basis.kind,'hike');
    assert.equal(restored.linked.basis.evidence.length,10);
    assert.ok(restored.linked.basis.evidence.every(x=>x.relation==='unknown'));
    for(const months of [3,6,12,24,36]){
     const check=matchPolicyReference(restored.reference,{...opts,ticker,baseDate,months});
     assert.equal(check.timing.months,months);
     assert.equal(check.probability,null);
     assert.equal(check.priorEvidenceEligible,false);
    }
    counts[e.id]++;
    stats.matchedDates.add(baseDate);
    // Only after the 09 sample has been selected and the reference restored.
    const end=rows[index.get(baseDate)+20];
    if(!end){stats.pending++;continue;}
    const cutoff=new Date(Date.parse(end.date+'T12:00:00Z')+86400000).toISOString();
    const paths=comparePolicyPricePaths(review,{...reference,cutoff},rows,opts);
    assert.equal(paths.elapsed,20);
    assert.equal(paths.cases[0].status,'observed');
    for(const [anchor,path] of [[baseDate,paths.current],[e.preCloseDate,paths.cases[0]]]){
     const direct=measure(anchor);
     assert.ok(Math.abs(direct.loss-path.mddPct)<1e-8);
     assert.ok(Math.abs(direct.change-path.returnPct)<1e-8);
    }
    assert.ok(Math.abs(measure(m.end).change-m.forwardReturnPct)<1e-8);
    stats.complete++;
    if(e.preCloseDate!==m.end)stats.distinctAnchors++;
    if(Math.sign(m.forwardReturnPct)!==Math.sign(paths.cases[0].returnPct))stats.differentDirection++;
   }
  }
 }
 console.log({ticker,queries:ends.length,total,counts,...stats,matchedDates:stats.matchedDates.size});
}
