import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const req=(ok,m)=>{if(!ok)throw Error(m);};
const exact=(r,keys)=>r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===keys.length&&keys.every(k=>Object.hasOwn(r,k));
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&parseResearchInstant(d+'T00:00:00Z')!==null;
export const EVENT_RISK_OFFSETS=Object.freeze([90,60,30,14,7,1]);
export function readEventRiskPacket(raw,{consent=false}={}){
 req(consent===true&&exact(raw,['format','bindings','records'])&&raw.format==='INVESTLAB_EVENT_RISK_LOCAL_V1','이용조건 및 자료 형식 확인');
 req(Array.isArray(raw.bindings)&&raw.bindings.length<=40&&raw.bindings.every(b=>exact(b,['seriesId','sourceId','unit','maxAgeDays'])),'출처 바인딩 오류');
 req(Array.isArray(raw.records)&&raw.records.length<=12000&&raw.records.every(r=>exact(r,['seriesId','sourceId','versionId','value','observationDate','publishedAt','availableAt','evidenceRef','firstAvailableVerified'])&&typeof r.firstAvailableVerified==='boolean'&&(r.value===null||Number.isFinite(r.value))),'관측 자료 형식 오류');
 return {bindings:raw.bindings.map(b=>({...b})),records:raw.records.map(r=>({...r}))};
}
export function eventRiskStudy(raw,{consent=false,eventDate,asOf}={}){
 req(day(eventDate)&&parseResearchInstant(asOf)!==null&&Date.parse(eventDate+'T00:00:00Z')<=parseResearchInstant(asOf),'사건일 또는 조회시각 오류');
 const p=readEventRiskPacket(raw,{consent});
 const checkpoints=EVENT_RISK_OFFSETS.map(n=>({label:'D-'+n,asOf:new Date(Date.parse(eventDate+'T00:00:00Z')-n*86400000+86399999).toISOString()}));
 const t=buildRiskTimeline(p.records,{bindings:p.bindings,checkpoints});
 const domains=t.snapshots[0].domains.map(d=>({id:d.id,label:d.label,expected:d.expected,cells:t.snapshots.map(s=>{
  const a=s.domains.find(x=>x.id===d.id),members=s.indicators.filter(i=>i.domainId===d.id&&i.status==='available-for-review');
  return {available:a.availableForReview,stale:a.stale,unavailable:a.unavailable,increasing:members.filter(i=>i.rawDirection==='increasing').length,decreasing:members.filter(i=>i.rawDirection==='decreasing').length,unchanged:members.filter(i=>i.rawDirection==='unchanged').length,unknown:members.filter(i=>i.rawDirection===null).length,riskScore:null};
 })}));
 return {...t,eventDate,domains,independentlyVerified:false,actualRiskScore:null};
}
