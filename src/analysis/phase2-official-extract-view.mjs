// Fixed 118 checkpoint: local byte match is not publisher authentication or model approval.
import {EXTRACT_RECONCILIATION,extractConflictDates} from './phase2-extract-reconciliation.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const freeze=xs=>Object.freeze(xs.map(Object.freeze));
export const EXTRACT_CHECKPOINT=Object.freeze({asOf:'2026-12-15',sha256:'7e27c14a6134e8e03651a391182eee947bdb49d7c170142ea5793d9339aac265',bytes:12075,series:freeze([{"indicatorId":"I07","first":"2026-12-01","last":"2026-12-11","rows":9,"numeric":9,"missing":0,"qualityFlagged":0},{"indicatorId":"I08","first":"2026-12-01","last":"2026-12-11","rows":9,"numeric":9,"missing":0,"qualityFlagged":0},{"indicatorId":"I09","first":"2024-01-02","last":"2026-02-06","rows":74,"numeric":74,"missing":0,"qualityFlagged":0},{"indicatorId":"I18","first":"2024-01","last":"2026-11","rows":35,"numeric":34,"missing":1,"qualityFlagged":2}]),nominalOverlap:Object.freeze({"priorSnapshotPinned":true,"priorDates":234,"overlapDates":6,"comparedValues":12,"matchedValues":12,"mismatch":0,"afterPriorCutoffDates":3,"newCandidateValues":6,"merged":false,"priorSnapshotByteHashIndependentlyVerified":false}),rawOriginal:false,modelEligible:false});
const need=(v,m)=>{if(!v)throw Error(m);};
const ids=['I07','I08','I09','I18'];
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&parseResearchInstant(s+'T00:00:00Z')!==null;
const decimal=s=>typeof s==='string'&&/^-?\d{1,3}(?:\.\d{1,6})?$/.test(s)&&Number.isFinite(Number(s));
const periodEnd=s=>s.length===7?new Date(Date.UTC(Number(s.slice(0,4)),Number(s.slice(5,7)),0)).toISOString().slice(0,10):s;
export function extractInventory(from,to){
 const rows=EXTRACT_CHECKPOINT.series.map(x=>({...x,span:periodEnd(x.last)<from||(x.first.length===7?x.first+'-01':x.first)>to?'outside':'bounds-intersect-only',conflictDates:extractConflictDates(x.indicatorId,from,to),classification:'official-table-extract',sourceVerified:false,rightsVerified:false,modelEligible:false}));
 return {rows,asOf:EXTRACT_CHECKPOINT.asOf,indicatorCount:rows.length,totalRows:rows.reduce((n,r)=>n+r.rows,0),numeric:rows.reduce((n,r)=>n+r.numeric,0),missing:rows.reduce((n,r)=>n+r.missing,0),nominalOverlap:{...EXTRACT_CHECKPOINT.nominalOverlap},rawOriginal:false,modelEligible:false,reconciliation:EXTRACT_RECONCILIATION};
}
// Parser does not certify file identity. Only the fixed-byte verification below allows local display.
export function parseExtractForReview(p){
 need(p?.format==='INVESTLAB_OFFICIAL_WEB_TABLE_EXTRACT_V1'&&p.classification==='actual-official-public-table-transcription-not-raw-download'&&p.reviewDate===EXTRACT_CHECKPOINT.asOf&&['sourceRawBytesAcquired','firstAvailableVerified','calendarVerified','modelEligible'].every(k=>p[k]===false),'추출본 형식 또는 승인 상태 오류');
 const series=Object.fromEntries(ids.map(i=>[i,[]])),spread=[];
 const add=(id,date,v,flag=null)=>{need(v===null||decimal(v)&&Number(v)>=(id==='I09'?-100:0)&&Number(v)<=100,'수치 형식 오류');const list=series[id];need(!list.length||list.at(-1).date<date,'중복 또는 순서 오류');list.push({date,value:v,flag});};
 const B='https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?';
 const b=p.bls,r=p.treasuryReal,n=p.treasuryNominal;
 need(b?.indicatorId==='I18'&&b.seriesId==='LNS14000000'&&b.unit==='percent seasonally adjusted'&&JSON.stringify(b.sources)===JSON.stringify(['https://data.bls.gov/timeseries/LNS14000000?years_option=all_years','https://www.bls.gov/charts/employment-situation/civilian-unemployment-rate.htm']),'실업률 출처 오류');
 need(r?.indicatorId==='I09'&&r.unit==='percent'&&JSON.stringify(r.sources)===JSON.stringify([B+'field_tdr_date_value=2024&type=daily_treasury_real_yield_curve',B+'field_tdr_date_value=2025&type=daily_treasury_real_yield_curve',B+'type=daily_treasury_real_yield_curve']),'실질금리 출처 오류');
 need(JSON.stringify(n?.indicatorIds)===JSON.stringify(['I07','I08'])&&n.unit==='percent'&&n.source===B+'page=5&type=daily_treasury_yield_curve','명목금리 출처 오류');
 need([b,r,n].every(x=>Array.isArray(x.rows)&&x.rows.length>0&&x.rows.length<=200),'자료 행수 오류');
 for(const x of b.rows){need(typeof x.period==='string'&&/^\d{4}-\d{2}$/.test(x.period)&&day(x.period+'-01')&&x.period<=EXTRACT_CHECKPOINT.asOf.slice(0,7)&&[null,'official-missing-appropriations-lapse','population-controls-revision'].includes(x.flag)&&(x.valuePct===null)===(x.flag==='official-missing-appropriations-lapse'),'실업률 날짜·결측 오류');const prev=series.I18.at(-1)?.date;if(prev){const [y,m]=prev.split('-').map(Number);need(x.period===new Date(Date.UTC(y,m,1)).toISOString().slice(0,7),'월별 누락');}add('I18',x.period,x.valuePct,x.flag);}
 const checkDate=d=>day(d)&&d<=EXTRACT_CHECKPOINT.asOf&&![0,6].includes(new Date(d+'T00:00:00Z').getUTCDay());
 for(const x of r.rows){need(checkDate(x.date)&&['2024','2025','2026'].includes(x.date.slice(0,4))&&x.real10yPct!==null,'실질금리 날짜 오류');add('I09',x.date,x.real10yPct);}
 for(const x of n.rows){need(checkDate(x.date)&&x.nominal2yPct!==null&&x.nominal10yPct!==null&&x.segment===(x.date<='2026-12-08'?'overlap-candidate':'after-prior-cutoff'),'명목금리 날짜/구분 오류');add('I07',x.date,x.nominal2yPct,x.segment);add('I08',x.date,x.nominal10yPct,x.segment);spread.push({date:x.date,value:(Number(x.nominal10yPct)-Number(x.nominal2yPct)).toFixed(6).replace(/0+$/,'').replace(/\.$/,''),flag:x.segment});}
 const summaries=ids.map(id=>{const x=series[id];return {indicatorId:id,first:x[0].date,last:x.at(-1).date,rows:x.length,numeric:x.filter(y=>y.value!==null).length,missing:x.filter(y=>y.value===null).length,qualityFlagged:x.filter(y=>id==='I18'&&y.flag!==null).length};});
 return {series,spread,summaries,classification:'unverified-local-parse',rawOriginal:false,rightsVerified:false,firstAvailableVerified:false,calendarVerified:false,modelEligible:false};
}
export async function openPinnedOfficialExtract(raw,{consent=false,subtle=globalThis.crypto?.subtle}={}){
 need(consent===true&&subtle&&raw instanceof Uint8Array&&raw.byteLength===EXTRACT_CHECKPOINT.bytes,'이용 확인 또는 파일 크기 오류');
 const bytes=raw.slice();const digest=Array.from(new Uint8Array(await subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
 need(digest===EXTRACT_CHECKPOINT.sha256,'118차 추출본 해시 불일치');
 const parsed=parseExtractForReview(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
 need(JSON.stringify(parsed.summaries)===JSON.stringify(EXTRACT_CHECKPOINT.series),'검사 집계 불일치');
 return {...parsed,classification:'pinned-official-table-extract-local',sha256:digest,actualEmpiricalWindows:0,reconciliation:EXTRACT_RECONCILIATION};
}

