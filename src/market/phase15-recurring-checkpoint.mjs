// Metadata only: never accesses source data, Supabase, credentials or raw observations.
// Checkpoints describe exact readback/comparison evidence, NOT continuous historical coverage.
import {OFFICIAL_RECURRING} from './phase15-recurring-policy.mjs';
import {officialUrl,verifiedRecurringReceipts,verifiedOneTimeReceipts,h41NotDueEvidence} from './phase15-recurring-status.mjs';
import {BOK_MEMORY_GROUP} from './phase15-bok-memory-policy.mjs';
import {Z1_MARGIN_GROUP} from './phase15-z1-margin-policy.mjs';
import {btcSourceWindow,BTC_GROUP} from './phase15-coinmetrics-policy.mjs';
import {repoSourceWindow,REPO_GROUP} from './phase15-nyfed-repo-policy.mjs';
import {sofrSourceWindow} from './phase15-nyfed-sofr-policy.mjs';
import {RECURRING_EVENTS} from './phase15-recurring-events.mjs';
import {validDay} from './phase15-model.mjs';
const publication=new Set(['h41','cpi','ppi','pce',BOK_MEMORY_GROUP,Z1_MARGIN_GROUP]);
const basis=g=>publication.has(g)?'publication':'observation';
const iso=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(s)&&validDay(s.slice(0,10))&&Number(s.slice(11,13))<24&&Number(s.slice(14,16))<60&&Number(s.slice(17,19))<60&&Number.isFinite(Date.parse(s));
const kst=s=>new Date(Date.parse(s)+9*3600000).toISOString().slice(0,10);
const period=s=>validDay(s)||typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const max=xs=>xs.filter(Boolean).sort().at(-1)??null;
const min=xs=>xs.every(Boolean)?[...xs].sort()[0]:null;
const exactSource=(g,url,cycle)=>{
 if(!officialUrl(g,url))return false;
 if(g==='h41')return url.endsWith('/'+cycle.replaceAll('-','')+'/');
 if(g==='treasury')return url.endsWith('='+cycle.slice(0,7).replace('-',''));
 const window=g===BTC_GROUP?btcSourceWindow(url):g===REPO_GROUP?repoSourceWindow(url):g==='nyfed-sofr'?sofrSourceWindow(url):null;
 return !window||window.first<=cycle&&cycle<=window.last;
};
const oldBls=(g,cycle)=>g==='cpi'&&cycle==='2026-12-10'||g==='ppi'&&cycle==='2026-12-15';
function cycleOf(g,r){
 // Recurring rows enter here only from the now shared verified receipt contract.
 // A correction-only edition can evidence a comparison through releaseId, without
 // asserting a new observation: lastObservation is calculated separately.
 if(r.recurring)return r.releaseId;
 if(basis(g)==='publication')return validDay(r.publishedOn)?r.publishedOn:null;
 return validDay(r.last)?r.last:null;
}
export function recurringCheckpoint({knownAt,receipts,oneTimeReceipts,events=RECURRING_EVENTS}={}){
 if(!iso(knownAt))throw Error('검증 기준 UTC 시각 필요');
 const today=kst(knownAt),groups={};
 for(const [id,spec] of Object.entries(OFFICIAL_RECURRING)){
  const g=spec.group;
  const group=groups[g]??={basis:basis(g),lanes:[]};
  const recurring=verifiedRecurringReceipts(id,{knownAt,receipts});
  for(const variant of Object.keys(spec.series)){
   const one=verifiedOneTimeReceipts(id,variant,{knownAt,receipts:oneTimeReceipts});
   const rec=recurring.filter(r=>r.variant===variant);
   const stored=[...one,...rec].filter(r=>period(r.last)&&r.last<=today&&
    (r.publishedOn===null||validDay(r.publishedOn)&&r.publishedOn<=today));
   const cycles=stored.map(r=>({cycle:cycleOf(g,r),at:r.recurring?r.collectedAt:null,kind:'stored',r}))
    .filter(x=>x.cycle&&exactSource(g,x.r.url,x.cycle));
   const scoped=events.filter(e=>e?.group===g&&(!Object.hasOwn(e,'itemId')||e.itemId===id)&&
    (!Object.hasOwn(e,'variant')||e.itemId===id&&e.variant===variant)&&validDay(e.releaseId)&&validDay(e.checkedOn)&&e.checkedOn<=today&&
    (e.at===null||iso(e.at)&&Date.parse(e.at)<=Date.parse(knownAt)&&kst(e.at)===e.checkedOn)&&exactSource(g,e.sourceUrl,e.releaseId));
   // Exact unchanged event per item/variant requires earlier actual storage. A group
   // event or a success without a matching receipt cannot advance ANY checkpoint.
   for(const e of scoped){
    if(e.status!=='duplicate'||e.reason!=='official-release-unchanged'||e.itemId!==id||e.variant!==variant||!e.at||e.releaseId>e.checkedOn)continue;
    if(!stored.some(r=>r.recurring?Date.parse(r.collectedAt)<=Date.parse(e.at):e.checkedOn>'2026-12-27'))continue;
    cycles.push({cycle:e.releaseId,at:e.at,kind:'unchanged'});
   }
   const unresolved=[...new Set(scoped.filter(e=>['failed','delayed','definition-changed'].includes(e.status)&&
    !cycles.some(x=>x.cycle===e.releaseId&&x.at&&e.at&&Date.parse(x.at)>Date.parse(e.at))&&
    // Specific historical H41 event was superseded by the recorded calendar correction.
    !(g==='h41'&&e.releaseId==='2026-12-24'&&e.checkedOn==='2026-12-27'&&e.at===null&&e.reason==='official-release-unconfirmed'&&!Object.hasOwn(e,'itemId')&&!Object.hasOwn(e,'variant')&&events.some(x=>h41NotDueEvidence(x)&&x.supersedesReleaseId===e.releaseId&&Date.parse(x.at)<=Date.parse(knownAt)))).map(e=>e.releaseId))].sort();
   const evidenced=[...new Set(cycles.map(x=>x.cycle))].filter(c=>!unresolved.includes(c)).sort();
   group.lanes.push({id,variant,latestCycle:max(evidenced),lastObservation:max(stored.map(r=>r.last)),evidenced,unresolved,
    // Old BLS receipts do not assert original publication dates. Check the existing
    // snapshot if evaluating its known pre-recurring baseline; never synthesize a date.
    baselineObservation:one.length?max(one.map(r=>r.last)):null});
  }
 }
 // Old observations/corrections are not silently skipped by a later group watermark.
 const lastSeen=Object.fromEntries(Object.entries(groups).map(([g,v])=>[g,min(v.lanes.map(l=>l.latestCycle))]));
 return {knownAt,itemCount:Object.keys(OFFICIAL_RECURRING).length,laneCount:Object.values(groups).reduce((n,g)=>n+g.lanes.length,0),lastSeen,groups};
}
// Candidates are operator-confirmed actual published metadata, not dates from a
// calendar. This plan is advisory; source/definition/rights and actual history
// comparison must still pass the existing writer before ANY append.
export function planConfirmedReleases(checkpoint,candidates=[]){
 if(!Array.isArray(candidates))throw Error('공표 확인 배열 필요');
 const seen=new Set();
 return candidates.map(c=>{
  const g=checkpoint.groups[c?.group];
  if(!g||seen.has(c.group)||c.confirmed!==true||c.basis!==g.basis||!validDay(c.cycle)||
   !iso(c.confirmedAt)||Date.parse(c.confirmedAt)>Date.parse(checkpoint.knownAt)||c.cycle>kst(c.confirmedAt)||
   !exactSource(c.group,c.sourceUrl,c.cycle)||!period(c.observation)||c.observation>c.cycle||
   (g.basis==='observation'&&c.observation!==c.cycle))throw Error('실제 공표/관측 메타데이터 확인 필요');
  seen.add(c.group);
  const lanes=g.lanes.map(l=>{
   let action;
   if(l.unresolved.includes(c.cycle))action='inspect-unresolved';
   else if(l.evidenced.includes(c.cycle))action=l.lastObservation&&l.lastObservation>=c.observation?'already-evidenced':'coverage-review';
   else if(oldBls(c.group,c.cycle))action='baseline-review';
   else if(l.latestCycle&&c.cycle<l.latestCycle)action='historical-gap-review';
   else action='compare-new-cycle';
   return {id:l.id,variant:l.variant,action};
  });
  return {group:c.group,cycle:c.cycle,lanes,compareOnce:lanes.some(l=>l.action==='compare-new-cycle')};
 });
}
