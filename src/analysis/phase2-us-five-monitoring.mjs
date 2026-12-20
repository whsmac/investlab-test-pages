// Local point-in-time monitor; no transport, storage, alert, model, scheduling or publication authority.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {selectObservationVintages} from './phase2-vintage-selection.mjs';
const freeze=x=>Object.freeze(x);
const route=(metric,sourceId,frequency,unit,meaning,subject=false)=>freeze({metric,sourceId,frequency,unit,meaning,subject,country:'US'});
export const US_MONITOR_ROUTES=freeze({
 'HY-FRED':route('US-MON-01','FRED:BAMLH0A0HYM2','daily','percentage-points','option-adjusted-spread'),
 'M2-ALFRED':route('US-MON-02','ALFRED:M2SL','monthly','USD-billions','seasonally-adjusted-M2-level'),
 'M2-H6':route('US-MON-02','FRB:H6:M2SL','monthly','USD-billions','seasonally-adjusted-M2-level'),
 'VIX-CBOE':route('US-MON-03','CBOE:VIX','daily','index-points','implied-volatility-not-direction'),
 'VIX-FRED':route('US-MON-03','FRED:VIXCLS','daily','index-points','implied-volatility-not-direction'),
 'MARGIN-FINRA':route('US-MON-04','FINRA:margin-debit-balances','monthly','USD-millions','customer-margin-debit-balance'),
 'CFTC-TFF-ES':route('US-MON-05','CFTC:TFF:ES:asset-manager-institutional','weekly-to-semiweekly','contracts','futures-net-position-not-cash-trades'),
 'CFTC-TFF-NQ':route('US-MON-05','CFTC:TFF:NQ:asset-manager-institutional','weekly-to-semiweekly','contracts','futures-net-position-not-cash-trades')
});
// 846 Hansuk B: CFTC only for the five-indicator institutional proxy. No acquisition authorization.
export const INSTITUTION_SOURCE_SELECTION=freeze({choice:'B',routeIds:freeze(['CFTC-TFF-ES','CFTC-TFF-NQ']),excluded13F:true,newCollectionAuthorized:false,recurringCollectionAuthorized:false});
export const US_MONITOR_IDS=freeze(['US-MON-01','US-MON-02','US-MON-03','US-MON-04','US-MON-05']);
const txt=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=500;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
const msDay=86400000;
export const TFF_TRANSITION_OBSERVATION='2026-12-14';
const TFF_CODES=freeze({'CFTC-TFF-ES':'13874A','CFTC-TFF-NQ':'209742'});
// 2026-12-14 observation first new regime; 2026-12-16 launch. Planned cadence is not actual disclosure proof.
export function monitorFrequency(routeId,observationDate){
 if(!Object.hasOwn(US_MONITOR_ROUTES,routeId)||!day(observationDate))return null;
 if(Object.hasOwn(TFF_CODES,routeId))return observationDate<TFF_TRANSITION_OBSERVATION?'weekly':'semiweekly';
 return US_MONITOR_ROUTES[routeId].frequency;
}
export const OBSERVED_MONITOR_POLICY=freeze({'HY-FRED':'provider-purpose-blocked','M2-ALFRED':'provider-purpose-blocked','M2-H6':'direct-government-conditional','VIX-CBOE':'restricted-volatility','VIX-FRED':'restricted-volatility','MARGIN-FINRA':'source-specific-rights-pending','CFTC-TFF-ES':'direct-government-conditional','CFTC-TFF-NQ':'direct-government-conditional'});
const key=x=>JSON.stringify(x);
const iso=t=>new Date(t).toISOString();
const formatters=new Map(['America/New_York','America/Chicago'].map(zone=>[zone,new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'})]));
const zonedDay=(t,zone)=>formatters.get(zone).formatToParts(t).reduce((a,p)=>{if(['year','month','day'].includes(p.type))a[p.type]=p.value;return a;},{});
const localDay=(t,z)=>{const a=zonedDay(t,z);return a.year+'-'+a.month+'-'+a.day;};
// Conservative upper bound for a verified date-only release, including DST.
// No default timezone, scheduled time or observation-date inference.
export function monitorPublicTime(value,precision,zone){
 if(!['America/New_York','America/Chicago'].includes(zone))return null;
 if(precision==='instant')return instant(value);
 if(precision!=='date'||!day(value))return null;
 const midnight=instant(value+'T00:00:00Z');
 let lo=midnight,hi=midnight+2*msDay;
 while(lo+1<hi){const mid=Math.floor((lo+hi)/2);if(localDay(mid,zone)<=value)lo=mid;else hi=mid;}
 return localDay(lo,zone)===value?lo:null;
}
function validPeriod(r,s){
 if(!day(r.observationStart)||!day(r.observationEnd)||r.observationStart<'2000-01-01'||r.observationEnd<r.observationStart)return false;
 const start=r.observationStart,end=r.observationEnd;
 if(Object.hasOwn(TFF_CODES,r.routeId))return start===end&&r.contractCode===TFF_CODES[r.routeId]&&r.contractScope==='futures-only'&&r.participantCategory==='asset-manager-institutional';
 if(s.frequency==='daily')return start===end;
 if(start.slice(8)!=='01')return false;
 const [y,m]=start.split('-').map(Number), monthly=s.frequency==='monthly';
 if(!monthly&&![1,4,7,10].includes(m))return false;
 return end===iso(Date.UTC(y,m-1+(monthly?1:3),1)-msDay).slice(0,10);
}
// For observed values, caller must attest existing upload + source-specific offline rights and
// actual evidence. This is a local input boundary, not independent verification of permissions.
// Existing Cboe permissions are narrower: observed VIX cannot enter this combined monitor at all.
export function monitorUsFive(records,{asOf,mode='historical',datasetClass='synthetic',reviewAgeDays=null}={}){
 const cut=instant(asOf);
 if(!Array.isArray(records)||cut===null||!['historical','operational-replay'].includes(mode)||!['synthetic','observed'].includes(datasetClass)||
  !(reviewAgeDays===null||Number.isSafeInteger(reviewAgeDays)&&reviewAgeDays>=0))throw new TypeError('Invalid monitor scope');
 const reject={},groups=new Map(),allowed=[],blockedGroups=new Map();
 const hosts={'HY-FRED':'fred.stlouisfed.org','M2-ALFRED':'alfred.stlouisfed.org','M2-H6':'www.federalreserve.gov','VIX-CBOE':'www.cboe.com','VIX-FRED':'fred.stlouisfed.org','MARGIN-FINRA':'www.finra.org','CFTC-TFF-ES':'www.cftc.gov','CFTC-TFF-NQ':'www.cftc.gov'};
 const sourceUrlOK=r=>{try{const u=new URL(r.sourceUrl);return u.protocol==='https:'&&(u.hostname===hosts[r.routeId]||Object.hasOwn(TFF_CODES,r.routeId)&&u.hostname==='publicreporting.cftc.gov')&&!u.username&&!u.password&&!u.port&&!u.hash&&(!u.search||r.routeId==='M2-ALFRED'&&u.search==='?seid=M2SL');}catch{return false;}};
 const count=(k,n=1)=>{reject[k]=(reject[k]??0)+n;};
 for(const r of records){
  if(r?.routeId==='SEC-13F'){count('scope-excluded-13f');continue;}
  const spec=Object.hasOwn(US_MONITOR_ROUTES,r?.routeId)?US_MONITOR_ROUTES[r.routeId]:null;
  if(!spec||r.datasetClass!==datasetClass||r.country!==spec.country||r.sourceId!==spec.sourceId||r.frequency!==monitorFrequency(r.routeId,r.observationEnd)||r.unit!==spec.unit||
   (spec.subject?!txt(r.subjectId):r.subjectId!=null)||!validPeriod(r,spec)||!txt(r.sourceUrl)||!sourceUrlOK(r)||!txt(r.evidenceRef)||!txt(r.vintageId)){
   count('invalid-route-or-period');continue;
  }
  if(datasetClass==='synthetic'&&r.rightsStatus!=='synthetic-only'){count('synthetic-scope-mismatch');continue;}
  if(datasetClass==='observed'){
   const policy=OBSERVED_MONITOR_POLICY[r.routeId];
   if(policy!=='direct-government-conditional'){count(policy);continue;}
   if(r.rightsStatus!=='a01-offline-point-in-time-confirmed'||r.existingUpload!==true||r.sourceIdentityVerified!==true||!txt(r.rightsEvidenceRef)||r.routeId==='M2-H6'&&r.officialSeriesCode!=='H6/H6_M2/M2.M'){count('rights-or-scope-unverified');continue;}
  }
  if(r.publicationVerified!==true||r.firstAvailableVerified!==true){count('unverified-publication-or-availability');continue;}
  const pub=monitorPublicTime(r.publishedAt,r.publishedAtPrecision,r.sourceTimezone),
   avail=monitorPublicTime(r.verifiedAvailableAt,r.availableAtPrecision,r.sourceTimezone),collected=instant(r.collectedAt);
  const referenceOK=r.routeId!=='MARGIN-FINRA'||day(r.referenceDate)&&r.referenceDate>=r.observationStart&&r.referenceDate<=r.observationEnd&&txt(r.referenceDateEvidenceRef);
  // Period is in the source timezone, not UTC midnight; an observation covering a calendar
  // day/month may only be disclosed once the local period ends (actual market-close series
  // use the source observation date and may publish during that day).
  const localPub=pub===null?null:localDay(pub,r.sourceTimezone);
  if(pub===null||avail===null||collected===null||avail<pub||collected<avail||localPub<r.observationEnd||spec.frequency!=='daily'&&localPub===r.observationEnd||!referenceOK){count('invalid-chronology');continue;}
  if(Math.max(pub,avail,mode==='operational-replay'?collected:-Infinity)>cut){count('not-yet-available');continue;}
  const seriesId=key([r.routeId,r.subjectId??null]), groupKey=key([seriesId,r.observationEnd]);
  const entry={r,spec,seriesId,groupKey,pub,avail,collected};
  if(!groups.has(groupKey))groups.set(groupKey,[]);
  groups.get(groupKey).push(entry);
 }
 // Validate revision chain within each already-public period; invalid future rows cannot
 // contaminate an earlier snapshot, and an incomplete/conflicting current chain cannot fall back.
 for(const [g,entries] of groups){
  const versions=new Map(), signatures=new Map();
  let invalid=false;
  for(const e of entries){
   const r=e.r,id=r.vintageId,prior=r.supersedesVintageId;
   if(typeof r.isRevision!=='boolean'||(r.isRevision?(!txt(prior)||prior===id):prior!==null)){invalid=true;break;}
   const signature=key([r.value===null?'null':typeof r.value,Number.isFinite(r.value)?r.value:null,e.pub,e.avail,e.collected,r.evidenceRef,r.sourceUrl,r.isRevision,prior,r.publishedAtPrecision,r.availableAtPrecision,r.sourceTimezone,r.referenceDate??null,r.referenceDateEvidenceRef??null]);
   if(versions.has(id)&&signatures.get(id)!==signature){invalid=true;break;}
   versions.set(id,e);signatures.set(id,signature);
  }
  if(!invalid){
   const ordered=[...versions.values()].sort((a,b)=>a.avail-b.avail);
   invalid=ordered.some((e,i)=>i===0?e.r.isRevision:e.avail<=ordered[i-1].avail||!e.r.isRevision||e.r.supersedesVintageId!==ordered[i-1].r.vintageId);
  }
  if(invalid){blockedGroups.set(g,{seriesId:entries[0].seriesId,observationDate:entries[0].r.observationEnd,sourceId:entries[0].spec.sourceId,status:'revision-chain-review'});count('revision-chain-review',entries.length);continue;}
  allowed.push(...entries);
 }
 // Use approved common vintage selector; preserve source/subject separation.
 const candidates=allowed.map(e=>({seriesId:e.seriesId,observationDate:e.r.observationEnd,sourceId:e.spec.sourceId,versionId:e.r.vintageId,value:e.r.value,
   publishedAt:iso(e.pub),availableAt:iso(e.avail),evidenceRef:e.r.evidenceRef,firstAvailableVerified:true}));
 const selected=selectObservationVintages(candidates,asOf);
 const byVintage=new Map(allowed.map(e=>[key([e.seriesId,e.r.observationEnd,e.r.vintageId]),e]));
 const eligible=selected.selected.map(x=>{
  const e=byVintage.get(key([x.seriesId,x.observationDate,x.versionId])),r=e.r;
  const ageDays=Math.floor((cut-e.avail)/msDay);
  return {routeId:r.routeId,subjectId:r.subjectId??null,metric:e.spec.metric,meaning:e.spec.meaning,country:'US',frequency:r.frequency,contractCode:r.contractCode??null,contractScope:r.contractScope??null,participantCategory:r.participantCategory??null,
   observationStart:r.observationStart,observationEnd:r.observationEnd,referenceDate:r.routeId==='MARGIN-FINRA'?r.referenceDate:null,sourceProvider:r.sourceId.split(':')[0],seriesId:r.sourceId,sourceId:r.sourceId,sourceUrl:r.sourceUrl,unit:r.unit,value:x.value,qualityStatus:'numeric',
   publishedAt:r.publishedAt,publishedAtPrecision:r.publishedAtPrecision,sourceTimezone:r.sourceTimezone,collectedAt:r.collectedAt,
   verifiedAvailableAt:r.verifiedAvailableAt,availableAtPrecision:r.availableAtPrecision,publicUseNotBefore:iso(e.avail),replayUseNotBefore:iso(Math.max(e.avail,e.collected)),
   evidenceRef:r.evidenceRef,vintageId:r.vintageId,isRevision:r.isRevision,supersedesVintageId:r.supersedesVintageId,
   rightsStatus:r.rightsStatus,rightsEvidenceRef:datasetClass==='observed'?r.rightsEvidenceRef:null,ageDays,reviewAgeExceeded:reviewAgeDays===null?null:ageDays>reviewAgeDays,modelEligible:false};
 });
 const allGroups=[...selected.reviewGroups,...blockedGroups.values()];
 const latest=new Map();
 for(const g of allGroups){const prior=latest.get(g.seriesId);if(!prior||g.observationDate>prior.observationDate)latest.set(g.seriesId,g);}
 const series=[...latest.values()].map(g=>{
  const [routeId,subjectId]=JSON.parse(g.seriesId);
  const spec=US_MONITOR_ROUTES[routeId],value=eligible.find(e=>e.routeId===routeId&&e.subjectId===subjectId&&e.observationEnd===g.observationDate)??null;
  return {routeId,subjectId,metric:spec.metric,meaning:spec.meaning,frequency:monitorFrequency(routeId,g.observationDate),latestVerifiedPeriod:g.observationDate,
   status:g.status==='numeric'?'last-verified-release':g.status,latest:g.status==='numeric'?value:null};
 }).sort((a,b)=>key([a.routeId,a.subjectId]).localeCompare(key([b.routeId,b.subjectId])));
 return {asOf,mode,datasetClass,metrics:US_MONITOR_IDS.map(id=>({id,country:'US',series:series.filter(s=>s.metric===id),actualDailyInstitutionalNetFlow:id==='US-MON-05'?null:undefined})),
  eligible,excluded:{...reject},vintageExcluded:selected.excluded,actualDataVerified:false,sourceRightsIndependentlyVerified:false,
  actualCollectionEnabled:false,recurringCollectionEnabled:false,morningReportEnabled:false,modelEligible:false,operationalAccepted:false};
}
