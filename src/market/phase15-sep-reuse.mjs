// Existing 2-stage research_reference storage only; 1.5 official briefing display.
// No new acquisition, summary edition, forecast engine or model output.
export const SEP_REUSE=Object.freeze({
 key:'sep_table1_20261209',revision:1,sourceUrl:'https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20261209.htm',
 pdfUrl:'https://www.federalreserve.gov/monetarypolicy/files/fomcprojtabl20261209.pdf',
 releaseUrl:'https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209b.htm',
 releaseDate:'2026-12-09',publisherReleaseAt:'2026-12-09T19:00:00Z',priorLabel:'September',
 pdfSha256:'18f74c420102c9042b043ff6cac42fe4a7d963aab4f5f7a89950fe9e92d66866',pdfBytes:1203719,
 rowsSha256:'953af75d2aff45c4f68777faff1cc05d875eae6738ad7da356f5bbd816d7a4bf'
});
export const SEP_METRICS=Object.freeze({real_gdp:'실질 GDP 성장률',unemployment:'실업률',pce:'PCE 물가',core_pce:'근원 PCE 물가',federal_funds:'적정 연방기금금리 경로'});
export const SEP_HORIZONS=Object.freeze(['2026','2027','2028','2029','장기']);
const check=x=>{if(!x)throw Error('기존 SEP 보관판 확인 실패');};
// PostgreSQL jsonb array textual representation: no object keys; scalar JSON spelling, comma+space between array entries.
const arrayText=v=>Array.isArray(v)?'['+v.map(arrayText).join(', ')+']':JSON.stringify(v);
export async function sepRowsHash(rows){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(arrayText(rows.map(r=>[r.metric,r.vintage,r.cells]))));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function projectExistingSep(doc,{ownerId,manifest=SEP_REUSE}={}){
 const p=doc?.payload,r=p?.release;
 check(typeof ownerId==='string'&&ownerId&&doc?.user_id===ownerId&&doc.module==='research_reference'&&doc.document_key===manifest.key&&doc.revision===manifest.revision);
 check(p.format==='INVESTLAB_OFFICIAL_SEP_TABLE1_V1'&&p.source==='Board of Governors of the Federal Reserve System, FOMC Summary of Economic Projections, Table 1'&&p.classification==='official-public-domain-source'&&p.unit==='percent');
 check(r?.releaseDate===manifest.releaseDate&&r.publisherReleaseAt===manifest.publisherReleaseAt&&r.observedFirstAvailableAt===null&&r.sourceUrl===manifest.sourceUrl&&r.pdfUrl===manifest.pdfUrl&&r.pdfSha256===manifest.pdfSha256&&r.pdfBytes===manifest.pdfBytes&&r.priorLabel===manifest.priorLabel&&Array.isArray(r.rows)&&r.rows.length===10);
 const by=new Map();
 for(const row of r.rows){
  check(Object.hasOwn(SEP_METRICS,row?.metric)&&['current','prior'].includes(row.vintage)&&typeof row.sourceLine==='string'&&Array.isArray(row.cells)&&row.cells.length===15);
  const key=row.metric+'|'+row.vintage;check(!by.has(key));by.set(key,row);
  for(let i=0;i<15;i++){
   const v=row.cells[i],blank=row.metric==='core_pce'&&i%5===4;
   check(blank?v===null:typeof v==='string'&&v.length>0&&v.length<=30&&(i>=5||/^-?\d+(?:\.\d+)?$/.test(v)));
  }
 }
 check(await sepRowsHash(r.rows)===manifest.rowsSha256);
 return {releaseDate:r.releaseDate,publishedAt:r.publisherReleaseAt,version:manifest.rowsSha256,sourceUrl:r.sourceUrl,pdfUrl:r.pdfUrl,priorLabel:r.priorLabel,rows:Object.keys(SEP_METRICS).map(metric=>({metric,current:by.get(metric+'|current').cells.slice(0,5),prior:by.get(metric+'|prior').cells.slice(0,5)}))};
}
