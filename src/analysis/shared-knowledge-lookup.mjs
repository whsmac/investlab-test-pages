// Synthetic-only, explicit file transfer. No server, private vault, model input or storage.
import {appendDemoShared,demoLineage} from './shared-knowledge-demo.mjs';
import {TOPICS} from './knowledge-drafts.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const SHARED_DEMO_FORMAT='INVESTLAB_SHARED_DEMO_LOOKUP_V1';
export const MAX_SHARED_DEMO_BYTES=2000000;
const fields=['request_id','entry_kind','title','body','topic','ticker','source_module','published_date','parent_ids'];
const keys=[...fields,'id','author_id','created_at'];
const req=(ok,m)=>{if(!ok)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
export function readSharedDemoPacket(p,{consent=false}={}){
 req(consent===true,'합성 자료 이용 확인 필요');
 req(exact(p,['format','records'])&&p.format===SHARED_DEMO_FORMAT&&Array.isArray(p.records)&&p.records.length<=500,'체험 파일 규격 오류');
 let records=[];
 for(const r of p.records){
  req(exact(r,keys),'허용되지 않은 자료 필드');
  const d=Object.fromEntries(fields.map(k=>[k,r[k]]));
  const a=appendDemoShared(records,d,{author:r.author_id,id:r.id,now:r.created_at,consent:true});
  req(!a.duplicate,'중복 요청 자료');
  req(fields.every(k=>JSON.stringify(a.records.at(-1)[k])===JSON.stringify(r[k])),'정규화되지 않은 자료');
  records=a.records;
 }
 return records;
}
export function exportSharedDemoPacket(records,{consent=false}={}){
 const p={format:SHARED_DEMO_FORMAT,records};const clean=readSharedDemoPacket(p,{consent});
 const s=JSON.stringify({format:SHARED_DEMO_FORMAT,records:clean});
 req(new TextEncoder().encode(s).length<=MAX_SHARED_DEMO_BYTES,'파일 크기 한도 초과');
 return s;
}
// Canonical records only (use readSharedDemoPacket at a file boundary).
export function eligibleSharedDemoRecords(records,{asOf}={}){
 req(Array.isArray(records)&&instant(asOf)!==null,'검색 기준일 오류');
 const cutoff=instant(asOf),eligible=[],ids=new Set();
 for(const r of records){
  if(instant(r.created_at)===null||instant(r.created_at)>cutoff||(r.published_date&&instant(r.published_date+'T00:00:00Z')>cutoff)||!r.parent_ids.every(id=>ids.has(id)))continue;
  eligible.push(r);ids.add(r.id);
 }
 return eligible;
}
// Matches are only topic/index/text relationships, never independent evidence or validated forecasts.
export function lookupSharedDemo(records,{topic='',ticker='',query='',asOf,limit=20}={}){
 req((!topic||TOPICS.includes(topic))&&['','NDX','SPX'].includes(ticker)&&typeof query==='string'&&query.length<=200&&instant(asOf)!==null&&Number.isInteger(limit)&&limit>=1&&limit<=50,'검색 조건 오류');
 const eligible=eligibleSharedDemoRecords(records,{asOf});
 const q=query.trim().toLowerCase();
 const matches=eligible.filter(r=>(!topic||r.topic===topic)&&(!ticker||r.ticker===ticker||r.ticker===null)&&(!q||(r.title+' '+r.body).toLowerCase().includes(q)))
 .sort((a,b)=>(Number(b.ticker===ticker&&!!ticker)-Number(a.ticker===ticker&&!!ticker))||instant(b.created_at)-instant(a.created_at)||a.id.localeCompare(b.id));
 const hits=matches.slice(0,limit).map(record=>{
  const l=demoLineage(eligible,record.id);
  return {record,reasons:[topic?'분야 일치':'전체 분야',ticker?(record.ticker===ticker?'지수 일치':'공통시장 자료'):'지수 제한 없음',...(q?['키워드 일치']:[])],parents:l.parents,children:l.children,rootIds:l.rootIds,modelEligible:false};
 });
 return {hits,matched:matches.length,excluded:records.length-eligible.length,rootCount:new Set(hits.flatMap(h=>h.rootIds)).size,independentlyVerified:false,modelEligible:false};
}
