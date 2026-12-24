// D9-C9. Descriptive relevance candidate only; no causal, stance or urgency inference.
// Match the selected validated event to nearby registered research and preserve common roots.
import {recentMarketEventReview} from './shared-market-event-review.mjs';
import {readSharedDemoPacket,eligibleSharedDemoRecords,MAX_SHARED_DEMO_BYTES} from './shared-knowledge-lookup.mjs';
import {demoLineage} from './shared-knowledge-demo.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {kstAlertDay} from './phase2-alert-policy.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const DAY=86400000,day=n=>new Date(n).toISOString().slice(0,10);
const words={decline:['급락','하락','낙폭','drawdown','selloff'],surge:['급등','상승','반등','rally','surge'],weekly_below:['주봉','이평선','이동평균','하향 교차','moving average'],weekly_above:['주봉','이평선','이동평균','상향 교차','moving average']};
export function selectEventResearchCandidates(packets,researchPacket,{asOf,consent=false,eventKey,eventOffset,days=30,windowDays=7,limit=20}={}){
 req(consent===true&&instant(asOf)!==null&&typeof eventKey==='string'&&[3,7,14].includes(windowDays)&&[3,5,10,20].includes(limit)&&new TextEncoder().encode(JSON.stringify(researchPacket)).length<=MAX_SHARED_DEMO_BYTES,'이벤트 연구 검토 조건 오류');
 const review=recentMarketEventReview(packets,{asOf,consent:true,days,limit:eventOffset===undefined?100:30,offset:eventOffset}),event=review.rows.find(e=>e.key===eventKey);
 req(event,'현재 조회 범위의 이벤트 선택 필요');
 const records=readSharedDemoPacket(researchPacket,{consent:true}),eligible=eligibleSharedDemoRecords(records,{asOf});
 const lower=day(Date.parse(event.observationDate)-windowDays*DAY),upper=[day(Date.parse(event.confirmationDate)+windowDays*DAY),kstAlertDay(asOf)].sort()[0];
 const candidates=[];
 for(const r of eligible){
  if(r.ticker!==null&&r.ticker!==event.ticker)continue;
  const registered=kstAlertDay(r.created_at);
  if(registered<lower||registered>upper)continue;
  const terms=words[event.kind].filter(w=>(r.title+' '+r.body).toLowerCase().includes(w));
  // Price event does not imply a specific macroeconomic cause. Include market topic
  // or explicit matching text, not unrelated rate/credit/earnings merely because they are nearby.
  if(r.topic!=='market'&&!terms.length)continue;
  const lineage=demoLineage(eligible,r.id),timing=registered<event.observationDate?'before-observation':registered>event.confirmationDate?'after-confirmation':'same-or-between-dates';
  candidates.push({entryId:r.id,title:r.title||r.body.slice(0,80),topic:r.topic,ticker:r.ticker,registeredDate:registered,createdAt:r.created_at,timing,matchedTerms:terms,rootIds:lineage.rootIds,reasons:[r.ticker===event.ticker?'지수 일치':'공통 시장자료',...(r.topic==='market'?['시장 분야 일치']:[]),...(terms.length?['관련 표현: '+terms.join(', ')]:[]),'등록일 근접'],stance:null,causalConclusion:null,modelEligible:false});
 }
 candidates.sort((a,b)=>Number(b.matchedTerms.length>0)-Number(a.matchedTerms.length>0)||Number(b.ticker===event.ticker)-Number(a.ticker===event.ticker)||Math.abs(Date.parse(a.registeredDate)-Date.parse(event.observationDate))-Math.abs(Date.parse(b.registeredDate)-Date.parse(event.observationDate))||a.entryId.localeCompare(b.entryId));
 const selected=candidates.slice(0,limit),groups=new Map();
 for(const c of selected)for(const id of c.rootIds){const g=groups.get(id)??[];g.push(c.entryId);groups.set(id,g);}
 return {event,asOf,lower,upper,candidates:selected,total:candidates.length,omittedCount:candidates.length-selected.length,rootGroups:[...groups].map(([rootId,entryIds])=>({rootId,entryIds})),firstAvailableVerified:false,independentlyVerified:false,causalityVerified:false,actualAlertsEnabled:false,modelEligible:false};
}
