// Reuse already approved official SEP release data across research screens.
// Date-only market contexts are bounded by the beginning of the selected UTC day.
// No economic release here is an index forecast, risk score, or model input.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
import {officialSepTable1} from './phase2-official-sep-table1.mjs';
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&parseResearchInstant(d+'T00:00:00Z')!==null;
export function reviewOfficialSepContexts(contexts,{asOf}={}){
 const now=parseResearchInstant(asOf);
 if(now===null||!Array.isArray(contexts)||contexts.length>2||!contexts.every(c=>c&&['NDX','SPX'].includes(c.ticker)&&day(c.date))||new Set(contexts.map(c=>c.ticker)).size!==contexts.length)throw Error('연구 기준일 확인');
 const groups=new Map();
 for(const {ticker,date} of contexts){
  const list=groups.get(date)??[];list.push(ticker);groups.set(date,list);
 }
 const rows=[...groups].sort((a,b)=>a[0].localeCompare(b[0])).map(([date,tickers])=>{
  const cutoff=date+'T00:00:00Z',base={date,tickers:[...tickers].sort(),cutoff,release:null,targets:[]};
  if(parseResearchInstant(cutoff)>now)return {...base,status:'future-context'};
  const r=officialSepTable1(cutoff).at(-1);
  if(!r)return {...base,status:'no-release'};
  const year=Number(date.slice(0,4)),targets=r.targets.filter(t=>[String(year),String(year+1)].includes(t.target)).map(t=>({
   metric:t.metric,target:t.target,median:t.median,central:t.central,range:t.range
  }));
  return {...base,status:targets.length?'reference-only':'no-target',release:{date:r.releaseDate,statedAt:r.publisherReleaseAt,sourceUrl:r.sourceUrl},targets};
 });
 return {rows,firstAvailableVerified:false,actualOutcomeVerified:false,marketForecast:false,modelEligible:false,alertEligible:false,externalRequest:false};
}
