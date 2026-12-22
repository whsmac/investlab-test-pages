import test from 'node:test'
import assert from 'node:assert/strict'
import {reviewM2Archive,openM2Archive} from '../src/analysis/phase2-m2-archive.mjs'
import {mountM2Archive} from '../src/ui/phase2-m2-archive-panel.mjs'
const csv=(...rows)=>['period_start_date,M2SL,realtime_start_date,realtime_end_date',...rows].join('\r\n')
const early='2021-01-01,12.0,2021-02-15,2021-03-11'
const late='2021-01-01,13.0,2021-03-12,'
const files=[csv(early),csv(early,late)]
test('no revision metadata before its date, inclusive end and deduplication',()=>{
 assert.deepEqual(reviewM2Archive(files,'2021-02-14').observed,[])
 const before=reviewM2Archive(files,'2021-03-11')
 assert.deepEqual(before.observed,[{month:'2021-01',firstDate:'2021-02-15',asOfDate:'2021-02-15',first:'12.0',asOf:'12.0',versions:1}])
 const after=reviewM2Archive([...files].reverse(),'2021-03-12')
 assert.equal(after.observed[0].versions,2)
 assert.equal(after.observed[0].asOf,'13.0')
 assert.equal(after.firstAvailableVerified,false)
 assert.equal(after.modelEligible,false)
})
test('gaps, conflicting same start, overlaps, missing tail and invalid month rejected',()=>{
 for(const row of [late.replace('03-12','03-13'),late.replace('03-12','03-11'),early.replace('12.0','1.0'),early,late.replace('01-01','01-02'),late.replace('13.0','NaN')])
  assert.throws(()=>reviewM2Archive([csv(early),csv(row)],'2021-03-13'))
})
test('invalid cutoff and incomplete export day rejected',()=>{
 for(const d of ['2026-12-10','2025-02-29','1999-12-31','2021-02-15T12:00:00Z'])assert.throws(()=>reviewM2Archive(files,d))
})
test('untrusted bytes and single source blocked',async()=>{
 await assert.rejects(openM2Archive([new Blob(files)]))
 await assert.rejects(openM2Archive(files.map(x=>new Blob([x]))))
})
test('clearing invalidates a pending file read',async()=>{
 const nodes=[]
 const add=(parent,tag,textContent='')=>{
  const node={tag,textContent,setAttribute(){},replaceChildren(){}}
  nodes.push(node);return node
 }
 mountM2Archive({},add)
 const input=nodes.find(n=>n.type==='file'),output=nodes.find(n=>n.tag==='p'&&!n.textContent)
 input.files=files.map(x=>new Blob([x]))
 const pending=input.onchange()
 nodes.find(n=>n.tag==='button').onclick()
 await pending
 assert.equal(output.textContent,'')
})
import {reviewBoardM2} from '../src/analysis/phase2-m2-archive.mjs'
import {summarizePrivateSourceSnapshots} from '../src/analysis/phase2-private-source-snapshot.mjs'
function release(date,offset){
 return {releaseDate:date,sourceUrl:'https://www.federalreserve.gov/releases/h6/'+date.replaceAll('-','')+'/',publishedAt:null,verifiedAvailableAt:null,
 rows:Array.from({length:17},(_,i)=>[new Date(Date.UTC(2020,i+offset,1)).toISOString().slice(0,7),'1.0'])}
}
const packet={format:'INVESTLAB_BOARD_H6_RELEASES_V1',scope:'private-descriptive-only',sourceProvider:'Federal Reserve Board',
 rightsUrl:'https://www.federalreserve.gov/disclaimer.htm',seriesId:'H6/H6_M2/M2.M',unit:'USD billions',seasonalAdjustment:'SA',
 sourceTable:'Table 1',datePrecision:'day',historicalPointInTimeEligible:false,modelEligible:false,firstAvailableVerified:false,
 reviewDate:'2021-08-01',releases:[release('2021-06-22',0),release('2021-07-27',1)]}
packet.releases[1].rows[0][1]='2.0'
test('dated Board revision appears only on its own date, no intraday inference',()=>{
 const old=reviewBoardM2(packet,'2021-07-26'),updated=reviewBoardM2(packet,'2021-07-27')
 assert.equal(old.observed[1].value,'1.0')
 assert.equal(updated.observed[1].value,'2.0')
 assert.equal(updated.comparisons,16);assert.equal(updated.changes,1)
 assert.equal(updated.firstAvailableVerified,false)
 assert.equal(reviewBoardM2(packet,'2021-06-21').rows,0)
})
test('Board evidence is owner checked and never added to latest-level totals',()=>{
 const doc={user_id:'test',module:'research_reference',document_key:'board_h6_releases_test',revision:1,payload:packet}
 const run=d=>summarizePrivateSourceSnapshots([d],{ownerId:'test'})
 assert.equal(run(doc).storedRows,0)
 assert.throws(()=>run({...doc,user_id:'other'}))
 for(const patch of [{modelEligible:true},{seasonalAdjustment:'NSA'},{releases:[...packet.releases].reverse()},{releases:[{...packet.releases[0],sourceUrl:'bad'}]}])
  assert.throws(()=>run({...doc,payload:{...packet,...patch}}))
})
import {reviewIncomingRelease} from '../src/analysis/phase2-release-preflight.mjs'
test('new monthly releases, replay, gaps, and changed same-day evidence',async()=>{
 const wrap=(r,k)=>({user_id:'test',module:'research_reference',document_key:'board_h6_releases_'+k,revision:1,payload:{...packet,releases:[r]}})
 const [a,b]=packet.releases
 const run=r=>reviewIncomingRelease({history:[wrap(a,1)],candidate:wrap(r,2),ownerId:'test'})
 assert.equal((await run(b)).status,'new-content')
 assert.equal((await run(a)).status,'duplicate')
 assert.equal((await run({...a,rows:a.rows.map(([m])=>[m,'3.0'])})).status,'correction-review')
 assert.equal((await run(release('2021-08-01',2))).status,'period-review')
})

