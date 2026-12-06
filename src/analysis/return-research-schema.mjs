const keys=['NDX','SPX','TSLA','TQQQ','QLD','USD','BITU'],horizons=['5','10','20'];
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const rate=x=>Number.isFinite(x)&&x>=0&&x<=100;
const proportion=x=>Number.isFinite(x)&&x>=0&&x<=1;
export function validateReturnHorizons(h){
 if(h===null)return h;
 if(!h||Object.keys(h).length!==3)throw Error('invalid return horizons');
 for(const k of horizons){const s=h[k];if(!s||!Number.isInteger(s.n)||s.n<20||s.n>30||![s.p10,s.median,s.p90].every(Number.isFinite)||s.p10< -100||s.p10>s.median||s.median>s.p90||![s.positiveFrequency,s.upsideTouchFrequency,s.downsideTouchFrequency].every(rate))throw Error('invalid distribution');}
 if(horizons.some(k=>h[k].n!==h['20'].n)||h['5'].upsideTouchFrequency>h['10'].upsideTouchFrequency||h['10'].upsideTouchFrequency>h['20'].upsideTouchFrequency||h['5'].downsideTouchFrequency>h['10'].downsideTouchFrequency||h['10'].downsideTouchFrequency>h['20'].downsideTouchFrequency)throw Error('inconsistent distribution');
 return h;
}
export function validateReturnResearch(r,observedThrough){
 if(r?.format!=='INVESTLAB_RETURN_RESEARCH_V1'||r.notificationsEnabled!==false||r.retrospective!==true||!day(r.observedThrough)||r.observedThrough!==observedThrough||!day(r.asOf)||r.asOf<r.observedThrough||!day(r.performanceAsOf)||r.performanceAsOf>r.observedThrough||!Number.isSafeInteger(r.sourceRun)||r.sourceRun<=0||!r.series)throw Error('return research provenance mismatch');
 for(const k of keys){
  const s=r.series[k];if(!s||s.notificationsEnabled!==false||s.observedThrough!==r.observedThrough||!Number.isInteger(s.matches)||s.matches<0||s.matches>30)throw Error('return research series invalid');
  validateReturnHorizons(s.horizons);
  if((s.status==='RESEARCH_ONLY')!==(s.horizons!==null)||s.horizons&&s.horizons['20'].n!==s.matches)throw Error('return research sample mismatch');
  for(const h of horizons){
   const p=s.performance?.[h];if(!p||!Number.isInteger(p.eligible)||p.eligible<0||p.eligible>6000)throw Error('return metrics invalid');
   for(const m of [p.similar,p.baseline]){if(!m||m.n!==p.eligible)throw Error('return comparison mismatch');if(m.n===0){if([m.mae,m.intervalCoverage,m.positiveBrier,m.upsideBrier].some(v=>v!==null))throw Error('empty return metrics invalid');}else if(!Number.isFinite(m.mae)||m.mae<0||![m.intervalCoverage,m.positiveBrier,m.upsideBrier].every(proportion))throw Error('return metrics invalid');}
  }
 }
 return r;
}
