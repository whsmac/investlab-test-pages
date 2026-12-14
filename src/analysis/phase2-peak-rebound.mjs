// 23-227~230,232: price-only descriptive candidates, NOT validated forecasts or alerts.
import {splitEventRows,followEvent} from './phase2-event-discovery.mjs';
const pct=(a,b)=>100*(a/b-1);
const okDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const req=(v,m)=>{if(!v)throw Error(m);};
export const PEAK_REBOUND_VERSION='price-only-v1';
export const PEAK_REBOUND_DEFAULTS=Object.freeze({lookback:60,nearPeakPct:5,correctionPct:8,reboundPct:40,retreatPct:3,momentumDays:5,maxEpisodeSessions:120});
// Peak is a previously observed rolling close at inception, then fixed for that episode.
// Require first observed threshold crossing; a left-censored already-declining sample cannot establish inception.
// A gap ends the observed episode. No fabricated continuation or pre-inception TQQQ.
export function discoverPeakRebound(rows,{ticker,from,to,adjusted=false,settings={}}={}){
 req(['NDX','SPX','TQQQ'].includes(ticker)&&okDate(from)&&okDate(to)&&from<=to&&from>='2000-01-01','지수·연구 기간 오류');
 req(ticker!=='TQQQ'||adjusted===true,'TQQQ 수정주가 확인 필요');
 req(settings&&typeof settings==='object'&&!Array.isArray(settings)&&Object.keys(settings).every(k=>Object.hasOwn(PEAK_REBOUND_DEFAULTS,k)),'연구 설정 오류');
 const s={...PEAK_REBOUND_DEFAULTS,...settings};
 req(Number.isInteger(s.lookback)&&s.lookback>=20&&s.lookback<=240&&Number.isInteger(s.momentumDays)&&s.momentumDays>=2&&s.momentumDays*2<=s.lookback&&Number.isInteger(s.maxEpisodeSessions)&&s.maxEpisodeSessions>=20&&s.maxEpisodeSessions<=500,'관측일 설정 오류');
 req(Number.isFinite(s.nearPeakPct)&&s.nearPeakPct>0&&s.nearPeakPct<20&&Number.isFinite(s.correctionPct)&&s.correctionPct>s.nearPeakPct&&s.correctionPct<=50&&Number.isFinite(s.reboundPct)&&s.reboundPct>0&&s.reboundPct<100&&Number.isFinite(s.retreatPct)&&s.retreatPct>0&&s.retreatPct<s.correctionPct,'연구 후보 기준 오류');
 const events=[],episodes=[];let observed=0,eligible=0;
 splitEventRows(rows); // validate input ordering and values, even for supplied unused observations
 const prefix=rows.filter(r=>r.date<=to),groups=splitEventRows(prefix);
 if(ticker==='TQQQ')req(groups.every(g=>g.every(r=>r.date>='2010-02-09')),'TQQQ 상장 전 관측값 사용 금지');
 for(const g of groups){
  let e=null;
  const finish=(i,status)=>{if(!e)return;if(g[i].date>=from)episodes.push({id:e.id,ticker,peakDate:e.peak.date,peakClose:e.peak.close,startDate:g[e.start].date,terminalDate:status==='open'?null:g[i].date,observedThrough:g[i].date,status,modelEligible:false});e=null;};
  for(let i=0;i<g.length;i++){
   const r=g[i];if(r.date>=from)observed++;
   if(i<s.lookback)continue;if(r.date>=from)eligible++;
   const prior=g.slice(i-s.lookback,i).reduce((a,b)=>b.close>=a.close?b:a);
   if(!e&&r.close<=prior.close*(1-s.correctionPct/100)&&g[i-1].close>prior.close*(1-s.correctionPct/100)){
    e={id:'PR-'+ticker+'-'+prior.date+'-'+r.date,peak:prior,start:i,trough:r,high:null,nearSeen:false,failureSeen:false};
    emit('first-decline','down',e);
   }else if(!e&&r.close>=prior.close&&g[i-1].close<prior.close&&r.date>=from){
    // Breakout without a qualifying correction: descriptive control, not an episode.
    emit('rolling-breakout','up',{id:'PR-control-'+ticker+'-'+r.date,peak:prior,trough:null,high:null});
   }
   if(!e)continue;
   if(i>e.start&&r.close>=e.peak.close){emit('peak-recovered','up',e);finish(i,'recovered');continue;}
   if(i-e.start>=s.maxEpisodeSessions){emit('observation-expired','flat',e);finish(i,'expired');continue;}
   if(r.close<e.trough.close){
    if(e.high){emit('prior-low-broken','down',e);finish(i,'lower-low');continue;}
    e.trough=r;
   }
   const recovery=100*(r.close-e.trough.close)/(e.peak.close-e.trough.close);
   if(!e.high&&recovery>=s.reboundPct){e.high=r;emit('rebound-observed','up',e);}
   if(!e.high)continue;
   if(r.close>e.high.close)e.high=r;
   const currentMom=pct(r.close,g[i-s.momentumDays].close),previousMom=pct(g[i-s.momentumDays].close,g[i-2*s.momentumDays].close);
   if(!e.nearSeen&&r.close<e.peak.close&&pct(r.close,e.peak.close)>=-s.nearPeakPct&&r.close>g[i-1].close&&currentMom>0&&previousMom>currentMom){
    e.nearSeen=true;emit('near-peak-deceleration','down',e);
   }
   // First pullback from the observed rebound high, still strictly above the prior trough.
   if(!e.failureSeen&&r.close>e.trough.close&&pct(r.close,e.high.close)<=-s.retreatPct){
    e.failureSeen=true;emit('rebound-failure-candidate','down',e);
   }
   function emit(kind,direction,x){
    if(r.date<from)return;
    const momentum= i>=2*s.momentumDays?{currentPct:pct(r.close,g[i-s.momentumDays].close),previousPct:pct(g[i-s.momentumDays].close,g[i-2*s.momentumDays].close),sessions:s.momentumDays}:null;
    const returns=Object.fromEntries([5,10,20].map(n=>[n,i>=n?pct(r.close,g[i-n].close):null]));
    const averages=Object.fromEntries([5,20,60,120].map(n=>[n,i+1>=n?g.slice(i-n+1,i+1).reduce((a,b)=>a+b.close,0)/n:null]));
    const recovery=x.trough&&x.peak.close>x.trough.close?100*(r.close-x.trough.close)/(x.peak.close-x.trough.close):null;
    events.push({id:x.id+'-'+kind+'-'+r.date,episodeId:x.id,ticker,kind,direction,date:r.date,close:r.close,peakDate:x.peak.date,peakClose:x.peak.close,peakDistancePct:pct(r.close,x.peak.close),troughDate:x.trough?.date??null,troughClose:x.trough?.close??null,reboundHighDate:x.high?.date??null,reboundHigh:x.high?.close??null,recoveryPct:recovery,momentum,returns,averages,follow:followEvent(g,i),calendarVerified:false,modelEligible:false,operationalAlert:false});
   }
  }
  if(e)finish(g.length-1,prefix.at(-1).date>g.at(-1).date?'gap-interrupted':'open');
 }
 return {version:PEAK_REBOUND_VERSION,ticker,settings:s,events:events.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)),episodes,coverage:{observed,eligible},priceOnly:true,calendarVerified:false,modelEligible:false,operationalAlert:false};
}
