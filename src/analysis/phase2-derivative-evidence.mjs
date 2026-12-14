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
export function readDerivativePacket(raw,{consent=false}={}){
 req(consent===true&&exact(raw,['format','futures','positions','volatility'])&&raw.format==='INVESTLAB_DERIVATIVES_LOCAL_V1','자료 이용조건 또는 형식 오류');
 req([raw.futures,raw.positions,raw.volatility].every(Array.isArray)&&raw.futures.length+raw.positions.length+raw.volatility.length<=12000,'자료 범위 오류');
 for(const r of raw.futures){
  req(exact(r,[...common,'root','contract','expiry','settlement','volume','openInterest','spotClose','spotAvailableAt'])&&validateCommon(r)&&DERIVATIVE_ROOTS.includes(r.root)&&str(r.contract)&&day(r.expiry)&&r.expiry>=r.observationDate&&num(r.settlement)&&amount(r.volume)&&amount(r.openInterest),'선물 자료 오류');
  req(r.spotClose===null&&r.spotAvailableAt===null||['NQ','ES'].includes(r.root)&&num(r.spotClose)&&r.spotClose>0&&parseResearchInstant(r.spotAvailableAt)!==null&&parseResearchInstant(r.spotAvailableAt)>=Date.parse(r.observationDate+'T00:00:00Z'),'동일 관측일 현물 기준값 오류');
 }
 for(const r of raw.positions)req(exact(r,[...common,'root','scope','category','long','short'])&&validateCommon(r)&&DERIVATIVE_ROOTS.includes(r.root)&&scopes.includes(r.scope)&&categories.includes(r.category)&&amount(r.long)&&amount(r.short),'포지션 자료 오류');
 for(const r of raw.volatility)req(exact(r,[...common,'indicator','value'])&&validateCommon(r)&&spotIds.includes(r.indicator)&&amount(r.value),'변동성지수 자료 오류');
 return {futures:unique(raw.futures,r=>fKey(r)+r.observationDate),positions:unique(raw.positions,r=>pKey(r)+r.observationDate),volatility:unique(raw.volatility,r=>vKey(r)+r.observationDate)};
}
const diff=(a,b)=>num(a)&&num(b)?a-b:null;
function pairs(rows,key){const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r);}return [...m.values()].map(a=>{a.sort((x,y)=>x.observationDate.localeCompare(y.observationDate));return {latest:a.at(-1),prior:a.at(-2)??null};});}
export function reviewDerivativeEvidence(raw,{consent=false,queryEnd}={}){
 req(day(queryEnd),'분석 기준일 오류');
 // Conservative prior UTC day: current query session's publication timing is not assumed.
 const cutoff=Date.parse(queryEnd+'T00:00:00Z')-1,asOf=new Date(cutoff).toISOString(),p=readDerivativePacket(raw,{consent});
 const exclusions={unverified:0,late:0};const eligible=rows=>rows.filter(r=>{if(!r.firstAvailableVerified){exclusions.unverified++;return false;}if(parseResearchInstant(r.availableAt)>cutoff){exclusions.late++;return false;}return true;});
 const f=eligible(p.futures),pos=eligible(p.positions),vol=eligible(p.volatility);
 const futures=pairs(f,fKey).map(({latest:r,prior:q})=>({...r,priorDate:q?.observationDate??null,priceChange:diff(r.settlement,q?.settlement),volumeChange:diff(r.volume,q?.volume),oiChange:diff(r.openInterest,q?.openInterest),basis:r.spotClose!==null&&parseResearchInstant(r.spotAvailableAt)<=cutoff?r.settlement-r.spotClose:null,expired:r.expiry<queryEnd}));
 const net=r=>r&&num(r.long)&&num(r.short)?r.long-r.short:null;
 const positions=pairs(pos,pKey).map(({latest:r,prior:q})=>({...r,net:net(r),netChange:diff(net(r),net(q)),priorDate:q?.observationDate??null}));
 const curves=[];for(const sourceId of new Set(f.filter(r=>r.root==='VX').map(r=>r.sourceId))){
  const a=f.filter(r=>r.root==='VX'&&r.sourceId===sourceId),date=a.map(r=>r.observationDate).sort().at(-1);
  const curve=a.filter(r=>r.observationDate===date&&r.expiry>date).sort((a,b)=>a.expiry.localeCompare(b.expiry));
  const ambiguous=new Set(curve.map(r=>r.expiry)).size!==curve.length;
  const front=ambiguous?null:curve[0]??null,next=ambiguous?null:curve[1]??null,spread=front&&next?next.settlement-front.settlement:null;
  curves.push({sourceId,date,front,next,spread,structure:spread===null?'unavailable':spread>0?'contango':spread<0?'backwardation':'flat',ambiguous});
 }
 const spotRatios=[];for(const sourceId of new Set(vol.map(r=>r.sourceId))){const a=vol.filter(r=>r.sourceId===sourceId),date=a.map(r=>r.observationDate).sort().at(-1),same=a.filter(r=>r.observationDate===date);const get=id=>same.find(r=>r.indicator===id)?.value??null;const ratio=(x,y)=>num(x)&&num(y)&&y>0?x/y:null;spotRatios.push({sourceId,date,vix9d:get('VIX9D'),vix:get('VIX'),vix3m:get('VIX3M'),shortRatio:ratio(get('VIX9D'),get('VIX')),longRatio:ratio(get('VIX'),get('VIX3M'))});}
 return {queryEnd,asOf,futures,positions,curves,spotRatios,exclusions,sourceVerified:false,modelEligible:false,operationalAlert:false};
}
