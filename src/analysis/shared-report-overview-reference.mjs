// D9-B: minimal synthetic 08 path reference. Existing path calculator is the only graph data engine.
// Historical scenario median is not an issued forecast. No account, raw case files, storage or model input.
import {buildOverviewPath,OVERVIEW_PERIODS} from './overview-continuous-path.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {kstAlertDay} from './phase2-alert-policy.mjs';
export const REPORT_OVERVIEW_FORMAT='INVESTLAB_REPORT_OVERVIEW_LOCAL_V1';
export const MAX_REPORT_OVERVIEW_BYTES=250000;
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&instant(v+'T00:00:00Z')!==null;
const periodIds=Object.keys(OVERVIEW_PERIODS);
const snapshotKeys=['ticker','asOf','close','recent','periods'];
const periodKeys=['id','window','horizon','thresholdPct','status','models'];
const modelKeys=['id','count','medianPath','terminal','frequency'];
export function validateReportOverviewSnapshot(s,{allowMissingCount=false}={}){
 req(exact(s,snapshotKeys)&&Array.isArray(s.recent)&&s.recent.every(r=>exact(r,['date','close']))&&Array.isArray(s.periods)&&s.periods.length===periodIds.length&&new Set(s.periods.map(p=>p.id)).size===periodIds.length,'전망 경로 규격 오류');
 for(const p of s.periods){
  req(exact(p,periodKeys)&&periodIds.includes(p.id)&&['RESEARCH_ONLY','UNPAIRED_INSUFFICIENT_MATCHES'].includes(p.status)&&Array.isArray(p.models)&&p.models.length<=6,'전망 기간 규격 오류');
  for(const m of p.models){
   req(exact(m,modelKeys)&&['A','B','C','D','E','F'].includes(m.id)&&((Number.isInteger(m.count)&&m.count>=0&&m.count<=100)||(allowMissingCount&&m.count===null&&m.terminal===null&&m.frequency===null&&m.medianPath===null))&&(m.terminal===null||Number.isFinite(m.terminal))&&(m.frequency===null||Number.isFinite(m.frequency)&&m.frequency>=0&&m.frequency<=1)&&(m.medianPath===null||Array.isArray(m.medianPath)&&m.medianPath.length===p.horizon&&m.medianPath.every(v=>Number.isFinite(v)&&v>-100)),'전망 모델 경로 오류');
  }
 }
 const paths=periodIds.map(period=>buildOverviewPath(s,{period}));
 return paths;
}
export function readReportOverviewReference(packet,{asOf,end,consent=false}={}){
 req(consent===true&&exact(packet,['format','sample','recordedAt','snapshot'])&&packet.format===REPORT_OVERVIEW_FORMAT&&packet.sample===true&&instant(asOf)!==null&&instant(packet.recordedAt)!==null&&instant(packet.recordedAt)<=instant(asOf)&&day(end)&&kstAlertDay(packet.recordedAt)<=end&&end<=kstAlertDay(asOf),'합성 전망 참조 및 기록 시점 오류');
 req(new TextEncoder().encode(JSON.stringify(packet)).length<=MAX_REPORT_OVERVIEW_BYTES,'전망 참조 용량 초과');
 const paths=validateReportOverviewSnapshot(packet.snapshot);
 req(packet.snapshot.asOf<=end&&packet.snapshot.asOf<=new Date(instant(packet.recordedAt)).toISOString().slice(0,10),'전망 기준일 오류');
 return {packet:structuredClone(packet),paths,sourceModule:'08',sourceVerified:false,actualForecastCount:0,modelEligible:false};
}
export function compactReportOverviewSnapshot(snapshot){
 return {ticker:snapshot.ticker,asOf:snapshot.asOf,close:snapshot.close,recent:snapshot.recent.map(r=>({date:r.date,close:r.close})),periods:snapshot.periods.map(p=>({id:p.id,window:p.window,horizon:p.horizon,thresholdPct:p.thresholdPct,status:p.status,models:p.models.map(m=>({id:m.id,count:m.count,medianPath:m.medianPath??null,terminal:m.terminal??null,frequency:m.frequency??null}))}))};
}
export function makeReportOverviewReference(snapshot,{sample=false,recordedAt,consent=false}={}){
 req(sample===true&&consent===true&&instant(recordedAt)!==null,'합성 전망만 전달 가능');
 const s=compactReportOverviewSnapshot(snapshot);
 return readReportOverviewReference({format:REPORT_OVERVIEW_FORMAT,sample:true,recordedAt,snapshot:s},{asOf:recordedAt,end:kstAlertDay(recordedAt),consent:true}).packet;
}
