// The latest committed public reference index is an existing local input,
// not a request, daily collection receipt or substitute for a damaged private file.
import {readCollectorJson} from './phase15-local-input.mjs';
import {parsePublicResearchHistory,mergePublicResearchHistory,samePublicResearchContent} from '../src/market/phase15-public-research-history.mjs';
export const PUBLIC_RESEARCH_BASELINE=Object.freeze({
 knownAt:'2026-12-29T18:43:41.868Z',path:new URL('../docs/phase15-b429-public-research-history-20261230.json',import.meta.url)
});
export const PUBLIC_RESEARCH_BASELINES=Object.freeze([PUBLIC_RESEARCH_BASELINE,Object.freeze({
 knownAt:'2026-12-29T19:24:36.279Z',path:new URL('../docs/phase15-b461-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:'2026-12-29T19:35:17.229Z',path:new URL('../docs/phase15-b467-public-research-history-20261230.json',import.meta.url)
 }),Object.freeze({
 knownAt:'2026-12-29T20:07:42.997Z',path:new URL('../docs/phase15-b500-public-research-history-20261230.json',import.meta.url)
 }),Object.freeze({
 knownAt:'2026-12-29T20:15:27.441Z',path:new URL('../docs/phase15-b509-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:'2026-12-29T20:45:24.416Z',path:new URL('../docs/phase15-b536-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:'2026-12-29T21:00:53.914Z',path:new URL('../docs/phase15-b550-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:"2026-12-29T21:09:53.582Z",path:new URL('../docs/phase15-b561-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:"2026-12-29T21:17:51.847Z",path:new URL('../docs/phase15-b567-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:"2026-12-29T21:25:37.731Z",path:new URL('../docs/phase15-b573-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:"2026-12-29T21:41:30.776Z",path:new URL('../docs/phase15-b579-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:"2026-12-29T21:48:24.699Z",path:new URL('../docs/phase15-b584-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:"2026-12-29T21:56:22.228Z",path:new URL('../docs/phase15-b589-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:"2026-12-29T22:12:20.755Z",path:new URL('../docs/phase15-b599-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:"2026-12-29T22:19:27.444Z",path:new URL('../docs/phase15-b603-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:"2026-12-29T22:28:54.079Z",path:new URL('../docs/phase15-b608-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:"2026-12-29T22:36:48.649Z",path:new URL('../docs/phase15-b613-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:"2026-12-29T22:45:30.750Z",path:new URL('../docs/phase15-b618-public-research-history-20261230.json',import.meta.url)
 }),Object.freeze({
 knownAt:"2026-12-29T23:00:27.636Z",path:new URL('../docs/phase15-b628-public-research-history-20261230.json',import.meta.url)
 }),Object.freeze({
 knownAt:"2026-12-29T23:09:10.471Z",path:new URL('../docs/phase15-b633-public-research-history-20261230.json',import.meta.url)
 }),Object.freeze({
 knownAt:"2026-12-29T23:16:44.018Z",path:new URL('../docs/phase15-b638-public-research-history-20261230.json',import.meta.url)
}),Object.freeze({
 knownAt:"2026-12-30T01:00:29.093Z",path:new URL('../docs/phase15-b680-public-research-history-20261230.json',import.meta.url)
 }),Object.freeze({
 knownAt:"2026-12-30T01:10:02.242Z",path:new URL('../docs/phase15-b685-public-research-history-20261230.json',import.meta.url)
 }),Object.freeze({
 knownAt:"2026-12-30T01:11:11.830Z",path:new URL('../docs/phase15-b690-public-research-history-20261230.json',import.meta.url)
})]);
export async function addRepositoryPublicHistory(result,{knownAt,baseline}={}){
 baseline=baseline??PUBLIC_RESEARCH_BASELINES.filter(x=>Date.parse(x.knownAt)<=Date.parse(knownAt)).at(-1)??PUBLIC_RESEARCH_BASELINE;
 if(result.historyStatus==='invalid-or-unreadable')return {...result,baselineStatus:'private-input-invalid-not-merged'};
 if(!Number.isFinite(Date.parse(knownAt))||Date.parse(knownAt)<Date.parse(baseline.knownAt))return {...result,baselineStatus:'not-yet-known'};
 try{
  const base=parsePublicResearchHistory(await readCollectorJson(baseline.path),Date.parse(knownAt));
  if(base.knownAt!==baseline.knownAt)throw Error('baseline-edition-mismatch');
  if(!result.history)return {...result,history:base,historyStatus:'loaded-repository-baseline',baselineStatus:'loaded'};
  const merged=mergePublicResearchHistory([result.history,base],{knownAt});
  if(Buffer.byteLength(JSON.stringify(merged))>2*1024*1024)throw Error('history-size-limit');
  // Do not refresh checkpoint timestamps or rewrite evidence when the existing
  // private index already contains every exact reference/day/origin.
  const same=samePublicResearchContent(merged,result.history);
  return {...result,history:same?result.history:merged,baselineStatus:same?'already-contained':'merged',
   mergeStatus:result.mergeStatus==='notes-only'?'merged':result.mergeStatus};
 }catch{return {...result,baselineStatus:'invalid-or-unreadable-prior-retained'};}
}
