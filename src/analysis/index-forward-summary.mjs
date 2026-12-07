// Public aggregate schema only; no account data or raw forecasts in the release.
export const INDEXES=['NDX','SPX'],WINDOWS=[5,20],HORIZONS=[5,10,20],THRESHOLDS=[3,5,10],METHODS=['historical','price','technical','joint','jointRestricted','jointMacro'];
const integer=x=>Number.isSafeInteger(x)&&x>=0,finite=Number.isFinite;
export const validDay=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&finite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const keys=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join('|')===k.map(String).sort().join('|');
const val=(x,lo,hi)=>x===null||finite(x)&&x>=lo&&x<=hi;
export function validateIndexForwardSummary(d){
 if(!keys(d,['format','notificationsEnabled','recordCount','latestSession','horizons'])||d.format!=='INVESTLAB_INDEX_FORWARD_SUMMARY_V1'||d.notificationsEnabled!==false||!integer(d.recordCount)||(d.recordCount?!validDay(d.latestSession):d.latestSession!==null)||!keys(d.horizons,HORIZONS))throw Error('invalid index research summary');
 for(const h of HORIZONS){const x=d.horizons[h];if(!keys(x,['matured','nonoverlap','series'])||!integer(x.matured)||!integer(x.nonoverlap)||x.nonoverlap>x.matured||x.matured>d.recordCount||!keys(x.series,INDEXES))throw Error('invalid horizon');
 for(const k of INDEXES){if(!keys(x.series[k],WINDOWS))throw Error('invalid index');for(const w of WINDOWS){const s=x.series[k][w];if(!keys(s,['paired','macroPaired','models','macroModels'])||!integer(s.paired)||!integer(s.macroPaired)||s.paired>x.nonoverlap||s.macroPaired>s.paired||!keys(s.models,METHODS.slice(0,4))||!keys(s.macroModels,METHODS))throw Error('invalid comparison');
 for(const [group,n] of [[s.models,s.paired],[s.macroModels,s.macroPaired]])for(const m of Object.values(group)){if(!keys(m,['mae','risk'])||!val(m.mae,0,1e6)||(n===0)!==(m.mae===null)||!keys(m.risk,THRESHOLDS))throw Error('invalid metric');
 for(const t of THRESHOLDS){const r=m.risk[t];if(!keys(r,['brier','tp','fp','tn','fn'])||!val(r.brier,0,1)||(n===0)!==(r.brier===null)||![r.tp,r.fp,r.tn,r.fn].every(integer)||r.tp+r.fp+r.tn+r.fn!==n)throw Error('invalid risk');}}
 }}}
 return d;
}
