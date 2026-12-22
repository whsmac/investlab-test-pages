// Local ALFRED day-level review only. Never convert date boundaries to release instants.
const hashes=new Set([
 '043bcbba0f7bee3ef91cee9280999da01a910220805f9085dc101a1e1dd0dc19',
 '371500a548c9bd546289a2751889ab79696dac47961bf46ec302ffbb2ad26461'
])
export const archiveEnd='2026-12-09' // last full day before the supplied exports were created
function requireValid(ok){if(!ok)throw Error('M2 보관본의 파일·기간·중복 또는 자료 형식을 확인하세요.')}
function day(d){
 requireValid(typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d)
 return Date.parse(d)/86400000
}
export function reviewM2Archive(csvs,cutoff){
 return compileArchive(csvs)(cutoff)
}
function compileArchive(csvs){
 requireValid(Array.isArray(csvs) && csvs.length===2)
 const months=new Map()
 for(const csv of csvs){
  const lines=csv.trimEnd().split(/\r?\n/)
  requireValid(lines.shift()==='period_start_date,M2SL,realtime_start_date,realtime_end_date' && lines.length)
  for(const line of lines){
   const fields=line.split(',')
   requireValid(fields.length===4)
   const [date,value,start,end]=fields
   day(date)
   requireValid(date.endsWith('-01'))
   if(date<'2000-01-01') continue
   requireValid(day(start)>day(date) && start.slice(0,7)>date.slice(0,7) && (!end||day(end)>=day(start)) &&
    /^\d+(?:\.\d+)?$/.test(value) && Number.isFinite(Number(value)) && Number(value)>0)
   const versions=months.get(date)??new Map()
   const prior=versions.get(start)
   requireValid(!prior || (prior.end===end && prior.value===value))
   versions.set(start,{start,end,value})
   months.set(date,versions)
  }
 }
 const chains=[]
 for(const [date,map] of months){
  const chain=[...map.values()].sort((a,b)=>a.start.localeCompare(b.start))
  for(let i=1;i<chain.length;i++)requireValid(day(chain[i-1].end)+1===day(chain[i].start))
  requireValid(chain.at(-1).end==='')
  chains.push([date,chain])
 }
 return cutoff=>{
 day(cutoff)
 requireValid(cutoff>='2000-01-01' && cutoff<=archiveEnd)
 const observed=[]
 for(const [date,chain] of chains){
  const known=chain.filter(v=>v.start<=cutoff)
  if(!known.length)continue
  const first=known[0],last=known.at(-1)
  observed.push({month:date.slice(0,7),firstDate:first.start,asOfDate:last.start,first:first.value,asOf:last.value,versions:known.length})
 }
 observed.sort((a,b)=>a.month.localeCompare(b.month))
 return {cutoff,observed,firstAvailableVerified:false,modelEligible:false}
 }
}
export async function openM2Archive(files){
 requireValid(files.length===2)
 const seen=new Set(),csvs=[]
 for(const f of files){
  requireValid(f.size>0 && f.size<=600000)
  const bytes=await f.arrayBuffer()
  const hash=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
  requireValid(hashes.has(hash)&&!seen.has(hash))
  seen.add(hash)
  csvs.push(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
 }
 return compileArchive(csvs)
}

// Keep the Board's dated releases separate from current levels and ALFRED exports.
export function reviewBoardM2(p,cutoff){
 day(cutoff)
 requireValid(p?.format==='INVESTLAB_BOARD_H6_RELEASES_V1' && p.scope==='private-descriptive-only' &&
  p.sourceProvider==='Federal Reserve Board' && p.rightsUrl==='https://www.federalreserve.gov/disclaimer.htm' &&
  p.seriesId==='H6/H6_M2/M2.M' && p.unit==='USD billions' && p.seasonalAdjustment==='SA' &&
  p.sourceTable==='Table 1' && p.datePrecision==='day' && p.modelEligible===false &&
  p.historicalPointInTimeEligible===false && p.firstAvailableVerified===false &&
  Array.isArray(p.releases) && p.releases.length>0)
 day(p.reviewDate)
 requireValid(cutoff<=p.reviewDate)
 let previous='',lastMonth='',releases=0,rows=0,comparisons=0,changes=0
 const latest=new Map()
 const ordinal=m=>Number(m.slice(0,4))*12+Number(m.slice(5))
 for(const report of p.releases){
  const d=report.releaseDate
  day(d)
  requireValid(d>previous && d<=p.reviewDate && report.sourceUrl==='https://www.federalreserve.gov/releases/h6/'+d.replaceAll('-','')+'/' &&
   report.publishedAt===null && report.verifiedAvailableAt===null && Array.isArray(report.rows) && report.rows.length===17)
  previous=d
  let prior=''
  for(const row of report.rows){
   requireValid(Array.isArray(row)&&row.length===2)
   const [m,v]=row
   requireValid(typeof m==='string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m) && m>= '2000-01' && m<d.slice(0,7) &&
    (!prior||ordinal(m)===ordinal(prior)+1) && typeof v==='string' && /^\d+\.\d$/.test(v) && Number.isFinite(+v) && +v>0)
   prior=m
   if(d>cutoff)continue
   if(latest.has(m)){
    comparisons++
    if(latest.get(m).value!==v)changes++
   }
   latest.set(m,{month:m,value:v,releaseDate:d})
   rows++
  }
  requireValid(!lastMonth||ordinal(prior)===ordinal(lastMonth)+1)
  lastMonth=prior
  if(d<=cutoff)releases++
 }
 return {releases,rows,comparisons,changes,observed:[...latest.values()],modelEligible:false,firstAvailableVerified:false}
}

// Compare the same pair of calendar months in two archived snapshots.
// Never mix the first stored values of two unrelated release dates.
export function m2GrowthReview(read,cutoff){
 const current=read(cutoff).observed
 const byMonth=new Map(current.map(x=>[x.month,x]))
 const cache=new Map()
 const recent=current.slice(-36).reverse()
 function growth(row,n){
  const d=new Date(row.month+'-01T00:00:00Z')
  d.setUTCMonth(d.getUTCMonth()-n)
  const start=d.toISOString().slice(0,7)
  const end=row.month,recordDate=row.firstDate
  const base={months:n,start,end,recordDate,initialPct:null,asOfPct:null,revisionPp:null}
  if(start<'2000-01'||!byMonth.has(start))return base
  const pct=(a,b)=>{
   if(!a||!b)return null
   const change=100*((Number(b.asOf)-Number(a.asOf))/Number(a.asOf))
   return Number.isFinite(change)?change:null
  }
  const asOfPct=pct(byMonth.get(start),row)
  if(!cache.has(recordDate))cache.set(recordDate,new Map(read(recordDate).observed.map(x=>[x.month,x])))
  const first=cache.get(recordDate)
  const initialPct=pct(first.get(start),first.get(end))
  const revisionPp=initialPct===null||asOfPct===null?null:asOfPct-initialPct
  return {...base,initialPct,asOfPct,revisionPp:Number.isFinite(revisionPp)?revisionPp:null}
 }
 const annual=recent.map(r=>growth(r,12))
 const pace=annual.map((a,i)=>{
  const first=cache.get(a.recordDate)
  const initial=measureM2Pace(first,a.end)
  const current=measureM2Pace(byMonth,a.end)
  const prior=annual[i+1]
  let release=null
  // Comparing first records is distinct from measuring the slope within one vintage.
  if(initial&&prior&&prior.initialPct!==null&&a.initialPct!==null&&prior.recordDate<a.recordDate&&
     day(a.end+'-01')-day(prior.end+'-01')<=31){
   const difference=a.initialPct-prior.initialPct
   const revision=initial.previousPct-prior.initialPct
   requireValid(Math.abs(difference-initial.changePp-revision)<=1e-9*Math.max(1,Math.abs(difference),Math.abs(revision)))
   release={from:prior.recordDate,difference,revision,changed:paceSign(difference)!==initial.direction}
  }
  return {month:a.end,recordDate:a.recordDate,initial,current,release}
 })
 return {cutoff,recent,terms:recent.length?[3,6,12,24,36].map(n=>growth(recent[0],n)):[],
  annual,pace,firstAvailableVerified:false,modelEligible:false}
}

// Both year-on-year rates in a difference use the very same vintage.
// Do not bridge an absent calendar month or treat a revised month as a new one.
const paceSign=x=>Math.abs(x)<=1e-9?0:Math.sign(x)
function measureM2Pace(snapshot,month){
 if(!snapshot)return null
 const [year,m]=month.split('-').map(Number)
 function annualAt(offset){
  const date=n=>new Date(Date.UTC(year,m-1-offset-n,1)).toISOString().slice(0,7)
  const a=Number(snapshot.get(date(12))?.asOf),b=Number(snapshot.get(date(0))?.asOf)
  if(!Number.isFinite(a)||!Number.isFinite(b)||a<=0||b<=0)return null
  const rate=100*((b-a)/a)
  return Number.isFinite(rate)?rate:null
 }
 let previous=annualAt(0),direction=null,months=0,changePp=null,accelerationPp=null,stop='limit'
 if(previous===null)return null
 const previousPct=annualAt(1)
 for(let i=1;i<=36;i++){
  const earlier=annualAt(i)
  if(earlier===null){stop='missing';break}
  const delta=previous-earlier
  if(!Number.isFinite(delta))return null
  if(i===1){changePp=delta;direction=paceSign(delta)}
  if(i===2)accelerationPp=changePp-delta
  if(paceSign(delta)!==direction){stop='different';break}
  months++
  previous=earlier
 }
 if(!months)return null
 // Average both orders of replacing the numerator and year-ago denominator.
 const level=i=>Number(snapshot.get(new Date(Date.UTC(year,m-1-i,1)).toISOString().slice(0,7)).asOf)
 const a=level(0),b=level(1),c=level(12),d=level(13)
 const levelEffect=50*(a-b)*(1/c+1/d)
 const baseEffect=50*(a+b)*(1/c-1/d)
 requireValid(Number.isFinite(levelEffect)&&Number.isFinite(baseEffect)&&
  Math.abs(levelEffect+baseEffect-changePp)<=1e-9*Math.max(1,Math.abs(levelEffect),Math.abs(baseEffect)))
 return {direction,months,changePp,accelerationPp,stop,previousPct,levelEffect,baseEffect}
}
