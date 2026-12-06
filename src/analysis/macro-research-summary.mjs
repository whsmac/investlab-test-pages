import {TICKERS} from './research-dashboard.mjs';
const models=['v3','restricted','v4','baseline'],regimes=['LOW','MID','HIGH'];
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const count=x=>Number.isInteger(x)&&x>=0&&x<=6000;
const ratio=x=>x===null||Number.isFinite(x)&&x>=0&&x<=1;
function group(g){
 if(!g||!count(g.n))throw Error('invalid macro sample count');
 for(const k of models){
  const m=g[k];if(!m||![m.tp,m.fp,m.tn,m.fn].every(count)||m.tp+m.fp+m.tn+m.fn!==g.n||![m.precision,m.recall,m.falsePositiveRate,m.brier].every(ratio)||((g.n===0)!==(m.brier===null)))throw Error('invalid macro metrics');
  const close=(actual,a,b)=>b===0?actual===null:actual!==null&&Math.abs(actual-a/b)<1e-5;
  if(!close(m.recall,m.tp,m.tp+m.fn)||!close(m.precision,m.tp,m.tp+m.fp)||!close(m.falsePositiveRate,m.fp,m.fp+m.tn))throw Error('inconsistent macro metrics');
 }
 for(const k of models)if(g[k].tp+g[k].fn!==g.v3.tp+g.v3.fn)throw Error('different evaluation events');
}
export function validateMacroSummary(d){
 if(d?.format!=='INVESTLAB_MACRO_SUMMARY_V1'||d.notificationsEnabled!==false||d.retrospective!==true||!day(d.asOf)||!Number.isSafeInteger(d.sourceRun)||d.sourceRun<=0||!Number.isSafeInteger(d.evaluationRun)||d.evaluationRun<=0||!/^[a-f0-9]{40}$/.test(d.modelCommit??'')||!d.sourceCoverage||!d.series)throw Error('macro summary provenance');
 for(const k of ['VIX','TNX']){
  const x=d.sourceCoverage[k];if(!x||!count(x.count)||x.count<100||!count(x.missingEquitySessions)||!day(x.first)||!day(x.last)||x.first>x.last||x.last>d.asOf||x.unit!==(k==='VIX'?'index_points':'yield_percent'))throw Error('invalid source coverage');
 }
 for(const k of TICKERS){const s=d.series[k];if(!s||!count(s.total)||!count(s.eligible)||s.eligible>s.total||s.paired?.n!==s.eligible||!s.regimes)throw Error('invalid macro ticker');
  group(s.paired);for(const r of regimes)group(s.regimes[r]);
  if(regimes.reduce((n,r)=>n+s.regimes[r].n,0)!==s.eligible)throw Error('macro regime count mismatch');
  for(const m of models)for(const k of ['tp','fp','tn','fn'])if(regimes.reduce((n,r)=>n+s.regimes[r][m][k],0)!==s.paired[m][k])throw Error('macro regime event mismatch');
 }
 return d;
}
