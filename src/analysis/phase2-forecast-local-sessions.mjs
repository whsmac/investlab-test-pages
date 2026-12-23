import {archivedClosures} from './phase2-statement-dates.mjs';
// Calendar comparison is a local consistency check, never proof of exchange or index-publisher sessions.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
export const SESSION_PACKET_FORMAT='INVESTLAB_EXCHANGE_SESSIONS_LOCAL_V1';
export const MAX_SESSION_FILE_BYTES=512000;
const req=(x,m)=>{if(!x)throw Error(m);};
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&s>='2000-01-01'&&s<='2099-12-31'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const countDays=(a,b)=>a<=b?(Date.parse(b)-Date.parse(a))/86400000+1:0;
const min=(a,b)=>a<b?a:b,max=(a,b)=>a>b?a:b;
const previousDay=s=>new Date(Date.parse(s)-86400000).toISOString().slice(0,10);
const exchanges=Object.freeze({NDX:'NASDAQ',SPX:'NYSE'});
// Two already collected checkpoints, not a full calendar. Source: docs/phase2/index-source-calendar-evidence-20261215.json.
export const SAVED_SESSION_CHECKPOINTS=Object.freeze([
 Object.freeze({exchange:'NASDAQ',date:'2025-01-09',expected:'closed',sourceUrl:'https://www.nasdaqtrader.com/TraderNews.aspx?id=ETA2025-1'}),
 Object.freeze({exchange:'NYSE',date:'2026-11-27',expected:'session',sourceUrl:'https://www.nyse.com/trade/hours-calendars'})
]);
// Preserve the original evidence list and add distinct archived closures.
export const LOCAL_SESSION_CHECKPOINTS=Object.freeze([...archivedClosures.filter(c=>!SAVED_SESSION_CHECKPOINTS.some(s=>s.exchange===c.exchange&&s.date===c.date)),...SAVED_SESSION_CHECKPOINTS]);
export function readLocalSessionPacket(packet,{consent=false,asOf}={}){
 const t=parseResearchInstant(asOf);
 req(consent===true&&t!==null&&exact(packet,['format','exchange','sourceRef','capturedAt','coverage','from','through','sessions'])&&packet.format===SESSION_PACKET_FORMAT,'거래일 자료 형식 또는 이용조건 확인');
 req(['NASDAQ','NYSE'].includes(packet.exchange)&&typeof packet.sourceRef==='string'&&packet.sourceRef.trim()===packet.sourceRef&&packet.sourceRef.length>0&&packet.sourceRef.length<=300&&!/[\u0000-\u001f\u007f]/.test(packet.sourceRef),'거래소·출처 입력 확인');
 const captured=parseResearchInstant(packet.capturedAt);
 req(captured!==null&&captured<=t&&packet.coverage==='complete-declared'&&day(packet.from)&&day(packet.through)&&packet.from<=packet.through,'자료 확보시각·선언 범위 확인');
 req(Array.isArray(packet.sessions)&&packet.sessions.length<=12000,'거래일 목록 수량 확인');
 let prior='';for(const s of packet.sessions){req(day(s)&&s>=packet.from&&s<=packet.through&&s>prior,'거래일 날짜 범위·정렬·중복 확인');prior=s;}
 return structuredClone(packet);
}
export function reviewLocalSessions(packet,observations,{ticker,from,to,asOf,consent=false}={}){
 const p=readLocalSessionPacket(packet,{consent,asOf}), t=parseResearchInstant(asOf);
 req(Object.hasOwn(exchanges,ticker)&&day(from)&&day(to)&&from<=to&&Array.isArray(observations)&&observations.length<=20000,'지수·조회 범위·관측 자료 확인');
 req(p.exchange===exchanges[ticker],'선택 지수와 입력 거래소 대조 대상 불일치');
 const cutoff=previousDay(new Date(t).toISOString().slice(0,10)),completedThrough=min(to,cutoff);
 const start=max(from,p.from),end=min(completedThrough,p.through),coveredDays=countDays(start,end);
 const inCoverage=d=>coveredDays>0&&d>=start&&d<=end;
 const inDeclared=d=>d>=p.from&&d<=p.through;
 const sessionSet=new Set(p.sessions);
 const observed=new Set();
 // Only validated, available rows are accepted; do not infer from weekday or forecast points.
 for(const o of observations){
  if(o?.ticker!==ticker)continue;const at=parseResearchInstant(o.availableAt);
  req(day(o.date)&&Number.isFinite(o.close)&&o.close>0&&at!==null&&at<=t&&new Date(at).toISOString().slice(0,10)>=o.date&&!observed.has(o.date),'관측 날짜·값·이용시각·중복 확인');
  observed.add(o.date);
 }
 const matches=[],missing=[],nonSession=[],outside=[],notCompleted=[];
 for(const d of [...observed].sort()){
  if(d<from||d>to)continue;
  if(d>cutoff){notCompleted.push(d);continue;}
  if(!inCoverage(d)){outside.push(d);continue;}
  if(sessionSet.has(d))matches.push(d);else nonSession.push(d);
 }
 for(const d of p.sessions)if(inCoverage(d)&&!observed.has(d))missing.push(d);
 const checkpoints=LOCAL_SESSION_CHECKPOINTS.filter(c=>c.exchange===p.exchange&&inDeclared(c.date)&&c.date<=cutoff).map(c=>({...c,declared:sessionSet.has(c.date)?'session':'closed',consistent:c.expected===(sessionSet.has(c.date)?'session':'closed')}));
 const statusFor=d=>d>cutoff?'not-completed':!inDeclared(d)?'outside-coverage':sessionSet.has(d)?(observed.has(d)?'session-observed':'session-missing'):(observed.has(d)?'declared-closed-observed':'declared-closed');
 return {exchange:p.exchange,ticker,from,to,cutoff,coverageFrom:p.from,coverageThrough:p.through,coveredDays,
  uncoveredCompletedDays:countDays(from,completedThrough)-coveredDays,uncompletedDays:countDays(max(from,new Date(Date.parse(cutoff)+86400000).toISOString().slice(0,10)),to),
  matches,missing,nonSession,outside,notCompleted,checkpoints,fromStatus:statusFor(from),toStatus:statusFor(to),
  sourceRef:p.sourceRef,capturedAt:p.capturedAt,calendarVerified:false,modelEligible:false,publicReleaseAllowed:false};
}

