import {TFF_TRANSITION_OBSERVATION} from './phase2-us-five-monitoring.mjs';
import {reviewBoardM2} from './phase2-m2-archive.mjs';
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
const fedSeries = new Map([
 ['H41/H41/RESH4R_N.WW',['weekly','USD millions','연준 지급준비금 잔액']],
 ['H41/H41/RESPPLLDT_N.WW',['weekly','USD millions','미 재무부 일반계정']],
 ['H10/H10/JRXWTFB_N.B',['daily','broad dollar index','광의 달러지수']],
 ['H10/H10/RXI$US_N.B.EU',['daily','USD per EUR','유로당 달러']],
 ['H10/H10/RXI_N.B.JA',['daily','JPY per USD','달러당 엔']],
 ['H41/H41/RESPPMA_N.WW',['weekly','USD millions','연준 총자산']],
 ['H41/H41/RESPPALDP_N.WW',['weekly','USD millions','연준 프라이머리 크레디트']],
 ['H8/H8/B1058NCBA',['weekly','USD millions','미국 상업은행 예금']],
 ['H8/H8/B1001NCBA',['weekly','USD millions','미국 상업은행 신용']],
 ['H8/H8/B1001NCBCQG',['quarterly','percent annual growth break adjusted','은행 신용 증가율(연율)']],
 ['G17/IP_MARKET_GROUPS/IP.B50001.S',['monthly','index 2022=100','산업생산지수']],
 ['H10/H10/RXI_N.B.KO',['daily','KRW per USD','원·달러 환율']]
]);
export const fedSeriesLabel=id=>fedSeries.get(id)?.[2];
function fedPeriod(freq,d) {
 if(freq==='monthly')return month(d);
 if(freq==='quarterly')return typeof d==='string' && /^\d{4}Q[1-4]$/.test(d) && d>='2000Q1';
 return day(d) && (freq==='weekly'?new Date(d).getUTCDay()===3:![0,6].includes(new Date(d).getUTCDay()));
}
function decode(p){
 req(p&&p.format===FORMAT&&p.scope==='private-descriptive-only','snapshot format/scope');
 // This reader never establishes or upgrades historical/model eligibility.
 req(p.historicalPointInTimeEligible===false&&p.modelEligible===false,'snapshot eligibility');
 req(['publishedAt','verifiedAvailableAt','collectedAt'].every(k=>Object.hasOwn(p,k)&&stamp(p[k])),'snapshot time fields');
 req(p.publishedAt===null||p.verifiedAvailableAt===null||Date.parse(p.publishedAt)<=Date.parse(p.verifiedAvailableAt),'snapshot availability order');
 req(typeof p.rightsBasis==='string'&&p.rightsBasis.trim()&&typeof p.vintageClass==='string'&&p.vintageClass.trim(),'snapshot provenance');
 req(Array.isArray(p.rows)&&p.rows.length>0,'snapshot rows');
 let shape,historicalTreasury=false;
 if(p.sourceProvider==='Federal Reserve Board' && fedSeries.has(p.seriesId)){
  const [freq,unit]=fedSeries.get(p.seriesId);
  req(p.frequency===freq && p.unit===unit && equal(p.rowFields,['observationPeriod','rawValue']) &&
   p.sourceUrl==='https://www.federalreserve.gov/releases/'+p.seriesId.split('/')[0].toLowerCase()+'/' &&
   p.rightsUrl==='https://www.federalreserve.gov/disclaimer.htm' && hex(p.sourceSha256),'Fed provenance');
  shape='fed';
 }else if(p.sourceProvider==='Federal Reserve Board'){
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
   req(p.rows.length===2 && p.rows[0]?.[0]===p.rows[1]?.[0] && day(p.rows[0]?.[0]),'TFF paired date');
   const observed=p.rows[0][0];
   if(p.retrievedOn!==undefined)req(day(p.retrievedOn)&&p.retrievedOn>=observed,'TFF retrieval date');
   if(p.sourceUrl.includes('/cotarchives/')){
    const [y,m,d]=observed.split('-');
    req(p.sourceUrl.endsWith('/'+y+'/futures/financial_lf'+m+d+y.slice(2)+'.htm'),'TFF archive date');
   }
   shape='report';
  }
 }
 const seen=new Set(),out=[];
 for(const r of p.rows){
  req(Array.isArray(r)&&r.length===p.rowFields.length,'snapshot row shape');
  let series,date,values;
  if(shape==='fed'){
   date=r[0];series=p.seriesId;values=[r[1]];
   const v=r[1],freq=p.frequency;
   req(fedPeriod(freq,date) && (!out.length || date>out[out.length-1].date),'Fed period');
   req(freq==='quarterly'?pct(v):freq==='daily'&&v===null || decimal(v) ||
    (series==='H41/H41/RESPPALDP_N.WW'&&v==='0'),'Fed value');
  }else if(shape==='m2'){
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
  if(d.document_key.startsWith("board_h6_releases_") && d.payload?.format==="INVESTLAB_BOARD_H6_RELEASES_V1"){
   reviewBoardM2(d.payload,d.payload.reviewDate);
   continue;
  }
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

// Fixed observation window. Compare only like-for-like seven-day changes.
// No interpolation, cross-vintage selection, forecasts or raw rows in the result.
export function reviewFedWeeklyChanges(documents,{ownerId}={}){
 const summary=summarizePrivateSourceSnapshots(documents,{ownerId});
 const levels=new Map();
 for(const d of documents){
  const p=d.payload;
  if(p.format!==FORMAT || !fedSeries.has(p.seriesId) || p.frequency!=='weekly')continue;
  const m=levels.get(p.seriesId)??new Map();
  req(summary.series[p.seriesId].conflictingObservations===0,'Fed conflicting observations');
  for(const [date,value] of p.rows)if(date>='2023-12-21'&&date<='2026-12-21')m.set(date,Number(value));
  levels.set(p.seriesId,m);
 }
 const reserve='H41/H41/RESH4R_N.WW';
 const pairs=[['H41/H41/RESPPMA_N.WW',reserve],['H41/H41/RESPPLLDT_N.WW',reserve],['H8/H8/B1058NCBA','H8/H8/B1001NCBA']];
 return pairs.map(([left,right])=>{
  const a=levels.get(left),b=levels.get(right);
  const changes=[];
  if(a&&b)for(const d of [...a.keys()].sort()){
   const prior=new Date(Date.parse(d)-7*86400000).toISOString().slice(0,10);
   if(!b.has(d)||!a.get(prior)||!b.get(prior))continue;
   changes.push([d,a.get(d)/a.get(prior)-1,b.get(d)/b.get(prior)-1]);
  }
  const n=changes.length;
  const sum=f=>changes.reduce((s,x)=>s+f(x),0);
  const x=sum(r=>r[1])/(n||1),y=sum(r=>r[2])/(n||1);
  const denom=Math.sqrt(sum(r=>(r[1]-x)**2)*sum(r=>(r[2]-y)**2));
  const r=n>=3&&denom>0?sum(row=>(row[1]-x)*(row[2]-y))/denom:null;
  return {left,right,n,first:changes[0]?.[0]??null,last:changes.at(-1)?.[0]??null,
   correlation:Number.isFinite(r)?Number(r.toFixed(6)):null,modelEligible:false};
 });
}

// Compare changes in asset managers' net position / open interest on common
// observation dates. Neither observation cadence nor position changes prove trades.
export function reviewTffPositionRuns(documents,{ownerId,from,to}={}){
 req(day(from)&&day(to)&&from<=to,'TFF observation window');
 summarizePrivateSourceSnapshots(documents,{ownerId});
 const dates=new Map();
 for(const {payload:p} of documents){
  if(p.format!==FORMAT||p.sourceProvider!=='CFTC')continue;
  for(const {series,date,values} of decode(p)){
   if(date<from||date>to)continue;
   const pair=dates.get(date)??{};
   if(!(series in pair))pair[series]=values;
   else if(!equal(pair[series],values))pair[series]=null;
   dates.set(date,pair);
  }
 }
 const counts=()=>({bothUp:0,bothDown:0,opposite:0,oneOrBothFlat:0});
 const agreement=()=>({sameDirection:0,oppositeDirection:0,interestOnly:0,shareFlat:0,bothFlat:0});
 const comparison=()=>({ES:agreement(),NQ:agreement()});
 const paceCounts=()=>({faster:0,slower:0,steady:0,reversal:0,includesFlat:0});
 const pacePair=()=>({ES:paceCounts(),NQ:paceCounts()});
 const result={from,to,pace:{weekly:pacePair(),semiweekly:pacePair()},agreement:{weekly:comparison(),semiweekly:comparison()},observedDates:dates.size,pairedDates:0,missingSide:0,conflicts:0,zeroInterest:0,
  transitionBreaks:0,irregularIntervals:0,weekly:counts(),semiweekly:counts(),current:{ES:null,NQ:null},
  descriptiveOnly:true,rawValuesIncluded:false,actualOrders:false,firstAvailableVerified:false,
  historicalPointInTimeEligible:false,modelEligible:false};
 // Exact signed change of net share per calendar day. Retain fractions
 // internally so equal rates on two- and five-day intervals remain equal.
 function rate([a,b,c],[x,y,z],days){
  const numerator=BigInt(y-z)*BigInt(a)-BigInt(b-c)*BigInt(x);
  return {numerator,denominator:BigInt(a)*BigInt(x)*BigInt(days),direction:Math.sign(Number(numerator))};
 }
 function compareRates(before,after){
  if(!before.direction||!after.direction)return 'includesFlat';
  if(before.direction!==after.direction)return 'reversal';
  const delta=(after.numerator*before.denominator-before.numerator*after.denominator)*BigInt(after.direction);
  return delta>0n?'faster':delta<0n?'slower':'steady';
 }
 let previous=null,priorRates=null;
 for(const date of [...dates.keys()].sort()){
  const pair=dates.get(date);
  const {ES,NQ}=pair;
  const invalid=ES===null||NQ===null?'conflicts':!ES||!NQ?'missingSide':
   !ES[0]||!NQ[0]?'zeroInterest':null;
  const weekly=date<TFF_TRANSITION_OBSERVATION;
  const weekday=new Date(date).getUTCDay();
  let linked=false;
  if(invalid)result[invalid]++;
  else {
   result.pairedDates++;
   if(previous){
    const days=(Date.parse(date)-Date.parse(previous.date))/86400000;
    if(weekly!==previous.weekly)result.transitionBreaks++;
    else if(weekly?days===7&&weekday===2:(weekday===3&&days===2)||(weekday===1&&days===5))linked=true;
    else result.irregularIntervals++;
   }
  }
  if(!linked){result.current={ES:null,NQ:null};priorRates=null;}
  else {
   const span=(Date.parse(date)-Date.parse(previous.date))/86400000;
   const rates={ES:rate(previous.pair.ES,ES,span),NQ:rate(previous.pair.NQ,NQ,span)};
   const es=rates.ES.direction,nq=rates.NQ.direction;
   if(priorRates){
    for(const root of ['ES','NQ']){
     result.pace[weekly?'weekly':'semiweekly'][root][compareRates(priorRates[root],rates[root])]++;
    }
   }
   priorRates=rates;
   const bucket=result[weekly?'weekly':'semiweekly'];
   bucket[!es||!nq?'oneOrBothFlat':es!==nq?'opposite':es>0?'bothUp':'bothDown']++;
   for(const [root,direction] of [['ES',es],['NQ',nq]]){
    // Compare signs only within the same contract. OI can move the share
    // even when the signed number of contracts remains unchanged.
    const [,l0,s0]=previous.pair[root], [,l1,s1]=pair[root];
    const netDirection=Math.sign((l1-s1)-(l0-s0));
    const category=!netDirection?(direction?'interestOnly':'bothFlat'):
     !direction?'shareFlat':direction===netDirection?'sameDirection':'oppositeDirection';
    result.agreement[weekly?'weekly':'semiweekly'][root][category]++;
    const last=result.current[root];
    const prior=last?.direction===direction?last:null;
    const start=prior?.start??previous.date;
    result.current[root]=direction?{direction,start,end:date,changes:(prior?.changes??0)+1,
     calendarDays:(Date.parse(date)-Date.parse(start))/86400000}:null;
   }
  }
  previous=invalid?null:{date,pair,weekly};
 }
 return result;
}
