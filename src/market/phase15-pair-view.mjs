// Compare only matching series. No changes to tracker inputs, the FOMC event list or forecasts.
import {periodView,calendarStart} from './phase15-model.mjs';
import {PUBLIC_RATE_ROWS,PUBLIC_RATE_SOURCE} from './phase15-index-public-history.mjs';
import {pairedSeries} from './phase15-account-pairs.mjs';
import {NDX_MEMBER_RECEIPT} from './phase15-ndx-member-local-history.mjs';
export function localMemberPacket(reader){
 const local=reader.view('3y');
 if(local.status!=='ready')return null;
 const r=NDX_MEMBER_RECEIPT;
 return {key:'ndx-members',proof:'exact-receipt',packet:{feed:'ndx',membership:r.membershipAsOf,
  coverage:[r.coveredCompanies,r.totalCompanies,r.coveredCompanies,r.latestMarginCompanies,r.latestGrowthCompanies],
  retrievedAt:r.retrievedAt,rows:local.rows.map(x=>[x.quarter,x.revenueGrowthPct,x.netMarginPct])}};
}
export function pairedOverview(item,period,chunks,releases){
 if(!['range','multi'].includes(item.kind))return null;
 let extra=releases.find(x=>x.id===item.id&&x.pair);
 if(!extra&&item.id==='nasdaq100_growth_margin'){
  const p=chunks.find(c=>c?.key==='ndx-members'&&c.proof==='exact-receipt')?.packet;
  if(p?.feed==='ndx')extra=pairedSeries([p])[0];
 }
 const completePair=rows=>Array.isArray(rows)&&rows.length>=2&&rows[0].date<=calendarStart(rows.at(-1).date,period)&&rows.every((r,i)=>!i||Date.parse(r.date)-Date.parse(rows[i-1].date)===86400000);
 if(item.id==='fed_target_range'&&!completePair(extra?.pair)){
  // FRED public effective-date rows are an independently complete edition.
  // Never publish the existing owner-only packet or fill its missing days.
  extra={pair:PUBLIC_RATE_ROWS,series:PUBLIC_RATE_SOURCE};
 }
 if(!extra||!Array.isArray(extra.pair)||extra.pair.length<2)return null;
 const rows=extra.pair;
 if(item.kind==='multi'){
  if(item.rows.length||!['6m','1y','3y'].includes(period))return null;
  const view=periodView(item,rows,period);
  if(!view.changes||view.points.length<2)return null;
  return {view,source:extra.series,tag:view.latest.quarter+' 참고 실적',paired:true,reference:true,
   note:'현재 구성사 공시를 과거 분기별로 집계했습니다. 매출 성장률은 전년 동기 대비입니다. 지수 공식 전망과 당시 구성사 실적은 별도입니다.'};
 }
 if(item.id!=='fed_target_range'||rows.at(-1).date<(item.rows.at(-1)?.date||''))return null;
 const byDate=new Map(rows.map(r=>[r.date,r]));
 for(const event of item.rows){
  const d=event.effectiveDate||event.date,day=byDate.get(d);
  if(d>=rows[0].date&&(!day||day.value.lower!==event.value.lower||day.value.upper!==event.value.upper))return null;
 }
 const first=calendarStart(rows.at(-1).date,period);
 const selected=rows.filter(r=>r.date>=first);
 if(selected.length<2||selected[0].date!==first||selected.some((r,i)=>i&&Date.parse(r.date)-Date.parse(selected[i-1].date)!==86400000))return null;
 // Keep exact daily selection while limiting the step chart to changes plus the two endpoints.
 const def={...item,cadence:'일간',effectiveCoverage:{start:first,end:selected.at(-1).date,complete:true}};
 const view=periodView(def,selected,period);
 if(!view.step)return null;
 const points=selected.filter((r,i)=>!i||i===selected.length-1||
  selected[i-1].value.lower!==r.value.lower||selected[i-1].value.upper!==r.value.upper);
 return {view:{...view,points},dailyPair:selected,source:extra.series,tag:'FRED 일별 범위',paired:true,reference:true,
  note:'기간 첫날과 마지막 날, 목표금리 변경일의 상·하한을 표시합니다. 일별 기준일과 정책 발표일은 다를 수 있습니다.'};
}
