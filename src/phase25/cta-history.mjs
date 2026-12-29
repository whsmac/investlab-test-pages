// Only verified B165/B178/B184 owner readers. Match the publication week,
// never a presumed trade date. Keep horizon and shock conditions separate.
import {CTA_PRIOR_SOURCES,CTA_PRIOR_RECEIPT} from '../market/phase15-cta-prior-editions-local-report.mjs';
import {CTA_MONTHLY_PRIOR_SOURCES,CTA_MONTHLY_PRIOR_RECEIPT,ctaConditionLabel} from '../market/phase15-cta-monthly-local-report.mjs';
import {CTA_ADDITIONAL_SOURCES,CTA_ADDITIONAL_RECEIPT} from '../market/phase15-cta-additional-local-report.mjs';
import {weeklyPool} from './weekly-pool.mjs';

const scenarios=['flat','up','down'];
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
 return editions.filter(e=>[1,3].includes(e.values.length)&&e.values.every((v,i)=>
  v.scenario===scenarios[i]&&Number.isFinite(v.valueUsdBillion))).map(({values,...e})=>({
   ...e,votes:values.map(v=>Math.sign(v.valueUsdBillion))
  })).sort((a,b)=>a.date.localeCompare(b.date));
}

export function ctaStudies(weekly,paths,rows,editions){
 if(paths.some(p=>p.ids.includes('algo_buying')))return [];
 return ['1w','1m'].flatMap(horizon=>{
  const matches=[];
  for(const row of rows){
   const found=editions.filter(e=>e.horizon===horizon&&row.start<e.date&&e.date<=row.end);
   if(found.length===1&&!row.extra.includes('algo_buying'))matches.push({row,edition:found[0]});
  }
  const paired=matches.filter(m=>m.edition.votes.length===3);
  if(!paired.length)return [];
  const calculate=i=>weeklyPool(weekly,paths,paired.map(({row,edition})=>({
   extra:i<0?row.extra:[...row.extra,'algo_buying'],
   profiles:[i<0?row.profile:{...row.profile,algo_buying:edition.votes[i]}]
  })));
  const arms=[-1,0,1,2].map(calculate);
  if(arms.some(a=>!a||a.n!==paired.length))return [];
  return [{horizon,n:paired.length,sources:matches.map(m=>m.edition),
   arms:arms.map(a=>a.horizons.map(h=>({session:h.session,ndx:h.means.ndx,spx:h.means.spx})))}];
 });
}
