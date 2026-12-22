// Compare declarations to the existing reviewed BLS release metadata only.
// No network, raw observation authentication, vintage promotion or model use.
import {reviewInstitutionMacro} from './phase2-institution-macro-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const need=(v,m)=>{if(!v)throw Error(m);};
// Explicit local declaration contract, not an equivalence assertion for FRED UNRATE.
export const BLS_UNEMPLOYMENT_DEFINITION=Object.freeze({id:'LNS14000000',provider:'BLS',metric:'unemployment rate',frequency:'monthly',unit:'percent',basis:'civilian U-3',seasonalAdjustment:'SA'});
const same=s=>Object.entries(BLS_UNEMPLOYMENT_DEFINITION).every(([k,v])=>s?.[k]===v);
const officialUrl=s=>typeof s==='string'&&/^https:\/\/www\.bls\.gov\/news\.release\/archives\/empsit_\d{8}\.htm$/.test(s);
const month=s=>typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s);
function dayElapsed(date,now){
 const start=instant(date+'T00:00:00Z');
 return start!==null&&start+86400000<=now;
}
export function reconcileBlsReleaseMetadata(raw,options){
 return reviewMacroWithBlsMetadata(raw,options).metadata;
}
export function reviewMacroWithBlsMetadata(raw,{consent=false,asOf,releaseSamples,alfredEvidence,laborSources}={}){
 const comparison=reviewInstitutionMacro(raw,{consent,asOf}),now=instant(asOf);
 need(releaseSamples?.format==='INVESTLAB_MACRO_RELEASE_SAMPLES_V1'&&releaseSamples.historyComplete===false&&releaseSamples.firstAvailableVerified===false&&Array.isArray(releaseSamples.records),'release sample metadata required');
 need(alfredEvidence?.format==='INVESTLAB_ALFRED_SOURCE_RELEASE_EVIDENCE_V1'&&Array.isArray(alfredEvidence.releases)&&alfredEvidence.gates?.actualTimelineEligible===false,'prior BLS archive metadata required');
 need(laborSources?.format==='INVESTLAB_LABOR_PRICE_PRODUCTIVITY_SOURCE_REVIEW_V1'&&laborSources.sources?.some(s=>s.id==='UNEMP'&&s.publisher==='BLS'&&s.series==='LNS14000000'&&s.frequency==='monthly'),'BLS definition metadata required');
 const correction=laborSources.knownCorrection;
 need(correction?.affectedSeries==='LNS14000000'&&/^\d{4}-\d{2}-\d{2}$/.test(correction.dateLabel)&&instant(correction.dateLabel+'T00:00:00Z')!==null&&typeof correction.source==='string','correction metadata required');
 const catalog=new Map();
 function insert(row){need(month(row.period)&&officialUrl(row.sourceUrl)&&instant(row.publishedAt)!==null&&!catalog.has(row.period),'invalid or ambiguous release metadata');catalog.set(row.period,row);}
 for(const x of releaseSamples.records.filter(x=>x.kind==='employment'))insert({period:x.referencePeriod,sourceUrl:x.sourceUrl,publishedAt:x.publishedAt,metadataId:x.id,reissuedDate:null,metadataType:'reviewed-embargo-sample'});
 for(const x of alfredEvidence.releases.filter(x=>x.indicatorId==='I18'&&x.seriesId==='UNRATE')){
  need(x.firstAvailableAt===null&&x.originalBytesVerified===false&&x.matchedVintageVerified===false&&x.firstAvailableVerified===false,'unexpected vintage verification claim');
  insert({period:x.observationMonth,sourceUrl:x.sourceUrl,publishedAt:x.embargoUntil,metadataId:x.releaseId,reissuedDate:x.archiveReissuedDate??null,metadataType:'reviewed-BLS-archive-embargo'});
 }
 const series=new Map(raw.series.map(s=>[s.id,s])),rows=[];
 for(const r of raw.releases){
  const s=series.get(r.seriesId);if(instant(r.publishedAt)>now||s.id!==BLS_UNEMPLOYMENT_DEFINITION.id)continue;
  const entry=catalog.get(r.period),known=entry&&instant(entry.publishedAt)<=now?entry:null;
  let status;
  if(!same(s))status='definition-mismatch';
  else if(r.edition!==1)status='revision-not-established';
  else if(!known)status='no-reviewed-release-sample';
  else if(r.sourceUrl!==known.sourceUrl||instant(r.publishedAt)!==instant(known.publishedAt))status='release-metadata-mismatch';
  else status='release-metadata-match';
  const comparable=!!known&&same(s)&&r.edition===1;
  const urlMatches=comparable?r.sourceUrl===known.sourceUrl:null;
  const timeMatches=comparable?instant(r.publishedAt)===instant(known.publishedAt):null;
  const available=instant(r.availableAt);
  rows.push({urlMatches,timeMatches,releaseId:r.id,seriesId:r.seriesId,period:r.period,edition:r.edition,status,metadataId:known?.metadataId??null,declaredPublishedAt:r.publishedAt,reviewedEmbargoAt:known?.publishedAt??null,reviewedSourceUrl:known?.sourceUrl??null,archiveReissuedDate:known?.reissuedDate&&dayElapsed(known.reissuedDate,now)?known.reissuedDate:null,declaredAvailabilityAt:available!==null&&available<=now?r.availableAt:null,valuesVerified:false,firstAvailableVerified:false,originalBytesVerified:false});
 }
 const counts={};for(const x of rows)counts[x.status]=(counts[x.status]??0)+1;
 const byId=new Map(rows.map(x=>[x.releaseId,x]));
 const paired=comparison.audit.filter(x=>x.first&&x.seriesId===BLS_UNEMPLOYMENT_DEFINITION.id).map(x=>({windowId:x.id,firstReleaseId:x.first.releaseId,firstMetadataStatus:byId.get(x.first.releaseId)?.status??'not-reviewed',latestReleaseId:x.latest?.releaseId??x.latestDeclaredReleaseId??null,
  latestMetadataStatus:(x.latest||x.latestDeclaredReleaseId)?byId.get(x.latest?.releaseId??x.latestDeclaredReleaseId)?.status??'not-reviewed':null}));
 return {comparison,metadata:{classification:comparison.classification,asOf,reviewedCatalogPeriods:[...catalog.values()].filter(x=>instant(x.publishedAt)<=now).map(x=>x.period).sort(),declaredReleases:rows.length,counts,rows,paired,correctionNotice:dayElapsed(correction.dateLabel,now)?{dateLabel:correction.dateLabel,sourceUrl:correction.source,affectedPeriodsVerified:false,exactPublicationInstantVerified:false}:null,historyComplete:false,sourceValuesVerified:false,firstAvailableVerified:false,rightsVerified:false,actualEvaluatedPairs:0,modelEligible:false,requests:0,databaseWrites:0}};
}
