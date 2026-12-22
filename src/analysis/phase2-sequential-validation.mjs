// Frozen-rule, chronological, non-overlapping observation-window validation; no fitting or operational alerts.
import {readEventRiskPacket} from './phase2-event-risk-study.mjs';
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {splitEventRows} from './phase2-event-discovery.mjs';
import {readHikePacket} from './phase2-rate-hike-study.mjs';
import {CORE_INDICATORS} from './phase2-core-indicators.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const VALIDATION_FORMAT='INVESTLAB_SEQUENTIAL_VALIDATION_LOCAL_V1';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&instant(s+'T00:00:00Z')!==null;
const ids=new Set(CORE_INDICATORS.map(x=>x.id));
const ms=86400000,cutoff=d=>Date.parse(d+'T00:00:00Z');
const ratio=(a,b)=>b?a/b:null;
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
function metrics(rows,key){
 const c={tp:0,fp:0,tn:0,fn:0};for(const r of rows)c[r.outcome?(r[key]?'tp':'fn'):(r[key]?'fp':'tn')]++;
 const leads=rows.filter(r=>r.outcome&&r[key]).map(r=>r.leadObservations);
 return {...c,n:rows.length,accuracy:ratio(c.tp+c.tn,rows.length),precision:ratio(c.tp,c.tp+c.fp),recall:ratio(c.tp,c.tp+c.fn),falseAlarmRate:ratio(c.fp,c.fp+c.tn),missRate:ratio(c.fn,c.fn+c.tp),meanLeadObservations:mean(leads),meanLeadCalendarDays:mean(rows.filter(r=>r.outcome&&r[key]).map(r=>r.leadCalendarDays)),meanReturnPct:mean(rows.filter(r=>r[key]).map(r=>r.returnPct)),meanDrawdownPct:mean(rows.filter(r=>r[key]).map(r=>r.maxDrawdownPct))};
}
// Conjunction can remove a baseline signal but cannot introduce one.
// Give every represented hike one vote, regardless of the number of windows.
function byHike(paired){
 const groups=new Map();
 for(const r of paired){
  if(!groups.has(r.hikeId))groups.set(r.hikeId,[]);
  groups.get(r.hikeId).push(r);
 }
 const events=[...groups].map(([id,rows])=>{
  const dropped=rows.filter(r=>r.baseline&&!r.combined);
  const missed=dropped.filter(r=>r.outcome),avoided=dropped.length-missed.length;
  return {id,n:rows.length,avoided,missed:missed.length,
   lostLead:mean(missed.map(r=>r.leadObservations)),
   delta:(avoided-missed.length)/rows.length,
   droppedReturn:mean(dropped.map(r=>r.returnPct)),droppedDrawdown:mean(dropped.map(r=>r.maxDrawdownPct))};
 });
 const sum=events.reduce((s,e)=>s+e.delta,0);
 const omitted=events.length>1?events.map(e=>(sum-e.delta)/(events.length-1)):[];
 return {events,delta:mean(events.map(e=>e.delta)),
  omissionRange:omitted.length?[Math.min(...omitted),Math.max(...omitted)]:null};
}
export function validateSequential(p,data,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&exact(p,['format','ticker','start','split','end','horizon','thresholdPct','outcome','baseline','additional','risk','hikes','hikeLookbackDays'])&&p.format===VALIDATION_FORMAT&&['NDX','SPX'].includes(p.ticker)&&[p.start,p.split,p.end].every(day)&&p.start>='2000-01-01'&&p.start<p.split&&p.split<p.end&&cutoff(p.end)+ms<=instant(asOf)&&[5,10,20,60].includes(p.horizon)&&Number.isFinite(p.thresholdPct)&&p.thresholdPct>0&&p.thresholdPct<=50&&['decline','rise'].includes(p.outcome),'순차 검증 조건 오류');
 const rules=[p.baseline,...(Array.isArray(p.additional)?p.additional:[])];req(Array.isArray(p.additional)&&p.additional.length>=1&&rules.length<=5&&rules.every(x=>exact(x,['indicatorId','direction'])&&ids.has(x.indicatorId)&&['increasing','decreasing','unchanged'].includes(x.direction))&&new Set(rules.map(x=>x.indicatorId)).size===rules.length,'기준 및 추가 지표 조건 오류');
 const risk=readEventRiskPacket(p.risk,{consent:true});
 req(rules.every(r=>risk.bindings.some(b=>b.seriesId===r.indicatorId&&Number.isInteger(b.maxAgeDays))),'지표별 출처/단위/유효기간 필수');
 const hikes=p.hikes===null?null:readHikePacket(p.hikes,{consent:true});req(hikes===null?p.hikeLookbackDays===null:Number.isInteger(p.hikeLookbackDays)&&p.hikeLookbackDays>=1&&p.hikeLookbackDays<=365,'인상 후 기간 오류');
 const s=data?.series?.[p.ticker];req(s?.status==='ok','동일 지수 자료 필요');
 const groups=Array.isArray(s.segments)?s.segments.flatMap(g=>splitEventRows(g)):splitEventRows(s.rows??[]);
 const seen=new Set();let last='';for(const g of groups)for(const r of g){req(!seen.has(r.date)&&r.date>last,'관측일 순서 또는 중복 오류');seen.add(r.date);last=r.date;}
 const rows=[];
 const exclusions={development:{pending:0,carryover:0},holdout:{pending:0,carryover:0}};
 for(const g of groups)for(const [part,from,to] of [['development',p.start,p.split],['holdout',p.split,new Date(cutoff(p.end)+ms).toISOString().slice(0,10)]]){
  const segment=g.filter(r=>r.date>=from&&r.date<to);
  for(let i=0;i<segment.length;i+=p.horizon+1){
   const a=segment[i],next=segment.slice(i+1,i+1+p.horizon),t=cutoff(a.date);
   const priorHike=hikes?.filter(h=>instant(h.publishedAt)<t&&t-instant(h.publishedAt)<=p.hikeLookbackDays*ms).at(-1);
   if(hikes&&!priorHike)continue;
   // Keep the fixed grid. Never fall back to an older hike while a newer one is pending.
   if(priorHike){
    if(part==='holdout'&&instant(priorHike.publishedAt)<cutoff(p.split)){exclusions[part].carryover++;continue;}
    if(a.date<priorHike.firstAffectedDate){exclusions[part].pending++;continue;}
   }
   const complete=next.length===p.horizon,returns=next.map(r=>100*(r.close/a.close-1));
   const first=returns.findIndex(v=>p.outcome==='decline'?v<=-p.thresholdPct+1e-9:v>=p.thresholdPct-1e-9);
   let peak=a.close,mdd=0;for(const v of next){peak=Math.max(peak,v.close);mdd=Math.min(mdd,100*(v.close/peak-1));}
   rows.push({part,date:a.date,endDate:next.at(-1)?.date??null,observed:next.length,hikeId:priorHike?.id??null,outcome:complete?first>=0:null,leadObservations:complete&&first>=0?first+1:null,leadCalendarDays:complete&&first>=0?(cutoff(next[first].date)-t)/ms:null,returnPct:complete?returns.at(-1):null,maxDrawdownPct:complete?mdd:null});
  }
 }
 req(rows.length<=1000,'최대 1000개 검증 구간: 기간/관측길이를 조정하세요.');
 // Batched checkpoints reuse the existing point-in-time vintage gate. No same-day data.
 for(let i=0;i<rows.length;i+=50){
  const batch=rows.slice(i,i+50); // groups are chronological, but partitions may interleave at gaps; sort explicitly.
  const ordered=[...batch].sort((a,b)=>a.date.localeCompare(b.date));
  const t=buildRiskTimeline(risk.records,{bindings:risk.bindings,checkpoints:ordered.map(r=>({label:r.date,asOf:new Date(cutoff(r.date)-1).toISOString()}))});
  for(const [j,r] of ordered.entries()){
   r.states=rules.map(rule=>{const x=t.snapshots[j].indicators.find(v=>v.id===rule.indicatorId);return x.status==='available-for-review'&&x.rawDirection!==null?x.rawDirection===rule.direction:null;});
   r.baseline=r.states[0];r.combined=r.states.includes(null)?null:r.states.every(Boolean);
  }
 }
 const partitions=['development','holdout'].map(part=>{
  const all=rows.filter(r=>r.part===part),paired=all.filter(r=>r.outcome!==null&&r.baseline!==null&&r.combined!==null),base=metrics(paired,'baseline'),combined=metrics(paired,'combined');
  return {part,byHike:hikes?byHike(paired):null,excludedHikes:exclusions[part],pairedHikeCount:hikes?new Set(paired.map(r=>r.hikeId)).size:null,total:all.length,incomplete:all.filter(r=>r.outcome===null).length,unknownSignal:all.filter(r=>r.outcome!==null&&(r.baseline===null||r.combined===null)).length,paired:paired.length,baseline:base,combined,deltaAccuracy:base.accuracy===null?null:combined.accuracy-base.accuracy,deltaFalseAlarmRate:base.falseAlarmRate===null?null:combined.falseAlarmRate-base.falseAlarmRate};
 });
 return {ticker:p.ticker,start:p.start,split:p.split,end:p.end,horizon:p.horizon,thresholdPct:p.thresholdPct,outcome:p.outcome,hikeRestricted:hikes!==null,rules,rows,partitions,sourceVerified:false,calendarVerified:false,independentSample:false,preRegisteredVerified:false,modelEligible:false,operationalAlert:false};
}
