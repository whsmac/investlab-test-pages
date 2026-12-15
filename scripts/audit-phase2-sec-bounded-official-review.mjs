// Offline verification of bounded official SEC web evidence; no fetches or model adoption.
import {readFileSync} from 'node:fs';
const req=(x,m)=>{if(!x)throw Error(m)};
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const ids={META:[1326801,'meta',5],MSFT:[789019,'msft',5],GOOGL:[1652044,'goog',5],AMZN:[1018724,'amzn',5],TSLA:[1318605,'tsla',5],SPCX:[1181412,'spcx',2]};
export function auditOfficialReview(r,prior){
 req(r.format==='INVESTLAB_SEC_BOUNDED_OFFICIAL_REVIEW_V1'&&r.scope.approvedMaxAccessions===27&&r.scope.uniqueAccessionsReviewed===27&&r.scope.provider==='www.sec.gov'&&r.scope.oneTimeReviewClosed===true&&r.scope.recurringCollection===false,'approved scope');
 req(Array.isArray(r.filings)&&r.filings.length===27&&new Set(r.filings.map(x=>x.accession)).size===27,'unique accessions');
 req(prior.totals.distinctAccessions===27&&prior.conflicts.length===1&&prior.conflicts[0].ticker==='META'&&prior.conflicts[0].metric==='revenue'&&prior.conflicts[0].periodEnd==='2026-06-30','prior conflict');
 for(const [t,[c,p,n]] of Object.entries(ids))req(r.filings.filter(x=>x.ticker===t).length===n,'issuer coverage');
 for(const f of r.filings){
  const [c,p]=ids[f.ticker]??[];req(f.cik===c&&/^\d{10}-\d{2}-\d{6}$/.test(f.accession)&&['10-K','10-Q'].includes(f.form),'identity');
  const base='https://www.sec.gov/Archives/edgar/data/'+c+'/'+f.accession.replaceAll('-','')+'/';
  req(validDay(f.periodEnd)&&validDay(f.filingDate)&&f.periodEnd<f.filingDate&&f.filingDate<'2026-12-09'&&/^\d{4}-\d{2}-\d{2} (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(f.acceptedDisplayed)&&validDay(f.acceptedDisplayed.slice(0,10))&&f.acceptedDisplayed.slice(0,10)<=f.filingDate,'date labels');
  req(f.indexUrl===base+f.accession+'-index.htm'&&f.primaryUrl===base+p+'-'+f.periodEnd.replaceAll('-','')+'.htm'&&Number.isInteger(f.reportedPrimaryBytes)&&f.reportedPrimaryBytes>0,'official URL and reported size');
  req(f.indexReviewed===true&&f.rawBytesSaved===false&&f.sha256===null&&f.firstAvailableAt===null&&typeof f.revenueCompared==='boolean','evidence boundaries');
 }
 const checked=r.filings.filter(x=>x.revenueCompared);
 req(checked.length===2&&checked.every(f=>f.ticker==='META')&&checked[0].periodEnd==='2026-06-30'&&checked[1].periodEnd==='2026-03-31','priority review');
 req(r.downloadAttempts.length===2&&r.downloadAttempts.every((x,i)=>x.accession===checked[i].accession&&x.url===checked[i].indexUrl.replace('-index.htm','.txt')&&x.result==='dns-resolution-failed-before-http'&&x.bytesSaved===0),'download result');
 const m=r.metaRevenue;
 req(m.ticker==='META'&&m.metric==='revenue'&&m.periodEnd===checked[0].periodEnd&&m.unit==='USD millions'&&[m.quarter1,m.firstHalf,m.quarter2Direct].every(Number.isSafeInteger),'statement values');
 const derived=m.firstHalf-m.quarter1,diff=m.quarter2Direct-derived;
 // At nearest-million display precision, three independent rounding errors
 // can explain a difference below 1.5 million. This is compatibility, not proof.
 const compatible=2*Math.abs(diff)<=3;
 req(m.quarter2Derived===derived&&m.difference===diff&&m.roundingCompatible===compatible&&m.roundingCauseVerified===false&&m.rawPrecisionVerified===false&&m.sourceCandidateConflictRetained===true&&m.selectionAuthorized===false,'arithmetic and unresolved precision');
 req(m.sourceUrls.length===2&&m.sourceUrls[0]===checked[1].primaryUrl&&m.sourceUrls[1]===checked[0].primaryUrl,'statement source');
 req(r.totals.indexReviewed===27&&r.totals.revenueCompared===2&&r.totals.indexOnly===25&&r.totals.originalFilesSaved===0&&r.totals.rawSha256Verified===0&&r.allOriginalFilingsReconciled===false&&r.firstAvailableVerified===false&&r.modelEligible===false&&r.actualEmpiricalResults===null&&r.privateArchiveWrites===0&&r.databaseWrites===0,'no promotion');
 return {indexReviewed:27,statementCompared:2,rawFiles:0,metaDifferenceMillions:diff,roundingCompatible:compatible,selectionAuthorized:false};
}
export function auditExisting(){const load=n=>JSON.parse(readFileSync(new URL('../docs/phase2/'+n+'-20261215.json',import.meta.url),'utf8'));return auditOfficialReview(load('sec-bounded-official-review'),load('sec-candidate-agreement'));}
