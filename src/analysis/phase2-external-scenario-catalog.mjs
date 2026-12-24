// External source catalog: historical discovery metadata only, not an acquired report.
import {BLOOMBERG_SOURCES,validateSource,automaticGate} from './phase2-institution-collection.mjs';
import {RISK_PATHS} from './phase2-evidence-crosschecks.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,160}$/.test(x);
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
const https=x=>{try{const u=new URL(x);return typeof x==='string'&&x.length<=2048&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash}catch{return false}};
const clone=x=>structuredClone(x);
const original='https://www.bloomberg.com/news/features/2026-12-13/global-economy-2027-the-economic-cost-of-eight-major-risks';
export const BLOOMBERG_2027_DISCOVERY=Object.freeze({id:'SRC-23-004',sourceId:'bloomberg-economics',publicationDate:'2026-12-13',publicationInstant:null,recordedDate:'2026-12-14',originalUrl:original,access:'original-unavailable',identity:'excerpt-candidate',candidateLinks:Object.freeze(['https://ca.finance.yahoo.com/news/ai-oil-debt-war-eight-220017367.html','https://www.theedgesingapore.com/news/highlight/ai-oil-debt-and-war-eight-risks-global-economy-2027','https://www.business-standard.com/world-news/ai-crude-oil-debt-and-war-eight-risks-for-the-global-economy-in-2027-126121400133_1.html']),rights:'unverified',planRef:'docs/phase2/requirements/23-237-240-bloomberg-2027-outlook.md'});
function articleKey(url){
 const u=new URL(url);
 for(const k of [...u.searchParams.keys()])if(/^(utm_.*|fbclid|gclid)$/i.test(k))u.searchParams.delete(k);
 u.searchParams.sort();
 return u.origin+u.pathname.replace(/\/+$/,'')+u.search;
}
const metrics=Object.freeze(['world-growth','year-end-inflation']);
const basis=Object.freeze({'world-growth':'annual-growth','year-end-inflation':'year-end-inflation'});
const riskIds=new Set(RISK_PATHS.map(x=>x[0]));
export function seedBloomberg2027Catalog(){
 const source=clone(BLOOMBERG_SOURCES.find(s=>s.id==='bloomberg-economics'));
 const discovery=clone(BLOOMBERG_2027_DISCOVERY);
 return {format:'INVESTLAB_EXTERNAL_SCENARIO_CATALOG_LOCAL_V1',classification:'discovery-metadata-only',sources:[source],documents:[discovery],baselines:[2026,2027].flatMap(year=>metrics.map(metric=>({documentId:discovery.id,year,metric,unit:'percent',basis:basis[metric],definitionId:null,version:null,candidateValue:null,status:'unverified-excerpt'}))),risks:RISK_PATHS.map(([id])=>({documentId:discovery.id,id,classification:'independent-research-hypothesis'}))};
}
export function reviewExternalScenarioCatalog(p,{consent=false,asOf}={}){
 const now=instant(asOf);
 req(consent===true&&now!==null&&exact(p,['format','classification','sources','documents','baselines','risks'])&&p.format==='INVESTLAB_EXTERNAL_SCENARIO_CATALOG_LOCAL_V1'&&['discovery-metadata-only','synthetic','user-supplied-unverified'].includes(p.classification),'local schema and consent');
 for(const [a,n] of [[p.sources,100],[p.documents,100],[p.baselines,1000],[p.risks,800]])req(Array.isArray(a)&&a.length<=n,'catalog bound');
 const sources=new Map(),docs=new Map(),links=new Set();
 for(const raw of p.sources){const s=validateSource(raw);req(!sources.has(s.id),'duplicate source');sources.set(s.id,s)}
 for(const d of p.documents){
  req(exact(d,['id','sourceId','publicationDate','publicationInstant','recordedDate','originalUrl','access','identity','candidateLinks','rights','planRef'])&&token(d.id)&&sources.has(d.sourceId)&&!docs.has(d.id)&&day(d.publicationDate)&&day(d.recordedDate)&&d.publicationDate<=d.recordedDate&&instant(d.recordedDate+'T23:59:59Z')<=now&&(d.publicationInstant===null||instant(d.publicationInstant)!==null&&instant(d.publicationInstant)<=instant(d.recordedDate+'T23:59:59Z'))&&https(d.originalUrl)&&['original-unavailable','original-declared-accessible'].includes(d.access)&&['excerpt-candidate','declared-matched'].includes(d.identity)&&['unverified','restricted','authorized'].includes(d.rights)&&d.planRef==='docs/phase2/requirements/23-237-240-bloomberg-2027-outlook.md','document metadata');
  req(new URL(d.originalUrl).origin===new URL(sources.get(d.sourceId).sourceUrl).origin&&Array.isArray(d.candidateLinks)&&d.candidateLinks.length<=10&&d.candidateLinks.every(https)&&new Set(d.candidateLinks).size===d.candidateLinks.length&&!d.candidateLinks.includes(d.originalUrl),'source and candidate links');
  const registered=BLOOMBERG_2027_DISCOVERY,key=articleKey(d.originalUrl);
  if(d.id===registered.id||key===articleKey(original)){
   req(d.id===registered.id&&key===articleKey(original)&&d.sourceId===registered.sourceId&&
    d.publicationDate===registered.publicationDate&&d.recordedDate===registered.recordedDate,'registered document identity');
   // SRC-23-004 records a US local date without a city. Use the outer
   // limits across the 50 states for this December date only. These are
   // exclusion bounds, never a substitute for a release or access time.
   if(d.publicationInstant!==null){
    const t=instant(d.publicationInstant);
    const start=instant(registered.publicationDate+'T00:00:00-05:00');
    const end=instant(registered.publicationDate+'T00:00:00-10:00')+86400000;
    req(t>=start&&t<end,'registered publication day mismatch');
   }
  }
  const candidates=d.candidateLinks.map(articleKey);
  req(!links.has(key)&&!candidates.includes(key)&&new Set(candidates).size===candidates.length,'duplicate article');
  links.add(key);docs.set(d.id,d);
 }
 const baseKeys=new Set(),baselines=p.baselines.map(b=>{
  req(exact(b,['documentId','year','metric','unit','basis','definitionId','version','candidateValue','status'])&&docs.has(b.documentId)&&Number.isInteger(b.year)&&b.year>=1900&&b.year<=2200&&metrics.includes(b.metric)&&b.unit==='percent'&&b.basis===basis[b.metric]&&(b.definitionId===null||token(b.definitionId))&&(b.version===null||token(b.version))&&(b.candidateValue===null||Number.isFinite(b.candidateValue)&&Math.abs(b.candidateValue)<=1000)&&['unverified-excerpt','declared-original'].includes(b.status),'baseline metadata');
  const k=JSON.stringify([b.documentId,b.year,b.metric,b.version]);req(!baseKeys.has(k),'duplicate baseline');baseKeys.add(k);
  const d=docs.get(b.documentId),s=sources.get(d.sourceId),eligible=p.classification!=='discovery-metadata-only'&&d.access==='original-declared-accessible'&&d.identity==='declared-matched'&&d.rights==='authorized'&&s.rights==='authorized'&&!!s.permissionRef&&(!s.paid||s.paidApproved)&&d.publicationInstant!==null&&b.status==='declared-original'&&b.definitionId!==null&&b.version!==null&&b.candidateValue!==null;
  return {documentId:b.documentId,year:b.year,metric:b.metric,unit:b.unit,basis:b.basis,definitionId:b.definitionId,version:b.version,value:eligible?b.candidateValue:null,status:eligible?'local-declaration-only':'withheld-pending-source-definition-rights',kind:'external-forecast',actualValue:null,investlabEstimate:null,sourceVerified:false};
 });
 const riskKeys=new Set(),risks=p.risks.map(x=>{
  req(exact(x,['documentId','id','classification'])&&docs.has(x.documentId)&&riskIds.has(x.id)&&x.classification==='independent-research-hypothesis','risk mapping');
  const k=x.documentId+'|'+x.id;req(!riskKeys.has(k),'duplicate risk');riskKeys.add(k);
  const [id,label,domains,indicators]=RISK_PATHS.find(y=>y[0]===x.id);
  return {...clone(x),label,domains:[...domains],indicators:[...indicators],articleHeadingVerified:false,probability:null,impact:null,modelEligible:false};
 });
 const documents=[...docs.values()].map(d=>({...clone(d),automaticGate:automaticGate(sources.get(d.sourceId)),identityVerified:false,rightsVerified:false,actualCollectionEnabled:false}));
 return {format:'INVESTLAB_EXTERNAL_SCENARIO_CATALOG_REVIEW_V1',classification:p.classification,asOf,documents,baselines,risks,sourceVerified:false,firstAvailableVerified:false,rightsVerified:false,modelEligible:false,alertEligible:false,actualCollectionEnabled:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}

// One catalog per registered document. Reposts are leads, not independent sources.
export function catalogOverlap(review,documentId){
 const doc=review.documents.find(x=>x.id===documentId);
 req(doc,'unknown catalog document');
 const rows=review.risks.filter(x=>x.documentId===documentId);
 const indicators=new Map();
 for(const row of rows)for(const id of row.indicators){
  if(!indicators.has(id))indicators.set(id,[]);
  indicators.get(id).push(row.label);
 }
 const baseline=review.baselines.filter(x=>x.documentId===documentId);
 return {documentId,mappings:rows.reduce((n,x)=>n+x.indicators.length,0),
  uniqueIndicators:indicators.size,shared:[...indicators].filter(([,labels])=>labels.length>1).map(([id,labels])=>({id,labels})),
  withheld:baseline.filter(b=>b.value===null).length,baselineCount:baseline.length};
}
