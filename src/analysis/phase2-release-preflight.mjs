// Pure review for owner-scoped, complete release history. No DB access or rights grants.
import {summarizePrivateSourceSnapshots} from './phase2-private-source-snapshot.mjs'
import {reviewBoardM2} from './phase2-m2-archive.mjs'
import {checkTffChanges,validateTffReport} from './phase2-tff-review.mjs'
const board='INVESTLAB_BOARD_H6_RELEASES_V1'
function requireValid(ok){if(!ok)throw Error('Release preflight failed')}
function identify(p){
 if(p.format===board){
  reviewBoardM2(p,p.reviewDate)
  return p.releases.map(r=>({date:r.releaseDate,body:JSON.stringify(r.rows)}))
 }
 requireValid(p.sourceProvider==='CFTC' && p.normalizedRowsSha256)
 return [{date:p.rows[0][0],body:JSON.stringify([...p.rows].sort((a,b)=>a[1].localeCompare(b[1])))}]
}
export async function reviewIncomingRelease({history,candidate,ownerId,changeBlock}){
 requireValid(Array.isArray(history)&&history.length>0)
 summarizePrivateSourceSnapshots(history,{ownerId})
 summarizePrivateSourceSnapshots([candidate],{ownerId})
 const isBoard=candidate.payload.format===board
 const incoming=identify(candidate.payload)
 requireValid(incoming.length===1)
 const [next]=incoming
 const past=[]
 if(!isBoard)await validateTffReport(candidate,ownerId)
 for(const doc of history){
  const p=doc.payload
  requireValid((p.format===board)===isBoard)
  if(!isBoard)await validateTffReport(doc,ownerId)
  for(const r of identify(p))past.push({...r,doc})
 }
 const result=status=>({status,modelEligible:false,firstAvailableVerified:false,writePerformed:false})
 const same=past.filter(x=>x.date===next.date)
 if(same.some(x=>x.body===next.body))return result('duplicate')
 if(history.some(x=>x.document_key===candidate.document_key))return result('key-conflict')
 if(same.length)return result('correction-review')
 const latest=past.map(x=>x.date).sort().at(-1)
 if(next.date<latest)return result('backfill-review')
 const prior=past.filter(x=>x.date===latest)
 if(new Set(prior.map(x=>x.body)).size!==1)return result('prior-version-review')
 if(isBoard){
  const prev=prior[0].doc.payload.releases.at(-1)
  const after=candidate.payload.releases[0]
  const month=r=>r.rows.at(-1)[0]
  if(month(after)<=month(prev)||after.rows.at(-2)[0]!==month(prev))return result('period-review')
 }else{
  if(!changeBlock || changeBlock.from!==latest)return result('prior-report-review')
  await checkTffChanges(prior[0].doc,candidate,changeBlock,ownerId)
 }
 return result('new-content')
}
