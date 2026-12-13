import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {importLocalCoreFred} from '../scripts/import-phase2-core-fred-csv.mjs';
test('local CSV import preserves source, uses exclusive output and never verifies vintage',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'investlab-fred-'));try{
 const input=join(dir,'in.csv'),output=join(dir,'out.json'),raw='DATE,M2SL\n2026-01-01,100\n2026-02-01,.\n';
 await writeFile(input,raw);const opts={indicatorId:'I01',input,output,collectedAt:'2026-12-13T00:00:00Z',rightsConfirmed:true};
 await assert.rejects(importLocalCoreFred({...opts,rightsConfirmed:false}));
 const r=await importLocalCoreFred(opts);assert.equal(r.usableCount,1);
 const packet=JSON.parse(await readFile(output,'utf8'));assert.match(packet.observations[0].evidenceRef,/^sha256:[a-f0-9]{64}$/);
 assert.equal(packet.observations[0].firstAvailableVerified,false);assert.equal(await readFile(input,'utf8'),raw);
 await assert.rejects(importLocalCoreFred(opts));
 }finally{await rm(dir,{recursive:true,force:true});}
});
