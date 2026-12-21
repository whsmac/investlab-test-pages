import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {historySQL,prepareRelease} from '../scripts/prepare-private-release.mjs'
function fixture(d,n){
 const rows=[[d,'ES','13874A',100+n,20,10,5],[d,'NQ','209742',100,30,20,5]]
 const digest=createHash('sha256').update(JSON.stringify(rows)).digest('hex')
 const payload={format:'INVESTLAB_PRIVATE_SOURCE_SNAPSHOT_V1',scope:'private-descriptive-only',sourceProvider:'CFTC',sourceUrl:'https://www.cftc.gov/dea/futures/financial_lf.htm',rightsUrl:'https://www.cftc.gov/data',unit:'contracts',reportScope:'futures-only',category:'asset-manager-institutional',rightsBasis:'test',vintageClass:'test',publishedAt:null,verifiedAvailableAt:null,collectedAt:null,retrievedOn:'2026-12-21',sourcePageBytesHash:null,modelEligible:false,historicalPointInTimeEligible:false,rowFields:['observationDate','contractRoot','contractCode','Open_Interest_All','Asset_Mgr_Positions_Long_All','Asset_Mgr_Positions_Short_All','Asset_Mgr_Positions_Spread_All'],normalizedRowsSha256:digest,rows}
 return {user_id:'b'.repeat(64),module:'research_reference',revision:1,document_key:'tff_release_'+d.replaceAll('-','')+'_'+digest.slice(0,12),payload}
}
const prev=fixture('2026-12-14',0),current=fixture('2026-12-16',1)
const input={source:'TFF',history:[prev],payload:current.payload,checkedOn:'2026-12-21',rightsConfirmed:true,officialReportConfirmed:true,changeBlock:{from:'2026-12-14',to:'2026-12-16',ES:[1,0,0,0],NQ:[0,0,0,0]}}
test('new candidate produces guarded insert and exact readback, never an update',async()=>{
 const p=await prepareRelease(input)
 assert.equal(p.status,'new-content')
 assert.match(p.insertSQL,/isolation level serializable/)
 assert.match(p.insertSQL,/snapshot.docs=/)
 assert.match(p.insertSQL,/on conflict do nothing/)
 assert.doesNotMatch(p.insertSQL,/\b(update|delete|truncate)\b/i)
 assert.ok(p.verifySQL.includes(current.document_key))
 assert.ok(p.verifySQL.includes('d.payload='))
})
test('no SQL for duplicate, correction, incomplete predecessor',async()=>{
 const history=[prev,current]
 assert.deepEqual(await prepareRelease({...input,history}),{status:'duplicate'})
 assert.deepEqual(await prepareRelease({...input,history,payload:fixture('2026-12-16',2).payload}),{status:'correction-review'})
 assert.deepEqual(await prepareRelease({...input,changeBlock:null}),{status:'prior-report-review'})
})
test('reject source expansion, owner mixing, extra data, false rights or date',async()=>{
 assert.throws(()=>historySQL('13F'))
 for(const patch of [{history:[]},{history:[prev,{...current,user_id:'c'.repeat(64)}]},{rightsConfirmed:false},{officialReportConfirmed:false},{source:'M2'},{checkedOn:'2026-12-20'},{payload:{...current.payload,extra:'not approved'}},{payload:{...current.payload,publishedAt:'2026-12-18T20:30:00Z'}}])
  await assert.rejects(prepareRelease({...input,...patch}))
})
test('Board wrapper requires consecutive reference months and exact document shape',async()=>{
 const release=(releaseDate,start)=>({releaseDate,sourceUrl:'https://www.federalreserve.gov/releases/h6/'+releaseDate.replaceAll('-','')+'/',publishedAt:null,verifiedAvailableAt:null,rows:Array.from({length:17},(_,i)=>[new Date(Date.UTC(2020,i+start,1)).toISOString().slice(0,7),'1.0'])})
 const payload={format:'INVESTLAB_BOARD_H6_RELEASES_V1',scope:'private-descriptive-only',sourceProvider:'Federal Reserve Board',rightsUrl:'https://www.federalreserve.gov/disclaimer.htm',seriesId:'H6/H6_M2/M2.M',unit:'USD billions',seasonalAdjustment:'SA',sourceTable:'Table 1',datePrecision:'day',historicalPointInTimeEligible:false,modelEligible:false,firstAvailableVerified:false,reviewDate:input.checkedOn,releases:[release('2021-07-27',1)]}
 const history=[{...prev,document_key:'board_h6_releases_prior',payload:{...payload,releases:[release('2021-06-22',0)]}}]
 const x={...input,source:'M2',history,payload}
 assert.equal((await prepareRelease(x)).status,'new-content')
 await assert.rejects(prepareRelease({...x,payload:{...payload,releases:[{...payload.releases[0],extra:true}]}}))
})
import {makeCandidate} from '../scripts/prepare-private-release.mjs'
test('minimal input computes TFF hash, leaves publication unknown and ignores extra fields',async()=>{
 const payload=makeCandidate({...input,sourceUrl:current.payload.sourceUrl,rows:current.payload.rows,privateNote:'omit'})
 assert.equal(payload.normalizedRowsSha256,current.payload.normalizedRowsSha256)
 assert.equal(payload.publishedAt,null)
 assert.equal(payload.verifiedAvailableAt,null)
 assert.equal('privateNote' in payload,false)
 assert.equal((await prepareRelease({...input,payload})).status,'new-content')
})
