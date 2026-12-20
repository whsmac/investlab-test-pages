// 23-232: offline descriptive comparison only. Not a model, alert or trade signal.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
import {discoverPeakRebound} from './phase2-peak-rebound.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const str=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=300;
const pct=(a,b)=>100*(a/b-1);
const direction=x=>Math.abs(x)<1e-10?'flat':x>0?'up':'down';
export function readLocalLeverage(raw,{consent=false}={}){
 req(consent===true&&exact(raw,['format','ndxSource','tqqqSource','records'])&&raw.format==='INVESTLAB_NDX_TQQQ_LOCAL_V1'&&str(raw.ndxSource)&&str(raw.tqqqSource)&&Array.isArray(raw.records)&&raw.records.length<=6000,'이용조건·형식 오류');
 let previous='';
 return raw.records.map(r=>{
  req(exact(r,['date','ndx','tqqq'])&&date(r.date)&&r.date>='2010-02-09'&&r.date>previous,'날짜 중복·순서·상장일 오류');previous=r.date;
  const leg=(x,basis)=>{
   if(x===null)return null;
   req(exact(x,['close','basis','publishedAt','availableAt','firstAvailableVerified','evidenceRef'])&&Number.isFinite(x.close)&&x.close>=0.000001&&x.close<=1e12&&x.basis===basis&&typeof x.firstAvailableVerified==='boolean'&&str(x.evidenceRef),'가격·정의·최초 가용성 오류');
   const p=parseResearchInstant(x.publishedAt),a=parseResearchInstant(x.availableAt);
   req(p!==null&&a!==null&&p>=Date.parse(r.date+'T00:00:00Z')&&a>=p,'공표·가용 시간 오류');return {...x};
  };
  return {date:r.date,ndx:leg(r.ndx,'index-close'),tqqq:leg(r.tqqq,'adjusted-close')};
 });
}
export function reviewLocalLeverage(raw,event,{consent=false,settings={}}={}){
 req(event?.ticker==='NDX'&&date(event.date),'NDX 사건일 필요');
 const cutoff=Date.parse(event.date+'T00:00:00Z'),rows=readLocalLeverage(raw,{consent}).filter(r=>r.date<event.date);
 const usable=x=>x&&x.firstAvailableVerified&&parseResearchInstant(x.availableAt)<cutoff;
 const valid=rows.map(r=>({date:r.date,ndx:usable(r.ndx)?r.ndx.close:null,tqqq:usable(r.tqqq)?r.tqqq.close:null}));
 // A known unmatched/late row interrupts the pair. Do not forward-fill. Unknown trading dates remain unverified.
 let start=valid.length;
 while(start>0&&valid[start-1].ndx!==null&&valid[start-1].tqqq!==null)start--;
 const joined=valid.slice(start);
 const windows=[1,5,10,20].map(n=>{
  const w=joined.slice(-n-1);if(w.length!==n+1)return {observations:n,status:'insufficient'};
  const ndxPct=pct(w.at(-1).ndx,w[0].ndx),tqqqPct=pct(w.at(-1).tqqq,w[0].tqqq);
  let theoretical=1,possible=true;
  for(let i=1;i<w.length;i++){const factor=1+3*(w[i].ndx/w[i-1].ndx-1);if(!Number.isFinite(factor)||factor<=0){possible=false;break;}theoretical*=factor;if(!Number.isFinite(theoretical)){possible=false;break;}}
  const dailyResetPct=possible?100*(theoretical-1):null,naiveTriplePct=3*ndxPct;
  return {observations:n,status:'observed',from:w[0].date,to:w.at(-1).date,ndxPct,tqqqPct,flow:direction(ndxPct)===direction(tqqqPct)?'same':'different',dailyResetPct,naiveTriplePct,compoundingDifferencePctPoints:dailyResetPct===null?null:dailyResetPct-naiveTriplePct,unattributedDifferencePctPoints:dailyResetPct===null?null:tqqqPct-dailyResetPct};
 });
 const candidates=[];
 if(joined.length){
  const from=joined[0].date,to=joined.at(-1).date;
  const by=(ticker,key)=>discoverPeakRebound(joined.map(r=>({date:r.date,close:r[key]})),{ticker,from,to,adjusted:ticker==='TQQQ',settings}).events;
  const n=by('NDX','ndx'),t=by('TQQQ','tqqq');
  const keys=new Map();for(const [side,events] of [['ndx',n],['tqqq',t]])for(const e of events){const k=e.date+'|'+e.kind;const v=keys.get(k)??{date:e.date,kind:e.kind,ndx:null,tqqq:null};v[side]=e.id;keys.set(k,v);}
  candidates.push(...[...keys.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.kind.localeCompare(b.kind)).map(v=>({...v,match:v.ndx&&v.tqqq?'same':'different'})));
 }
 return {cutoff:event.date+'T00:00:00Z',ndxSource:raw.ndxSource,tqqqSource:raw.tqqqSource,observedRows:rows.length,excludedRows:valid.filter(r=>r.ndx===null||r.tqqq===null).length,pairedSuffix:joined.length,through:joined.at(-1)?.date??null,windows,candidates,calendarVerified:false,sourceVerified:false,modelEligible:false,operationalAlert:false};
}
