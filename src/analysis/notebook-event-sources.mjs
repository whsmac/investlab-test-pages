// Stable issuer document identifiers from the stored FOMC and SEP samples.
// No fetching. Date precision of the SEP tables is intentional.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {OFFICIAL_SEP_DATA} from './phase2-official-sep-data.mjs';
const known=[
 ['monetary20181219a','2018-12-19T14:00:00-05:00'],
 ['monetary20190130a','2019-01-30T14:00:00-05:00'],
 ['monetary20190731a','2019-07-31T14:00:00-04:00'],
 ['monetary20200303a','2020-03-03T10:00:00-05:00'],
 ['monetary20221214a','2022-12-14T14:00:00-05:00'],
 ['monetary20230726a','2023-07-26T14:00:00-04:00'],
 ['monetary20230920a','2023-09-20T14:00:00-04:00'],
 ['fomcprojtabl20230920','2023-09-20'],
 ['fomcprojtabl20231213','2023-12-13'],
 ['fomcprojtabl20240612','2024-06-12'],
].map(([id,release])=>{
 const table=id.startsWith('fomcprojtabl');
 const path=table?'monetarypolicy':'newsevents/pressreleases';
 return Object.freeze({sourceId:'FRB/'+id,sourceUrl:'https://www.federalreserve.gov/'+path+'/'+id+'.htm',
  label:table?'연준 경제전망표':'연준 통화정책 성명',date:release.slice(0,10),publishedAt:table?null:release});
});
// The two approved, preserved official releases have exact stated release times.
// Their observed first availability and market causality remain unverified.
for(const release of OFFICIAL_SEP_DATA.releases){
 const id='fomcprojtabl'+release.releaseDate.replaceAll('-','');
 known.push(Object.freeze({sourceId:'FRB/'+id,sourceUrl:release.sourceUrl,label:'연준 경제전망표',date:release.releaseDate,publishedAt:release.publisherReleaseAt}));
}
export function eventSources(record){
 const sources=known.filter(s=>s.date===record.event.date);
 // Explicit declarations only. A local source never becomes an authenticated registry entry.
 for(const e of record.evidence){
  if(!e.officialRelease||e.publishedAt.slice(0,10)!==record.event.date||known.some(s=>s.sourceUrl===e.sourceUrl))continue;
  sources.push({sourceId:'NOTE/'+e.id,sourceUrl:e.sourceUrl,label:'공식 발표로 직접 입력 · '+e.id,
   date:record.event.date,publishedAt:e.publishedAt,sourceVersion:e.sourceVersion});
 }
 return sources;
}
export function currentEventSource(record){
 const last=record.versions.findLast(v=>v.eventRef)?.eventRef;
 return last?.operation==='link'?last:null;
}
export function makeEventRef(record,sourceId,operation){
 const source=eventSources(record).find(x=>x.sourceId===sourceId);
 if(!source)throw Error('연구 사건일과 원문 식별자를 확인하세요.');
 return {...source,operation,researchId:record.id,ticker:record.event.ticker,candidateId:record.event.id};
}
export function validateEventRef(record,entry){
 const ref=entry.eventRef;
 if(!record||entry.action!=='append'||entry.evidence.length||entry.relatedId!==null||!ref||
   !['link','unlink'].includes(ref.operation))throw Error('사건 원문 연결 형식 오류');
 const prior=currentEventSource(record);
 if(ref.operation==='link'?prior!==null:prior?.sourceId!==ref.sourceId)throw Error('기존 연결을 확인하세요.');
 const expected=makeEventRef(record,ref.sourceId,ref.operation);
 if(Object.keys(ref).length!==Object.keys(expected).length||Object.keys(expected).some(k=>ref[k]!==expected[k]))
  throw Error('사건 원문 또는 연구 대상 불일치');
 // For a date-only release wait until the whole New York date is over.
 if(ref.publishedAt?instant(ref.publishedAt)>instant(entry.recordedAt):
  instant(entry.recordedAt)<instant(ref.date+'T00:00:00-05:00')+86400000)throw Error('발표 이전 연결 불가');
}
