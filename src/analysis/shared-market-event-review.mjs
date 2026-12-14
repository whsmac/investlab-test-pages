// D9-C6: recent observed/confirmed event review from existing 11 event anchors.
// Confirmation date is a research cutoff, not verified publication/alert time.
import {validateAnchors} from './event-claim-context.mjs';
import {forecastEventContext} from './phase2-forecast-events.mjs';
import {kstAlertDay} from './phase2-alert-policy.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);},DAY=86400000,day=n=>new Date(n).toISOString().slice(0,10);
const labels={decline:'급락 후보',surge:'급등 후보',weekly_below:'주봉 하향 교차 후보',weekly_above:'주봉 상향 교차 후보'};
export function recentMarketEventReview(packets,{asOf,consent=false,days=7,limit=30}={}){
 req(consent===true&&instant(asOf)!==null&&[7,30,90].includes(days)&&Number.isInteger(limit)&&limit>=1&&limit<=100&&Array.isArray(packets)&&packets.length>=1&&packets.length<=6,'이벤트 검토 조건 오류');
 const end=day(Date.parse(kstAlertDay(asOf))-DAY),start=day(Date.parse(end)-(days-1)*DAY);
 // Same-day compiled source is not suitable for a previous-day cutoff review.
 const seen=new Set();
 for(const p of packets){validateAnchors(p);const key=p.ticker+'|'+p.mode;req(!seen.has(key)&&p.data_as_of<=end,'중복 또는 검토 기준일 이후 이벤트 자료');seen.add(key);}
 const rows=[],coverage=[];
 for(const ticker of ['NDX','SPX']){
  const group=packets.filter(p=>p.ticker===ticker);if(!group.length)continue;
  const from=group.map(p=>p.first_observation).sort()[0];
  const r=forecastEventContext(group,{observed:[],series:[]},{ticker,from,to:end,asOf});
  for(const c of r.coverage)coverage.push({ticker,...c});
  for(const e of r.events.filter(e=>e.confirmationDate>=start&&e.confirmationDate<=end)){
   const source=group.find(p=>p.events.some(x=>x.id===e.id&&x.kind===e.kind));
   rows.push({key:e.key+'|'+e.kind,ticker,kind:e.kind,title:labels[e.kind],observationDate:e.date,confirmationDate:e.confirmationDate,dataAsOf:source.data_as_of,source:e.source,calendar:e.calendar,sourceModule:'11',firstAvailableVerified:false,actualNoticeEligible:false});
  }
 }
 rows.sort((a,b)=>b.confirmationDate.localeCompare(a.confirmationDate)||b.observationDate.localeCompare(a.observationDate)||a.key.localeCompare(b.key));
 return {asOf,start,end,days,coverage,rows:rows.slice(0,limit),total:rows.length,omittedCount:Math.max(0,rows.length-limit),scheduledEventsConnected:false,coverageVerified:false,firstAvailableVerified:false,actualAlertsEnabled:false,popupEligible:false,emailEligible:false,modelEligible:false,notices:[]};
}
