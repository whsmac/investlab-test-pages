// Offline descriptive policy-transition research; no source or exchange calendar attestation.
import {splitEventRows} from './phase2-event-discovery.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
export const TRANSITION_KINDS=Object.freeze(['hike-slowdown','hike-stop','hold','cut','dovish-remarks','qt-change']);
export const TRANSITION_WINDOWS=Object.freeze([5,10,20,60]);
const req=(x,m)=>{if(!x)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const str=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=500;
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&parseResearchInstant(s+'T00:00:00Z')!==null;
const ny=t=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
const pct=(a,b)=>100*(a/b-1);
export function readTransitionPacket(p,{consent=false}={}){
 req(consent===true&&(exact(p,['format','events'])||exact(p,['format','events','marketSigns']))&&p.format==='INVESTLAB_POLICY_TRANSITION_LOCAL_V1'&&Array.isArray(p.events)&&p.events.length<=500,'자료 형식 및 이용조건 확인');
 const ids=new Set(),keys=new Set();
 if(Object.hasOwn(p,'marketSigns')){
  req(Array.isArray(p.marketSigns)&&p.marketSigns.length<=2000,'시장 징후 형식 오류');
  const seen=new Set();
  for(const x of p.marketSigns){
   req(exact(x,['eventId','ticker','metric','from','to','before','after','availableAt','firstAvailableVerified','sourceRef'])&&
    str(x.eventId)&&p.events.some(e=>e?.id===x.eventId)&&['NDX','SPX'].includes(x.ticker)&&
    ['advancing-share-pct','credit-spread-bp'].includes(x.metric)&&day(x.from)&&day(x.to)&&x.from<x.to&&
    [x.before,x.after].every(n=>Number.isFinite(n)&&n>=0&&(x.metric!=='advancing-share-pct'||n<=100))&&
    parseResearchInstant(x.availableAt)!==null&&ny(parseResearchInstant(x.availableAt))>=x.to&&
    typeof x.firstAvailableVerified==='boolean'&&str(x.sourceRef),'시장 징후 관측 오류');
   const key=JSON.stringify([x.eventId,x.ticker,x.metric]);
   req(!seen.has(key),'시장 징후 중복');seen.add(key);
  }
 }
 return p.events.map(e=>{
  req(exact(e,['id','kind','publishedAt','decisionAt','sourceUrl','preCloseDate','firstAffectedDate'])&&str(e.id)&&!ids.has(e.id)&&TRANSITION_KINDS.includes(e.kind),'사건 식별 오류');
  const t=parseResearchInstant(e.publishedAt),dt=e.decisionAt===null?null:parseResearchInstant(e.decisionAt);
  req(t!==null&&ny(t)>='2000-01-01'&&(e.decisionAt===null||dt!==null),'시각 오류');
  const k=e.kind+'|'+t;req(!keys.has(k),'동일 유형/공개시각 중복');
  // Strictly prior NY date: conservative when actual exchange close time is unverified.
  req(day(e.preCloseDate)&&day(e.firstAffectedDate)&&e.preCloseDate<ny(t)&&e.firstAffectedDate>=ny(t),'관측일 매핑 오류');
  let u;try{u=new URL(e.sourceUrl);}catch{}req(str(e.sourceUrl)&&u?.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'원문 주소 오류');
  ids.add(e.id);keys.add(k);return {...e};
 }).sort((a,b)=>parseResearchInstant(a.publishedAt)-parseResearchInstant(b.publishedAt)||a.id.localeCompare(b.id));
}
// Fixed exploratory rules: prior 10 lows vs preceding 10, close above trailing MA20,
// and 3 consecutive post-announcement closes >= 102% of the declared anchor.
export function reviewPolicyTransitions(packet,{consent=false,ticker,rows,asOf}={}){
 const cutoff=parseResearchInstant(asOf);req(cutoff!==null&&['NDX','SPX'].includes(ticker),'연구 조건 오류');
 const today=ny(cutoff),groups=splitEventRows(rows),events=readTransitionPacket(packet,{consent});
 const cases=events.map(e=>{
  const base={...e,decisionAt:parseResearchInstant(e.decisionAt)!==null&&parseResearchInstant(e.decisionAt)<=cutoff?e.decisionAt:null,status:'missing-anchor',pre:null,windows:[],recovery:null,overlap:false,endDate:null};
  if(parseResearchInstant(e.publishedAt)>cutoff)return {...base,status:'future-publication'};
  const g=groups.find(s=>s.some(r=>r.date===e.preCloseDate)),i=g?.findIndex(r=>r.date===e.preCloseDate);
  if(!g||g[i+1]?.date!==e.firstAffectedDate||e.firstAffectedDate>=today)return base;
  const anchor=g[i].close,prior=g.slice(Math.max(0,i-19),i+1),pre=prior.length===20?{...transitionBefore(g,i),lowNotRenewed:Math.min(...prior.slice(10).map(r=>r.close))>=Math.min(...prior.slice(0,10).map(r=>r.close)),aboveMA20:anchor>prior.reduce((s,r)=>s+r.close/20,0),priorLow:Math.min(...prior.map(r=>r.close))}:null;
  if(pre&&packet.marketSigns){
   pre.marketSigns=packet.marketSigns.filter(x=>x.ticker===ticker&&x.eventId===e.id&&x.firstAvailableVerified&&
    x.from===g[i-10].date&&x.to===g[i].date&&parseResearchInstant(x.availableAt)<parseResearchInstant(e.publishedAt))
    .map(x=>({...x}));
  }
  const post=g.slice(i+1,i+61).filter(r=>r.date<today);
  let streak=0,first=null;
  for(let j=0;j<post.length;j++){streak=post[j].close>=anchor*1.02?streak+1:0;if(streak===3&&first===null)first=j+1;}
  const recovery={status:first!==null?'candidate-observed':post.length===60?'not-met':'censored',confirmationOffset:first,confirmationDate:first===null?null:post[first-1].date,observed:post.length};
  const windows=TRANSITION_WINDOWS.map(n=>{
   if(post.length<n)return {observations:n,status:'not-observed',returnPct:null,maxDrawdownPct:null,renewedLow:null,endDate:null,recoveryPath:'unassessed',confirmationOffset:null,firstAnchorBreakDate:null};
   let peak=anchor,mdd=0;const w=post.slice(0,n);for(const r of w){peak=Math.max(peak,r.close);mdd=Math.min(mdd,pct(r.close,peak));}
   // Same fixed confirmation rule; each window's outcome is computed only from its own prefix.
   // A confirmation at the final observation is not evidence of continued holding.
   const confirmed=first!==null&&first<=n,after=confirmed?w.slice(first):[],breakDate=after.find(r=>r.close<anchor)?.date??null;
   const recoveryPath=!confirmed?'not-confirmed':breakDate?'anchor-broken':after.length===0?'confirmed-at-end':w.at(-1).close>=anchor*1.02?'held-at-end':'mixed';
   const firstLow=pre?w.find(r=>r.close<pre.priorLow)?.date??null:null;
   const afterLow=pre&&confirmed?after.find(r=>r.close<pre.priorLow)?.date??null:null;
   const sequence={firstLow,afterLow,confirmation:confirmed?w[first-1].date:null,
    priorLowKnown:pre!==null,followCount:confirmed?n-first:null,
    beforeLow:pre&&confirmed?w.slice(0,first-1).find(r=>r.close<pre.priorLow)?.date??null:null};
   return {observations:n,status:'observed',sequence,returnPct:pct(w.at(-1).close,anchor),maxDrawdownPct:mdd,renewedLow:pre===null?null:firstLow!==null,endDate:w.at(-1).date,recoveryPath,confirmationOffset:confirmed?first:null,firstAnchorBreakDate:breakDate};
  });
  return {...base,status:post.length===60?'observed':'incomplete',pre,recovery,windows,endDate:post.at(-1)?.date??null};
 });
 for(const a of cases)if(a.endDate)a.overlap=cases.some(b=>a!==b&&b.endDate&&a.preCloseDate<=b.endDate&&b.preCloseDate<=a.endDate);
 return {ticker,cases,sourceVerified:false,calendarVerified:false,currentAnchorLinked:false,empiricallyValidated:false,modelEligible:false,operationalAlert:false,independentSample:false};
}

// Two disjoint blocks of ten closes; volatility uses the corresponding
// ten close-to-close returns and therefore needs one extra starting close.
function transitionBefore(g,i){
 const recent=g.slice(i-19,i+1).map(x=>x.close);
 const earlier=recent.slice(0,10),later=recent.slice(10);
 const result={highChange:pct(Math.max(...later),Math.max(...earlier)),
  lowChange:pct(Math.min(...later),Math.min(...earlier)),
  volatility:null,maRun:null};
 let count=0;
 for(let j=i;j>=Math.max(19,i-10);j--){
  const ma=g.slice(j-19,j+1).reduce((s,r)=>s+r.close/20,0);
  if(g[j].close<=ma){
   result.maRun={count,from:count?g[j+1].date:null,lowerBound:false};
   break;
  }
  count++;
 }
 if(!result.maRun)result.maRun={count,from:g[i-count+1].date,lowerBound:true};
 if(i<20)return result;
 const levels=g.slice(i-20,i+1).map(x=>x.close);
 const returns=levels.slice(1).map((x,j)=>pct(x,levels[j]));
 const sd=a=>{
  const mean=a.reduce((s,n)=>s+n,0)/a.length;
  return Math.sqrt(a.reduce((s,n)=>s+(n-mean)**2,0)/a.length);
 };
 const prior=sd(returns.slice(0,10)),current=sd(returns.slice(10));
 if([prior,current].every(Number.isFinite))result.volatility={prior,current};
 return result;
}

// Select on dates only, separately within each declared transition kind.
// A horizon-specific sample may use short histories. The fixed sample is retrospective.
function selectWindows(cases,n){
 const complete=[],overlaps=[],selected=[];
 for(const c of cases){
  const w=c.windows.find(x=>x.observations===n&&x.status==='observed');
  if(w)complete.push({c,w});
 }
 complete.sort((a,b)=>a.c.preCloseDate.localeCompare(b.c.preCloseDate)||
  parseResearchInstant(a.c.publishedAt)-parseResearchInstant(b.c.publishedAt)||a.c.id.localeCompare(b.c.id));
 for(const pair of complete){
  const last=selected.at(-1);
  if(last&&pair.c.preCloseDate<=last.w.endDate)overlaps.push({id:pair.c.id,withId:last.c.id});
  else selected.push(pair);
 }
 return {selected:selected.map(x=>x.c),overlaps,incomplete:cases.length-complete.length};
}
function summarizePaths(cases,n){
 const paths={},returns=[];
 let lowKnown=0,renewed=0,worst=null;
 for(const c of cases){
  const w=c.windows.find(x=>x.observations===n);
  paths[w.recoveryPath]=(paths[w.recoveryPath]??0)+1;
  if(w.renewedLow!==null){lowKnown++;if(w.renewedLow)renewed++;}
  returns.push(w.returnPct);
  worst=worst===null?w.maxDrawdownPct:Math.min(worst,w.maxDrawdownPct);
 }
 returns.sort((a,b)=>a-b);
 const size=returns.length,i=Math.floor(size/2);
 const median=size===0?null:size%2?returns[i]:(returns[i-1]+returns[i])/2;
 return {ids:cases.map(c=>c.id),paths,lowKnown,renewed,median,worst};
}
export function transitionCohorts(review){
 const groups=[];
 for(const kind of TRANSITION_KINDS){
  const cases=review.cases.filter(c=>c.kind===kind&&c.status!=='future-publication');
  if(!cases.length)continue;
  const samples=TRANSITION_WINDOWS.map(n=>selectWindows(cases,n));
  const fixed=samples.at(-1).selected;
  const windows=TRANSITION_WINDOWS.map((n,i)=>{
   const {selected,overlaps,incomplete}=samples[i];
   return {observations:n,incomplete,overlaps,available:summarizePaths(selected,n),fixed:summarizePaths(fixed,n)};
  });
  // Use the longer window's non-overlapping cases for BOTH endpoints.
  const followThrough=TRANSITION_WINDOWS.slice(1).map((to,i)=>{
   const from=TRANSITION_WINDOWS[i],sample=samples[i+1];
   const rows=sample.selected.map(c=>{
    const a=c.windows.find(w=>w.observations===from),b=c.windows.find(w=>w.observations===to);
    const early=a.confirmationOffset!==null;
    const state=!early?(b.confirmationOffset===null?'none':'late'):
     a.firstAnchorBreakDate?'already-broken':b.firstAnchorBreakDate?'new-break':
     b.recoveryPath==='held-at-end'?'held':'mixed';
    return {id:c.id,state,breakDate:b.firstAnchorBreakDate,
     newLow:a.renewedLow===null||a.renewedLow?null:b.renewedLow};
   });
   const counts={none:0,late:0,'already-broken':0,'new-break':0,held:0,mixed:0};
   for(const r of rows)counts[r.state]++;
   return {from,to,rows,counts,lowEligible:rows.filter(r=>r.newLow!==null).length,
    newLows:rows.filter(r=>r.newLow).length,excluded:sample.overlaps.length,incomplete:sample.incomplete};
  });
  groups.push({kind,total:cases.length,windows,followThrough});
 }
 return groups;
}

// No post-event price participates in sign assignment or in picking the control group.
function marketSign(pre,metric){
 const x=pre.marketSigns?.find(v=>v.metric===metric);
 return !x?null:metric==='advancing-share-pct'?x.after>x.before:x.after<=x.before;
}
const preSigns={
 breadth:p=>marketSign(p,'advancing-share-pct'),
 credit:p=>marketSign(p,'credit-spread-bp'),
 low:p=>p.lowNotRenewed,
 high:p=>p.highChange>0,
 ma:p=>p.aboveMA20,
 volatility:p=>p.volatility?p.volatility.current<p.volatility.prior:null
};
export function compareTransitionSigns(review,{kind,observations,sign,fixed=false}){
 req(TRANSITION_KINDS.includes(kind)&&TRANSITION_WINDOWS.includes(observations)&&
  Object.hasOwn(preSigns,sign)&&typeof fixed==='boolean','비교 조건 오류');
 const eligible=review.cases.filter(c=>c.kind===kind&&c.status!=='future-publication');
 const {selected,overlaps,incomplete}=selectWindows(eligible,fixed?60:observations);
 const positive=[],negative=[],missing=[];
 for(const c of selected){
  const value=c.pre?preSigns[sign](c.pre):null;
  if(value==null)missing.push(c.id);
  else (value?positive:negative).push(c);
 }
 const yes=summarizePaths(positive,observations),no=summarizePaths(negative,observations);
 return {yes,no,missing,overlaps,incomplete,
  medianGap:positive.length&&negative.length?yes.median-no.median:null,
  modelEligible:false};
}
