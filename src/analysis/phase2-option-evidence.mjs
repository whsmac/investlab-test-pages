// Local option research only. Source completeness and dealer holdings are not independently verified.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const req=(ok,m)=>{if(!ok)throw Error(m);};
const exact=(r,k)=>r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===k.length&&k.every(x=>Object.hasOwn(r,x));
const str=x=>typeof x==='string'&&x.length>0&&x.length<=300&&x.trim()===x;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&parseResearchInstant(x+'T00:00:00Z')!==null;
const positive=x=>Number.isFinite(x)&&x>0&&x<=1e7;
const count=x=>x===null||Number.isSafeInteger(x)&&x>=0&&x<=1e9;
const metric=x=>x===null||Number.isFinite(x)&&x>=0&&x<=1e5;
const common=['id','sourceId','evidenceRef','observationDate','publishedAt','availableAt','firstAvailableVerified','ticker','product'];
function metadata(r){const p=parseResearchInstant(r.publishedAt),a=parseResearchInstant(r.availableAt);return str(r.id)&&str(r.sourceId)&&str(r.evidenceRef)&&day(r.observationDate)&&p!==null&&a!==null&&p<=a&&Date.parse(r.observationDate+'T00:00:00Z')<=p&&typeof r.firstAvailableVerified==='boolean'&&['NDX','SPX'].includes(r.ticker)&&str(r.product);}
const sum=(rows,key)=>rows.every(r=>r[key]!==null)?rows.reduce((s,r)=>s+r[key],0):null;
const ratio=(a,b)=>a!==null&&b!==null&&b>0?a/b:null;
const dte=(a,b)=>(Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000;
export const OPTION_DTE_BUCKETS=Object.freeze(['0','1–2','3–6','7–20','21–44','45+']);
function bucket(d){return d===0?'0':d<3?'1–2':d<7?'3–6':d<21?'7–20':d<45?'21–44':'45+';}
export function readOptionPacket(raw,{consent=false}={}){
 req(consent===true&&exact(raw,['format','chains','metrics'])&&raw.format==='INVESTLAB_OPTIONS_LOCAL_V1','자료 이용조건 또는 형식 오류');
 req(Array.isArray(raw.chains)&&raw.chains.length<=120&&Array.isArray(raw.metrics)&&raw.metrics.length<=500,'자료 범위 오류');
 let total=0;const ids=new Set(),keys=new Set();
 function identity(r,key){req(!ids.has(r.id)&&!keys.has(key),'동일 자료 또는 관측 스냅샷 중복');ids.add(r.id);keys.add(key);}
 const chains=raw.chains.map(r=>{
  req(exact(r,[...common,'expiry','settlementType','multiplier','underlying','completeChain','contracts'])&&metadata(r)&&day(r.expiry)&&r.expiry>=r.observationDate&&['AM','PM','other'].includes(r.settlementType)&&positive(r.multiplier)&&positive(r.underlying)&&typeof r.completeChain==='boolean'&&Array.isArray(r.contracts)&&r.contracts.length>0&&r.contracts.length<=4000,'옵션 체인 오류');
  identity(r,JSON.stringify(['chain',r.ticker,r.product,r.sourceId,r.observationDate,r.expiry,r.settlementType]));
  total+=r.contracts.length;req(total<=12000,'옵션 계약 수 제한 초과');const seen=new Set();
  const contracts=r.contracts.map(c=>{
   req(exact(c,['strike','side','oi','volume','gamma','ivPct'])&&positive(c.strike)&&['call','put'].includes(c.side)&&count(c.oi)&&count(c.volume)&&metric(c.gamma)&&metric(c.ivPct),'계약 값 오류');
   const k=JSON.stringify([c.strike,c.side]);req(!seen.has(k),'동일 행사가·종류 중복');seen.add(k);return {...c};
  });return {...r,contracts};
 });
 const metrics=raw.metrics.map(r=>{
  req(exact(r,[...common,'vvix','skew','ivPct','rvPct','tenorDays','convention','put25IvPct','call25IvPct'])&&metadata(r)&&[r.vvix,r.skew,r.ivPct,r.rvPct,r.put25IvPct,r.call25IvPct].every(metric)&&Number.isInteger(r.tenorDays)&&r.tenorDays>=1&&r.tenorDays<=365&&str(r.convention),'옵션 위험지표 오류');
  identity(r,JSON.stringify(['metric',r.ticker,r.product,r.sourceId,r.observationDate,r.tenorDays,r.convention]));return {...r};
 });
 return {chains,metrics};
}
// Convex aggregate intrinsic payout; return all minimizers in a closed strike interval.
function pain(rows,multiplier){
 const by=new Map();for(const c of rows){if(!by.has(c.strike))by.set(c.strike,{call:0,put:0});by.get(c.strike)[c.side]+=c.oi;}
 const strikes=[...by.keys()].sort((a,b)=>a-b);
 if(!rows.some(c=>c.oi>0&&c.side==='call')||!rows.some(c=>c.oi>0&&c.side==='put'))return null;
 let value=rows.reduce((s,c)=>s+(c.side==='put'?Math.max(0,c.strike-strikes[0])*c.oi:0),0),slope=-rows.filter(c=>c.side==='put').reduce((s,c)=>s+c.oi,0);
 let best=value,lo=strikes[0],hi=lo;
 for(let i=0;i<strikes.length;i++){const k=strikes[i];if(i){value+=slope*(k-strikes[i-1]);const tol=1e-9*Math.max(1,Math.abs(best),Math.abs(value));if(value<best-tol){best=value;lo=hi=k;}else if(Math.abs(value-best)<=tol)hi=k;}const z=by.get(k);slope+=z.call+z.put;}
 return {lowStrike:lo,highStrike:hi,minimumPayout:Math.max(0,best)*multiplier};
}
function chainReview(r){
 const calls=r.contracts.filter(c=>c.side==='call'),puts=r.contracts.filter(c=>c.side==='put');
 const callOi=sum(calls,'oi'),putOi=sum(puts,'oi'),callVolume=sum(calls,'volume'),putVolume=sum(puts,'volume');
 const complete=r.completeChain&&calls.length>0&&puts.length>0;
 const oiComplete=complete&&callOi!==null&&putOi!==null;
 const wall=a=>{if(!oiComplete||!a.length)return [];const max=Math.max(...a.map(c=>c.oi));return max>0?a.filter(c=>c.oi===max).map(c=>c.strike).sort((a,b)=>a-b):[];};
 const gammaComplete=oiComplete&&r.contracts.every(c=>c.gamma!==null||c.oi===0);
 let callGamma=null,putGamma=null;if(gammaComplete){const factor=r.multiplier*r.underlying*r.underlying*.01;const g=a=>a.reduce((s,c)=>s+(c.gamma??0)*c.oi*factor,0);callGamma=g(calls);putGamma=g(puts);}
 const byStrike=new Map();for(const c of r.contracts){if(!byStrike.has(c.strike))byStrike.set(c.strike,{strike:c.strike,call:null,put:null});byStrike.get(c.strike)[c.side]={...c};}const strikes=[...byStrike.values()].sort((a,b)=>a.strike-b.strike);
 const days=dte(r.observationDate,r.expiry);
 return {id:r.id,ticker:r.ticker,product:r.product,sourceId:r.sourceId,evidenceRef:r.evidenceRef,observationDate:r.observationDate,availableAt:r.availableAt,expiry:r.expiry,settlementType:r.settlementType,multiplier:r.multiplier,underlying:r.underlying,days,bucket:bucket(days),declaredComplete:complete,oiComplete,callOi,putOi,callVolume,putVolume,oiPcr:oiComplete?ratio(putOi,callOi):null,volumePcr:complete?ratio(putVolume,callVolume):null,callWalls:wall(calls),putWalls:wall(puts),maxPain:oiComplete?pain(r.contracts,r.multiplier):null,callGamma,putGamma,grossGamma:gammaComplete?callGamma+putGamma:null,hypotheticalCallLongPutShort:gammaComplete?callGamma-putGamma:null,hypotheticalCallShortPutLong:gammaComplete?putGamma-callGamma:null,zeroGammaLevel:null,actualDealerGamma:null,strikes};
}
export function reviewOptionEvidence(raw,{consent=false,queryEnd,ticker}={}){
 req(day(queryEnd)&&['NDX','SPX'].includes(ticker),'분석 기준일 오류');const cutoff=Date.parse(queryEnd+'T00:00:00Z')-1,asOf=new Date(cutoff).toISOString(),p=readOptionPacket(raw,{consent});
 const excluded={late:0,unattested:0};const allowed=rows=>rows.filter(r=>{if(r.ticker!==ticker)return false;if(!r.firstAvailableVerified){excluded.unattested++;return false;}if(parseResearchInstant(r.availableAt)>cutoff){excluded.late++;return false;}return true;});
 // Do not assemble a chain out of snapshots; review latest observation independently per product/source.
 const grouped=new Map();for(const r of allowed(p.chains)){const k=JSON.stringify([r.product,r.sourceId,r.settlementType,r.multiplier]);if(!grouped.has(k))grouped.set(k,[]);grouped.get(k).push(r);}
 const groups=[];for(const list of grouped.values()){
  const date=list.map(r=>r.observationDate).sort().at(-1),same=list.filter(r=>r.observationDate===date),chains=same.map(chainReview).sort((a,b)=>a.expiry.localeCompare(b.expiry));
  const buckets=OPTION_DTE_BUCKETS.map(label=>{const a=chains.filter(c=>c.bucket===label);return {label,expiries:a.length,declaredCompleteExpiries:a.filter(c=>c.oiComplete).length,oi:a.length&&a.every(c=>c.oiComplete)?a.reduce((s,c)=>s+c.callOi+c.putOi,0):null,volume:a.length&&a.every(c=>c.declaredComplete&&c.callVolume!==null&&c.putVolume!==null)?a.reduce((s,c)=>s+c.callVolume+c.putVolume,0):null};});
  const totalOi=chains.every(c=>c.oiComplete)?chains.reduce((s,c)=>s+c.callOi+c.putOi,0):null;for(const b of buckets)b.oiSharePct=b.oi!==null&&totalOi>0?100*b.oi/totalOi:null;
  groups.push({product:same[0].product,sourceId:same[0].sourceId,settlementType:same[0].settlementType,multiplier:same[0].multiplier,observationDate:date,chains,buckets,completeExpiryUniverse:false});
 }
 const latest=new Map();for(const r of allowed(p.metrics)){const k=JSON.stringify([r.product,r.sourceId,r.tenorDays,r.convention]);if(!latest.has(k)||latest.get(k).observationDate<r.observationDate)latest.set(k,r);}
 const metrics=[...latest.values()].map(r=>({...r,ivMinusRv:r.ivPct!==null&&r.rvPct!==null?r.ivPct-r.rvPct:null,putMinusCall25:r.put25IvPct!==null&&r.call25IvPct!==null?r.put25IvPct-r.call25IvPct:null}));
 return {queryEnd,asOf,ticker,groups,metrics,excluded,sourceVerified:false,modelEligible:false,operationalAlert:false};
}
