// Local annual/quarterly outlooks before an outcome is available.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const OUTLOOK_FORMAT='INVESTLAB_OUTLOOK_COMPARISON_LOCAL_V1';
export const measures=Object.freeze({
 NDX:'나스닥100 목표지수',SPX:'S&P500 목표지수',NDX_RETURN:'나스닥100 수익률',SPX_RETURN:'S&P500 수익률',
 GDP:'GDP',POLICY:'기준금리',TREASURY:'장기국채',CPI:'소비자물가',PCE:'개인소비지출 물가',
 FX:'환율',EPS:'주당순이익',AI_CAPEX:'AI 설비투자',AI_PROFIT:'AI 수익성',COMMODITY:'원자재',ALLOCATION:'자산배분',
 LIQUIDITY:'유동성',EMPLOYMENT:'고용'
});
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const text=(v,max=150)=>typeof v==='string'&&v.length>0&&v.length<=max&&v.trim()===v&&!/[\x00-\x1f]/.test(v);
const exact=(x,fields)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
const validUrl=s=>{try{const u=new URL(s);return text(s,2048)&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash;}catch{return false;}};
const day=t=>new Date(t).toISOString().slice(0,10);
const signature=a=>JSON.stringify(a);
function validate(r){
 check(exact(r,['id','group','institution','report','version','url','publishedAt','availableAt','metric','period','scenario','basis','unit','baseDate','baseValue','value','assumption','reason','allocation','risks']),
  '전망 필드 확인');
 check(['id','group','institution','report','version','scenario','basis','unit'].every(k=>text(r[k]))&&validUrl(r.url),'기관·보고서·출처 확인');
 const pub=instant(r.publishedAt),av=instant(r.availableAt);
 check(pub!==null&&day(pub)>='2000-01-01'&&av!==null&&av>=pub,'발표·가용 시각 확인');
 check(typeof r.metric==='string'&&Object.hasOwn(measures,r.metric)&&typeof r.period==='string'&&/^[2-9]\d{3}(-Q[1-4])?$/.test(r.period),'지표와 연도 또는 분기 확인');
 const year=Number(r.period.slice(0,4)),month=r.period.length===4?12:3*Number(r.period.at(-1));
 check(pub<Date.UTC(year,month,1),'전망 대상 기간 종료 후 발표');
 check(r.value===null||Number.isFinite(r.value)&&Math.abs(r.value)<=1e15,'수치 범위 확인');
 const relative=r.metric.endsWith('_RETURN');
 if(relative)check(r.unit==='%'&&(r.value===null||r.value>=-100),'지수 수익률은 %로 입력');
 if(['NDX','SPX'].includes(r.metric))check(r.unit==='points'&&(r.value===null||r.value>0),'지수 포인트 확인');
 const noBase=r.baseDate===null&&r.baseValue===null;
 check(noBase||typeof r.baseDate==='string'&&instant(r.baseDate+'T00:00:00Z')!==null&&r.baseDate>='2000-01-01'&&r.baseDate<day(pub)&&Number.isFinite(r.baseValue)&&r.baseValue>0,'발표 전 기준일과 기준가격 확인');
 check(['assumption','reason','allocation'].every(k=>r[k]===null||text(r[k],600))&&Array.isArray(r.risks)&&r.risks.length<=16&&r.risks.every(k=>text(k,100))&&new Set(r.risks).size===r.risks.length,'전제·사유·위험 항목 확인');
 return {...r,pub,av,releaseDay:day(pub),missingBase:noBase&&relative};
}
export function compareOutlooks(raw,{consent=false,asOf}={}){
 const cutoff=instant(asOf);
 check(consent===true&&cutoff!==null&&exact(raw,['format','classification','records'])&&raw.format===OUTLOOK_FORMAT&&
  ['synthetic','user-supplied-unverified'].includes(raw.classification)&&Array.isArray(raw.records)&&raw.records.length<=1000,'전망 파일과 이용조건 확인');
 const buckets=new Map(),ids=new Set();
 for(const item of raw.records){
  const r=validate(item);
  if(r.av>cutoff)continue;
  check(!ids.has(r.id),'중복 발표 ID');ids.add(r.id);
  const scope=[r.metric,r.period,r.scenario,r.basis,r.unit,r.baseDate,r.baseValue];
  const k=signature([...scope,r.releaseDay]);
  if(!buckets.has(k))buckets.set(k,[]);
  buckets.get(k).push(r);
 }
 const groups=[];
 for(const rows of buckets.values()){
  const {metric,period,scenario,basis,unit,baseDate,baseValue,releaseDay}=rows[0];
  const counts=new Map(),docs=new Map();
  for(const r of rows){
   counts.set(r.group,(counts.get(r.group)??0)+1);
   const doc=signature([new URL(r.url).href,r.version]);
   docs.set(doc,(docs.get(doc)??0)+1);
  }
  const items=rows.map(r=>{
   const excluded=counts.get(r.group)>1?'그룹 내 복수 발표':docs.get(signature([new URL(r.url).href,r.version]))>1?'동일 원문·판본 중복':
    r.missingBase?'기준가격 미확인':r.value===null?'수치 미제공':null;
   return {...r,excluded};
  });
  const values=items.filter(r=>!r.excluded).map(r=>r.value).sort((a,b)=>a-b);
  const risks=new Map();
  for(const r of items)if(counts.get(r.group)===1&&docs.get(signature([new URL(r.url).href,r.version]))===1)
   for(const name of r.risks)risks.set(name,(risks.get(name)??0)+1);
  const n=values.length;
  groups.push({metric,period,scenario,basis,unit,baseDate,baseValue,releaseDay,items,n,
   common:[...risks].filter(([,count])=>count>=2),range:n<2?null:[values[0],values[n-1]],
   median:n<2?null:(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2});
 }
 linkRevisions(groups);
 groups.sort((a,b)=>b.releaseDay.localeCompare(a.releaseDay)||a.metric.localeCompare(b.metric)||a.period.localeCompare(b.period));
 return {classification:raw.classification,groups,visible:ids.size,sourceVerified:false,modelEligible:false};
}

// Preserve publication order and compare adjacent editions only. A missing
// number, conflict or republication cannot be skipped to get a movement.
function linkRevisions(groups){
 const chains=new Map();
 for(const g of groups)for(const r of g.items){
  const k=signature([r.group,r.institution,r.metric,r.period,r.scenario,r.basis,r.unit,r.baseDate,r.baseValue]);
  if(!chains.has(k))chains.set(k,[]);
  chains.get(k).push(r);
 }
 for(const chain of chains.values()){
  chain.sort((x,y)=>x.pub-y.pub||x.id.localeCompare(y.id));
  const editions=new Set();
  for(const [i,r] of chain.entries()){
   const doc=signature([new URL(r.url).href,r.version]);
   r.repeated=editions.has(doc);editions.add(doc);
   const prev=chain[i-1];
   if(!prev)continue;
   if(prev.pub===r.pub||chain[i+1]?.pub===r.pub||chain[i-2]?.pub===prev.pub){
    r.revision={blocked:'동시 발표 순서 미확인'};continue;
   }
   if(prev.av>r.pub||prev.av>r.av){
    r.revision={blocked:'직전 자료가 수정 발표 당시 미확보'};continue;
   }
   const elapsed=(r.pub-prev.pub)/86400000;
   const blocked=r.repeated||prev.repeated?'동일 원문 판본 재사용':r.excluded||prev.excluded;
   const delta=blocked?null:r.value-prev.value;
   const added=r.risks.filter(k=>!prev.risks.includes(k));
   const removed=prev.risks.filter(k=>!r.risks.includes(k));
   r.revision={previous:prev.id,previousAt:prev.publishedAt,previousValue:prev.value,elapsed,blocked,
    delta,perDay:delta===null?null:delta/elapsed,priorReason:prev.reason,priorAssumption:prev.assumption,
    added,removed,priorAllocation:prev.allocation};
  }
 }
 for(const g of groups){
  const times=new Map();
  for(const r of g.items){
   if(!r.revision?.delta)continue;
   if(!times.has(r.pub))times.set(r.pub,[]);
   times.get(r.pub).push(r);
  }
  g.simultaneous=[...times].filter(([,items])=>items.length>=2).map(([t,items])=>({
   at:new Date(t).toISOString(),up:items.filter(r=>r.revision.delta>0).map(r=>r.group),
   down:items.filter(r=>r.revision.delta<0).map(r=>r.group)
  }));
 }
}
