import {selectPrivateMarketReferences} from './private-report-market-reference.mjs';
// Local research digest, not a live news feed, prediction or shared publication.
import {restoreBackup,exportBackup} from './knowledge-backup.mjs';
import {TOPICS,TICKERS,latestDrafts} from './knowledge-drafts.mjs';
const DAY=86400000;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const fmt=n=>new Date(n).toISOString().slice(0,10),kstDay=t=>fmt(Date.parse(t)+9*3600000);
const external=new Set(['news','video','post']);
export function briefingPeriod(end,period){
 if(!day(end)||end<'1990-01-01'||!['daily','weekly','monthly'].includes(period))throw Error('기간 오류');
 const start=period==='daily'?end:period==='weekly'?fmt(Date.parse(end)-6*DAY):end.slice(0,7)+'-01';
 return {start,end,period,dateZone:'Asia/Seoul'};
}
export function buildBriefing(records,{end,period='daily',basis='registered',topic='',ticker=''}){
 const p=briefingPeriod(end,period);
 if(!['registered','published'].includes(basis)||(topic&&!TOPICS.includes(topic))||(ticker&&!TICKERS.includes(ticker)))throw Error('검색 조건 오류');
 const valid=restoreBackup(exportBackup(records,{consent:true}),[],{consent:true});
 const before=valid.filter(r=>kstDay(r.createdAt)<=end);
 const selected=latestDrafts(before).filter(r=>(!topic||r.topic===topic)&&(!ticker||r.tickers.includes(ticker)));
 const first=new Map();for(const r of before)if(!first.has(r.id))first.set(r.id,kstDay(r.createdAt));
 const sections={news:[],research:[],undated:[],expired:[],futurePublication:[]};
 const linked=new Map(before.map(r=>[r.id+'|'+r.version,r]));
 for(const r of selected){
  const registeredDate=kstDay(r.createdAt),date=basis==='registered'?registeredDate:r.publishedDate;
  const entry={id:r.id,version:r.version,title:r.title,kind:r.kind,topic:r.topic,tickers:r.tickers,publishedDate:r.publishedDate,observedDate:r.observedDate,registeredDate,firstRegisteredDate:first.get(r.id),sourceUrl:r.sourceUrl,author:r.author,body:r.body,evidence:r.evidence,counterargument:r.counterargument,expiresDate:r.expiresDate,related:r.related,relatedTitle:r.related?linked.get(r.related.id+'|'+r.related.version)?.title??null:null,sourceVerified:false,modelEligible:false};
  if(r.publishedDate&&r.publishedDate>end){sections.futurePublication.push(entry);continue;}
  if(!date){sections.undated.push(entry);continue;}
  if(date<p.start||date>p.end)continue;
  if(r.expiresDate&&r.expiresDate<end){sections.expired.push(entry);continue;}
  sections[external.has(r.kind)?'news':'research'].push(entry);
 }
 for(const rows of Object.values(sections))rows.sort((a,b)=>b.registeredDate.localeCompare(a.registeredDate)||a.id.localeCompare(b.id));
 const active=[...sections.news,...sections.research],groups=new Map();
 for(const e of active){if(!e.sourceUrl)continue;const a=groups.get(e.sourceUrl)??[];a.push({id:e.id,version:e.version,title:e.title});groups.set(e.sourceUrl,a);}
 return {format:'INVESTLAB_LOCAL_BRIEFING_V1',...p,basis,topic,ticker,sections,topicCounts:TOPICS.map(t=>({topic:t,count:active.filter(e=>e.topic===t).length})),
 duplicateSourceCandidates:[...groups.entries()].filter(([,a])=>a.length>1).map(([sourceUrl,items])=>({sourceUrl,items})),
 agenda:active.filter(e=>e.kind==='question'||e.evidence||e.counterargument).map(e=>({id:e.id,version:e.version,title:e.title,question:e.kind==='question'?e.body:'',verification:e.evidence,counterargument:e.counterargument})),
 futureVersionCount:valid.length-before.length,sourceVerified:false,firstAvailableVerified:false,modelEligible:false,automaticCollection:false,automaticDelivery:false};
}
export function exportBriefing(report,{consent=false,marketReferences=null,referenceConsent=false,asOf}={}){
 if(consent!==true||report?.format!=='INVESTLAB_LOCAL_BRIEFING_V1')throw Error('개인 브리핑 원문 저장 확인 필요');
 if(marketReferences===null)return JSON.stringify(report,null,2);
 const r=selectPrivateMarketReferences(marketReferences,{consent:referenceConsent,asOf,start:report.start,end:report.end,ticker:report.ticker});
 if(r.selected.length!==marketReferences.length||r.conflicts.length||r.excluded.length)throw Error('표시된 개인 전망만 저장할 수 있습니다.');
 return JSON.stringify({...report,marketReferences:r.selected.map(x=>x.packet),marketReferencesVerified:false},null,2);
}
