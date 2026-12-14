// Local synthetic workspace matching the candidate V2 write allowlist.
// No real account, network, storage, authorization claim or model promotion.
import {TOPICS,TICKERS} from './knowledge-drafts.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const SHARED_KINDS=Object.freeze(['research','feedback','derived','ai_answer']);
export const DEMO_AUTHORS=Object.freeze(['A','B','C']);
const req=(ok,m)=>{if(!ok)throw Error(m);};
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='1990-01-01'&&instant(v+'T00:00:00Z')!==null;
const moduleOk=v=>typeof v==='string'&&/^(0[1-9]|1[0-4])$/.test(v);
const fields=['request_id','entry_kind','title','body','topic','ticker','source_module','published_date','parent_ids'];
export function prepareSharedText(d,{consent=false}={}){
 req(consent===true,'공동 등록 전 개인정보·이용권 확인 필요');
 req(exact(d,fields)&&uuid(d.request_id)&&SHARED_KINDS.includes(d.entry_kind)&&TOPICS.includes(d.topic),'자료 규격 오류');
 req(typeof d.title==='string'&&d.title.length<=160&&typeof d.body==='string'&&d.body.trim().length>0&&d.body.length<=30000,'제목/본문 길이 오류');
 req((d.ticker===null||TICKERS.includes(d.ticker))&&(d.source_module===null||moduleOk(d.source_module))&&(d.published_date===null||day(d.published_date)),'분류 오류');
 req(Array.isArray(d.parent_ids)&&d.parent_ids.length<=10&&d.parent_ids.every(uuid)&&new Set(d.parent_ids).size===d.parent_ids.length,'원본 연결 오류');
 const n=d.parent_ids.length;
 req(d.entry_kind==='research'?n===0:d.entry_kind==='feedback'?n===1:n>=1,'자료 유형에 맞는 원본 선택 필요');
 return {...Object.fromEntries(fields.map(k=>[k,d[k]])),title:d.title.trim(),body:d.body.trim(),parent_ids:[...d.parent_ids].sort()};
}
export function appendDemoShared(records,d,{author,id,now,consent=false}={}){
 req(Array.isArray(records)&&records.length<=500&&DEMO_AUTHORS.includes(author)&&uuid(id)&&instant(now)!==null,'합성 작성자/자료 한도 오류');
 const p=prepareSharedText(d,{consent});
 const prior=records.find(r=>r.author_id===author&&r.request_id===p.request_id);
 if(prior){req(JSON.stringify(Object.fromEntries(fields.map(k=>[k,prior[k]])))===JSON.stringify(p),'동일 요청의 다른 내용');return {records,id:prior.id,duplicate:true};}
 req(records.length<500,'합성 자료 한도 오류');
 req(!records.some(r=>r.id===id),'자료 ID 중복');
 req(p.parent_ids.every(x=>records.some(r=>r.id===x&&instant(r.created_at)<instant(now))),'원본 미확보 또는 시각 오류');
 return {records:[...records,{...p,id,author_id:author,created_at:now}],id,duplicate:false};
}
export function searchDemoShared(records,{query='',topic=null,ticker=null,author=null,module=null,from=null,to=null,limit=50}={}){
 req(typeof query==='string'&&query.length<=200&&(topic===null||TOPICS.includes(topic))&&(ticker===null||TICKERS.includes(ticker))&&(author===null||DEMO_AUTHORS.includes(author))&&(module===null||moduleOk(module))&&Number.isInteger(limit)&&limit>=1&&limit<=100,'검색 조건 오류');
 req((from===null||instant(from)!==null)&&(to===null||instant(to)!==null)&&(from===null||to===null||instant(from)<instant(to)),'기간 오류');
 const q=query.trim().toLowerCase();
 return records.filter(r=>(!topic||r.topic===topic)&&(!ticker||r.ticker===ticker)&&(!author||r.author_id===author)&&(!module||r.source_module===module)&&(!from||instant(r.created_at)>=instant(from))&&(!to||instant(r.created_at)<instant(to))&&(r.title+' '+r.body).toLowerCase().includes(q)).sort((a,b)=>instant(b.created_at)-instant(a.created_at)||b.id.localeCompare(a.id)).slice(0,limit);
}
export function demoLineage(records,id){
 const r=records.find(x=>x.id===id);req(r,'자료 없음');
 const roots=new Set(),seen=new Set();
 function visit(x){if(seen.has(x.id))return;seen.add(x.id);if(!x.parent_ids.length)roots.add(x.id);for(const p of x.parent_ids){const parent=records.find(y=>y.id===p);req(parent&&instant(parent.created_at)<instant(x.created_at),'원본 연결 손상');visit(parent);}}
 visit(r);
 return {parents:r.parent_ids.map(p=>records.find(x=>x.id===p)),children:records.filter(x=>x.parent_ids.includes(id)),rootIds:[...roots].sort(),modelEligible:false};
}