import {m2GrowthReview} from '../src/analysis/phase2-m2-archive.mjs'
const priorRows=csv('2020-01-01,8.0,2020-02-15,2020-12-31','2020-01-01,10.0,2021-01-01,2021-03-14','2020-01-01,12.0,2021-03-15,')
const snapshots=d=>reviewM2Archive([priorRows,csv(early,late)],d)
test('both endpoints use the same recorded date, later changes in either month remain separate',()=>{
 const before=m2GrowthReview(snapshots,'2021-03-11')
 assert.equal(before.annual[0].initialPct,20)
 assert.equal(before.annual[0].revisionPp,0)
 const mid=m2GrowthReview(snapshots,'2021-03-12')
 assert.equal(mid.annual[0].revisionPp,10)
 const r=m2GrowthReview(snapshots,'2021-03-15')
 assert.equal(r.annual[0].initialPct,20)
 assert.ok(Math.abs(r.annual[0].revisionPp-(100/12-20))<1e-10)
 assert.deepEqual(r.terms.map(x=>x.months),[3,6,12,24,36])
 assert.deepEqual(r.annual[0],r.terms[2])
 assert.equal(r.terms[1].asOfPct,null)
 assert.equal(r.modelEligible,false)
})
test('late prior-month evidence cannot backfill the first record date or turn missing into zero',()=>{
 const read=d=>reviewM2Archive([csv('2020-01-01,13.0,2021-03-15,'),csv(early,late)],d)
 const r=m2GrowthReview(read,'2021-03-15').annual[0]
 assert.equal(r.initialPct,null);assert.equal(r.asOfPct,0);assert.equal(r.revisionPp,null)
 assert.deepEqual(m2GrowthReview(read,'2000-01-01').terms,[])
})
import {renderM2Pace} from '../src/ui/phase2-m2-archive-panel.mjs'
function paceSample(values,patch={}){
 const data=values.map((value,i)=>({month:new Date(Date.UTC(2020,i,1)).toISOString().slice(0,7),firstDate:'2022-03-01',asOf:String(value)}))
 return date=>({observed:data.filter(x=>x.asOf!=='null').map(x=>({...x,asOf:date>'2022-03-01'?String(patch[x.month]??x.asOf):x.asOf}))})
}
test('pace compares both annual rates in the end month vintage and freezes the earlier reading',()=>{
 const read=paceSample([...Array(12).fill(100),100,101,103,106],{'2021-03':108})
 const before=m2GrowthReview(read,'2022-03-01').pace[0]
 const after=m2GrowthReview(read,'2022-03-02').pace[0]
 assert.deepEqual(before.current,after.initial)
 assert.deepEqual(after.initial,{previousPct:3,levelEffect:3,baseEffect:0,months:3,direction:1,stop:'missing',changePp:3,accelerationPp:1})
 assert.deepEqual(after.current,{previousPct:8,levelEffect:-2,baseEffect:0,months:1,direction:-1,stop:'different',changePp:-2,accelerationPp:-9})
 const text=[]
 renderM2Pace({},(_,tag,value)=>text.push(value),[after])
 assert.match(text.join(' '),/분류 변경 1\/1건.*가속 3개월 이상.*둔화 1개월/)
})
test('no skip across missing month, no acceleration with a single difference, zero is observed',()=>{
 const run=values=>m2GrowthReview(paceSample(values),'2022-03-01').pace[0].current
 assert.equal(run([...Array(12).fill(100),101,null,102]),null)
 const flat=run(Array(14).fill(100))
 assert.deepEqual([flat.months,flat.direction,flat.accelerationPp],[1,0,null])
 assert.equal(run(Array(60).fill(100)).stop,'limit')
 assert.equal(run(Array(60).fill(100)).months,36)
})
test('prior month revision can reverse the sign between successive first records',()=>{
 const read=date=>{
  const {observed}=paceSample([...Array(12).fill(100),110,108],{'2021-01':105})(date)
  observed.at(-1).firstDate='2022-03-02'
  if(date<'2022-03-02')observed.pop()
  return {observed}
 }
 const x=m2GrowthReview(read,'2022-03-02').pace[0]
 assert.equal(x.initial.changePp,3)
 assert.deepEqual(x.release,{from:'2022-03-01',revision:-5,difference:-2,changed:true})
 const parts=[]
 renderM2Pace({},(_,tag,t)=>parts.push(t),[x])
 assert.match(parts.join(' '),/직전 관측월 수정분 -5%p · 수정 포함 시 방향 분류 변경/)
})
test('falling comparison base can offset a decline in current levels',()=>{
 const read=paceSample([100,80,...Array(10).fill(100),100,96])
 const x=m2GrowthReview(read,'2022-03-01').pace[0]
 assert.equal(x.release,null)
 assert.ok(x.initial.levelEffect<0&&x.initial.baseEffect>0)
 assert.ok(Math.abs(x.initial.levelEffect+x.initial.baseEffect-20)<1e-9)
})
