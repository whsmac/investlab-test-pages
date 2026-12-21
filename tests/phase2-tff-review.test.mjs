import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {nextTffCheck,checkTffChanges} from '../src/analysis/phase2-tff-review.mjs'
function doc(date,n){
 const rows=[[''+date,'ES','13874A',100+n,20+n,10,5],[date,'NQ','209742',80,15,10-n,4]]
 return {user_id:'test',module:'research_reference',revision:1,document_key:date,payload:{
 format:'INVESTLAB_PRIVATE_SOURCE_SNAPSHOT_V1',scope:'private-descriptive-only',sourceProvider:'CFTC',sourceUrl:'https://www.cftc.gov/dea/futures/financial_lf.htm',
 rightsUrl:'https://www.cftc.gov/data',unit:'contracts',reportScope:'futures-only',category:'asset-manager-institutional',rightsBasis:'fixture',vintageClass:'fixture',
 publishedAt:null,verifiedAvailableAt:null,collectedAt:null,sourcePageBytesHash:null,modelEligible:false,historicalPointInTimeEligible:false,
 rowFields:['observationDate','contractRoot','contractCode','Open_Interest_All','Asset_Mgr_Positions_Long_All','Asset_Mgr_Positions_Short_All','Asset_Mgr_Positions_Spread_All'],
 normalizedRowsSha256:createHash('sha256').update(JSON.stringify(rows)).digest('hex'),rows}}
}
const a=doc('2026-12-14',0),b=doc('2026-12-16',1),delta={from:a.document_key,to:b.document_key,ES:[1,1,0,0],NQ:[0,0,-1,0]}
test('scheduled only, summer time, holiday delay, calendar boundaries',()=>{
 assert.equal(nextTffCheck('2026-12-21T00:00:00Z').koreaTime,'2026-12-24 05:30')
 assert.equal(nextTffCheck('2026-12-23T20:30:00Z').easternDate,'2026-12-30')
 const next=nextTffCheck('2026-12-31T00:00:00Z')
 assert.equal(next.holidayDelay,true);assert.equal(next.koreaTime,'2027-01-05 05:30')
 assert.equal(nextTffCheck('2027-06-18T00:00:00Z').koreaTime,'2027-06-22 04:30')
 assert.equal(nextTffCheck('2028-01-01T00:00:00Z'),null)
 assert.throws(()=>nextTffCheck('2026-12-16'))
 assert.equal('availableAt' in next,false)
})
test('report continuity requires exact signed change and owner',async()=>{
 assert.equal((await checkTffChanges(a,b,delta,'test')).verifiedChanges,8)
 await assert.rejects(checkTffChanges(a,b,delta,'other'))
 await assert.rejects(checkTffChanges(a,b,{...delta,NQ:[0,0,1,0]},'test'))
})
test('reject tampering, missing pairs, mixed dates, wrong archive, early retrieval',async()=>{
 for(const patch of [{normalizedRowsSha256:'a'.repeat(64)},{rows:[b.payload.rows[0]]},{rows:[b.payload.rows[0],a.payload.rows[1]]},
  {sourceUrl:'https://www.cftc.gov/sites/default/files/files/dea/cotarchives/2026/futures/financial_lf121426.htm'},{retrievedOn:'2026-12-15'}])
  await assert.rejects(checkTffChanges(a,{...b,payload:{...b.payload,...patch}},delta,'test'))
})
import {reviewIncomingRelease} from '../src/analysis/phase2-release-preflight.mjs'
test('preflight recognizes unchanged, corrected, missing and new TFF evidence',async()=>{
 const run=(candidate,changeBlock=delta)=>reviewIncomingRelease({history:[a],candidate,ownerId:'test',changeBlock})
 assert.equal((await run(a)).status,'duplicate')
 assert.equal((await run(b)).status,'new-content')
 assert.equal((await run(b,null)).status,'prior-report-review')
 assert.equal((await run({...b,document_key:a.document_key})).status,'key-conflict')
 assert.equal((await run({...doc(a.document_key,1),document_key:'other'})).status,'correction-review')
 await assert.rejects(run(b,{...delta,ES:[0,0,0,0]}))
})
