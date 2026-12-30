// Share the Phase 1.5 public reports between briefing, risk and drafts.
// AP has a market-day reference, not a verified publication timestamp.
import {closeStory,supplierReports} from '../market/phase15-source-brief.mjs';
import {dashboardReference} from '../market/phase15-dashboard-reference.mjs';

const dow=dashboardReference({id:'dow'}),nasdaq=dashboardReference({id:'nasdaq'});
const closeReports=[{...closeStory,date:closeStory.publishedKst.slice(0,10)}];
if(dow?.asOf&&dow.asOf===nasdaq?.asOf&&dow.url===nasdaq.url&&dow.source===nasdaq.source){
 closeReports.unshift({
  date:dow.asOf,marketDay:dow.asOf,source:dow.source,url:dow.url,kind:'보고 · 시장일 기준 · 기사 발행일 미확인',
  title:'미 국채금리 상승과 대형 기술주 약세',
  text:'다우 '+dow.value.toLocaleString('ko-KR')+'pt · 나스닥 종합 '+nasdaq.value.toLocaleString('ko-KR')+'pt · '+dow.note
 });
}
// Keep the report date for publication filters. A target quarter cannot
// supply a missing observation date or trigger a market-day link.
export const publicReports=[...closeReports,...supplierReports.map(r=>({
 ...r,observationBasis:'대상 '+r.period+' · '+(r.asOf?'관측일 '+r.asOf:'정확한 관측일 미확인')
}))];
export const briefingLink=day=>'./phase25.html?marketDay='+encodeURIComponent(day)+'#14';
