// Private runner. No DB credentials, no network calls. Never publish SQL or inputs.
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {reviewIncomingRelease} from '../src/analysis/phase2-release-preflight.mjs'

const prefixes={M2:'board_h6_releases_',TFF:'tff_release_'}
const check=ok=>{if(!ok)throw Error('Private release validation failed')}
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const sqlJson=value=>"convert_from(decode('"+Buffer.from(JSON.stringify(value)).toString('base64')+"','base64'),'UTF8')::jsonb"
const token="encode(sha256(convert_to(o.user_id::text,'UTF8')),'hex')"
function query(source){
 check(Object.hasOwn(prefixes,source))
 return `select ${token} as user_id,d.module,d.document_key,d.revision,d.payload
 from public.investlab_phase2_pilot_owner o join public.investlab_phase2_documents d using(user_id)
 where (select count(*) from public.investlab_phase2_pilot_owner)=1
 and d.module='research_reference' and starts_with(d.document_key,'${prefixes[source]}')
 order by d.document_key collate "C"`
}
export function historySQL(source){return query(source)+';'}
function exactKeys(obj,names){
 check(Object.keys(obj).sort().join(' ')===names.split(' ').sort().join(' '))
}
// Construct a minimal candidate from the newly checked official table, never from model estimates.
export function makeCandidate({source,checkedOn,rows,releaseDate,sourceUrl}){
 check(Object.hasOwn(prefixes,source) && Array.isArray(rows))
 const common={scope:'private-descriptive-only',historicalPointInTimeEligible:false,modelEligible:false}
 if(source==='M2'){
  return {...common,format:'INVESTLAB_BOARD_H6_RELEASES_V1',sourceProvider:'Federal Reserve Board',
   rightsUrl:'https://www.federalreserve.gov/disclaimer.htm',seriesId:'H6/H6_M2/M2.M',unit:'USD billions',
   seasonalAdjustment:'SA',sourceTable:'Table 1',datePrecision:'day',firstAvailableVerified:false,reviewDate:checkedOn,
   releases:[{releaseDate,sourceUrl,publishedAt:null,verifiedAvailableAt:null,rows}]}
 }
 return {...common,format:'INVESTLAB_PRIVATE_SOURCE_SNAPSHOT_V1',sourceProvider:'CFTC',sourceUrl,
  rightsUrl:'https://www.cftc.gov/data',unit:'contracts',reportScope:'futures-only',category:'asset-manager-institutional',
  rightsBasis:'CFTC public download and use; attribution; private noncommercial scope',
  vintageClass:'official-report-observed-on-retrieval-date; first-publication and revision chain unverified',
  publishedAt:null,verifiedAvailableAt:null,collectedAt:null,retrievedOn:checkedOn,sourcePageBytesHash:null,
  normalizedRowsSha256:hash(rows),rowFields:['observationDate','contractRoot','contractCode','Open_Interest_All',
   'Asset_Mgr_Positions_Long_All','Asset_Mgr_Positions_Short_All','Asset_Mgr_Positions_Spread_All'],rows}
}
export async function prepareRelease({source,history,payload,changeBlock,checkedOn,rightsConfirmed,officialReportConfirmed}){
 check(Object.hasOwn(prefixes,source)&&rightsConfirmed===true&&officialReportConfirmed===true)
 check(Array.isArray(history)&&history.length>0)
 const ownerId=history[0].user_id
 check(typeof ownerId==='string'&&/^[a-f0-9]{64}$/.test(ownerId))
 check(history.every(row=>row.document_key.startsWith(prefixes[source])))
 check(/^\d{4}-\d\d-\d\d$/.test(checkedOn))
 const board=source==='M2'
 let date,rows
 if(board){
  exactKeys(payload,'datePrecision firstAvailableVerified format historicalPointInTimeEligible modelEligible releases reviewDate rightsUrl scope seasonalAdjustment seriesId sourceProvider sourceTable unit')
  check(payload.reviewDate===checkedOn && payload.releases.length===1)
  const release=payload.releases[0]
  exactKeys(release,'releaseDate sourceUrl publishedAt verifiedAvailableAt rows')
  date=release.releaseDate;rows=release.rows
 }else{
  exactKeys(payload,'category collectedAt format historicalPointInTimeEligible modelEligible normalizedRowsSha256 publishedAt reportScope retrievedOn rightsBasis rightsUrl rowFields rows scope sourcePageBytesHash sourceProvider sourceUrl unit verifiedAvailableAt vintageClass')
  check(payload.retrievedOn===checkedOn && payload.publishedAt===null && payload.verifiedAvailableAt===null)
  check(payload.rows.length===2 && payload.rows[0][1]==='ES' && payload.rows[1][1]==='NQ')
  date=payload.rows[0][0];rows=payload.rows
 }
 const key=prefixes[source]+date.replaceAll('-','')+'_'+hash(rows).slice(0,board?16:12)
 check(/^[a-zA-Z0-9_-]{1,80}$/.test(key))
 const candidate={user_id:ownerId,module:'research_reference',document_key:key,revision:1,payload}
 const result=await reviewIncomingRelease({history,candidate,ownerId,changeBlock})
 if(result.status!=='new-content')return {status:result.status}
 const original=[...history].sort((a,b)=>a.document_key<b.document_key?-1:1)
 // A stale read, owner change or duplicate key must result in no insert.
 const insertSQL=`begin isolation level serializable;
 with prior as (${query(source)}),
 snapshot as (select jsonb_agg(to_jsonb(p) order by p.document_key collate "C") as docs from prior p),
 saved as (insert into public.investlab_phase2_documents(user_id,module,document_key,revision,payload)
 select o.user_id,'research_reference','${key}',1,${sqlJson(payload)}
 from public.investlab_phase2_pilot_owner o cross join snapshot
 where ${token}='${ownerId}' and snapshot.docs=${sqlJson(original)}
 on conflict do nothing returning 1)
 select count(*) as inserted from saved;
 commit;`
 const verifySQL=`select count(*) as exact_matches from public.investlab_phase2_documents d
 join public.investlab_phase2_pilot_owner o using(user_id)
 where (select count(*) from public.investlab_phase2_pilot_owner)=1 and ${token}='${ownerId}'
 and d.module='research_reference' and d.document_key='${key}' and d.revision=1
 and d.payload=${sqlJson(payload)};`
 return {status:result.status,insertSQL,verifySQL}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv[2]==='history')console.log(historySQL(process.argv[3]))
  else{
   const input=JSON.parse(readFileSync(0,'utf8'))
   const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10)
   check(input.checkedOn===today && !input.payload)
   const payload=makeCandidate(input)
   const result=await prepareRelease({...input,payload})
   if(result.status==='new-content'){
    const file=process.argv[2]
    check(file && file.endsWith('.json'))
    writeFileSync(file,JSON.stringify(result),{flag:'wx',mode:0o600})
   }
   console.log(result.status)
  }
 }catch{console.error('Release blocked. Inspect private input and current source contract.');process.exitCode=1}
}
