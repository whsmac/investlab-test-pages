import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {writeFileSync,readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {eventAnchorPacket} from '../src/analysis/market-event-anchors.mjs';
import {readSectorComparison} from '../src/analysis/phase2-sector-event-compare-review.mjs';

// Explicitly synthetic sparse Monday observations, NOT a real trading calendar.
const dates=Array.from({length:206},(_,i)=>new Date(Date.UTC(2020,0,6+i*7)).toISOString().slice(0,10));
const closes=[...Array(199).fill(100),110,80,120,125,125,125,125];
const modes=['decline','surge','weekly'];
const python=process.env.INVESTLAB_PYTHON||'python';
function inputs(ticker){
 const rows=dates.map((date,i)=>({date,close:closes[i]}));
 const data={source:'synthetic cross-module fixture',calendar:'synthetic sparse observations',
  asOf:dates.at(-1),series:{[ticker]:{status:'ok',first:dates[0],last:dates.at(-1),count:dates.length,rows}}};
 const packets=modes.map(mode=>eventAnchorPacket(data,ticker,mode));
 const anchors=[dates[199],dates[201],dates[203]];
 const series=fn=>dates.map((date,i)=>({date,value:fn(i),availableDate:date}));
 const study={format:'INVESTLAB_SECTOR_RECOVERY_LOCAL_V1',study:'dollar-em',
  definitions:{driverId:'synthetic-dollar',driverUnit:'index-points',sectorId:'synthetic-sector',
   benchmarkId:ticker,returnBasis:'price',currency:'USD'},
  plan:{cutoff:'2024-12-31',anchors,lookback:2,horizon:1,declineThreshold:5,relativeRecoveryPct:0},
  sessions:dates,driver:series(()=>100),sector:series(i=>100+i),benchmark:series(()=>100)};
 return {packets,study,anchors};
}
function run(ticker,mutation){
 const dir=mkdtempSync(path.join(tmpdir(),'sector-event-cross-'));
 try{
  const {packets,study,anchors}=inputs(ticker);
  assert.equal(packets[0].events[0].context_cutoff_date,dates[200]);
  assert.equal(packets[2].events[0].observation_date,dates[200]);
  assert.equal(packets[2].events[0].context_cutoff_date,dates[201]);
  assert.ok(packets.every(p=>p.events.length>0));
  for(const p of packets)for(const e of p.events)assert.deepEqual(Object.keys(e).sort(),['context_cutoff_date','id','kind','observation_date']);
  if(mutation)mutation(packets,study);
  const source=path.join(dir,'study.json'),dest=path.join(dir,'result.json');
  writeFileSync(source,JSON.stringify(study));
  const files=packets.map((p,i)=>{const f=path.join(dir,'events-'+i+'.json');writeFileSync(f,JSON.stringify(p));return f;});
  const res=spawnSync(python,['scripts/phase2_sector_event_compare.py',source,...files,
    '--classification','synthetic','--confirm-local-review','--output',dest],
    {encoding:'utf8',timeout:30000});
  if(mutation){assert.equal(res.status,2,res.stderr||String(res.error||''));assert.throws(()=>readFileSync(dest));return;}
  assert.equal(res.status,0,res.stderr||String(res.error||''));
  const raw=JSON.parse(readFileSync(dest,'utf8')),view=readSectorComparison(raw,{consent:true});
  const links=packets.flatMap(p=>p.events);
  const matched=links.filter(e=>anchors.includes(e.context_cutoff_date));
  const unique=new Set(matched.map(e=>e.context_cutoff_date));
  assert.equal(view.ticker,ticker);
  assert.equal(view.overall.eventLinks,links.length);
  assert.equal(view.overall.uniqueMatchedAnchors,unique.size);
  assert.equal(view.overall.includedUniqueAnchors,unique.size);
  assert.equal(view.overall.duplicateMatchedLinks,matched.length-unique.size);
  assert.equal(view.overall.unmatchedEventLinks,links.length-matched.length);
  assert.ok(view.overall.includedUniqueAnchors>0);
  assert.equal(view.overall.descriptiveRecoveryPct,100);
  const groups=Object.fromEntries(view.groups.map(g=>[g.kind,g]));
  assert.equal(groups.decline.includedUniqueAnchors,0);
  assert.equal(groups.decline.descriptiveRecoveryPct,null);
  assert.equal(groups.weekly_below.includedUniqueAnchors,1);
  assert.equal(groups.weekly_above.includedUniqueAnchors,0);
  for(const key of ['sourceIdentityVerified','actualPerformanceVerified','modelEligible','alertEligible','sharedPublicationAllowed'])assert.equal(view[key],false);
  assert.equal(raw.requests,0);assert.equal(raw.databaseWrites,0);
 }finally{rmSync(dir,{recursive:true,force:true});}
}
test('existing NDX and SPX event producer -> Python CLI -> JS display contract',()=>{for(const ticker of ['NDX','SPX'])run(ticker);});
test('mismatched index snapshot is rejected before creating an output',()=>run('NDX',packets=>{packets[1].ticker='SPX';}));
test('weekly crossing cannot be substituted for later confirmation date',()=>run('NDX',packets=>{const e=packets[2].events[0];e.context_cutoff_date=e.observation_date;}));
test('event data as-of must strictly precede study cutoff',()=>run('SPX',(packets,study)=>{study.plan.cutoff=packets[0].data_as_of;}));
