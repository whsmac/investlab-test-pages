import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const req=(ok,m)=>{if(!ok)throw Error(m);};
const exact=(r,keys)=>r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===keys.length&&keys.every(k=>Object.hasOwn(r,k));
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&parseResearchInstant(d+'T00:00:00Z')!==null;
const RESEARCH_START='2000-01-01';
const usable=i=>i?.status==='available-for-review';
const sig=r=>r?JSON.stringify([r.observationDate,r.versionId,r.value,parseResearchInstant(r.publishedAt),parseResearchInstant(r.availableAt),r.evidenceRef]):null;
function updateKind(i,previous,hasPrevious){
 if(!usable(i))return 'unavailable';
 if(!hasPrevious)return 'initial';
 if(!usable(previous))return 'resumed';
 if(i.latest.observationDate!==previous.latest.observationDate)return 'new-observation';
 if(sig(i.latest)!==sig(previous.latest))return 'latest-revised';
 if(sig(i.prior)!==sig(previous.prior)||i.previousChangePerCalendarDay!==previous.previousChangePerCalendarDay||i.accelerationPerCalendarDaySquared!==previous.accelerationPerCalendarDaySquared||i.streakStartDate!==previous.streakStartDate||i.streakObservations!==previous.streakObservations)return 'comparison-revised';
 return 'carried';
}
export const EVENT_RISK_OFFSETS=Object.freeze([90,60,30,14,7,1]);
export function eventRiskCheckpointScope(eventDate){
 req(day(eventDate)&&eventDate>=RESEARCH_START,'2000년 이후 사건일 필요');
 return EVENT_RISK_OFFSETS.map(n=>{const asOf=new Date(Date.parse(eventDate+'T00:00:00Z')-n*86400000+86399999).toISOString();return {label:'D-'+n,asOf,inScope:asOf.slice(0,10)>=RESEARCH_START};});
}
export function readEventRiskPacket(raw,{consent=false}={}){
 req(consent===true&&exact(raw,['format','bindings','records'])&&raw.format==='INVESTLAB_EVENT_RISK_LOCAL_V1','이용조건 및 자료 형식 확인');
 req(Array.isArray(raw.bindings)&&raw.bindings.length<=40&&raw.bindings.every(b=>exact(b,['seriesId','sourceId','unit','maxAgeDays'])),'출처 바인딩 오류');
 req(Array.isArray(raw.records)&&raw.records.length<=12000&&raw.records.every(r=>exact(r,['seriesId','sourceId','versionId','value','observationDate','publishedAt','availableAt','evidenceRef','firstAvailableVerified'])&&typeof r.firstAvailableVerified==='boolean'&&(r.value===null||Number.isFinite(r.value))),'관측 자료 형식 오류');
 return {bindings:raw.bindings.map(b=>({...b})),records:raw.records.map(r=>({...r}))};
}
export function eventRiskStudy(raw,{consent=false,eventDate,asOf}={}){
 req(day(eventDate)&&eventDate>RESEARCH_START&&parseResearchInstant(asOf)!==null&&Date.parse(eventDate+'T00:00:00Z')<=parseResearchInstant(asOf),'2000년 이후 사건 이전 연구범위 또는 조회시각 오류');
 const p=readEventRiskPacket(raw,{consent});
 const scope=eventRiskCheckpointScope(eventDate);
 const t=buildRiskTimeline(p.records,{includeHistory:true,bindings:p.bindings,checkpoints:scope.filter(c=>c.inScope).map(({label,asOf})=>({label,asOf}))});
 const firstChange=new Map();
 // Compare only adjacent eligible checkpoints; the first checkpoint is not a new release.
 for(const [index,s] of t.snapshots.entries()){
  const previous=t.snapshots[index-1],prior=new Map(previous?.indicators.map(i=>[i.id,i])??[]);
  const cohort=new Map();
  for(const i of s.indicators){
   i.checkpointUpdate=updateKind(i,prior.get(i.id),!!previous);
   // Compare what was visible at the adjacent checkpoint, not the
   // previous observation in today's vintage. Never bridge an unavailable cell.
   const old=prior.get(i.id);
   // Compare directions as seen at each cutoff. A carry is not a confirmation.
   const comparable=usable(old)&&usable(i)&&old.prior&&i.prior;
   i.directionPair=comparable?{
    from:old.rawDirection,to:i.rawDirection,
    state:i.checkpointUpdate==='carried'?'carried':
     [old.rawDirection,i.rawDirection].includes('unchanged')?'flat':
     old.rawDirection===i.rawDirection?'same':'opposite',
    basis:i.checkpointUpdate,
    availableAt:new Date(Math.max(parseResearchInstant(i.latest.availableAt),parseResearchInstant(i.prior.availableAt))).toISOString()
   }:null;
   const delta=usable(old)&&usable(i)?i.latest.value-old.latest.value:null;
   i.checkpointComparison={previousLabel:previous?.label??null,previousStatus:old?.status??null,
    previousValue:usable(old)?old.latest.value:null,currentValue:usable(i)?i.latest.value:null,
    delta:Number.isFinite(delta)?delta:null};
   // A revised prior observation can become available later than the latest one.
   // Freeze the first checkpoint where a non-flat change could be inspected.
   if(usable(i)&&i.prior&&Number.isFinite(i.change)&&i.change!==0&&!firstChange.has(i.id)){
    const at=Math.max(parseResearchInstant(i.latest.availableAt),parseResearchInstant(i.prior.availableAt));
    const cutoff=Date.parse(eventDate+'T00:00:00Z');
    firstChange.set(i.id,Object.freeze({label:s.label,observed:i.latest.observationDate,
     availableAt:new Date(at).toISOString(),leadHours:(cutoff-at)/3600000,direction:i.rawDirection}));
   }
   i.firstVisibleChange=firstChange.get(i.id)??null;
   if(i.checkpointUpdate==='new-observation'){
    const k=i.latest.observationDate;if(!cohort.has(k))cohort.set(k,[]);cohort.get(k).push(i.id);
   }
  }
  s.newObservationDateGroups=[...cohort].map(([observationDate,indicatorIds])=>({observationDate,indicatorIds})).sort((a,b)=>a.observationDate.localeCompare(b.observationDate));
  s.sameObservationDateGroups=s.newObservationDateGroups.filter(g=>g.indicatorIds.length>1).length;
  s.releaseSimultaneityVerified=false;s.riskCooccurrenceVerified=false;
 }
 const snapshotsByLabel=new Map(t.snapshots.map(s=>[s.label,s]));
 const domains=t.snapshots[0].domains.map(d=>({id:d.id,label:d.label,expected:d.expected,cells:scope.map(c=>{
  if(!c.inScope)return {scope:'outside-research-period',available:null,stale:null,unavailable:null,increasing:null,decreasing:null,unchanged:null,unknown:null,updates:null,riskScore:null};
  const s=snapshotsByLabel.get(c.label);
  const a=s.domains.find(x=>x.id===d.id),members=s.indicators.filter(i=>i.domainId===d.id&&i.status==='available-for-review');
  const updates=Object.fromEntries(['initial','resumed','new-observation','latest-revised','comparison-revised','carried'].map(k=>[k,members.filter(i=>i.checkpointUpdate===k).length]));
  return {scope:'in-scope',updates,available:a.availableForReview,stale:a.stale,unavailable:a.unavailable,increasing:members.filter(i=>i.rawDirection==='increasing').length,decreasing:members.filter(i=>i.rawDirection==='decreasing').length,unchanged:members.filter(i=>i.rawDirection==='unchanged').length,unknown:members.filter(i=>i.rawDirection===null).length,riskScore:null};
 })}));
 return {...t,eventDate,checkpointScope:scope,domains,independentlyVerified:false,actualRiskScore:null};
}

