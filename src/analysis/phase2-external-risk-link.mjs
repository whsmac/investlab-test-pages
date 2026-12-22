// Exact local catalog-to-risk-path join. No new risk orientation, score or source validation.
import {seedBloomberg2027Catalog,reviewExternalScenarioCatalog} from './phase2-external-scenario-catalog.mjs';
import {reviewRiskPaths} from './phase2-evidence-crosschecks.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const roles=['leading','transmission','mitigation','counter'];
export function reviewExternalRiskLink(p,{consent=false,asOf}={}){
 const reuse=p?.catalog===undefined;
 if(reuse){
  req(exact(p,['format','classification','documentId','study'])&&p.format==='INVESTLAB_EXTERNAL_RISK_LINK_LOCAL_V1','explicit reference required');
  const catalog=seedBloomberg2027Catalog(),doc=catalog.documents[0];
  req(p.documentId===doc.id,'unregistered document');
  p={...p,catalog,registeredAt:doc.recordedDate+'T23:59:59Z'};
 }
 const now=instant(asOf);
 req(consent===true&&now!==null&&exact(p,['format','classification','catalog','documentId','study','registeredAt'])&&p.format==='INVESTLAB_EXTERNAL_RISK_LINK_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent and classification');
 req(p.classification!=='user-supplied-unverified'||p.catalog?.classification!=='synthetic','synthetic catalog cannot be real evidence');
 const registered=instant(p.registeredAt),cut=instant(p.study?.cutoff);
 req(registered!==null&&cut!==null&&registered<=cut&&cut<=now,'study chronology');
 // Use the conservative catalog registration cutoff, not a later copy of the article.
 const catalog=reviewExternalScenarioCatalog(p.catalog,{consent,asOf:p.registeredAt});
 const doc=catalog.documents.find(d=>d.id===p.documentId);
 req(doc,'exact document required');
 const mappings=catalog.risks.filter(x=>x.documentId===doc.id);
 req(mappings.length>0&&Array.isArray(p.study?.paths)&&p.study.paths.every(x=>mappings.some(m=>m.id===x.id)),'unregistered risk mapping');
 const review=reviewRiskPaths(p.study,{consent,asOf});
 const byPath=new Map(review.paths.map(x=>[x.id,x]));
 const rows=mappings.map(m=>{
  const path=byPath.get(m.id),conditions=path?.conditions??[];
  const roleCoverage=roles.map(role=>{const a=conditions.filter(c=>c.role===role);return {role,declared:a.length,known:a.filter(c=>c.state!=='unknown').length,matched:a.filter(c=>c.state==='match').length,different:a.filter(c=>c.state==='different').length,unknown:a.filter(c=>c.state==='unknown').length}});
  const untestedIndicators=m.indicators.filter(id=>!conditions.some(c=>c.indicatorId===id));
  const state=!path?'not-studied':conditions.some(c=>c.state==='unknown')||roleCoverage.some(c=>c.declared===0)||untestedIndicators.length?'incomplete-local-evidence':'declared-conditions-reviewed';
  return {documentId:doc.id,id:m.id,label:m.label,domains:m.domains,indicators:m.indicators,state,hypothesis:path?.hypothesis??null,transmission:path?.transmission??null,mitigation:path?.mitigation??null,positiveAlternative:path?.positive??null,conditions,roleCoverage,untestedIndicators,reusedIndicators:path?.reusedIndicators??[],uniqueEvidenceCount:path?.uniqueEvidenceCount??0,externalHeadingVerified:false,sourceVerified:false,causalityVerified:false,impact:null,probability:null};
 });
 // Keep per-path evidence; count each existing exact evidence identity only once.
 const evidence=new Map(),sharedUses=new Map();
 for(const row of rows)for(const c of row.conditions){
  if(c.evidenceKey===null)continue;
  if(!sharedUses.has(c.evidenceKey))sharedUses.set(c.evidenceKey,[]);
  sharedUses.get(c.evidenceKey).push({path:row.id,label:row.label,indicatorId:c.indicatorId,role:c.role,state:c.state,direction:c.direction});
 }
 for(const row of rows)for(const c of row.conditions)if(c.evidenceKey!==null){
  const a=evidence.get(c.evidenceKey)??new Set();a.add(row.id);evidence.set(c.evidenceKey,a);
 }
 req(evidence.size===review.uniqueEvidenceCount,'evidence join mismatch');
 return {reusedRegistration:reuse,format:'INVESTLAB_EXTERNAL_RISK_LINK_REVIEW_V1',classification:p.classification,visibility:'private-local-only',document:{id:doc.id,sourceId:doc.sourceId,originalUrl:doc.originalUrl,publicationDate:doc.publicationDate,identityVerified:false,rightsVerified:false},registeredAt:p.registeredAt,cutoff:p.study.cutoff,rows,registeredRiskCount:rows.length,studiedRiskCount:review.paths.length,uniqueEvidenceCount:evidence.size,sharedEvidence:[...evidence].filter(([,a])=>a.size>1).map(([key,a])=>({key,paths:[...a],uses:sharedUses.get(key)})),sourceVerified:false,registrationVerified:false,officialObservationVerified:false,calendarVerified:false,causalityVerified:false,actualRiskScore:null,indexImpact:null,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}

