import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
import {readLaborReadiness} from '../src/analysis/phase2-labor-sector-readiness-review.mjs';
const py=process.env.INVESTLAB_PYTHON||'python';
function generate(dir,mode){
 const script=`
import sys
sys.path.insert(0,'tests')
from test_phase2_sector_joint_labor_sources import fixture
from test_phase2_sector_joint_labor_readiness import design
from phase2_sector_joint_labor_readiness import export_readiness
d=design()
if sys.argv[2]=='boundary':
    d['periods']=[{'id':'first','start':'2024-01-01','end':'2024-01-05'},{'id':'second','start':'2024-01-08','end':'2024-01-10'}]
export_readiness(*fixture(),d,sys.argv[1],local_review_confirmed=True)
try:
    export_readiness(*fixture(),d,sys.argv[1],local_review_confirmed=True)
except FileExistsError:
    pass
else:
    raise AssertionError('overwrote private export')
`;
 const dest=path.join(dir,mode+'.json'),r=spawnSync(py,['-c',script,dest,mode],{encoding:'utf8',timeout:30000});
 assert.equal(r.status,0,r.stderr||String(r.error||'Python export failed'));return JSON.parse(readFileSync(dest,'utf8'));
}
test('actual Python readiness export passes strict JS display contract; tampered data rejected',()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'labor-readiness-'));
 try{
  const p=generate(dir,'normal'),r=readLaborReadiness(p,{consent:true});assert.equal(r.plannedCount,3);assert.equal(r.periods[0].uniqueLaborPairs,1);assert.equal(r.periods[0].sharedLaborPairsBetweenGroups,1);assert.equal(r.backtestEligible,false);
  const b=readLaborReadiness(generate(dir,'boundary'),{consent:true});assert.equal(b.crossBoundaryAnchors.length,2);assert.equal(b.outsidePeriodAnchors.length,1);
  assert.throws(()=>readLaborReadiness(p));
  for(const mutate of [x=>x.actualPerformanceVerified=true,x=>x.periods[0].includedAnchors++,x=>x.periods[0].sharedLaborPairsBetweenGroups=0,x=>x.periods[0].groups.control.declaredMinimumMet=true,x=>x.periods[0].outcomes=[],x=>x.outsidePeriodAnchors=['2024-01-04'],x=>x.sectorIds.push(x.benchmarkId),x=>{const a=x.periods[0];a.groups['peak-signal'].uniqueLaborPairs=0;a.groups['peak-signal'].repeatedAnchors=a.groups['peak-signal'].anchors;a.sharedLaborPairsBetweenGroups=0;}]){
   const x=structuredClone(p);mutate(x);assert.throws(()=>readLaborReadiness(x,{consent:true}));
  }
 }finally{rmSync(dir,{recursive:true,force:true});}
});