// Use only new observed dates among the displayed indicators. Equal timestamps
// describe user-supplied records and do not establish independent signals.
export function groupNewRiskObservations(members){
 const fresh=members.filter(i=>i.checkpointUpdate==='new-observation');
 function group(key){
  const buckets=new Map();
  for(const i of fresh){
   const k=key(i.latest);
   if(!buckets.has(k))buckets.set(k,[]);
   buckets.get(k).push(i.id);
  }
  return [...buckets].filter(([,ids])=>ids.length>1).map(([at,ids])=>({at,ids:ids.sort()})).sort((a,b)=>a.at.localeCompare(b.at));
 }
 const utc=s=>new Date(parseResearchInstant(s)).toISOString();
 return {count:fresh.length,observed:group(x=>x.observationDate),published:group(x=>utc(x.publishedAt)),available:group(x=>utc(x.availableAt))};
}

// Input is the single continuous price segment containing the selected event.
// Resolve the last observed close by the selected UTC day, never a later session.
export function eventMarketAt(segment,through,volumeAt=()=>null){
 const eligible=segment.filter(x=>x.date>=RESEARCH_START&&x.date<=through);
 const current=eligible.at(-1);
 if(!current||!Number.isFinite(current.close)||current.close<=0)return null;
 const gap=base=>{
  const change=100*(current.close/base-1);
  return Number.isFinite(base)&&base>0&&Number.isFinite(change)?change:null;
 };
 const returns=[1,5,20].map(n=>({n,pct:gap(eligible.at(-1-n)?.close)}));
 const averages=[5,20,60,200].map(n=>{
  const mean=eligible.length>=n?eligible.slice(-n).reduce((sum,r)=>sum+r.close/n,0):null;
  return {n,pct:gap(mean)};
 });
 const v=volumeAt(current.date);
 return {date:current.date,returns,averages,volumePct:v?.date===current.date&&v.status==='available'&&Number.isFinite(v.changePct)?v.changePct:null};
}
