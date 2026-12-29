import {isRestoredYahooVix,isRestoredDaily} from './phase15-account-history.mjs';
import {phaseOneEvidence} from './phase15-model.mjs';
import {DAILY,commonSessions,closeDay} from './phase15-account-daily.mjs';
import {INDICATORS} from './phase15-registry.mjs';

// 12/24 reuses the B125-era close also reported by Yahoo. 12/28 is a dated
// Yahoo historical quote, not evidence of a completed scheduled job.
export const yahooHistory='https://finance.yahoo.com/quote/%5EVIX/history/';
export const yahooBase=Object.freeze([['2026-12-24',14.82],['2026-12-28',15.43]].map(Object.freeze));
const valid=new WeakSet();
export const isYahooDisplay=item=>valid.has(item);
const definition=INDICATORS.find(d=>d.id==='vix');
export function yahooDisplay(item,releases=[],now=Date.now(),state=null){
 if(item?.id!=='vix'||now<Date.parse('2026-12-29'))return item;
 const source=DAILY.yvix.series;
 const restored=releases.filter(r=>isRestoredYahooVix(r)&&Date.parse(r.retrievedAt)<=now);
 const revised=new Set(restored.filter(r=>r.state==='revision').map(r=>r.asOf));
 const byDate=new Map(yahooBase);
 for(const r of restored)if(r.state==='observation')byDate.set(r.asOf,r.value);
 // Do not draw a line or compute a change across a disputed close.
 const dates=[...byDate.keys()].sort().filter(d=>!revised.has(d));
 const last=dates.at(-1);
 if(!last||item.lastAsOf>last)return item;
 // An observed Cboe trading day reveals a hole, not the missing Yahoo quote.
 const cboe=releases.filter(r=>isRestoredDaily(r)&&r.feed==='vix'&&Date.parse(r.retrievedAt)<=now&&
  r.asOf>DAILY.yvix.through&&!byDate.has(r.asOf)).map(r=>r.asOf);
 const published=phaseOneEvidence(state);
 const rowsFor=id=>published.find(s=>s.id===id)?.rows||[];
 const sessions=commonSessions(rowsFor('sp500'),rowsFor('nasdaq100'),closeDay(now,17));
 const gaps=[...new Set([...cboe,...sessions])].filter(d=>!byDate.has(d)&&!revised.has(d)).sort();
 const stop=[...revised,...gaps].filter(d=>d<last).sort().at(-1);
 const rows=[];
 for(const date of dates){
  if(stop&&date<=stop)continue;
  if(rows.length&&Date.parse(date)-Date.parse(rows.at(-1).date)>7*86400000)rows.length=0;
  rows.push(Object.freeze({date,value:byDate.get(date),source,sourceUrl:yahooHistory}));
 }
 const collectedAt=restored.find(r=>r.asOf===last)?.retrievedAt||null;
 const detail=source+' · 기준 '+last+' · '+(collectedAt?'계정 일별 관측':'공개 이력 확인 · 자동 실행 시각 미확인')+
  (gaps.length?' · Yahoo 종가 확인 대기 '+gaps.length+'일 (최근 '+gaps.at(-1)+') · 출처별 관측일 차이 가능':'')+
  (revised.size?' · 정정 확인 전 제외 '+[...revised].sort().join(', '):'');
 const result=Object.freeze({...definition,collectionHold:null,rows:Object.freeze(rows),lastAsOf:last,
  binding:Object.freeze({source,sourceUrl:yahooHistory,route:'yvix',symbol:'^VIX'}),
  collectedAt,sourcePublishedOn:null,estimated:false,private:!!collectedAt,version:'Yahoo ^VIX · '+last,
  status:revised.size||gaps.length?'부분 자료':now-Date.parse(last)>8*86400000?'지연':'일별 보고',detail,
  analysisNotes:Object.freeze(['SPX 옵션의 30일 기대 변동성 · VXN 및 VIX 선물과 구분'])});
 valid.add(result);
 return result;
}
