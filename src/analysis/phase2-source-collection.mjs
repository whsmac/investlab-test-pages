// D1: approved exact-code FRED routes; no source rights or vintage claims inferred.
import {CORE_INDICATORS} from './phase2-core-indicators.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const req=(ok,msg)=>{if(!ok)throw new Error(msg);};
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&parseResearchInstant(d+'T00:00:00Z')!==null;
export const COLLECTION_ROUTES=Object.freeze(CORE_INDICATORS.map(i=>{
 const code=/^FRED · ([A-Z0-9]+)$/.exec(i.source)?.[1]??null;
 return Object.freeze({indicatorId:i.id,providerCode:code,route:code?'fred-exact-code':'source-definition-review',
  sourcePage:code?'https://fred.stlouisfed.org/series/'+code:null,frequency:i.frequency,rightsVerified:false,automaticTransportEnabled:false,modelEligible:false});
}));
export function parseCoreFredCsv(raw,indicatorId,{collectedAt,evidenceRef}={}){
 const route=COLLECTION_ROUTES.find(r=>r.indicatorId===indicatorId),code=route?.providerCode;
 req(code&&typeof raw==='string'&&raw.length<=4000000&&parseResearchInstant(collectedAt)!==null&&typeof evidenceRef==='string'&&evidenceRef.trim().length>0,'자료 경로 또는 수집정보 오류');
 const lines=raw.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
 req(['observation_date,'+code,'DATE,'+code].includes(lines.shift())&&lines.length>0&&lines.length<=30000,'CSV 헤더 또는 행수 오류');
 const observations=[];let last='',excludedBefore1990=0,excludedBefore2000=0,missing=0;
 for(const line of lines){
  const a=line.split(',');req(a.length===2,'CSV 행 오류');
  const [date,value]=a;req(validDay(date)&&date>last&&date<=new Date(parseResearchInstant(collectedAt)).toISOString().slice(0,10),'관측일 정렬·중복·미래 날짜 오류');last=date;
  const absent=value===''||value==='.';const n=Number(value);
  req(absent||/^[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value)&&Number.isFinite(n),'수치 형식 오류');
  if(date<'1990-01-01')excludedBefore1990++;
  if(date<'2000-01-01'){excludedBefore2000++;continue;}
  if(absent)missing++;
  observations.push({seriesId:indicatorId,sourceId:'FRED:'+code,observationDate:date,value:absent?null:n,
    collectedAt,evidenceRef,versionId:evidenceRef,publishedAt:null,availableAt:null,firstAvailableVerified:false,modelEligible:false});
 }
 req(observations.length>0,'2000년 이후 자료 없음');
 return {indicatorId,sourcePage:route.sourcePage,providerCode:code,collectedAt,observations,missing,excludedBefore1990,excludedBefore2000,
   firstObservationDate:observations[0].observationDate,lastObservationDate:observations.at(-1).observationDate,
   usableCount:observations.length-missing,rightsVerified:false,modelEligible:false};
}
// Transport is injected by caller; no automatic publication or paid fallback.
// A single batch may use one retry per source. Rights/source review must precede I/O.
// FRED terms restrict automated extraction and use for software/AI development/training.
// An explicit purpose-specific API authorization is required; no transport is enabled here.
export async function collectCoreFred({indicatorIds,rights,download,now,evidenceId,maxAttempts=2}){
 req(Array.isArray(indicatorIds)&&new Set(indicatorIds).size===indicatorIds.length&&indicatorIds.length<=40&&[1,2].includes(maxAttempts)&&typeof download==='function'&&typeof now==='function'&&typeof evidenceId==='function','수집 요청 오류');
 req(indicatorIds.every(id=>COLLECTION_ROUTES.some(r=>r.indicatorId===id)),'미등록 지표');
 const results=[];
 for(const id of indicatorIds){
  const route=COLLECTION_ROUTES.find(r=>r.indicatorId===id);
  req(route,'미등록 지표');
  if(!route.providerCode){results.push({indicatorId:id,status:'source-review',attempts:0});continue;}
  if(!Object.hasOwn(rights??{},id)||rights[id]!=='api-and-purpose-confirmed'){results.push({indicatorId:id,status:'rights-review',attempts:0});continue;}
  let result;
  for(let attempt=1;attempt<=maxAttempts;attempt++){
   try{
    const raw=await download(route);
    const packet=parseCoreFredCsv(raw,id,{collectedAt:now(),evidenceRef:evidenceId(raw,route)});
    result={indicatorId:id,status:packet.usableCount?'descriptive-only':'no-values',attempts:attempt,packet};break;
   }catch{
    result={indicatorId:id,status:'manual-import-required',attempts:attempt,reason:'download-or-format-failure'};
   }
  }
  results.push(result);
 }
 return {results,automaticModelUse:false,automaticPublishing:false};
}
