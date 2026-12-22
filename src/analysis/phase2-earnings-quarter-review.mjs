// Offline quarter earnings review. No source authentication, collection or forecast generation.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);},exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const tickers=new Set(['MSFT','GOOGL','AMZN','META','TSLA','SPCX']);
export const EARNINGS_METRICS=Object.freeze({revenue:Object.freeze({definition:'gaap-revenue',unit:'USD-million',label:'매출'}),operatingIncome:Object.freeze({definition:'gaap-operating-income',unit:'USD-million',label:'영업이익'}),eps:Object.freeze({definition:'gaap-diluted-eps',unit:'USD-per-share',label:'GAAP 희석 EPS'}),capex:Object.freeze({definition:'cash-purchases-ppe',unit:'USD-million',label:'유형자산 취득 현금지출'}),ocf:Object.freeze({definition:'operating-cash-flow',unit:'USD-million',label:'영업현금흐름'})});
const token=s=>typeof s==='string'&&/^[A-Za-z0-9._:-]{1,100}$/.test(s);
const quarter=d=>typeof d==='string'&&/^\d{4}-(03-31|06-30|09-30|12-31)$/.test(d)&&d>='2000-01-01'&&instant(d+'T00:00:00Z')!==null;
export function earningsFiscalQuarter(ticker,end){req(tickers.has(ticker)&&quarter(end),'기업·분기 오류');const y=Number(end.slice(0,4)),m=Number(end.slice(5,7));return ticker==='MSFT'?(y+(m>=7?1:0))+'-Q'+(Math.floor((m+5)%12/3)+1):y+'-Q'+(m/3);}
const identity=['ticker','periodEnd','fiscalQuarter','metric','definition','unit'];
function identityOK(x){const m=EARNINGS_METRICS[x.metric];req(tickers.has(x.ticker)&&quarter(x.periodEnd)&&earningsFiscalQuarter(x.ticker,x.periodEnd)===x.fiscalQuarter&&Object.hasOwn(EARNINGS_METRICS,x.metric)&&m.definition===x.definition&&m.unit===x.unit,'동일 기업·회계분기·분기 지표 정의·통화 단위 확인');}
const explicitTime=t=>t===null||instant(t)!==null;
const key=(o,source,kind)=>JSON.stringify([...identity.map(k=>o[k]),source,kind]);
const view=r=>r?{revision:r.revision,value:r.value,publishedAt:r.publishedAt,availableAt:r.availableAt,evidenceRef:r.evidenceRef}:null;
function sequence(stream,asOf,before=Infinity){
 const eligible=stream.filter(r=>r.firstAvailableVerified&&instant(r.availableAt)!==null&&instant(r.publishedAt)!==null&&instant(r.availableAt)<=asOf&&instant(r.availableAt)<before&&instant(r.publishedAt)<before);
 if(!eligible.length)return {status:'no-eligible-record',rows:[]};
 if(eligible.some((r,i)=>r.revision!==i+1))return {status:'incomplete-revisions',rows:[]};
 // Do not fall back to an older value when a revision was declared published before the cutoff
 // but its availability is unverified. Future and post-release estimates remain excluded.
 const unresolved=stream.some(r=>r.revision>eligible.at(-1).revision&&instant(r.publishedAt)!==null&&instant(r.publishedAt)<=asOf&&instant(r.publishedAt)<before&&(instant(r.availableAt)===null||!r.firstAvailableVerified));
 if(unresolved)return {status:'unverified-newer-revision',rows:[]};
 return {status:'eligible',rows:eligible};
}
const delta=(actual,estimate)=>!actual||!estimate||actual.value===null||estimate.value===null?null:actual.value-estimate.value;
export function reviewEarningsQuarter(packet,{consent=false}={}){
 req(consent===true&&exact(packet,['format','classification','asOf','plans','records'])&&packet.format==='INVESTLAB_EARNINGS_QUARTER_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(packet.classification),'자료 형식·로컬 이용조건 확인');
 const cutoff=instant(packet.asOf);req(cutoff!==null&&cutoff>=Date.UTC(2000,0,1)&&cutoff<=Date.now(),'검토 기준시각 오류');
 req(Array.isArray(packet.plans)&&packet.plans.length>0&&packet.plans.length<=240&&Array.isArray(packet.records)&&packet.records.length<=10000,'계획/기록 범위 오류');
 const planKeys=new Set(),streams=new Map();
 for(const p of packet.plans){req(exact(p,[...identity,'estimateSource','actualSource'])&&token(p.estimateSource)&&token(p.actualSource),'비교 계획 필드 오류');identityOK(p);
  const k=JSON.stringify([key(p,p.estimateSource,'estimate'),key(p,p.actualSource,'actual')]);req(!planKeys.has(k),'중복 비교 계획');planKeys.add(k);for(const [s,kind] of [[p.estimateSource,'estimate'],[p.actualSource,'actual']]){const id=key(p,s,kind);if(!streams.has(id))streams.set(id,[]);}
 }
 let excludedOutsidePlan=0;
 for(const r of packet.records){req(exact(r,[...identity,'sourceId','kind','revision','value','publishedAt','availableAt','firstAvailableVerified','evidenceRef'])&&token(r.sourceId)&&token(r.evidenceRef)&&['estimate','actual'].includes(r.kind)&&Number.isSafeInteger(r.revision)&&r.revision>=1&&r.revision<=1000&&typeof r.firstAvailableVerified==='boolean'&&explicitTime(r.publishedAt)&&explicitTime(r.availableAt)&&(r.value===null||Number.isFinite(r.value)&&Math.abs(r.value)<=1e9),'전망·실적 기록 필드 오류');
  identityOK(r);req(r.value===null||!['revenue','capex'].includes(r.metric)||r.value>=0,'매출·CAPEX 부호 오류');
  const pub=instant(r.publishedAt),av=instant(r.availableAt);
  req((pub===null||av===null||pub<=av)&&(!r.firstAvailableVerified||pub!==null&&av!==null)&&(r.kind!=='actual'||pub===null||pub>=instant(r.periodEnd+'T00:00:00Z')),'공개·가용시각 또는 실적 종료일 오류');
  const stream=streams.get(key(r,r.sourceId,r.kind));if(stream)stream.push(r);else excludedOutsidePlan++;
 }
 for(const stream of streams.values()){stream.sort((a,b)=>a.revision-b.revision);for(let i=1;i<stream.length;i++){const a=stream[i-1],b=stream[i];req(a.revision!==b.revision,'중복 기록 버전');if(a.publishedAt!==null&&b.publishedAt!==null)req(instant(a.publishedAt)<instant(b.publishedAt),'버전 공개시각 순서 오류');if(a.availableAt!==null&&b.availableAt!==null)req(instant(a.availableAt)<instant(b.availableAt),'버전 가용시각 순서 오류');}}
 const rows=packet.plans.map(p=>{
  const actualStream=streams.get(key(p,p.actualSource,'actual')),estimateStream=streams.get(key(p,p.estimateSource,'estimate')),a=sequence(actualStream,cutoff),firstActual=a.rows[0]??null,latestActual=a.rows.at(-1)??null;
  const before=firstActual?instant(firstActual.publishedAt):Infinity,est=sequence(estimateStream,cutoff,before),firstEstimate=est.rows[0]??null,lastEstimate=est.rows.at(-1)??null;
  const postReleaseExcluded=firstActual?estimateStream.filter(r=>instant(r.availableAt)!==null&&instant(r.availableAt)<=cutoff&&(instant(r.availableAt)>=before||instant(r.publishedAt)>=before)).length:0;
  return {...p,actualStatus:a.status,estimateStatus:est.status,firstActual:view(firstActual),latestActual:view(latestActual),firstEstimate:view(firstEstimate),lastEstimate:view(lastEstimate),estimateCutoff:firstActual?.publishedAt??null,postReleaseExcluded,
   firstError:delta(firstActual,firstEstimate),lastError:delta(firstActual,lastEstimate),revisedActualDelta:delta(latestActual,firstActual),revisedActualError:delta(latestActual,lastEstimate)};
 }).sort((a,b)=>b.periodEnd.localeCompare(a.periodEnd)||a.ticker.localeCompare(b.ticker)||a.metric.localeCompare(b.metric));
 return {classification:packet.classification,asOf:packet.asOf,rows,excludedOutsidePlan,sourceVerified:false,publicationVerified:false,modelEligible:false,causalAttribution:null};
}

// Compare genuine updates only. Both estimates are measured against the first
// published actual, so restatements cannot change the apparent benefit of revision.
export function earningsRevisionGroups(review){
 const groups=new Map();
 for(const r of review.rows){
  const {ticker,metric,definition,unit,estimateSource,actualSource}=r;
  const id=JSON.stringify([ticker,metric,definition,unit,estimateSource,actualSource]);
  if(!groups.has(id))groups.set(id,{ticker,metric,definition,unit,estimateSource,actualSource,
   pairs:[],unavailable:0,unchangedVersion:0});
  const g=groups.get(id);
  if(!Number.isFinite(r.firstError)||!Number.isFinite(r.lastError)){g.unavailable++;continue;}
  if(r.firstEstimate.revision===r.lastEstimate.revision){g.unchangedVersion++;continue;}
  const reduction=Math.abs(r.firstError)-Math.abs(r.lastError);
  g.pairs.push({periodEnd:r.periodEnd,firstError:r.firstError,lastError:r.lastError,reduction});
 }
 return [...groups.values()].map(g=>{
  const n=g.pairs.length;
  const mean=f=>n?g.pairs.reduce((s,x)=>s+f(x),0)/n:null;
  return {...g,firstMae:mean(r=>Math.abs(r.firstError)),lastMae:mean(r=>Math.abs(r.lastError)),
   bias:mean(r=>r.lastError),meanReduction:mean(r=>r.reduction),
   improved:g.pairs.filter(r=>r.reduction>0).length,worse:g.pairs.filter(r=>r.reduction<0).length,
   tied:g.pairs.filter(r=>r.reduction===0).length};
 });
}

// Freeze the pre-release estimate. Keep this sensitivity check out of the
// original estimate score and out of any accounting-quality classification.
export function actualRevisionEffects(review){
 const groups=new Map();
 for(const row of review.rows){
  const {ticker,metric,definition,unit,estimateSource,actualSource}=row;
  const id=JSON.stringify([ticker,metric,definition,unit,estimateSource,actualSource]);
  if(!groups.has(id))groups.set(id,{ticker,metric,definition,unit,estimateSource,actualSource,
   unavailable:0,unrevised:0,pairs:[]});
  const group=groups.get(id);
  if(!Number.isFinite(row.lastError)||!Number.isFinite(row.revisedActualError)){
   group.unavailable++;continue;
  }
  if(row.firstActual.revision===row.latestActual.revision){group.unrevised++;continue;}
  const before=row.lastError,after=row.revisedActualError;
  group.pairs.push({periodEnd:row.periodEnd,estimateVersion:row.lastEstimate.revision,
   actualVersion:row.latestActual.revision,before,after,shift:row.revisedActualDelta,
   absoluteChange:Math.abs(after)-Math.abs(before),changed:Math.sign(before)!==Math.sign(after)});
 }
 return [...groups.values()].map(g=>{
  const n=g.pairs.length;
  const mae=field=>n?g.pairs.reduce((sum,p)=>sum+Math.abs(p[field]),0)/n:null;
  return {...g,changed:g.pairs.filter(x=>x.changed).length,firstMae:mae('before'),latestMae:mae('after')};
 });
}
