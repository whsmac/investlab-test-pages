// Only verified B165/B178/B184 owner readers. Match the publication week,
// never a presumed trade date. Keep horizon and shock conditions separate.
import {CTA_PRIOR_SOURCES,CTA_PRIOR_RECEIPT} from '../market/phase15-cta-prior-editions-local-report.mjs';
import {CTA_MONTHLY_PRIOR_SOURCES,CTA_MONTHLY_PRIOR_RECEIPT,ctaConditionLabel} from '../market/phase15-cta-monthly-local-report.mjs';
import {CTA_ADDITIONAL_SOURCES,CTA_ADDITIONAL_RECEIPT} from '../market/phase15-cta-additional-local-report.mjs';
import {CTA_PUBLIC_REFERENCE} from '../market/phase15-use-followup.mjs';
import {weeklyMeans} from './weekly-bridge.mjs';

const scenarios=['flat','up','down'];
// Use only to check the existing owner edition. A flat-only report cannot
// create new scenarios or substitute for an unverified private source.
function matchesFlatReport({date,url,horizon,values}){
 const {points,separate}=CTA_PUBLIC_REFERENCE;
 const row=points.find(p=>p.date===date&&p.url===url);
 const expected=row?(horizon==='1w'?row.weekly:row.monthly):
  horizon==='1w'&&date===separate.published&&url===separate.url?separate.value:null;
 return Number.isFinite(expected)&&values[0]?.scenario==='flat'&&values[0].valueUsdBillion===expected;
}
export function ctaEditions(reports,now){
 const editions=[];
 for(const [view,receipt,sources,horizon] of [
  [reports?.weekly,CTA_PRIOR_RECEIPT,CTA_PRIOR_SOURCES,'1w'],
  [reports?.monthly,CTA_MONTHLY_PRIOR_RECEIPT,CTA_MONTHLY_PRIOR_SOURCES,'1m']
 ]){
  if(view?.status!=='ready'||!(Date.parse(receipt.recordedAt)<=+now)||view.rows?.length!==sources.length)continue;
  for(const [i,row] of view.rows.entries()){
   const s=sources[i];
   if(row.url!==s.url||row.publishedOn!==s.publishedOn||row.scenarios?.length!==3)continue;
   editions.push({horizon,date:s.publishedOn,url:s.url,source:'Tickmill',condition:ctaConditionLabel(s,horizon),values:row.scenarios});
  }
 }
 const extra=reports?.additional;
 if(extra?.status==='ready'&&extra.rows?.length===7&&Date.parse(CTA_ADDITIONAL_RECEIPT.recordedAt)<=+now){
  for(const s of CTA_ADDITIONAL_SOURCES)for(const horizon of ['1w','1m']){
   const values=extra.rows.filter(r=>r.sourceId===s.id&&r.horizon===horizon);
   if(values.length)editions.push({horizon,date:s.publishedOn,url:s.url,source:s.publisher,
    condition:values.length===1?'횡보만 보도':'상승·하락 폭 미기재',values});
  }
 }
 // Retain a dated marker so priorCTA never falls back past a conflict.
 // Earlier origins and other horizons can still use their own editions.
 return editions.map(({values,...e})=>{
  const valid=[1,3].includes(values.length)&&matchesFlatReport({...e,values})&&
   values.every((v,i)=>v.scenario===scenarios[i]&&Number.isFinite(v.valueUsdBillion));
  return {...e,votes:valid?values.map(v=>Math.sign(v.valueUsdBillion)):[]};
 }).sort((a,b)=>a.date.localeCompare(b.date));
}

export function ctaStudies(weekly,paths,rows,editions){
 if(paths.some(p=>p.ids.includes('algo_buying')))return [];
 return ['1w','1m'].flatMap(horizon=>{
  const matches=[];
  for(const row of rows){
   const found=editions.filter(e=>e.horizon===horizon&&row.start<e.date&&e.date<=row.end);
   if(found.length===1&&found[0].votes.length&&!row.extra.includes('algo_buying'))matches.push({row,edition:found[0]});
  }
  const paired=matches.filter(m=>m.edition.votes.length===3);
  if(!paired.length)return [];
  const calculate=i=>weeklyMeans(weekly,paths,paired.map(({row,edition})=>({
   extra:i<0?row.extra:[...row.extra,'algo_buying'],
   profiles:[i<0?row.profile:{...row.profile,algo_buying:edition.votes[i]}]
  })));
  const arms=[-1,0,1,2].map(calculate);
  if(arms.some(a=>!a||a.n!==paired.length))return [];
  return [{horizon,n:paired.length,sources:matches.map(m=>m.edition),
   arms:arms.map(a=>a.horizons.map(h=>({session:h.session,ndx:h.means.ndx,spx:h.means.spx})))}];
 });
}

// Replace just the affected weeks in the full mean. The remaining weeks
// keep their original two-sided CTA assumption and their original weight.
function pairedEditions(studies,pool){
 const short=studies.find(s=>s.horizon==='1w'),long=studies.find(s=>s.horizon==='1m');
 if(!short||!long||!pool?.n)return null;
 const pairs=short.sources.filter(s=>s.votes.length===3).map(s=>({
  short:s,long:long.sources.find(l=>l.date===s.date&&l.url===s.url&&l.votes.length===3)
 })).filter(p=>p.long);
 if(!pairs.length||new Set(pairs.map(p=>p.short.date)).size!==pairs.length)return null;
 return pairs.map(({short:s,long:l})=>({date:s.date,url:s.url,source:s.source,
  votes:s.votes.map((v,i)=>v===l.votes[i]?v:null)}));
}

export function pooledCTA(weekly,paths,rows,studies,pool){
 const pairs=pairedEditions(studies,pool);
 if(!pairs||rows.length!==pool.n||paths.some(p=>p.ids.includes('algo_buying')))return null;
 const short=studies.find(s=>s.horizon==='1w');
 const cases=[...scenarios.map((name,i)=>({name,editions:pairs,index:i})),
  {name:'weeklyFlat',editions:short.sources,index:0}];
 const arms=[];
 for(const {name,editions,index} of cases){
  const matches=[];
  for(const row of rows){
   const found=editions.filter(e=>row.start<e.date&&e.date<=row.end);
   if(found.length!==1||found[0].votes[index]==null)continue;
   if(row.extra.includes('algo_buying'))return null;
   matches.push({row,edition:found[0]});
  }
  if(!matches.length)continue;
  if(new Set(matches.map(m=>m.edition.date)).size!==matches.length)return null;
  const calculate=apply=>weeklyMeans(weekly,paths,matches.map(({row,edition})=>({
   extra:apply?[...row.extra,'algo_buying']:row.extra,
   profiles:[apply?{...row.profile,algo_buying:edition.votes[index]}:row.profile]
  })));
  const before=calculate(false),after=calculate(true);
  if(!before||!after||before.n!==matches.length||after.n!==before.n)return null;
  const horizons=pool.horizons.map((h,i)=>{
   const delta=key=>(after.horizons[i].means[key]-before.horizons[i].means[key])*before.n/pool.n;
   return {session:h.session,ndx:delta('ndx'),spx:delta('spx')};
  });
  arms.push({name,n:matches.length,horizons});
 }
 return {pairs,arms};
}
