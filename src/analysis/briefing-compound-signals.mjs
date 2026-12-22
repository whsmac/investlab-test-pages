// Descriptive co-occurrence of user-reviewed claims, never a causal or predictive model.
import {activeEntries,annotate} from './briefing-evidence.mjs';
import {validateArchive} from './briefing-review-archive.mjs';
import {sourceKey} from './briefing-source-lineage.mjs';
import {TOPICS} from './knowledge-drafts.mjs';
const DAY=86400000, key=e=>e.id+'|'+e.version;
const fmt=t=>new Date(t).toISOString().slice(0,10);
const kst=t=>fmt(Date.parse(t)+9*3600000);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&fmt(Date.parse(v))===v;
const span=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/DAY);
export async function compoundSignals(archive,records,report,annotations,{days=30,compareCutoff=false}={}){
 if(![7,30,90].includes(days)||!day(report?.end)||!['registered','published'].includes(report.basis))throw Error('복합 징후 기간 오류');
 const end=report.end,start=fmt(Date.parse(end)-(days-1)*DAY),batches=await validateArchive(archive,records);
 const retrospective=build(batches,true);
 if(!compareCutoff)return retrospective;
 // Rebuild the graph from eligible labels. Removing late records from a
 // completed graph would retain links supplied only by a later annotation.
 const created=new Map(records.map(r=>[key(r),Date.parse(r.createdAt)]));
 const prior=[];
 for(const b of batches){
  const at=b.batch.reviewedAt,date=kst(at);
  if(date>end||b.report.end>end)continue;
  const rows=b.rows.filter(({entry:e})=>created.get(key(e))<=Date.parse(at)&&
   (!e.publishedDate||e.publishedDate<=date));
  if(rows.length)prior.push({...b,rows});
 }
 return {...retrospective,atCutoff:build(prior,false)};
 function build(batches,includeCurrent){
  const map=new Map();
  let excludedLaterScope=0,excludedUndated=0,excludedOutside=0;
  const omitted=new Set();
  function add(entry,annotation,reviewedAt,active){
   if(entry.registeredDate>end||entry.publishedDate&&entry.publishedDate>end)return;
   if(report.ticker&&!entry.tickers.includes(report.ticker)||report.topic&&entry.topic!==report.topic)return;
   const date=report.basis==='registered'?entry.registeredDate:entry.publishedDate;
   if(!date){if(!omitted.has(key(entry))){excludedUndated++;omitted.add(key(entry));}return;}
   if(date<start||date>end){if(!omitted.has(key(entry))){excludedOutside++;omitted.add(key(entry));}return;}
   const k=key(entry);let row=map.get(k);
   if(!row){row={entry,date,labels:new Map(),reviewDates:new Set(),active:false};map.set(k,row);}
   row.active||=active;if(reviewedAt)row.reviewDates.add(kst(reviewedAt));
   const l={signal:annotation.signal,claim:annotation.claim,direction:annotation.direction,originUrl:annotation.originUrl??''};
   row.labels.set(JSON.stringify(l),l);
  }
  for(const b of batches){if(b.report.end>end){excludedLaterScope++;continue;}for(const {entry,annotation} of b.rows)add(entry,annotation,b.batch.reviewedAt,false);}
  if(includeCurrent)for(const entry of activeEntries(report)){const a=annotations[key(entry)];if(a)add(entry,annotate(report,{},a)[key(entry)],null,true);}
  // Keep every reviewed version and contradictory label, but collapse source-related candidates
  // across topics. Union by exact document/origin key, same note ID, exact AI parent version.
  const rows=[...map.values()].sort((a,b)=>a.date.localeCompare(b.date)||key(a.entry).localeCompare(key(b.entry)));
  if(rows.length>100)throw Error('자료 버전 한도');
  const parent=rows.map((_,i)=>i),tokens=new Map(),idx=new Map(rows.map((r,i)=>[key(r.entry),i]));
  const root=i=>{while(parent[i]!==i)i=parent[i];return i;};
  const join=(i,j)=>{const a=root(i),b=root(j);if(a!==b)parent[b]=a;};
  function link(i,t){if(tokens.has(t))join(i,tokens.get(t));else tokens.set(t,i);}
  for(let i=0;i<rows.length;i++){
   const r=rows[i],e=r.entry;link(i,'id:'+e.id);
   for(const url of [e.sourceUrl,...[...r.labels.values()].map(a=>a.originUrl)]){const u=sourceKey(url);if(u)link(i,'url:'+u);}
   if(e.kind==='ai_response'&&e.related){const p=idx.get(e.related.id+'|'+e.related.version);if(p!==undefined)join(i,p);else link(i,'ai-parent:'+e.related.id+'|'+e.related.version);}
  }
  const groups=new Map();for(let i=0;i<rows.length;i++){const k=root(i),a=groups.get(k)??[];a.push(rows[i]);groups.set(k,a);}
  const resultRows=rows.map((r,i)=>({key:key(r.entry),title:r.entry.title,topic:r.entry.topic,date:r.date,registeredDate:r.entry.registeredDate,publishedDate:r.entry.publishedDate,expiredAtCutoff:!!(r.entry.expiresDate&&r.entry.expiresDate<end),labels:[...r.labels.values()],sourceGroup:root(i)+1,aiDerived:r.entry.kind==='ai_response',reviewDates:[...r.reviewDates].sort(),reviewAfterCutoff:[...r.reviewDates].some(d=>d>end),currentReview:r.active}));
  const domains=TOPICS.map(topic=>{
   const a=resultRows.filter(r=>r.topic===topic),dated=[...new Set(a.map(r=>r.date))].sort(),directions=d=>a.filter(r=>r.labels.some(l=>l.direction===d)).length;
   return {topic,recordVersions:a.length,distinctDates:dated.length,firstDate:dated[0]??null,lastDate:dated.at(-1)??null,observedSpanDays:dated.length?span(dated[0],dated.at(-1)):null,riskIncreaseVersions:directions('risk_increase'),riskEaseVersions:directions('risk_ease'),mixedVersions:directions('mixed'),unknownVersions:directions('unknown'),sourceGroupCandidates:[...new Set(a.map(r=>r.sourceGroup))]};
  });
  const pairs=[];
  for(let i=0;i<domains.length;i++)for(let j=i+1;j<domains.length;j++){const a=domains[i],b=domains[j];if(!a.recordVersions||!b.recordVersions)continue;
   const common=a.sourceGroupCandidates.filter(x=>b.sourceGroupCandidates.includes(x));
   const ar=resultRows.filter(r=>r.topic===a.topic),br=resultRows.filter(r=>r.topic===b.topic);
   const closest=Math.min(...ar.flatMap(x=>br.map(y=>Math.abs(span(x.date,y.date)))));
   pairs.push({topics:[a.topic,b.topic],closestDatesApart:closest,sharedSourceGroupCandidates:common.length,firstRecordedTopic:a.firstDate===b.firstDate?null:a.firstDate<b.firstDate?a.topic:b.topic,causalityVerified:false,independenceVerified:false});
  }
  return {format:'INVESTLAB_COMPOUND_CLAIMS_V1',start,end,days,basis:report.basis,ticker:report.ticker,topic:report.topic,rows:resultRows,domains,pairs,sourceGroupCandidates:groups.size,recordVersions:rows.length,excludedLaterScope,excludedUndated,excludedOutside,reviewAfterCutoffCount:resultRows.filter(r=>r.reviewAfterCutoff).length,firstAvailableVerified:false,independentSourcesVerified:false,verifiedIndependentCount:null,persistenceVerified:false,modelEligible:false,riskScore:null};
 }
}
