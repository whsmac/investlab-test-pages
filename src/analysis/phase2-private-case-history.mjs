// Private local case linkage; no source uploads, actual alert or model changes.
import {reviewNotebook} from './phase2-event-notebook.mjs';
import {readForecastReview,reviewForecasts} from './phase2-forecast-review.mjs';
import {alertView} from './phase2-alert-policy.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const tok=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
export function reviewPrivateCaseHistory(p,{consent=false,asOf,localScopeId}={}){
 const now=instant(asOf);
 req(consent===true&&now!==null&&tok(localScopeId)&&exact(p,['format','scopeId','classification','notebook','forecast','cases','notices'])&&p.format==='INVESTLAB_PRIVATE_CASE_LOCAL_V1'&&p.scopeId===localScopeId&&['synthetic','user-declared-unverified'].includes(p.classification),'private local scope and consent');
 req(Array.isArray(p.cases)&&p.cases.length<=100&&Array.isArray(p.notices)&&p.notices.length<=500&&new TextEncoder().encode(JSON.stringify(p)).length<=16000000,'packet bounds');
 const notebook=reviewNotebook(p.notebook,{consent,asOf}),forecasts=readForecastReview(p.forecast,{consent,asOf});
 const records=new Map(notebook.records.map(r=>[r.id,r])),series=new Map(forecasts.series.map(a=>[a[0].seriesId,a])),notices=new Map(),caseIds=new Set(),usedNotices=new Set();
 for(const n of p.notices){
  req(exact(n,['id','version','priority','status','publishedAt'])&&tok(n.id)&&Number.isSafeInteger(n.version)&&n.version>=1&&instant(n.publishedAt)!==null&&instant(n.publishedAt)<=now,'notice declaration');
  const a=notices.get(n.id)??[];req(n.version===a.length+1&&(!a.length?n.status==='active':instant(n.publishedAt)>instant(a.at(-1).publishedAt)&&a.at(-1).status==='active'),'ordered notice history');a.push(n);notices.set(n.id,a);
 }
 const rows=[];
 for(const c of p.cases){
  req(exact(c,['id','researchId','eventId','notebookVersion','recordedAt','sourceKind','caseTicker','observations','forecastRef','noticeIds'])&&[c.id,c.researchId,c.eventId].every(tok)&&!caseIds.has(c.id)&&Number.isSafeInteger(c.notebookVersion)&&instant(c.recordedAt)!==null&&instant(c.recordedAt)<=now&&['screen-transcription','hypothesis-metadata'].includes(c.sourceKind)&&['NDX','SPX','TQQQ'].includes(c.caseTicker),'case metadata');
  caseIds.add(c.id);const r=records.get(c.researchId),v=r?.versions.find(x=>x.version===c.notebookVersion);
  req(r&&v&&r.event.id===c.eventId&&instant(v.recordedAt)<=instant(c.recordedAt)&&(c.caseTicker===r.event.ticker||c.caseTicker==='TQQQ'),'exact research identity and chronology');
  req(Array.isArray(c.observations)&&c.observations.length<=20,'observation metadata bound');
  const points=new Set();for(const o of c.observations){
   req(exact(o,['date','price','kind'])&&day(o.date)&&instant(o.date+'T00:00:00Z')<=instant(c.recordedAt)&&typeof o.price==='number'&&Number.isFinite(o.price)&&o.price>0&&o.price<=1e12&&['screen-high','screen-low','screen-close'].includes(o.kind)&&!points.has(o.date+'|'+o.kind),'screen metadata only');points.add(o.date+'|'+o.kind);
  }
  let f=null,forecastAtRegistration=null;
  if(c.forecastRef!==null){
   const z=c.forecastRef;req(exact(z,['seriesId','version'])&&tok(z.seriesId)&&Number.isSafeInteger(z.version)&&c.caseTicker!=='TQQQ','core forecast linkage only');
   const a=series.get(z.seriesId),issue=a?.find(x=>x.version===z.version);
   req(issue&&issue.ticker===r.event.ticker&&issue.baseDate===r.event.date&&instant(issue.recordedAt)<=instant(c.recordedAt),'exact forecast identity and chronology');
   const reviewed=reviewForecasts(p.forecast,{consent,asOf,ticker:issue.ticker,mode:issue.mode,baseDate:issue.baseDate,version:'all'}).rows;
   f=reviewed.find(x=>x.seriesId===z.seriesId&&x.version===z.version);
   // Reconstruct only the declared information visible at registration; full packet
   // was already validated at current asOf. Retain the exact linked forecast version.
   const registration=instant(c.recordedAt);
   const historical={format:p.forecast.format,forecasts:a.filter(x=>instant(x.recordedAt)<=registration),observations:forecasts.observations.filter(x=>x.ticker===issue.ticker&&instant(x.availableAt)<=registration)};
   forecastAtRegistration=reviewForecasts(historical,{consent,asOf:c.recordedAt,ticker:issue.ticker,mode:issue.mode,baseDate:issue.baseDate,version:'all'}).rows.find(x=>x.seriesId===z.seriesId&&x.version===z.version);
   req(f&&forecastAtRegistration,'exact forecast review linkage');
  }
  req(Array.isArray(c.noticeIds)&&c.noticeIds.length<=20&&c.noticeIds.every(tok),'notice references');
  const history=[];for(const id of c.noticeIds){
   const a=notices.get(id);req(a&&!usedNotices.has(id)&&instant(a[0].publishedAt)>=instant(v.recordedAt)&&instant(a[0].publishedAt)<=instant(c.recordedAt),'notice linkage or duplicate');usedNotices.add(id);history.push(...a.map(x=>structuredClone(x)));
  }
  const caseCutoff=instant(c.recordedAt);
  const noticeHistoryAtRegistration=history.filter(n=>instant(n.publishedAt)<=caseCutoff);
  const laterNoticeHistory=history.filter(n=>instant(n.publishedAt)>caseCutoff);
  const noticeStateAtRegistration=alertView({userId:localScopeId,now:c.recordedAt,notices:noticeHistoryAtRegistration});
  const noticeState=alertView({userId:localScopeId,now:asOf,notices:history});
  rows.push({id:c.id,researchId:r.id,eventId:r.event.id,notebookVersion:v.version,currentNotebookVersion:r.versions.at(-1).version,recordedAt:c.recordedAt,caseTicker:c.caseTicker,sourceKind:c.sourceKind,observations:structuredClone(c.observations),forecast:f,forecastAtRegistration,forecastCurrentReviewAsOf:f?asOf:null,forecastRegistrationReviewAsOf:f?c.recordedAt:null,forecastFirstAvailabilityVerified:false,noticeHistory:history,noticeHistoryAtRegistration,laterNoticeHistory,noticeStatesAtRegistration:noticeStateAtRegistration.latest,latestNoticeStates:noticeState.latest,screenPricesVerified:false,forecastVerified:false,actualAlertHistoryVerified:false,auxiliaryOnly:c.caseTicker==='TQQQ'});
 }
 req(usedNotices.size===notices.size,'unlinked notice history');
 return {format:'INVESTLAB_PRIVATE_CASE_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,rows,localScopeAuthenticated:false,originalSourceVerified:false,actualForecastCount:0,actualAlertsEnabled:false,sharedPublicationAllowed:false,modelEligible:false,alertEligible:false,requests:0,databaseWrites:0};
}
