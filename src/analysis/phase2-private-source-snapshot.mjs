// Private descriptive-only source snapshot contract. No collection, credentials, storage or model access.
const FORMAT='INVESTLAB_PRIVATE_SOURCE_SNAPSHOT_V1';
const M2=['observationMonth','rawValue'];
const POS=['Open_Interest_All','Asset_Mgr_Positions_Long_All','Asset_Mgr_Positions_Short_All','Asset_Mgr_Positions_Spread_All'];
const CFTC=['observationDate',...POS],REPORT=['observationDate','contractRoot','contractCode',...POS];
const CODE={ES:'13874A',NQ:'209742'};
const req=(ok,msg)=>{if(!ok)throw new Error(msg);};
const equal=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const hex=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='2000-01-01'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const month=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v)&&v>='2000-01';
const stamp=v=>v===null||typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(v)&&day(v.slice(0,10))&&Number.isFinite(Date.parse(v));
const decimal=v=>typeof v==='string'&&/^\d+(?:\.\d+)?$/.test(v)&&Number.isFinite(Number(v))&&Number(v)>0;
const count=v=>Number.isSafeInteger(v)&&v>=0;
const cftcUrl=v=>typeof v==='string'&&(
 v==='https://publicreporting.cftc.gov/Commitments-of-Traders/TFF-Futures-Only/gpe5-46if/about_data'||
 v==='https://www.cftc.gov/dea/futures/financial_lf.htm'||
 /^https:\/\/www\.cftc\.gov\/sites\/default\/files\/files\/dea\/cotarchives\/\d{4}\/futures\/financial_lf\d{6}\.htm$/.test(v));
function decode(p){
 req(p&&p.format===FORMAT&&p.scope==='private-descriptive-only','snapshot format/scope');
 // This reader never establishes or upgrades historical/model eligibility.
 req(p.historicalPointInTimeEligible===false&&p.modelEligible===false,'snapshot eligibility');
 req(['publishedAt','verifiedAvailableAt','collectedAt'].every(k=>Object.hasOwn(p,k)&&stamp(p[k])),'snapshot time fields');
 req(p.publishedAt===null||p.verifiedAvailableAt===null||Date.parse(p.publishedAt)<=Date.parse(p.verifiedAvailableAt),'snapshot availability order');
 req(typeof p.rightsBasis==='string'&&p.rightsBasis.trim()&&typeof p.vintageClass==='string'&&p.vintageClass.trim(),'snapshot provenance');
 req(Array.isArray(p.rows)&&p.rows.length>0,'snapshot rows');
 let shape;
 if(p.sourceProvider==='Federal Reserve Board'){
  req(p.sourceUrl==='https://www.federalreserve.gov/releases/h6/'&&p.rightsUrl==='https://www.federalreserve.gov/disclaimer.htm'&&p.seriesId==='H6/H6_M2/M2.M'&&p.unit==='USD billions'&&p.frequency==='monthly'&&equal(p.rowFields,M2)&&hex(p.sourceSha256),'M2 provenance');
  shape='m2';
 }else{
  req(p.sourceProvider==='CFTC'&&cftcUrl(p.sourceUrl)&&p.rightsUrl==='https://www.cftc.gov/data'&&p.reportScope==='futures-only'&&p.category==='asset-manager-institutional'&&p.unit==='contracts','CFTC provenance');
  if(equal(p.rowFields,CFTC)){
   req(p.sourceUrl==='https://publicreporting.cftc.gov/Commitments-of-Traders/TFF-Futures-Only/gpe5-46if/about_data'&&Object.hasOwn(CODE,p.contractRoot)&&CODE[p.contractRoot]===p.seriesId&&p.frequency==='as-reported'&&hex(p.sourceSha256),'CFTC series');
   shape='contract';
  }else{
   req(p.sourceUrl!=='https://publicreporting.cftc.gov/Commitments-of-Traders/TFF-Futures-Only/gpe5-46if/about_data'&&equal(p.rowFields,REPORT)&&hex(p.normalizedRowsSha256)&&p.sourcePageBytesHash===null,'CFTC report');
   shape='report';
  }
 }
 const seen=new Set(),out=[];
 for(const r of p.rows){
  req(Array.isArray(r)&&r.length===p.rowFields.length,'snapshot row shape');
  let series,date,values;
  if(shape==='m2'){
   req(month(r[0])&&decimal(r[1]),'M2 row');
   [date]=r;series='M2';values=[r[1]];
  }else{
   date=r[0];series=shape==='report'?r[1]:p.contractRoot;
   if(shape==='report')req(Object.hasOwn(CODE,series)&&CODE[series]===r[2],'CFTC contract code');
   values=r.slice(shape==='report'?3:1);
   req(day(date)&&values.every(count)&&values.slice(1).every(v=>v<=values[0]),'CFTC row');
  }
  const k=series+'|'+date;req(!seen.has(k),'snapshot duplicate observation');seen.add(k);
  out.push({series,date,values});
 }
 return out;
}
/** Accept only already owner-scoped rows. A DB policy/session must enforce ownership; this is a second check. */
export function summarizePrivateSourceSnapshots(documents,{ownerId}={}){
 req(typeof ownerId==='string'&&ownerId.length>0&&Array.isArray(documents),'owner scope required');
 const keys=new Set(),observations=new Map(),series={};
 for(const d of documents){
  req(d?.user_id===ownerId&&d.module==='research_reference'&&d.revision===1&&typeof d.document_key==='string'&&d.document_key.trim()&&!keys.has(d.document_key),'owner/module/revision/key mismatch');
  keys.add(d.document_key);
  for(const row of decode(d.payload)){
   const k=row.series+'|'+row.date,prior=observations.get(k)??new Set();
   prior.add(JSON.stringify(row.values));observations.set(k,prior);
   const s=series[row.series]??={storedRows:0,first:row.date,last:row.date};
   s.storedRows++;if(row.date<s.first)s.first=row.date;if(row.date>s.last)s.last=row.date;
  }
 }
 for(const [k,v] of observations){
  const s=series[k.split('|')[0]];s.uniqueObservations=(s.uniqueObservations??0)+1;
  s.conflictingObservations=(s.conflictingObservations??0)+(v.size>1?1:0);
 }
 return {documents:keys.size,storedRows:Object.values(series).reduce((n,s)=>n+s.storedRows,0),series,descriptiveOnly:true,historicalPointInTimeEligible:false,modelEligible:false,rawValuesIncluded:false};
}
