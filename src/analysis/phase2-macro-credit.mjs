// Local macro comparison: descriptive candidate conditions, not a regime classifier.
import {readEventRiskPacket} from './phase2-event-risk-study.mjs';
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {selectObservationVintages} from './phase2-vintage-selection.mjs';
import {parseResearchInstant as instant,researchAvailability} from './phase2-common-contracts.mjs';
export const MACRO_FORMAT='INVESTLAB_MACRO_CREDIT_LOCAL_V1';
export const EXTRA_SERIES=Object.freeze(['index-close','inflation-yoy','cdx-ig']);
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const str=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=500;
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&instant(d+'T00:00:00Z')!==null;
const days=(a,b)=>(Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000;
const direction=v=>v===null?'unknown':v>1e-9?'up':v< -1e-9?'down':'flat';
const units={'index-close':'index-points','inflation-yoy':'percent','cdx-ig':'bp'};
const coreIds=['I06','I07','I08','I13','I16','I18','I20'];
const coreUnits={I06:'percent',I07:'percent',I08:'percent',I13:'percent',I16:'percent',I18:'percent',I20:'index-points'};
function extraSnapshot(p,asOf){
 const utc=new Date(instant(asOf)).toISOString().slice(0,10);
 return Object.fromEntries(EXTRA_SERIES.map(id=>{
  const b=p.bindings.find(x=>x.seriesId===id);if(!b)return [id,null];
  const rows=p.records.filter(x=>x.seriesId===id&&x.sourceId===b.sourceId&&x.firstAvailableVerified===true&&researchAvailability(x,asOf).eligible&&instant(x.publishedAt)!==null&&Date.parse(x.observationDate+'T00:00:00Z')<=instant(x.availableAt));
  const latestDate=rows.map(x=>x.observationDate).sort().at(-1);if(!latestDate||days(latestDate,utc)>b.maxAgeDays)return [id,null];
  const v=selectObservationVintages(rows,asOf).selected.find(x=>x.observationDate===latestDate);
  return [id,v?{...v,unit:b.unit}:null];
 }));
}
export function reviewMacroCredit(p,{consent=false,asOf}={}){
 const follow=Object.hasOwn(p??{},'followupAt');
 if(follow)req(instant(p.followupAt)!==null&&instant(p.to)<instant(p.followupAt)&&instant(p.followupAt)<=instant(asOf),'후속 기준시각 오류');
 req(consent===true&&instant(asOf)!==null&&exact(p,['format','ticker','from','to','risk','extras','thresholds',...(follow?['followupAt']:[])])&&p.format===MACRO_FORMAT&&['NDX','SPX'].includes(p.ticker)&&instant(p.from)!==null&&instant(p.to)!==null&&instant(p.from)<instant(p.to)&&instant(p.to)<=instant(asOf),'연구 형식·기준시각 오류');
 const risk=readEventRiskPacket(p.risk,{consent:true});
 req(risk.bindings.filter(b=>coreIds.includes(b.seriesId)).every(b=>b.unit===coreUnits[b.seriesId]&&Number.isInteger(b.maxAgeDays)),'핵심 금리/신용/경기 단위 및 유효기간 오류');
 const x=p.extras;req(exact(x,['bindings','records'])&&Array.isArray(x.bindings)&&x.bindings.length<=3&&new Set(x.bindings.map(b=>b.seriesId)).size===x.bindings.length&&x.bindings.every(b=>exact(b,['seriesId','sourceId','unit','maxAgeDays'])&&EXTRA_SERIES.includes(b.seriesId)&&str(b.sourceId)&&b.unit===units[b.seriesId]&&Number.isInteger(b.maxAgeDays)&&b.maxAgeDays>=0&&b.maxAgeDays<=1000),'보조지표 출처·단위 오류');
 req(Array.isArray(x.records)&&x.records.length<=12000&&x.records.every(v=>exact(v,['seriesId','sourceId','versionId','value','observationDate','publishedAt','availableAt','evidenceRef','firstAvailableVerified'])&&x.bindings.some(b=>b.seriesId===v.seriesId&&b.sourceId===v.sourceId)&&str(v.versionId)&&str(v.evidenceRef)&&date(v.observationDate)&&typeof v.firstAvailableVerified==='boolean'&&(v.value===null||Number.isFinite(v.value)&&(v.seriesId==='index-close'?v.value>0:v.seriesId==='cdx-ig'?v.value>=0:true))),'보조지표 관측 형식 오류');
 req(exact(p.thresholds,['spreadBp','indexBelow','cdxAboveBp'])&&Number.isFinite(p.thresholds.spreadBp)&&Number.isFinite(p.thresholds.indexBelow)&&p.thresholds.indexBelow>0&&Number.isFinite(p.thresholds.cdxAboveBp)&&p.thresholds.cdxAboveBp>=0,'복합 기준 오류');
 const snapshots=buildRiskTimeline(risk.records,{bindings:risk.bindings,checkpoints:[{label:'from',asOf:p.from},{label:'to',asOf:p.to}]}).snapshots.map((s,i)=>{
  const core=Object.fromEntries(coreIds.map(id=>{const v=s.indicators.find(z=>z.id===id);return [id,v.status==='available-for-review'&&v.latest?{...v.latest,unit:v.unit}:null];}));
  const extra=extraSnapshot(x,i?p.to:p.from);
  const a=core.I07,b=core.I08;
  return {core,extra,spreadBp:a&&b&&a.observationDate===b.observationDate?(b.value-a.value)*100:null,spreadDate:a&&b&&a.observationDate===b.observationDate?a.observationDate:null};
 });
 const [a,b]=snapshots;
 const changes=[...coreIds,...EXTRA_SERIES].map(id=>{
  const before=a.core[id]??a.extra[id]??null,after=b.core[id]??b.extra[id]??null;
  const basis=!before||!after?'missing':before.observationDate<after.observationDate?'new':
   before.observationDate>after.observationDate?'older':before.versionId===after.versionId?'reused':'revision';
  const delta=basis==='new'?after.value-before.value:null;
  return {id,before,after,basis,delta,direction:direction(delta)};
 });
 const get=id=>changes.find(x=>x.id===id).direction,dir=(id,d)=>get(id)==='unknown'?null:get(id)===d;
 const evaluate=s=>({
  spread:s.spreadBp===null?null:s.spreadBp<=p.thresholds.spreadBp+1e-9,
  index:s.extra['index-close']===null?null:s.extra['index-close'].value<p.thresholds.indexBelow,
  credit:s.extra['cdx-ig']===null?null:s.extra['cdx-ig'].value>p.thresholds.cdxAboveBp
 });
 const and=xs=>xs.includes(null)?null:xs.every(Boolean);
 const previous=evaluate(a),combined=evaluate(b);
 const previousAll=and(Object.values(previous)),all=and(Object.values(combined));
 const components={spread:['I07','I08'],index:['index-close'],credit:['cdx-ig']};
 const transitions=Object.entries(components).map(([key,ids])=>{
  const bases=ids.map(id=>changes.find(x=>x.id===id).basis);
  const basis=previous[key]===null||combined[key]===null?'missing':
   bases.find(x=>x==='older'||x==='revision')??bases[0];
  const state=basis!=='new'?basis:previous[key]===combined[key]?'unchanged':combined[key]?'entered':'exited';
  return {key,basis,state};
 });
 const transition=previousAll===null||all===null?'unknown':
  transitions.some(t=>['revision','older'].includes(t.basis))?'uncomparable':
  transitions.every(t=>t.basis==='reused')?'reused':
  all===previousAll?'unchanged':all?'entered':'exited';
 const sameDay=s=>s.spreadDate&&s.extra['index-close']&&s.extra['cdx-ig']?
  [s.extra['index-close'],s.extra['cdx-ig']].every(v=>v.observationDate===s.spreadDate):null;
 const alignment=snapshots.map(sameDay);
 const curve=a.spreadDate&&b.spreadDate&&a.spreadDate<b.spreadDate?
  describeCurveChange(a.core.I07.value,a.core.I08.value,b.core.I07.value,b.core.I08.value):null;
 const hypothesis=(id,conditions)=>({id,conditions,state:and(conditions.map(c=>c.match))});
 const condition=(id,d)=>({id,expected:d,match:dir(id,d)});
 const templates=[
 hypothesis('disinflation-candidate',[condition('I08','down'),condition('inflation-yoy','down'),condition('I13','down'),condition('I20','up'),condition('I18','down')]),
 hypothesis('recession-candidate',[condition('I08','down'),condition('I13','up'),condition('I20','down'),condition('I18','up')]),
 hypothesis('policy-cut-disinflation',[condition('I06','down'),condition('inflation-yoy','down'),condition('I13','down'),condition('I20','up'),condition('I18','down')]),
 hypothesis('policy-cut-stress',[condition('I06','down'),condition('I13','up'),condition('I20','down'),condition('I18','up')])
 ];
 const idx=changes.find(x=>x.id==='index-close');
 const landing=[
  hypothesis('soft',[condition('inflation-yoy','down'),condition('I13','down'),condition('I20','up'),condition('I18','down')]),
  hypothesis('hard',[condition('I13','up'),condition('I20','down'),condition('I18','up')])
 ];
 // Only a new session after the decision can supply an outcome.
 let followup=null;
 if(follow){
  const close=extraSnapshot(x,p.followupAt)['index-close'];
  const cutoffDay=new Date(instant(p.to)).toISOString().slice(0,10);
  const base=idx.after;
  const eligible=close&&base&&close.observationDate>cutoffDay&&base.observationDate===cutoffDay;
  const pct=eligible?100*(close.value/base.value-1):null;
  followup={at:p.followupAt,close,returnPct:Number.isFinite(pct)?pct:null};
 }
 const causes=['I08','I06'].map((id,i)=>{
  const [stable,stress]=templates.slice(i*2,i*2+2);
  const result=get(id)==='unknown'?'unknown':get(id)!=='down'?'noFall':
   stable.state?'soft':stress.state?'hard':[stable,stress].some(t=>t.state===null)?'unknown':'mixed';
  return {id,result};
 });
 return {landing,causes,followup,ticker:p.ticker,from:p.from,to:p.to,thresholds:{...p.thresholds},snapshots,changes,spreadChangeBp:a.spreadBp!==null&&b.spreadBp!==null&&a.spreadDate<b.spreadDate?b.spreadBp-a.spreadBp:null,previous,previousAll,combined,all,transitions,transition,alignment,curve,templates,indexReturnPct:idx.delta===null?null:100*idx.delta/idx.before.value,sourceVerified:false,causalityVerified:false,actualRegime:null,modelEligible:false,probability:null};
}

// Inputs are percent yields at two ordered, internally date-matched observations.
export function describeCurveChange(shortBefore,longBefore,shortAfter,longAfter){
 req([shortBefore,longBefore,shortAfter,longAfter].every(Number.isFinite),'금리 입력 확인');
 const shortBp=100*(shortAfter-shortBefore),longBp=100*(longAfter-longBefore);
 const spreadBp=longBp-shortBp;
 req([shortBp,longBp,spreadBp].every(Number.isFinite),'금리 변화 범위 초과');
 return {shortBp,longBp,spreadBp,shortDirection:direction(shortBp),longDirection:direction(longBp),
  spreadDirection:direction(spreadBp),shortContributionBp:-shortBp,longContributionBp:longBp};
}
