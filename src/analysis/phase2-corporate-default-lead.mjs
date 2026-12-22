// Private, declared-input historical comparison; not an alert or prediction.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const tok=s=>typeof s==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(s);
const qnum=q=>typeof q==='string'&&/^(19[9][0-9]|20[0-9][0-9]|2100)-Q[1-4]$/.test(q)?Number(q.slice(0,4))*4+Number(q.slice(-1))-1:null;
const end=q=>Date.UTC(Math.floor(q/4),((q%4)+1)*3,1);
const num=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const tickers=['NDX','SPX'];
const day=86400000;
function source(s,c){let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&(c==='synthetic'?u.hostname==='example.org':u.hostname!=='example.org'),'source declaration')}
function chronology(r,min){const t=instant(r.publishedAt),a=r.availableAt===null?null:instant(r.availableAt);req(t!==null&&t>=min&&(r.availableAt===null||a!==null&&a>=t),'publication chronology');return {t,a}}
function pick(list,t,field){const published=list.filter(r=>r.t<=t),visible=published.filter(r=>r.a!==null&&r.a<=t);if(!visible.length)return {status:published.length?'availability-missing-or-late':'no-record',id:null,value:null};const latest=Math.max(...visible.map(r=>r.t)),top=visible.filter(r=>r.t===latest);if(top.length!==1)return {status:'ambiguous-latest',id:null,value:null};const r=top[0];return {status:r[field]===null?'explicit-missing':'included',id:r.id,value:r[field]}}
export function reviewCorporateDefaultLead(p,{consent=false,asOf}={}){
 const cutoff=instant(asOf);req(consent===true&&cutoff!==null&&exact(p,['format','classification','definition','design','defaults','sessions','prices'])&&p.format==='INVESTLAB_CORPORATE_DEFAULT_LEAD_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const def=p.definition;req(exact(def,['seriesId','population','ratingBucket','instrument','ratePeriod','denominatorKind','defaultDefinitionId','providerId'])&&tok(def.seriesId)&&def.population==='US-corporate'&&['IG','HY','CCC','all-rated'].includes(def.ratingBucket)&&['corporate-bond','corporate-loan','issuer-all-debt'].includes(def.instrument)&&['quarter','trailing-12-months'].includes(def.ratePeriod)&&['issuer-count','instrument-count'].includes(def.denominatorKind)&&tok(def.defaultDefinitionId)&&tok(def.providerId),'corporate-only definition');
 const d=p.design;req(exact(d,['windows','horizonSessions','increaseThresholdPp','downsideThresholdPct','calendarId','indexProviders'])&&Array.isArray(d.windows)&&d.windows.length>=1&&d.windows.length<=300&&[5,10,20,60,120,240].includes(d.horizonSessions)&&num(d.increaseThresholdPp,0.000001,100)&&num(d.downsideThresholdPct,0.000001,99.999)&&tok(d.calendarId)&&exact(d.indexProviders,tickers)&&tickers.every(k=>tok(d.indexProviders[k])),'research design');
 const ids=new Set(),defaults=new Map(),prices=new Map();
 const add=(map,k,r)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(r)};
 req(Array.isArray(p.defaults)&&p.defaults.length<=10000&&Array.isArray(p.sessions)&&p.sessions.length>=1&&p.sessions.length<=30000&&Array.isArray(p.prices)&&p.prices.length<=120000,'bounded inputs');
 for(const r of p.defaults){
  req(exact(r,['id','seriesId','quarter','kind','publishedAt','availableAt','defaultCount','denominatorCount','forecastRatePct','sourceUrl','sourceVersion'])&&tok(r.id)&&!ids.has(r.id)&&r.seriesId===def.seriesId&&qnum(r.quarter)!==null&&['observed','forecast'].includes(r.kind)&&tok(r.sourceVersion),'default identity');
  const q=qnum(r.quarter),{t,a}=chronology(r,r.kind==='observed'?end(q):0);let rate=null;
  if(r.kind==='observed'){req(r.forecastRatePct===null&&((r.defaultCount===null&&r.denominatorCount===null)||(Number.isSafeInteger(r.defaultCount)&&Number.isSafeInteger(r.denominatorCount)&&r.denominatorCount>0&&r.defaultCount>=0&&r.defaultCount<=r.denominatorCount)),'observed counts');if(r.denominatorCount!==null)rate=100*r.defaultCount/r.denominatorCount}
  else req(r.defaultCount===null&&r.denominatorCount===null&&num(r.forecastRatePct,0,100),'forecast not observation');
  source(r.sourceUrl,p.classification);ids.add(r.id);if(r.kind==='observed')add(defaults,q,{...r,t,a,rate});
 }
 let last=-Infinity,lastDate='';
 const sessions=p.sessions.map(s=>{const t=instant(s.closeAt);req(exact(s,['date','closeAt'])&&typeof s.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s.date)&&t!==null&&s.date===new Date(t).toISOString().slice(0,10)&&t>last&&s.date>lastDate,'ordered declared sessions');last=t;lastDate=s.date;return {...s,t}});
 const byDate=new Map(sessions.map(s=>[s.date,s]));
 for(const r of p.prices){
  req(exact(r,['id','ticker','providerId','date','basis','publishedAt','availableAt','close','sourceUrl','sourceVersion'])&&tok(r.id)&&!ids.has(r.id)&&tickers.includes(r.ticker)&&r.providerId===d.indexProviders[r.ticker]&&byDate.has(r.date)&&r.basis==='price-index-close'&&tok(r.sourceVersion)&&(r.close===null||num(r.close,0.000001,1e9)),'price identity/basis');
  const {t,a}=chronology(r,byDate.get(r.date).t);source(r.sourceUrl,p.classification);ids.add(r.id);add(prices,r.ticker+':'+r.date,{...r,t,a});
 }
 let prevQ=-Infinity,prevAnchor=-Infinity,prevLast=-1;
 const audit=d.windows.map(w=>{
  req(exact(w,['quarter','anchorAt'])&&qnum(w.quarter)!==null&&instant(w.anchorAt)!==null,'window identity');
  const q=qnum(w.quarter),t=instant(w.anchorAt);req(q>prevQ&&t>prevAnchor&&t>=end(q)&&t<end(q+2),'ordered bounded anchors');prevQ=q;prevAnchor=t;
  const i=sessions.findIndex(s=>s.t>=t),j=i+d.horizonSessions;req(i>=0&&i>prevLast,'declared anchor session or overlapping outcome windows');prevLast=j;
  const row={quarter:w.quarter,anchorAt:w.anchorAt,entryDate:sessions[i].date,endDate:sessions[j]?.date??null,status:'pending',prior:null,current:null,changePp:null,signal:null,indices:[]};
  if(t>cutoff)return row;
  row.prior=pick(defaults.get(q-1)??[],t,'rate');row.current=pick(defaults.get(q)??[],t,'rate');
  if(row.prior.status!=='included'||row.current.status!=='included'){row.status='default-input-incomplete';return row}
  row.changePp=row.current.value-row.prior.value;row.signal=row.changePp>=d.increaseThresholdPp;
  if(!sessions[j]||sessions[j].t>cutoff){row.status='outcome-pending-or-calendar-incomplete';return row}
  row.indices=tickers.map(ticker=>{
   const path=sessions.slice(i,j+1).map(s=>({date:s.date,t:s.t,...pick(prices.get(ticker+':'+s.date)??[],cutoff,'close')}));
   const missing=path.filter(x=>x.status!=='included').map(x=>({date:x.date,status:x.status}));
   const out={ticker,status:missing.length?'incomplete':'included',missing,returnPct:null,maxDrawdownPct:null,downside:false,firstDownsideDate:null,leadCalendarDays:null,leadSessions:null};
   if(missing.length){out.downside=null;return out}
   let peak=path[0].value,mdd=0;const base=peak;
   for(let k=1;k<path.length;k++){const x=path[k];peak=Math.max(peak,x.value);mdd=Math.max(mdd,100*(peak-x.value)/peak);if(out.firstDownsideDate===null&&100*(base-x.value)/base>=d.downsideThresholdPct){out.firstDownsideDate=x.date;out.leadCalendarDays=(Date.parse(x.date+'T00:00:00Z')-Date.parse(new Date(t).toISOString().slice(0,10)+'T00:00:00Z'))/day;out.leadSessions=k}}
   out.returnPct=100*(path.at(-1).value/base-1);out.maxDrawdownPct=-mdd;out.downside=out.firstDownsideDate!==null;return out
  });
  row.status=row.indices.every(x=>x.status==='included')?'common-included':'index-input-incomplete';return row
 });
 const common=audit.filter(r=>r.status==='common-included');
 const rate=(a,b)=>b?100*a/b:null;
 const summaries=tickers.map(ticker=>{
  const paired=common.map(r=>({r,x:r.indices.find(x=>x.ticker===ticker)}));const tp=paired.filter(({r,x})=>r.signal&&x.downside),fp=paired.filter(({r,x})=>r.signal&&!x.downside),fn=paired.filter(({r,x})=>!r.signal&&x.downside),tn=paired.filter(({r,x})=>!r.signal&&!x.downside);
  const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
  return {ticker,count:paired.length,tp:tp.length,fp:fp.length,fn:fn.length,tn:tn.length,hitRatePct:rate(tp.length,tp.length+fp.length),falseAlarmSharePct:rate(fp.length,tp.length+fp.length),falsePositiveRatePct:rate(fp.length,fp.length+tn.length),missRatePct:rate(fn.length,tp.length+fn.length),accuracyPct:rate(tp.length+tn.length,paired.length),meanLeadCalendarDays:mean(tp.map(({x})=>x.leadCalendarDays)),meanLeadSessions:mean(tp.map(({x})=>x.leadSessions)),counterexampleQuarters:[...fp,...fn].map(({r})=>r.quarter),groups:[true,false].map(signal=>{const xs=paired.filter(({r})=>r.signal===signal);return {signal,count:xs.length,meanReturnPct:mean(xs.map(({x})=>x.returnPct)),meanMaxDrawdownPct:mean(xs.map(({x})=>x.maxDrawdownPct))}})}
 });
 return {format:'INVESTLAB_CORPORATE_DEFAULT_LEAD_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,definition:{...def},plannedCount:audit.length,commonCount:common.length,coverage:Object.fromEntries([...new Set(audit.map(r=>r.status))].map(s=>[s,audit.filter(r=>r.status===s).length])),forecastExcludedCount:p.defaults.filter(r=>r.kind==='forecast').length,design:{horizonSessions:d.horizonSessions,increaseThresholdPp:d.increaseThresholdPp,downsideThresholdPct:d.downsideThresholdPct,calendarId:d.calendarId},summaries,audit,downsideMeasuredFromEntryClose:true,entryAtFirstDeclaredCloseAtOrAfterAnchor:true,preEntryMarketResponseExcluded:true,declaredCalendarVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,denominatorDefinitionVerified:false,empiricalValidityVerified:false,causalEffectVerified:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0}
}

export function pairedIndexOutcomes(review){
 const common=review.audit.filter(x=>x.status==='common-included');
 return [true,false].map(signal=>{
  const rows=common.filter(x=>x.signal===signal).map(w=>{
   const [n,s]=tickers.map(t=>w.indices.find(x=>x.ticker===t));
   return {quarter:w.quarter,ndx:n.downside,spx:s.downside,
    returnGapPp:n.returnPct-s.returnPct,drawdownGapPp:n.maxDrawdownPct-s.maxDrawdownPct,
    leadGap:n.downside&&s.downside?n.leadSessions-s.leadSessions:null};
  });
  return {signal,rows,both:rows.filter(x=>x.ndx&&x.spx).length,
   ndxOnly:rows.filter(x=>x.ndx&&!x.spx).length,spxOnly:rows.filter(x=>!x.ndx&&x.spx).length,
   neither:rows.filter(x=>!x.ndx&&!x.spx).length};
 });
}
