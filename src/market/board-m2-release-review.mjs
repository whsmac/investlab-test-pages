// Existing Board H.6 dated-release decoder extracted unchanged from phase2 commit 7f086949 (src/analysis/phase2-m2-archive.mjs). Not a collector.
function requireValid(ok){if(!ok)throw Error('M2 보관본의 파일·기간·중복 또는 자료 형식을 확인하세요.')}
function day(d){
 requireValid(typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d)
 return Date.parse(d)/86400000
}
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


