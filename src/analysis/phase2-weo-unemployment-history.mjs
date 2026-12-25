// IMF WEO, Table B1, page 1, US unemployment. Only selected factual cells from
// the approved source, not a copy of its publication or a bulk dataset.
// BLS first publication headlines reuse the already reviewed archive evidence.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
import {SEP_UNEMPLOYMENT_OUTCOME_ROWS} from './phase2-sep-unemployment-history.mjs';
export const WEO_UNEMPLOYMENT_RELEASES=Object.freeze([
 {date:'2023-10-10',url:'https://www.imf.org/-/media/files/publications/weo/2023/october/english/tableb.pdf#page=1',forecast:{2024:38}},
 {date:'2024-04-16',url:'https://www.imf.org/-/media/files/publications/weo/2024/april/english/tableb.pdf#page=1',forecast:{2024:40,2025:42}},
 {date:'2024-10-22',url:'https://www.imf.org/-/media/files/publications/weo/2024/october/english/tableb.pdf#page=1',forecast:{2024:41,2025:44}},
 {date:'2025-10-14',url:'https://www.imf.org/-/media/files/publications/weo/2025/october/english/tableb.pdf#page=1',forecast:{2025:42},historical:{2024:40}}
]);
export const WEO_BLS_2024_ROWS=Object.freeze([
 {month:'2024-01',value:37,releaseDate:'2024-02-02',url:'https://www.bls.gov/news.release/archives/empsit_02022024.htm'},
 {month:'2024-02',value:39,releaseDate:'2024-03-08',url:'https://www.bls.gov/news.release/archives/empsit_03082024.htm'},
 {month:'2024-03',value:38,releaseDate:'2024-04-05',url:'https://www.bls.gov/news.release/archives/empsit_04052024.htm'},
 {month:'2024-04',value:39,releaseDate:'2024-05-03',url:'https://www.bls.gov/news.release/archives/empsit_05032024.htm'},
 {month:'2024-05',value:40,releaseDate:'2024-06-07',url:'https://www.bls.gov/news.release/archives/empsit_06072024.htm'},
 {month:'2024-06',value:41,releaseDate:'2024-07-05',url:'https://www.bls.gov/news.release/archives/empsit_07052024.htm'},
 {month:'2024-07',value:43,releaseDate:'2024-08-02',url:'https://www.bls.gov/news.release/archives/empsit_08022024.htm'},
 {month:'2024-08',value:42,releaseDate:'2024-09-06',url:'https://www.bls.gov/news.release/archives/empsit_09062024.htm'},
 {month:'2024-09',value:41,releaseDate:'2024-10-04',url:'https://www.bls.gov/news.release/archives/empsit_10042024.htm'},
 ...SEP_UNEMPLOYMENT_OUTCOME_ROWS.filter(r=>r.month.startsWith('2024'))
]);
const afterDay=d=>Date.parse(d+'T06:00:00Z')+86400000;
export function historicalWeoUnemployment(asOf){
 const t=parseResearchInstant(asOf);if(t===null)throw Error('연구 기준시각 확인');
 const visible=WEO_UNEMPLOYMENT_RELEASES.filter(r=>t>=afterDay(r.date));
 const result=visible.find(r=>r.historical?.[2024]!==undefined);
 const months=WEO_BLS_2024_ROWS.filter(r=>t>=afterDay(r.releaseDate)).map(r=>({...r}));
 const sum=months.length===12?months.reduce((n,r)=>n+r.value,0):null;
 const historicalTenths=result?.historical[2024]??null;
 const blsMeanPercent=sum===null?null:sum/120;
 const blsRoundedTenths=sum===null?null:Math.round(sum/12);
 return {releaseCount:visible.length,period:'calendar-year',targets:[2024,2025].map(year=>({
  year,
  forecasts:visible.flatMap(r=>r.forecast[year]===undefined?[]:[{date:r.date,url:r.url,value:r.forecast[year],
   errorTenths:year===2024&&historicalTenths!==null?r.forecast[year]-historicalTenths:null}]),
  historical:year===2024&&result?{date:result.date,url:result.url,value:historicalTenths}:null
 })),
 blsMonths:months,blsMeanPercent,blsRoundedTenths,
 roundedMatch:historicalTenths!==null&&blsRoundedTenths!==null?historicalTenths===blsRoundedTenths:null,
 samePeriodAsSep:false,independentCohort:false,investlabComparison:false,firstAvailableVerified:false,modelEligible:false};
}
