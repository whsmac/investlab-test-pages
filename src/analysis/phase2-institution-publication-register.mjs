// All current private reports and historical editions, with independent receipt evidence.
// Date labels do not certify first public availability, rights, authenticity beyond the recorded receipts, or model eligibility.
import {RETAINED_PUBLICATION_EVIDENCE} from './phase2-institution-publication-evidence.mjs';
const requireMatch=ok=>{if(!ok)throw Error('원문 판본·발행표기·검증상태 대조 오류');};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const validMonth=s=>typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const timestamp=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(s)&&Number.isFinite(Date.parse(s));
const pages=(p,doc)=>Number.isInteger(p)&&p>=1&&p<=doc.pages;
export function reviewPrivatePublicationRegister(raw,complete,muse,{consent=false}={}){
 requireMatch(consent===true&&exact(raw,['format','archiveSha256','rows'])&&raw.format==='INVESTLAB_23_161_PRIVATE_PUBLICATION_V2'&&raw.archiveSha256===complete.privateArchive.sha256);
 const currentIng=muse.currentIng;
 const documents=[...complete.files.map(f=>({...f,version:f.number===13?'historical-summary':'current',receipt:muse.files.some(m=>m.priorShaMatches&&m.sha256===f.sha256)?'independent-byte-match':'official-archive'})),{...currentIng,kind:'pdf',url:null,version:'current',receipt:'Muse-supplied-original'}];
 requireMatch(documents.length===29&&new Set(documents.map(d=>d.sha256)).size===29&&Array.isArray(raw.rows)&&raw.rows.length===29&&new Set(raw.rows.map(r=>r.sha256)).size===29);
 const historical=RETAINED_PUBLICATION_EVIDENCE;
 const rows=documents.map(doc=>{
  const e=raw.rows.find(r=>r.sha256===doc.sha256);
  requireMatch(exact(e,['number','part','sha256','version','date','precision','basis','page','publisherTimestamp','modifiedTimestamp','firstUseDate','firstUsePage','nonPublication'])&&e.number===doc.number&&e.part===doc.part&&e.version===doc.version);
  const pdf=doc.kind==='pdf',prior=historical.find(p=>p.sha256===doc.sha256);
  if(prior)for(const k of ['number','part','date','precision','basis','publisherTimestamp','modifiedTimestamp'])requireMatch(e[k]===prior[k]);
  if(e.precision==='day')requireMatch(validDay(e.date)&&(pdf?e.basis==='pdf-document-date'&&pages(e.page,doc):['html-visible-and-metadata','html-visible-timezone-inconsistent','html-visible-published-date','html-visible-date-no-zone'].includes(e.basis)&&e.page===null));
  else if(e.precision==='month')requireMatch(pdf&&validMonth(e.date)&&e.basis==='pdf-cover-month'&&e.page===1);
  else requireMatch(e.precision==='unknown'&&e.date===null&&e.page===null&&['date-unconfirmed','main-date-unconfirmed'].includes(e.basis));
  for(const v of [e.publisherTimestamp,e.modifiedTimestamp])requireMatch(v===null||(!pdf&&e.basis==='html-visible-and-metadata'&&timestamp(v)));
  requireMatch(e.publisherTimestamp===null||e.publisherTimestamp.startsWith(e.date));
  requireMatch(e.modifiedTimestamp===null||e.publisherTimestamp!==null&&Date.parse(e.modifiedTimestamp)>=Date.parse(e.publisherTimestamp));
  requireMatch(e.firstUseDate===null?e.firstUsePage===null:pdf&&validDay(e.firstUseDate)&&pages(e.firstUsePage,doc)&&e.precision==='month'&&e.firstUseDate.startsWith(e.date));
  if(e.nonPublication!==null){const b=e.nonPublication;requireMatch(pdf&&e.precision==='unknown'&&exact(b,['basis','date','page'])&&pages(b.page,doc)&&(['opinion-as-of-month','statistical-cutoff-month'].includes(b.basis)?validMonth(b.date):b.basis==='market-data-as-of-day'&&validDay(b.date)));}
  // Crucial: the full ING report has no supplied exact URL; never attach the historical summary's URL.
  if(doc.receipt==='Muse-supplied-original')requireMatch(doc.number===13&&doc.url===null&&e.date===muse.ingFullReport.coverDate&&e.page===1);
  if(doc.version==='historical-summary')requireMatch(e.date===muse.ingFullReport.historicalSummaryDate&&e.page===1);
  return {...structuredClone(e),kind:doc.kind,pages:doc.pages,sourceUrl:doc.url,receipt:doc.receipt,originalRetained:true,firstAvailableAt:null,rightsVerified:false,forecastValuesExtracted:false,privateOnly:true};
 });
 const count=(key,val)=>rows.filter(r=>r[key]===val).length;
 requireMatch(count('version','current')===28&&count('version','historical-summary')===1&&count('receipt','independent-byte-match')===19&&count('receipt','official-archive')===9&&count('receipt','Muse-supplied-original')===1);
 return {rows,mainCount:26,attachmentCount:2,historicalCount:1,days:count('precision','day'),months:count('precision','month'),unknown:count('precision','unknown'),independentMatches:19,archiveOnly:9,museOnly:1,firstAvailableVerified:0,sourceUrlUnknown:count('sourceUrl',null),sourceRightsVerified:false,modelEligible:false,operationalAccepted:false};
}
