// Factual schedule snapshot only. Never set an availability timestamp from this table.
import {summarizePrivateSourceSnapshots} from './phase2-private-source-snapshot.mjs'
import {parseResearchInstant} from './phase2-common-contracts.mjs'
export const scheduleSource='https://www.cftc.gov/MarketReports/CommitmentsofTraders/ReleaseSchedule/index.htm'
const calendar=[
 '16 18 23 30','04* 06 08 13 15 20 22 27 29','03 05 10 12 17 19 24 26',
 '03 05 10 12 17 19 24 26 31','02 07 09 14 16 21 23 28 30','05 07 12 14 19 21 26 28',
 '02 04 09 11 16 21* 23 25 30','02 07 09 14 16 21 23 28 30','04 06 11 13 18 20 25 27',
 '01 03 08 10 15 17 22 24 29','01 06 08 13 15 20 22 27 29','03 05 10 15* 17 19 24 29*',
 '01 03 08 10 15 17 22 27* 29'
]
const eastern=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'2-digit',hourCycle:'h23'})
const slots=calendar.flatMap((month,i)=>month.split(' ').map(token=>{
 const date=(i?'2027-'+String(i).padStart(2,'0'):'2026-12')+'-'+token.slice(0,2)
 const utc=Date.parse(date+'T15:30:00Z')
 const scheduled=utc+(15-Number(eastern.format(utc)))*3600000
 return {date,scheduled,delayed:token.endsWith('*')}
}))
export function nextTffCheck(asOf){
 const at=parseResearchInstant(asOf)
 if(at===null)throw Error('Explicit instant required')
 if(at<Date.parse('2026-12-16T00:00:00-05:00'))return null
 const slot=slots.find(s=>s.scheduled>at)
 if(!slot)return null
 return {easternDate:slot.date,koreaTime:new Date(slot.scheduled+9*3600000).toISOString().slice(0,16).replace('T',' '),
  holidayDelay:slot.delayed,scheduledOnly:true,modelEligible:false}
}
function check(ok){if(!ok)throw Error('TFF report evidence mismatch')}
async function validate(doc,ownerId){
 const p=doc.payload
 check(p.sourceProvider==='CFTC' && p.reportScope==='futures-only' && p.rows.length===2)
 const summary=summarizePrivateSourceSnapshots([doc],{ownerId})
 check(summary.series.ES?.storedRows===1 && summary.series.NQ?.storedRows===1)
 const bytes=new TextEncoder().encode(JSON.stringify(p.rows))
 const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes)
 check(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')===p.normalizedRowsSha256)
 return new Map(p.rows.map(row=>[row[1],row]))
}
// Supply the published change block independently of the two stored position tables.
export async function checkTffChanges(previous,current,block,ownerId){
 const before=await validate(previous,ownerId),after=await validate(current,ownerId)
 check(previous.document_key!==current.document_key && block.from<block.to)
 for(const root of ['ES','NQ']){
  const a=before.get(root),b=after.get(root),delta=block[root]
  check(a[0]===block.from && b[0]===block.to && Array.isArray(delta) && delta.length===4)
  for(let i=0;i<4;i++)check(Number.isSafeInteger(delta[i]) && b[i+3]-a[i+3]===delta[i])
 }
 return {verifiedChanges:8,firstAvailableVerified:false,modelEligible:false}
}
export async function validateTffReport(doc,ownerId){await validate(doc,ownerId);return true}
