// Private descriptive-only source snapshot contract. No collection, credentials, storage or model access.
const FORMAT='INVESTLAB_PRIVATE_SOURCE_SNAPSHOT_V1';
const M2=['observationMonth','rawValue'];
const NOM=['1 Mo','1.5 Month','2 Mo','3 Mo','4 Mo','6 Mo','1 Yr','2 Yr','3 Yr','5 Yr','7 Yr','10 Yr','20 Yr','30 Yr'];
const NOM_HIST=NOM.filter(x=>x!=='1.5 Month');
const REAL=['5 YR','7 YR','10 YR','20 YR','30 YR'];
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
const pct=v=>typeof v==='string'&&/^-?\d+(?:\.\d+)?$/.test(v)&&Number.isFinite(Number(v))&&Number(v)>-100&&Number(v)<100;
const notes=v=>Array.isArray(v)&&v.every(x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>['code','text'].includes(k)&&typeof x[k]==='string'));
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
 let shape,historicalTreasury=false;
 if(p.sourceProvider==='Federal Reserve Board'){
  req(p.sourceUrl==='https://www.federalreserve.gov/releases/h6/'&&p.rightsUrl==='https://www.federalreserve.gov/disclaimer.htm'&&p.seriesId==='H6/H6_M2/M2.M'&&p.unit==='USD billions'&&p.frequency==='monthly'&&equal(p.rowFields,M2)&&hex(p.sourceSha256),'M2 provenance');
  shape='m2';
 }else if(p.sourceProvider==='U.S. Department of the Treasury'){
  const nominal=p.seriesId==='TREASURY_NOMINAL';
  req((nominal||p.seriesId==='TREASURY_REAL')&&p.sourceUrl==='https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type='+(nominal?'daily_treasury_yield_curve':'daily_treasury_real_yield_curve_rates')&&p.rightsUrl==='https://www.copyright.gov/title17/92chap1.html'&&p.unit==='percent'&&p.frequency==='daily'&&hex(p.sourceSha256),'Treasury provenance');
  historicalTreasury=p.missingPolicy==='original-empty-string-to-null';
  const terms=nominal?(historicalTreasury?NOM_HIST:NOM):REAL;
  req(equal(p.rowFields,['observationDate',...terms]),'Treasury maturity schema');
  if(historicalTreasury){
   req(Array.isArray(p.sourceHeader)&&equal(p.sourceHeader.map(x=>typeof x==='string'?x.toLowerCase():null),['date',...terms.map(x=>x.toLowerCase())])&&Number.isSafeInteger(p.sourceRowCount)&&Number.isSafeInteger(p.selectedRowCount)&&p.sourceRowCount>=p.selectedRowCount&&p.selectedRowCount>=p.rows.length&&day(p.partitionFirst)&&day(p.partitionLast)&&p.partitionFirst===p.rows[0]?.[0]&&p.partitionLast===p.rows.at(-1)?.[0]&&p.rows.every((r,i)=>!i||r[0]>p.rows[i-1][0]),'Treasury original partition');
  }else req(p.missingPolicy===undefined,'Treasury missing policy');
  shape='treasury';
 }else if(p.sourceProvider==='U.S. Bureau of Labor Statistics'){
  req(p.seriesId==='LNS14000000'&&p.sourceUrl==='https://api.bls.gov/publicAPI/v2/timeseries/data/'&&p.rightsUrl==='https://www.bls.gov/opub/copyright-information.htm'&&p.unit==='percent'&&p.frequency==='monthly'&&equal(p.rowFields,['observationMonth','rawValue','footnotes'])&&hex(p.sourceSha256),'BLS provenance');
  shape='bls';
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
  }else if(shape==='treasury'){
   req(day(r[0])&&r.slice(1).every(v=>pct(v)||(historicalTreasury&&v===null)),'Treasury row');
   date=r[0];series=p.seriesId;values=r.slice(1);
  }else if(shape==='bls'){
   req(month(r[0])&&notes(r[2])&&(r[1]===null?r[2].some(n=>n.code==='9'):typeof r[1]==='string'&&/^\d+(?:\.\d+)?$/.test(r[1])&&Number(r[1])>=0&&Number(r[1])<=100),'BLS row');
   date=r[0];series=p.seriesId;values=[r[1]];
  }else{
   date=r[0];series=shape==='report'?r[1]:p.contractRoot;
   if(shape==='report')req(Object.hasOwn(CODE,series)&&CODE[series]===r[2],'CFTC contract code');
   values=r.slice(shape==='report'?3:1);
   req(day(date)&&values.every(count)&&values.slice(1).every(v=>v<=values[0]),'CFTC row');
  }
  const k=series+'|'+date;req(!seen.has(k),'snapshot duplicate observation');seen.add(k);
  out.push({series,date,values,...(shape==='treasury'?{terms:p.rowFields.slice(1)}:{})});
 }
 return out;
}
/** Accept only already owner-scoped rows. A DB policy/session must enforce ownership; this is a second check. */
export function summarizePrivateSourceSnapshots(documents,{ownerId}={}){
 req(typeof ownerId==='string'&&ownerId.length>0&&Array.isArray(documents),'owner scope required');
 let snapshotCount=0;
 const keys=new Set(),observations=new Map(),treasuryObservations=new Map(),series={};
 for(const d of documents){
  req(d?.user_id===ownerId&&d.module==='research_reference'&&d.revision===1&&typeof d.document_key==='string'&&d.document_key.trim()&&!keys.has(d.document_key),'owner/module/revision/key mismatch');
  keys.add(d.document_key);
  // Exclude private reviews after ownership and duplicate checks.
  if(d.document_key.startsWith("statement_review_") && d.payload?.format==="INVESTLAB_PRIVATE_STATEMENT_REVIEW_V1" && d.payload.status==="review_only") continue;
  snapshotCount++;
  for(const row of decode(d.payload)){
   const k=row.series+'|'+row.date;
   const s=series[row.series]??={storedRows:0,first:row.date,last:row.date};
   // Compare only matching available maturities, not column positions or absent maturities.
   if(row.terms){
    const prior=treasuryObservations.get(k)??new Map();
    for(let i=0;i<row.terms.length;i++){
     const value=row.values[i],term=row.terms[i];if(value===null){s.missingCells=(s.missingCells??0)+1;continue;}
     const values=prior.get(term)??new Set();
     // Decimal string comparison without numeric rounding; retain source representation in payload.
     const [whole,fraction='']=value.split('.'),negative=whole.startsWith('-'),digits=whole.replace(/^-?/,'').replace(/^0+(?=\d)/,''),tail=fraction.replace(/0+$/,'');
     values.add((negative&&(digits!=='0'||tail)?'-':'')+digits+(tail?'.'+tail:''));prior.set(term,values);
    }
    treasuryObservations.set(k,prior);
    if(row.values.every(v=>v===null))s.missingRows=(s.missingRows??0)+1;
   }else{
    const prior=observations.get(k)??new Set();prior.add(JSON.stringify(row.values));observations.set(k,prior);
    if(row.values[0]===null)s.missingRows=(s.missingRows??0)+1;
   }
   s.storedRows++;if(row.date<s.first)s.first=row.date;if(row.date>s.last)s.last=row.date;
  }
 }
 for(const [k,v] of observations){
  const s=series[k.split('|')[0]];s.uniqueObservations=(s.uniqueObservations??0)+1;
  s.conflictingObservations=(s.conflictingObservations??0)+(v.size>1?1:0);
 }
 for(const [k,terms] of treasuryObservations){
  const s=series[k.split('|')[0]];s.uniqueObservations=(s.uniqueObservations??0)+1;
  s.conflictingObservations=(s.conflictingObservations??0)+([...terms.values()].some(v=>v.size>1)?1:0);
 }
 return {documents:snapshotCount,storedRows:Object.values(series).reduce((n,s)=>n+s.storedRows,0),series,descriptiveOnly:true,historicalPointInTimeEligible:false,modelEligible:false,rawValuesIncluded:false};
}
