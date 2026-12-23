// Offline only. Feed research/history.json via stdin. Emit aggregate counts only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const raw=readFileSync(0);
const audit=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),audit.archive.historySha256);
const data=JSON.parse(raw);
import {compareWarningDirections} from '../src/analysis/phase2-warning-review.mjs';

// Only closing prices and observation dates come from the archive.
// Synthetic signals exercise the four routing branches, never estimate performance.
const stub='a'.repeat(64);
const models=['A','B'].map(id=>({id,version:'fixture',parametersHash:stub}));
const options={consent:true,asOf:'2026-12-05T12:00:00Z'};
for(const ticker of ['NDX','SPX']){
 const rows=data.series[ticker].rows.filter(r=>r.date>='2024-01-01');
 const observations=rows.map(({date,close})=>({date,close,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}));
 for(const horizon of [5,10,20,60])for(const movePct of [3,5]){
  const variants=[];
  for(let offset=0;offset<horizon;offset++){
   const windows=[],expected=new Map();
   for(let i=offset;i+horizon<rows.length;i+=horizon){
    const {date:anchor,close}=rows[i],future=rows.slice(i+1,i+horizon+1);
    const sessions=future.map(x=>x.date);
    windows.push({anchor,sessions,inputAvailableThrough:anchor+'T21:00:00Z',issuedAt:anchor+'T22:00:00Z'});
    const first=sign=>future.findIndex(x=>sign*(x.close-close)*100>=movePct*close);
    const up=first(1),down=first(-1);
    expected.set(anchor,{up:sessions[up]??null,down:sessions[down]??null,gap:up>=0&&down>=0?Math.abs(up-down):null});
   }
   const packet=direction=>({
    format:'INVESTLAB_DIRECTIONAL_WARNING_LOCAL_V1',observations,
    plan:{ticker,mode:'historical-simulation',horizon,movePct,decisionThreshold:.5,windows,models,direction},
    issues:windows.flatMap(({anchor,issuedAt,inputAvailableThrough},i)=>models.map((m,j)=>({
     anchor,issuedAt,inputAvailableThrough,recordedAt:issuedAt,modelId:m.id,modelVersion:m.version,
     parametersHash:stub,inputHash:stub,referenceClose:rows[offset+i*horizon].close,
     probability:((i+j)&(direction==='up'?1:2)) ? .75 : .25
    })))
   });
   const r=compareWarningDirections(packet('down'),packet('up'),options);
   assert.equal(r.atIssue.n,0);
   assert.equal(r.all.n,expected.size);
   assert.equal(r.actualAlertsEnabled,false);
   for(const m of r.all.joint){
    const seen=new Set();
    for(const cell of m.cells)for(const {anchor,up,down,gap} of cell.periods){
     assert.deepEqual({up,down,gap},expected.get(anchor));
     assert.equal(cell.outcome,up?(down?'both':'up'):(down?'down':'neither'));
     assert.ok(!seen.has(anchor));
     seen.add(anchor);
    }
    assert.equal(seen.size,expected.size);
   }
   const s=r.all;
   variants.push({n:s.n,both:s.both});
   if(!offset)console.log('first',ticker,horizon,movePct,s.n,s.up.events-s.both,s.down.events-s.both,s.neither,s.both,s.upFirst,s.both-s.upFirst);
  }
  assert.equal(variants.reduce((k,x)=>k+x.n,0),rows.length-horizon);
  const range=key=>[Math.min(...variants.map(x=>x[key])),Math.max(...variants.map(x=>x[key]))];
  console.log('offsets',ticker,horizon,movePct,...range('n'),...range('both'));
 }
}
