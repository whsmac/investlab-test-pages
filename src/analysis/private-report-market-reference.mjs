// Personal report only. Preserve the existing producer's values; do not issue a
// forecast, infer missing models, transfer portfolios or accept shared demo files.
import {compactReportOverviewSnapshot,validateReportOverviewSnapshot} from './shared-report-overview-reference.mjs';
import {buildLongScenario,SCENARIOS} from './phase2-long-scenarios.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {kstAlertDay} from './phase2-alert-policy.mjs';
export const PRIVATE_MARKET_REF_FORMAT='INVESTLAB_PRIVATE_MARKET_REFERENCE_V1';
export const MAX_PRIVATE_MARKET_REF_BYTES=250000;
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&instant(d+'T00:00:00Z')!==null;
const utc=t=>new Date(instant(t)).toISOString().slice(0,10);
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
const base=(module,recordedAt,snapshot)=>({format:PRIVATE_MARKET_REF_FORMAT,module,recordedAt,snapshot});
export function readPrivateMarketReference(packet,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&exact(packet,['format','module','recordedAt','snapshot'])&&packet.format===PRIVATE_MARKET_REF_FORMAT&&['08','10'].includes(packet.module)&&instant(packet.recordedAt)!==null&&instant(packet.recordedAt)<=instant(asOf),'개인 전망 참조 규격·시각·동의 오류');
 req(new TextEncoder().encode(JSON.stringify(packet)).length<=MAX_PRIVATE_MARKET_REF_BYTES,'개인 전망 참조 용량 초과');
 const s=packet.snapshot;
 let paths=null,long=null,baseDate;
 if(packet.module==='08'){
  paths=validateReportOverviewSnapshot(s,{allowMissingCount:true});baseDate=s.asOf;
 }else{
  req(exact(s,['ticker','baseDate','months','targetDate','indexLevel','rows'])&&Array.isArray(s.rows)&&s.rows.length===3&&s.rows.every((r,i)=>exact(r,['scenario','indexReturnPct','indexEndpoint'])&&r.scenario===SCENARIOS[i]),'10번 지수 가정 규격 오류');
  long=buildLongScenario({ticker:s.ticker,baseDate:s.baseDate,months:s.months,indexLevel:s.indexLevel,assumptions:s.rows.map(r=>({scenario:r.scenario,indexReturnPct:r.indexReturnPct,assetReturnPct:null})),portfolio:null});
  req(s.rows.some(r=>r.indexReturnPct!==null)&&s.targetDate===long.targetDate&&long.rows.every((r,i)=>r.indexEndpoint===s.rows[i].indexEndpoint),'10번 기준지수·가정·목표값 불일치');baseDate=s.baseDate;
 }
 req(day(baseDate)&&baseDate<=utc(packet.recordedAt),'기록 시각 이후의 기준일');
 return {packet:structuredClone(packet),module:packet.module,ticker:s.ticker,baseDate,recordedAt:packet.recordedAt,paths,long,sourceVerified:false,firstAvailableVerified:false,actualForecastCount:0,modelEligible:false};
}
export function makePrivateOverviewReference(snapshot,{sample=true,recordedAt,consent=false}={}){
 req(sample===false&&consent===true,'개인 로컬 연구 이용권 확인 필요 · 합성 예제는 별도');
 return readPrivateMarketReference(base('08',recordedAt,compactReportOverviewSnapshot(snapshot)),{consent:true,asOf:recordedAt}).packet;
}
export function makePrivateLongReference(result,{recordedAt,consent=false}={}){
 req(result?.basis==='user-assumption'&&consent===true,'10번 사용자 지수 가정 및 이용 확인 필요');
 const s={ticker:result.ticker,baseDate:result.baseDate,months:result.months,targetDate:result.targetDate,indexLevel:result.indexLevel,rows:result.rows.map(r=>({scenario:r.scenario,indexReturnPct:r.indexReturnPct,indexEndpoint:r.indexEndpoint}))};
 req(s.rows.some(r=>r.indexReturnPct!==null),'저장할 지수 등락 가정 없음');
 return readPrivateMarketReference(base('10',recordedAt,s),{consent:true,asOf:recordedAt}).packet;
}
// Explicit input set; no claim of current/latest outside these supplied files.
// Distinct periods of module 10 stay separate. Conflicting same latest identity
// is blocked; do not fall back to an older apparently consistent snapshot.
export function selectPrivateMarketReferences(packets,{consent=false,asOf,end,start,ticker=''}={}){
 req(consent===true&&instant(asOf)!==null&&day(start)&&day(end)&&start<=end&&Array.isArray(packets)&&packets.length<=24,'개인 전망 참조 선택 조건 오류');
 const candidates=packets.map(p=>readPrivateMarketReference(p,{consent:true,asOf})),groups=new Map(),excluded=[];
 for(const v of candidates){
  if(v.baseDate>end||kstAlertDay(v.recordedAt)>end||(ticker&&v.ticker!==ticker)){excluded.push({module:v.module,ticker:v.ticker,baseDate:v.baseDate,recordedAt:v.recordedAt,reason:'보고서 날짜 또는 지수 조건 밖'});continue;}
  const key=[v.module,v.ticker,v.module==='10'?v.packet.snapshot.months:'all'].join('|'),g=groups.get(key)??[];g.push(v);groups.set(key,g);
 }
 const selected=[],conflicts=[];
 for(const [key,g] of groups){
  g.sort((a,b)=>b.baseDate.localeCompare(a.baseDate)||instant(b.recordedAt)-instant(a.recordedAt));
  const head=g[0],top=g.filter(x=>x.baseDate===head.baseDate&&instant(x.recordedAt)===instant(head.recordedAt));
  if(new Set(top.map(x=>canonical(x.packet.snapshot))).size!==1){conflicts.push({key,baseDate:head.baseDate,recordedAt:head.recordedAt});continue;}
  selected.push({...head,beforePeriod:head.baseDate<start});
 }
 return {selected:selected.sort((a,b)=>a.module.localeCompare(b.module)||a.ticker.localeCompare(b.ticker)||(a.packet.snapshot.months??0)-(b.packet.snapshot.months??0)),excluded,conflicts,sourceVerified:false,actualForecastCount:0,modelEligible:false};
}
