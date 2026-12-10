// Fixed descriptive research profile. Supplied dates and hashes are not availability proof.
import {buildTechnicalFeatures,REQUESTED_MA_PERIODS} from './technical-patterns.mjs';
const DAY=86400000,day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===k.slice().sort().join('|');
const req=(v,m)=>{if(!v)throw Error(m);},hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),finite=Number.isFinite;
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length,rms=a=>Math.sqrt(mean(a.map(v=>v*v))),age=(a,b)=>(Date.parse(a)-Date.parse(b))/DAY;
const q=(a,p)=>{const s=a.slice().sort((x,y)=>x-y),i=(s.length-1)*p,k=Math.floor(i);return s[k]+(s[Math.min(k+1,s.length-1)]-s[k])*(i-k);};
export const ENV_POLICY=Object.freeze({version:'candidate-v1',technicalWeight:.75,environmentWeight:.25,vixLogScale:5,yieldPctScale:2,m2GrowthScale:.5,maxM2DocumentAgeDays:60,maxM2ObservationAgeDays:90,minMatches:20,maxMatches:30,maxDistance:8});
function validateMarket(rows,sessions){
 req(Array.isArray(rows)&&rows.length<=sessions.size,'environment daily limit');
 const m=new Map();let prev='';
 for(const r of rows){
  req(exact(r,['date','vix','yieldPct','vixEvidenceHash','yieldEvidenceHash'])&&sessions.has(r.date)&&r.date>prev&&finite(r.vix)&&r.vix>0&&r.vix<=200&&finite(r.yieldPct)&&r.yieldPct>=-5&&r.yieldPct<=30&&hex(r.vixEvidenceHash)&&hex(r.yieldEvidenceHash),'daily environment format');m.set(r.date,r);prev=r.date;
 }return m;
}
function validateM2(rows){
 req(Array.isArray(rows)&&rows.length<=12000,'M2 edition limit');
 let prev='';const out=[];
 for(const r of rows){
  req(exact(r,['documentDate','periodEnd','yoyPct','evidenceHash','definitionHash','firstAvailableVerified','modelEligible'])&&day(r.documentDate)&&day(r.periodEnd)&&r.periodEnd<r.documentDate&&r.documentDate>=prev&&(r.yoyPct===null||finite(r.yoyPct)&&r.yoyPct>-100&&r.yoyPct<=1000)&&hex(r.evidenceHash)&&hex(r.definitionHash)&&r.firstAvailableVerified===false&&r.modelEligible===false,'M2 descriptive edition format');prev=r.documentDate;out.push(r);
 }
 req(new Set(out.map(r=>r.definitionHash)).size<=1,'mixed M2 definitions');return out;
}
function selectM2(editions,date,prior){
 const eligible=editions.filter(x=>x.documentDate<date&&x.documentDate<=prior);
 const lastPeriod=eligible.reduce((p,x)=>x.periodEnd>p?x.periodEnd:p,''),lastDoc=eligible.reduce((p,x)=>x.periodEnd===lastPeriod&&x.documentDate>p?x.documentDate:p,'');
 const latest=eligible.filter(x=>x.periodEnd===lastPeriod&&x.documentDate===lastDoc),m=latest[0];
 const reason=!m?'MISSING_PRIOR_M2':latest.some(x=>JSON.stringify(x)!==JSON.stringify(m))?'CONFLICTING_M2':m.yoyPct===null?'MISSING_M2_VALUE':age(date,m.documentDate)>ENV_POLICY.maxM2DocumentAgeDays||age(date,m.periodEnd)>ENV_POLICY.maxM2ObservationAgeDays?'STALE_M2':null;
 return {m,reason};
}
// Independent prior-session context for event research (not predictive evidence).
export function describePriorEnvironment(calendarSessions,daily,m2,dates){
 req(Array.isArray(calendarSessions)&&calendarSessions.length>0&&calendarSessions.length<=12000&&calendarSessions.every((d,i)=>day(d)&&(i===0||d>calendarSessions[i-1])),'calendar sequence');
 const ci=new Map(calendarSessions.map((d,i)=>[d,i])),market=validateMarket(daily,ci),editions=validateM2(m2);
 req(Array.isArray(dates)&&dates.length<=400&&dates.every(d=>ci.has(d)),'context dates');
 return dates.map(date=>{
  const prior=calendarSessions[ci.get(date)-1],d=market.get(prior),{m,reason}=selectM2(editions,date,prior);
  return {date,dailyDate:d?prior:null,vix:d?.vix??null,yieldPct:d?.yieldPct??null,m2DocumentDate:reason?null:m.documentDate,m2PeriodEnd:reason?null:m.periodEnd,m2YoyPct:reason?null:m.yoyPct,m2Missing:reason,sourceVerified:false};
 });
}
// Audit candidate date coverage without a price series or invented daily observations.
export function auditShortEnvironmentCoverage(calendarSessions,daily,m2){
 req(Array.isArray(calendarSessions)&&calendarSessions.length>0&&calendarSessions.length<=12000&&calendarSessions.every((d,i)=>day(d)&&(i===0||d>calendarSessions[i-1])),'calendar sequence');
 const ci=new Map(calendarSessions.map((d,i)=>[d,i])),market=daily===null?null:validateMarket(daily,ci),editions=validateM2(m2);
 const fresh=()=>({sessions:0,m2Available:0,dailyAvailable:market===null?null:0,bothAvailable:market===null?null:0,m2Reasons:{}});
 const total=fresh(),years=new Map();
 let firstM2=null,lastM2=null;
 for(const [i,date] of calendarSessions.entries()){
  const prior=calendarSessions[i-1],{reason}=selectM2(editions,date,prior),key=date.slice(0,4),year=years.get(key)??fresh();years.set(key,year);
  const dailyOk=market?.has(prior)??false;
  if(!reason){firstM2??=date;lastM2=date;}
  for(const g of [total,year]){
   g.sessions++;if(!reason)g.m2Available++;else g.m2Reasons[reason]=(g.m2Reasons[reason]??0)+1;
   if(market!==null){if(dailyOk)g.dailyAvailable++;if(dailyOk&&!reason)g.bothAvailable++;}
  }
 }
 return {format:'INVESTLAB_SHORT_ENVIRONMENT_COVERAGE_V1',first:calendarSessions[0],last:calendarSessions.at(-1),firstM2,lastM2,editionCount:editions.length,dailySupplied:market!==null,total,years:[...years].map(([year,v])=>({year:Number(year),...v})),calendarVerified:false,firstAvailableVerified:false,modelEligible:false,actualAlertsEnabled:false};
}
export function attachShortEnvironment(rows,calendarSessions,daily,m2){
 req(Array.isArray(calendarSessions)&&calendarSessions.length>0&&calendarSessions.length<=12000&&calendarSessions.every((d,i)=>day(d)&&(i===0||d>calendarSessions[i-1])),'calendar sequence');
 const ci=new Map(calendarSessions.map((d,i)=>[d,i])),market=validateMarket(daily,ci),editions=validateM2(m2);
 const f=buildTechnicalFeatures(rows,{includeVolume:false,maPeriods:REQUESTED_MA_PERIODS,sessionIndex:ci});
 // Slow macro values are dated document observations, not verified historical vintages.
 return f.map(r=>{
  const i=ci.get(r.date),prior=calendarSessions[i-1],d=market.get(prior);
  const {m,reason:m2Reason}=selectM2(editions,r.date,prior);
  const reason=!d?'MISSING_PRIOR_DAILY':m2Reason;
  return {...r,environment:reason?null:{dailyDate:prior,m2DocumentDate:m.documentDate,m2PeriodEnd:m.periodEnd,vix:d.vix,yieldPct:d.yieldPct,m2YoyPct:m.yoyPct,evidence:{vix:d.vixEvidenceHash,yield:d.yieldEvidenceHash,m2:m.evidenceHash,m2Definition:m.definitionHash},vector:[ENV_POLICY.vixLogScale*Math.log(d.vix/20),ENV_POLICY.yieldPctScale*d.yieldPct,ENV_POLICY.m2GrowthScale*m.yoyPct],sourceVerified:false},environmentMissing:reason};
 });
}
const technical=r=>REQUESTED_MA_PERIODS.every(n=>finite(r.gap[n])&&finite(r.slope[n]));
export function distances(a,b){
 let p=0,d=0;for(let i=1;i<a.length;i++){p+=((a[i].log-a[0].log)-(b[i].log-b[0].log))**2;d+=((a[i].log-a[i-1].log)-(b[i].log-b[i-1].log))**2;}
 const price=100*(.7*Math.sqrt(p/(a.length-1))+.3*Math.sqrt(d/(a.length-1)));
 const gap=rms(a.flatMap((r,i)=>REQUESTED_MA_PERIODS.map(n=>r.gap[n]-b[i].gap[n])));
 const slope=rms(a.flatMap((r,i)=>REQUESTED_MA_PERIODS.map(n=>r.slope[n]-b[i].slope[n])));
 const order=[];a.forEach((r,i)=>{for(let j=0;j<REQUESTED_MA_PERIODS.length;j++)for(let k=j+1;k<REQUESTED_MA_PERIODS.length;k++){const x=REQUESTED_MA_PERIODS[j],y=REQUESTED_MA_PERIODS[k];order.push(Number(Math.sign(r.ma[x]-r.ma[y])!==Math.sign(b[i].ma[x]-b[i].ma[y])));}});
 const tech=(40*price+20*gap+15*slope+10*4*mean(order))/85;
 const environment=rms(a.at(-1).environment.vector.map((v,i)=>v-b.at(-1).environment.vector[i]));
 return {technical:tech,environment,combined:ENV_POLICY.technicalWeight*tech+ENV_POLICY.environmentWeight*environment};
}
export function matchShortEnvironment(features,{ticker,asOf,window=20,horizon=20,thresholdPct=10}={}){
 req(['NDX','SPX'].includes(ticker)&&day(asOf)&&[5,20].includes(window)&&[5,10,20].includes(horizon)&&[3,5,10,15,20].includes(thresholdPct),'research scope');
 const end=features.findIndex(r=>r.date===asOf),start=end-window+1;
 const base={format:'INVESTLAB_SHORT_ENVIRONMENT_MATCH_V1',ticker,asOf,window,horizon,thresholdPct,policy:ENV_POLICY,queryStart:features[start]?.date??null,queryEnd:features[end]?.date??null,queryEnvironment:features[end]?.environment??null,firstAvailableVerified:false,calendarVerified:false,modelEligible:false,actualAlertsEnabled:false};
 const empty=(status)=>({...base,status,candidateCount:0,models:null});
 if(start<0)return empty('MISSING_QUERY');
 const query=features.slice(start,end+1);
 if(query[0].segment!==query.at(-1).segment||!query.every(technical))return empty('MISSING_QUERY_TECHNICAL');
 if(!query.at(-1).environment)return empty('MISSING_QUERY_ENVIRONMENT');
 const pool=[];
 for(let a=0;a+window-1+horizon<start;a++){
  const b=a+window-1,out=b+horizon,history=features.slice(a,b+1);
  if(features[a].segment!==features[out].segment||!history.every(technical)||!features[b].environment)continue;
  pool.push({a,b,out,...distances(history,query)});
 }
 const models={};
 for(const name of ['technical','combined']){
  const list=pool.filter(c=>c[name]<=ENV_POLICY.maxDistance).sort((a,b)=>a[name]-b[name]||b.b-a.b),picked=[];
  for(const c of list){if(picked.some(x=>c.a<=x.out&&c.out>=x.a))continue;picked.push(c);if(picked.length===ENV_POLICY.maxMatches)break;}
  const matches=picked.map(c=>({start:features[c.a].date,end:features[c.b].date,outcomeEnd:features[c.out].date,technicalDistance:c.technical,environmentDistance:c.environment,score:c[name],environment:features[c.b].environment,futurePathPct:features.slice(c.b+1,c.out+1).map(r=>100*(r.close/features[c.b].close-1))}));
  const sufficient=matches.length>=ENV_POLICY.minMatches;
  const medianPath=sufficient?Array.from({length:horizon},(_,j)=>q(matches.map(m=>m.futurePathPct[j]),.5)):null;
  models[name]={matchCount:matches.length,matches,medianPath,p10Path:sufficient?Array.from({length:horizon},(_,j)=>q(matches.map(m=>m.futurePathPct[j]),.1)):null,p90Path:sufficient?Array.from({length:horizon},(_,j)=>q(matches.map(m=>m.futurePathPct[j]),.9)):null,upCount:sufficient?matches.filter(m=>m.futurePathPct.at(-1)>0).length:null,downCount:sufficient?matches.filter(m=>m.futurePathPct.at(-1)<0).length:null,thresholdHitCount:sufficient?matches.filter(m=>m.futurePathPct.some(v=>v<=-thresholdPct)).length:null};
 }
 return {...base,status:models.technical.medianPath&&models.combined.medianPath?'RESEARCH_ONLY':'INSUFFICIENT_MATCHES',candidateCount:pool.length,models};
}
