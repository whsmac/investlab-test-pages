// Only explicitly allowed public market fields enter the Pages release.
import {readFile,writeFile} from 'node:fs/promises';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
export function sanitizePublicHistory(raw){
 const d=validateResearchDataset(raw);
 const out={format:d.format,source:d.source,calendar:d.calendar,asOf:d.asOf,requestedFrom:d.requestedFrom,database_writes:0,series:{}};
 for(const key of ['NDX','SPX','TSLA','TQQQ','QLD','USD','BITU']){
  const s=d.series[key];if(s?.status!=='ok'){out.series[key]={status:'unavailable'};continue;}
  const rows=s.rows.map(r=>{const row={date:r.date,close:r.close};if([r.open,r.high,r.low].every(v=>Number.isFinite(v)&&v>0)&&r.low<=Math.min(r.open,r.close)&&r.high>=Math.max(r.open,r.close))Object.assign(row,{open:r.open,high:r.high,low:r.low});if(!['NDX','SPX'].includes(key)&&Number.isFinite(r.volume)&&r.volume>=0)row.volume=r.volume;return row;});
  out.series[key]={status:'ok',ticker:key,source_symbol:s.source_symbol,priceBasis:s.priceBasis,count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows};
 }
 if(out.series.NDX.status!=='ok'||out.series.NDX.rows.length<240)throw Error('NDX history unavailable; do not publish incomplete chart release');
 return validateResearchDataset(out);
}
if(process.argv[1]?.endsWith('stage_public_pattern_history.mjs')){const input=await readFile(process.argv[2],'utf8');if(input.length>5000000)throw Error('history too large');const result=sanitizePublicHistory(JSON.parse(input));const raw=JSON.stringify(result)+'\n';if(raw.length>5000000)throw Error('staged history too large');await writeFile(process.argv[3],raw);console.log('PUBLIC_PATTERN_HISTORY',result.asOf,Object.fromEntries(Object.entries(result.series).map(([k,s])=>[k,s.count??0])));}
