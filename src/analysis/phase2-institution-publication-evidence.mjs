// 23-161: publication metadata ONLY from the retained private acquisition.
// Never treat PDF creation time, report period, attachment date or page metadata as observed first availability.
export const RETAINED_PUBLICATION_EVIDENCE=Object.freeze([
 {number:6,part:'main',sha256:'1ba1cfc4ba288a410a9f8f1e4ff955a970f1c987544c0340c85c4608bb7d2da9',date:'2026-11-18',precision:'day',publisherTimestamp:'2026-11-18T05:00:00Z',modifiedTimestamp:'2026-12-01T16:48:44Z',basis:'html-visible-and-metadata'},
 {number:9,part:'main',sha256:'066ddc0b9d8975232c320ae49f136461996622f64df954d2b9ed98f3d8204959',date:'2026-11-13',precision:'day',publisherTimestamp:null,modifiedTimestamp:null,basis:'html-visible-timezone-inconsistent'},
 {number:14,part:'main',sha256:'8032820394189687e63c1fce52e9ef2b85a2c0a6708e9e9b95c3d412d98a56b3',date:'2026-11',precision:'month',publisherTimestamp:null,modifiedTimestamp:null,basis:'pdf-cover-month'},
 {number:20,part:'main',sha256:'660bef61cbd8ee2d5e71ff9388946550bd78886ea4222efc4fe291205a732c46',date:null,precision:'unknown',publisherTimestamp:null,modifiedTimestamp:null,basis:'main-date-unconfirmed'},
 {number:20,part:'attachment',sha256:'24e47fe8eabf1ea37d3564b998d1037a9a90f153e3f7fcd8aa8f6ec7b810e1e7',date:'2026-10',precision:'month',publisherTimestamp:null,modifiedTimestamp:null,basis:'pdf-cover-month'},
 {number:26,part:'main',sha256:'ed0b8d372933bb6d693be7a6455fb373e672d5e61f997e4fd74cf79035fc5d9d',date:'2026-11-30',precision:'day',publisherTimestamp:null,modifiedTimestamp:null,basis:'html-visible-published-date'}
].map(Object.freeze));
const requireMatch=ok=>{if(!ok)throw Error('발행일 증거와 개인 보존 원문 식별 불일치');};
export function reviewRetainedPublicationEvidence(acquisition,{evidence=RETAINED_PUBLICATION_EVIDENCE,consent=false}={}){
 requireMatch(consent===true&&Array.isArray(acquisition?.rows)&&Array.isArray(evidence));
 const docs=acquisition.rows.filter(r=>r.acquisition.status==='retained-private').flatMap(r=>[
  {number:r.number,part:'main',doc:r.acquisition.document},
  ...r.acquisition.attachments.filter(a=>a.retainedPrivate===true).map(doc=>({number:r.number,part:'attachment',doc}))
 ]);
 requireMatch(docs.length===evidence.length&&new Set(evidence.map(e=>e.sha256)).size===evidence.length);
 const rows=docs.map(({number,part,doc})=>{
  const e=evidence.find(e=>e.number===number&&e.part===part&&e.sha256===doc.sha256);
  requireMatch(e&&doc.retainedPrivate===true&&['day','month','unknown'].includes(e.precision)&&
   (e.precision==='unknown'?e.date===null&&e.basis==='main-date-unconfirmed':
    e.precision==='day'?doc.kind==='official-web-page'&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)&&Number.isFinite(Date.parse(e.date))&&['html-visible-and-metadata','html-visible-timezone-inconsistent','html-visible-published-date'].includes(e.basis):
    doc.kind==='pdf'&&/^\d{4}-(?:0[1-9]|1[0-2])$/.test(e.date)&&e.basis==='pdf-cover-month'));
  for(const t of [e.publisherTimestamp,e.modifiedTimestamp])requireMatch(t===null||(e.basis==='html-visible-and-metadata'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(t)&&Number.isFinite(Date.parse(t))));
  requireMatch(e.publisherTimestamp===null||e.publisherTimestamp.startsWith(e.date));
  requireMatch(e.modifiedTimestamp===null||e.publisherTimestamp!==null&&Date.parse(e.modifiedTimestamp)>=Date.parse(e.publisherTimestamp));
  return {...e,firstAvailableAt:null,privateOnly:true,forecastValuesExtracted:false};
 });
 return {rows,days:rows.filter(r=>r.precision==='day').length,months:rows.filter(r=>r.precision==='month').length,unknown:rows.filter(r=>r.precision==='unknown').length,firstAvailableVerified:0,modelEligible:false};
}