// Event date stays fixed. Adjacent declared dates are context, never price substitutes.
export function eventSessionContext(review,date,through,from=review?.from){
 if(!review||!day(date)||!day(through)||!day(from)||date<from||date<review.from||date>review.to||date>through)return null;
 const {matches,missing,nonSession,checkpoints,coverageFrom,coverageThrough,cutoff}=review;
 const conflict=d=>checkpoints.some(x=>x.date===d&&!x.consistent);
 if(date>cutoff)return {state:'not-completed'};
 if(date<coverageFrom||date>coverageThrough)return {state:'outside-coverage'};
 if(conflict(date))return {state:'checkpoint-conflict'};
 if(matches.includes(date))return {state:'session-observed'};
 if(missing.includes(date))return {state:'session-missing'};
 let prior=null,next=null;
 for(const dates of [matches,missing]){
  for(const d of dates){
   if(d<from)continue;
   if(d>through)break;
   if(d<date&&(!prior||prior<d))prior=d;
   if(d>date){if(!next||next>d)next=d;break;}
  }
 }
 const context=d=>!d?null:{date:d,state:conflict(d)?'checkpoint-conflict':matches.includes(d)?'session-observed':'session-missing'};
 return {state:nonSession.includes(date)?'declared-closed-observed':'declared-closed',prior:context(prior),next:context(next)};
}
