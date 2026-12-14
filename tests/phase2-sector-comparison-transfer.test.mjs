import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import path from 'node:path';
import {readSectorComparison} from '../src/analysis/phase2-sector-event-compare-review.mjs';

const py=process.env.INVESTLAB_PYTHON||'python';
function generate(directory,mode){
 const script=`
import json,sys
from pathlib import Path
sys.path.insert(0,'tests')
from test_phase2_sector_event_compare import SectorEventCompareTests
from phase2_sector_event_compare import export_comparison
c=SectorEventCompareTests()
c.setUp()
try:
    if sys.argv[2]=='missing':
        c.p['sector'][4]['value']=None
    elif sys.argv[2]=='empty':
        c.e['events']=[]
        c.f['events']=[]
    c.run_compare()
    export_comparison(c.src,[c.root/'0.json',c.root/'1.json'],Path(sys.argv[1]),
                      classification='synthetic',local_review_confirmed=True)
finally:
    c.doCleanups()
`;
 const dest=path.join(directory,mode+'.json'),r=spawnSync(py,['-c',script,dest,mode],{encoding:'utf8',timeout:30000});
 assert.equal(r.status,0,r.stderr||String(r.error||'Python export failed'));
 return JSON.parse(readFileSync(dest,'utf8'));
}
test('actual Python comparison export is accepted by JS screen contract',()=>{
 const d=mkdtempSync(path.join(tmpdir(),'sector-transfer-'));
 try{
  for(const mode of ['normal','missing','empty']){
   const p=generate(d,mode),r=readSectorComparison(p,{consent:true});
   assert.deepEqual(r.overall,p.overall);assert.equal(r.modelEligible,false);
   assert.equal(r.actualPerformanceVerified,false);assert.equal(r.sharedPublicationAllowed,false);
   if(mode==='normal'){assert.equal(r.overall.uniqueMatchedAnchors,2);assert.equal(r.overall.duplicateMatchedLinks,1);assert.equal(r.anchorsInMultipleKinds,1);}
   if(mode==='missing'){assert.equal(r.overall.excludedMatchedAnchors,1);assert.equal(r.overall.includedUniqueAnchors,1);}
   if(mode==='empty'){assert.equal(r.overall.includedUniqueAnchors,0);assert.equal(r.overall.descriptiveRecoveryPct,null);}
   assert.throws(()=>readSectorComparison({...p,actualPerformanceVerified:true},{consent:true}));
  }
 }finally{rmSync(d,{recursive:true,force:true});}
});
