// Local derivative evidence review; no position/hedging inference or model score.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const req=(ok,m)=>{if(!ok)throw Error(m);};
const exact=(r,k)=>r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===k.length&&k.every(x=>Object.hasOwn(r,x));
const str=x=>typeof x==='string'&&x.length>0&&x.length<=300&&x.trim()===x;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&parseResearchInstant(x+'T00:00:00Z')!==null;
const num=x=>Number.isFinite(x)&&Math.abs(x)<=1e15;
const amount=x=>x===null||num(x)&&x>=0;
export const DERIVATIVE_ROOTS=Object.freeze(['NQ','ES','VX','ZN','6J','DX','RTY','CL','GC','HG']);
const categories=['dealer','asset-manager','leveraged-funds','other-reportables','nonreportable'];
const scopes=['futures-only','futures-options-combined'];
const spotIds=['VIX9D','VIX','VIX3M'];
const common=['sourceId','evidenceRef','observationDate','publishedAt','availableAt','firstAvailableVerified'];
function validateCommon(r){const p=parseResearchInstant(r.publishedAt),a=parseResearchInstant(r.availableAt);return str(r.sourceId)&&str(r.evidenceRef)&&day(r.observationDate)&&p!==null&&a!==null&&p<=a&&Date.parse(r.observationDate+'T00:00:00Z')<=p&&typeof r.firstAvailableVerified==='boolean';}
function unique(rows,key){const seen=new Set();for(const r of rows){const k=key(r);req(!seen.has(k),'동일 출처·관측일 중복 자료 (수정본 별도 검토 필요)');seen.add(k);}return rows.map(r=>({...r}));}
const fKey=r=>JSON.stringify([r.root,r.contract,r.expiry,r.sourceId]),pKey=r=>JSON.stringify([r.root,r.scope,r.category,r.sourceId]),vKey=r=>JSON.stringify([r.indicator,r.sourceId]);
const stamp=parseResearchInstant;
function rateValid(x){return exact(x,['sourceId','evidenceRef','observedAt','publishedAt','availableAt','firstAvailableVerified','annualPct'])&&str(x.sourceId)&&str(x.evidenceRef)&&stamp(x.observedAt)!==null&&stamp(x.publishedAt)!==null&&stamp(x.availableAt)!==null&&stamp(x.observedAt)<=stamp(x.publishedAt)&&stamp(x.publishedAt)<=stamp(x.availableAt)&&typeof x.firstAvailableVerified==='boolean'&&Number.isFinite(x.annualPct)&&Math.abs(x.annualPct)<=100;}
function carryValid(c,r){
 if(c===null)return true;
 return ['NQ','ES'].includes(r.root)&&r.settlement>0&&r.spotClose!==null&&exact(c,['futureObservedAt','spotObservedAt','spotSourceId','spotEvidenceRef','spotPublishedAt','spotFirstAvailableVerified','expiryAt','rate','dividend'])&&str(c.spotSourceId)&&str(c.spotEvidenceRef)&&typeof c.spotFirstAvailableVerified==='boolean'&&[c.futureObservedAt,c.spotObservedAt,c.spotPublishedAt,c.expiryAt].every(x=>stamp(x)!==null)&&new Date(stamp(c.futureObservedAt)).toISOString().slice(0,10)===r.observationDate&&new Date(stamp(c.spotObservedAt)).toISOString().slice(0,10)===r.observationDate&&new Date(stamp(c.expiryAt)).toISOString().slice(0,10)===r.expiry&&stamp(c.futureObservedAt)<=stamp(r.publishedAt)&&stamp(c.spotObservedAt)<=stamp(c.spotPublishedAt)&&stamp(c.spotPublishedAt)<=stamp(r.spotAvailableAt)&&stamp(c.expiryAt)>=stamp(c.futureObservedAt)&&rateValid(c.rate)&&rateValid(c.dividend)&&c.dividend.annualPct>=0;
}
function theoreticalBasis(r,cutoff){
 const c=r.carry,status=(reason)=>({status:reason,theoretical:null,theoreticalBasis:null,deviation:null,days:null});
 if(!c)return status('missing');
 const at=stamp(c.futureObservedAt);
 if(stamp(c.spotObservedAt)!==at)return status('not-synchronous');
 if(!c.spotFirstAvailableVerified||!c.rate.firstAvailableVerified||!c.dividend.firstAvailableVerified)return status('unverified');
 if(stamp(r.spotAvailableAt)>cutoff||[c.rate,c.dividend].some(x=>stamp(x.availableAt)>at))return status('late');
 const days=(stamp(c.expiryAt)-at)/86400000;
 // Constant continuous annual rates; declared inputs only. Not a traded price or calibrated model.
 const theoretical=r.spotClose*Math.exp((c.rate.annualPct-c.dividend.annualPct)/100*days/365);
 if(!num(theoretical)||theoretical<=0)return status('range');
 return {status:'local-theory',theoretical,theoreticalBasis:theoretical-r.spotClose,deviation:r.settlement-theoretical,days};
}
const priceOi=(price,oi)=>price===null||oi===null?'missing':price===0||oi===0?'flat':price>0?(oi>0?'up-up':'up-down'):(oi>0?'down-up':'down-down');
export function readDerivativePacket(raw,{consent=false}={}){
 req(consent===true&&exact(raw,['format','futures','positions','volatility'])&&['INVESTLAB_DERIVATIVES_LOCAL_V1','INVESTLAB_DERIVATIVES_LOCAL_V2'].includes(raw.format),'자료 이용조건 또는 형식 오류');
 const v2=raw.format==='INVESTLAB_DERIVATIVES_LOCAL_V2';
 req([raw.futures,raw.positions,raw.volatility].every(Array.isArray)&&raw.futures.length+raw.positions.length+raw.volatility.length<=12000,'자료 범위 오류');
 for(const r of raw.futures){
  req(exact(r,[...common,'root','contract','expiry','settlement','volume','openInterest','spotClose','spotAvailableAt',...(v2?['carry']:[])])&&validateCommon(r)&&DERIVATIVE_ROOTS.includes(r.root)&&str(r.contract)&&day(r.expiry)&&r.expiry>=r.observationDate&&num(r.settlement)&&amount(r.volume)&&amount(r.openInterest),'선물 자료 오류');
  req(r.spotClose===null&&r.spotAvailableAt===null||['NQ','ES'].includes(r.root)&&num(r.spotClose)&&r.spotClose>0&&parseResearchInstant(r.spotAvailableAt)!==null&&parseResearchInstant(r.spotAvailableAt)>=Date.parse(r.observationDate+'T00:00:00Z'),'동일 관측일 현물 기준값 오류');
  if(v2)req(carryValid(r.carry,r),'이론 베이시스 시각·출처·금리/배당 입력 오류');
 }
 for(const r of raw.positions)req(exact(r,[...common,'root','scope','category','long','short'])&&validateCommon(r)&&DERIVATIVE_ROOTS.includes(r.root)&&scopes.includes(r.scope)&&categories.includes(r.category)&&amount(r.long)&&amount(r.short),'포지션 자료 오류');
 for(const r of raw.volatility)req(exact(r,[...common,'indicator','value'])&&validateCommon(r)&&spotIds.includes(r.indicator)&&amount(r.value),'변동성지수 자료 오류');
 return {futures:unique(raw.futures,r=>fKey(r)+r.observationDate),positions:unique(raw.positions,r=>pKey(r)+r.observationDate),volatility:unique(raw.volatility,r=>vKey(r)+r.observationDate)};
}
const diff=(a,b)=>num(a)&&num(b)?a-b:null;
function pairs(rows,key){const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r);}return [...m.values()].map(a=>{a.sort((x,y)=>x.observationDate.localeCompare(y.observationDate));return {latest:a.at(-1),prior:a.at(-2)??null};});}
const maturityDays=(expiry,date)=>(Date.parse(expiry+'T00:00:00Z')-Date.parse(date+'T00:00:00Z'))/86400000;
const maturityBuckets=[[0,0],[1,2],[3,6],[7,20],[21,44],[45,Infinity]];
const sumComplete=(rows,k)=>rows.length&&rows.every(r=>num(r[k]))?rows.reduce((a,r)=>a+r[k],0):null;
function maturityReview(f){
 const groups=new Map();
 for(const r of f){const key=JSON.stringify([r.root,r.sourceId]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
 return [...groups.values()].map(a=>{
  const {root,sourceId}=a[0],dates=[...new Set(a.map(x=>x.observationDate))].sort(),date=dates.at(-1),priorDate=dates.at(-2)??null;
  const same=a.filter(r=>r.observationDate===date&&r.expiry>=date).sort((x,y)=>x.expiry.localeCompare(y.expiry)||x.contract.localeCompare(y.contract));
  const uniqueExpiry=new Set(same.map(r=>r.expiry)).size===same.length,uniqueContract=new Set(same.map(r=>r.contract)).size===same.length,ambiguous=!uniqueExpiry||!uniqueContract;
  const total=ambiguous?null:sumComplete(same,'openInterest');
  const buckets=maturityBuckets.map(([min,max])=>{const rows=same.filter(r=>{const d=maturityDays(r.expiry,date);return d>=min&&d<=max;});const oi=ambiguous?null:sumComplete(rows,'openInterest');return {min,max:Number.isFinite(max)?max:null,count:rows.length,oi,volume:ambiguous?null:sumComplete(rows,'volume'),oiSharePct:oi!==null&&total>0?100*oi/total:null};});
  const old=a.filter(r=>r.observationDate===priorDate),rolls=[];
  if(!ambiguous&&priorDate&&new Set(old.map(r=>r.contract)).size===old.length&&new Set(old.map(r=>r.expiry)).size===old.length)for(let i=1;i<same.length;i++){
   const near=same[i-1],far=same[i],pn=old.find(r=>r.contract===near.contract&&r.expiry===near.expiry),pf=old.find(r=>r.contract===far.contract&&r.expiry===far.expiry);
   const nearOiChange=diff(near.openInterest,pn?.openInterest),farOiChange=diff(far.openInterest,pf?.openInterest);
   rolls.push({near:near.contract,far:far.contract,nearExpiry:near.expiry,farExpiry:far.expiry,nearOiChange,farOiChange,nearVolumeChange:diff(near.volume,pn?.volume),farVolumeChange:diff(far.volume,pf?.volume),spread:far.settlement-near.settlement,priorSpread:pn&&pf?pf.settlement-pn.settlement:null,opposingOi:nearOiChange===null||farOiChange===null?null:nearOiChange<0&&farOiChange>0});
  }
  return {root,sourceId,date,priorDate,ambiguous,contractCount:same.length,totalOi:total,buckets,rolls};
 });
}
// Changes refer to the last two eligible observations, not an inferred report cadence.
function positionReview({latest,prior}){
 const net=r=>r&&num(r.long)&&num(r.short)?r.long-r.short:null;
 const now=net(latest),before=net(prior);
 return {...latest,net:now,priorNet:before,netChange:diff(now,before),
  priorDate:prior?.observationDate??null,priorAvailableAt:prior?.availableAt??null,
  priorEvidenceRef:prior?.evidenceRef??null,longChange:diff(latest.long,prior?.long),
  shortChange:diff(latest.short,prior?.short)};
}
// Compare categories only over the same two dates within one report series.
function participantPeriods(rows){
 const series=new Map();
 for(const r of rows){
  const key=JSON.stringify([r.sourceId,r.root,r.scope]);
  if(!series.has(key))series.set(key,new Map());
  const days=series.get(key);
  if(!days.has(r.observationDate))days.set(r.observationDate,new Map());
  days.get(r.observationDate).set(r.category,r);
 }
 const result=[];
 for(const days of series.values()){
  let previous=null,from=null;
  for(const date of [...days.keys()].sort()){
   const now=days.get(date);
   const {root,scope,sourceId}=now.values().next().value;
   const members=categories.map(category=>{
    const latest=now.get(category),prior=previous?.get(category);
    if(!latest)return {category,state:'missing'};
    const review=positionReview({latest,prior});
    const state=!prior?'no-prior':review.netChange===null?'incomplete':'ready';
    return {...review,state};
   });
   const ready=members.filter(m=>m.state==='ready');
   const knownAt=ready.length>=2?new Date(Math.max(...ready.flatMap(r=>[stamp(r.availableAt),stamp(r.priorAvailableAt)]))).toISOString():null;
   result.push({root,scope,sourceId,date,from,members,comparable:ready.length,knownAt});
   previous=now;from=date;
  }
 }
 return result.sort((a,b)=>b.date.localeCompare(a.date)||a.root.localeCompare(b.root)||a.sourceId.localeCompare(b.sourceId)||a.scope.localeCompare(b.scope));
}
const indexLeg=x=>x.scope==='futures-only'&&x.category==='asset-manager'&&['NQ','ES'].includes(x.root);
function positionHistory(eligible){
 const groups=new Map();
 for(const row of eligible){
  if(!indexLeg(row))continue;
  if(!groups.has(row.sourceId))groups.set(row.sourceId,new Map());
  const days=groups.get(row.sourceId);
  if(!days.has(row.observationDate))days.set(row.observationDate,{date:row.observationDate,ES:null,NQ:null});
  days.get(row.observationDate)[row.root]=row;
 }
 for(const [source,days] of groups){
  const sorted=[...days.values()].sort((a,b)=>a.date.localeCompare(b.date));
  const history=sorted.map((point,i)=>{
   const prior=sorted[i-1];
   const leg=root=>point[root]?positionReview({latest:point[root],prior:prior?.[root]??null}):null;
   const ES=leg('ES'),NQ=leg('NQ');
   const state=indexState(ES,NQ);
   const comparable=['both-up','both-down','flat','opposite'].includes(state);
   const knownAt=comparable?new Date(Math.max(...[ES,NQ].flatMap(r=>[stamp(r.availableAt),stamp(r.priorAvailableAt)]))).toISOString():null;
   return {date:point.date,from:prior?.date??null,ES,NQ,state,knownAt};
  });
  groups.set(source,history);
 }
 return groups;
}
function compareIndexPositions(positions,eligible){
 const series=positionHistory(eligible);
 const sources=new Map();
 for(const x of positions){
  if(!indexLeg(x))continue;
  if(!sources.has(x.sourceId))sources.set(x.sourceId,{sourceId:x.sourceId,ES:null,NQ:null});
  sources.get(x.sourceId)[x.root]=x;
 }
 return Array.from(sources.values(),pair=>({...pair,state:indexState(pair.ES,pair.NQ),history:series.get(pair.sourceId)}));
}
function indexState(ES,NQ){
  return !ES||!NQ?'missing-root':
   ES.observationDate!==NQ.observationDate?'different-end':
   !ES.priorDate||!NQ.priorDate?'missing-prior':
   ES.priorDate!==NQ.priorDate?'different-start':
   ES.netChange===null||NQ.netChange===null?'incomplete':
   ES.netChange===0||NQ.netChange===0?'flat':
   Math.sign(ES.netChange)!==Math.sign(NQ.netChange)?'opposite':
   ES.netChange>0?'both-up':'both-down';
}
export function reviewDerivativeEvidence(raw,{consent=false,queryEnd}={}){
 req(day(queryEnd),'분석 기준일 오류');
 // Conservative prior UTC day: current query session's publication timing is not assumed.
 const cutoff=Date.parse(queryEnd+'T00:00:00Z')-1,asOf=new Date(cutoff).toISOString(),p=readDerivativePacket(raw,{consent});
 const exclusions={unverified:0,late:0};const eligible=rows=>rows.filter(r=>{if(!r.firstAvailableVerified){exclusions.unverified++;return false;}if(parseResearchInstant(r.availableAt)>cutoff){exclusions.late++;return false;}return true;});
 const f=eligible(p.futures),pos=eligible(p.positions),vol=eligible(p.volatility);
 const futures=pairs(f,fKey).map(({latest:r,prior:q})=>{const theory=theoreticalBasis(r,cutoff),spotOk=r.spotClose!==null&&parseResearchInstant(r.spotAvailableAt)<=cutoff&&(!r.carry||r.carry.spotFirstAvailableVerified);return {...r,spotClose:spotOk?r.spotClose:null,...(Object.hasOwn(r,'carry')?{carry:theory.status==='local-theory'?r.carry:null}:{}),priorDate:q?.observationDate??null,priceChange:diff(r.settlement,q?.settlement),volumeChange:diff(r.volume,q?.volume),oiChange:diff(r.openInterest,q?.openInterest),basis:spotOk?r.settlement-r.spotClose:null,expired:r.expiry<queryEnd,theory,priceOi:priceOi(diff(r.settlement,q?.settlement),diff(r.openInterest,q?.openInterest))};});
 const positions=pairs(pos,pKey).map(positionReview);
 const indexPositions=compareIndexPositions(positions,pos);
 const curves=[];for(const sourceId of new Set(f.filter(r=>r.root==='VX').map(r=>r.sourceId))){
  const a=f.filter(r=>r.root==='VX'&&r.sourceId===sourceId),date=a.map(r=>r.observationDate).sort().at(-1);
  const curve=a.filter(r=>r.observationDate===date&&r.expiry>date).sort((a,b)=>a.expiry.localeCompare(b.expiry));
  const ambiguous=new Set(curve.map(r=>r.expiry)).size!==curve.length||new Set(curve.map(r=>r.contract)).size!==curve.length;
  const front=ambiguous?null:curve[0]??null,next=ambiguous?null:curve[1]??null,spread=front&&next?next.settlement-front.settlement:null;
  const points=ambiguous?[]:curve.map((r,i)=>({contract:r.contract,expiry:r.expiry,settlement:r.settlement,days:maturityDays(r.expiry,date),previousSpread:i?r.settlement-curve[i-1].settlement:null,availableAt:r.availableAt,evidenceRef:r.evidenceRef}));
  curves.push({sourceId,date,front,next,spread,points,structure:spread===null?'unavailable':spread>0?'contango':spread<0?'backwardation':'flat',ambiguous});
 }
 const spotRatios=[];for(const sourceId of new Set(vol.map(r=>r.sourceId))){const a=vol.filter(r=>r.sourceId===sourceId),date=a.map(r=>r.observationDate).sort().at(-1),same=a.filter(r=>r.observationDate===date);const get=id=>same.find(r=>r.indicator===id)?.value??null;const ratio=(x,y)=>num(x)&&num(y)&&y>0?x/y:null;spotRatios.push({sourceId,date,vix9d:get('VIX9D'),vix:get('VIX'),vix3m:get('VIX3M'),shortRatio:ratio(get('VIX9D'),get('VIX')),longRatio:ratio(get('VIX'),get('VIX3M'))});}
 return {queryEnd,asOf,futures,positions,indexPositions,participantPeriods:participantPeriods(pos),curves,spotRatios,maturities:maturityReview(f),exclusions,sourceVerified:false,modelEligible:false,operationalAlert:false};
}
