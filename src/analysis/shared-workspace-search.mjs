// Local synthetic workspace only. Search results and relationships are not validated evidence.
import {eligibleSharedDemoRecords} from './shared-knowledge-lookup.mjs';
import {demoLineage} from './shared-knowledge-demo.mjs';
import {forecastReopenLink,parseSharedCompose,SHARED_MODULES} from './shared-compose-context.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(ok,m)=>{if(!ok)throw Error(m);};
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const kst=s=>new Date(instant(s)+9*3600000).toISOString().slice(0,10);
const ranks=['urgent-review','priority-review','needs-context','routine-review'];
const text=r=>(r.title+' '+r.body).toLowerCase();
function descendantMap(rows){const map=new Map(rows.map(r=>[r.id,[]]));for(const r of rows)for(const p of r.parent_ids)map.get(p)?.push(r);return map;}
function descendants(map,id){const seen=new Set(),out=[],stack=[...(map.get(id)??[])];while(stack.length){const r=stack.pop();if(seen.has(r.id))continue;seen.add(r.id);out.push(r);stack.push(...(map.get(r.id)??[]));}return out;}
export function searchSharedWorkspace(records,{query='',topic=null,ticker=null,author=null,module=null,from='',to='',dateField='created',sort='newest',includeDiscussion=false,asOf,limit=50,offset=0,allowedIds=null,reviews=new Map(),domain=null,evidence=new Map()}={}){
 req(typeof query==='string'&&query.length<=200&&['created','published'].includes(dateField)&&['newest','discussion','priority'].includes(sort)&&typeof includeDiscussion==='boolean'&&Number.isInteger(limit)&&limit>=1&&limit<=100&&Number.isInteger(offset)&&offset>=0,'검색 조건 오류');
 req((!from||day(from))&&(!to||day(to))&&(!from||!to||from<=to),'검색 기간 오류');
 req(allowedIds===null||allowedIds instanceof Set,'열람 필터 오류');
 req(module===null||Object.hasOwn(SHARED_MODULES,module),'등록 화면 필터 오류');
 const eligible=eligibleSharedDemoRecords(records,{asOf}),map=descendantMap(eligible),q=query.trim().toLowerCase(),hits=[];
 // Only locally attached text and metadata are available. No file body or URL fetch.
 const matches=new Set();
 if(q)for(const r of eligible){
  const attached=evidence.get(r.id)??[];
  if(attached.some(e=>e.entryId===r.id&&e.observedDate<=kst(asOf)&&
   [e.label,e.name,e.url,e.question,e.answer].some(v=>typeof v==='string'&&v.toLowerCase().includes(q))))matches.add(r.id);
 }
 for(const r of eligible){
  const review=reviews.get(r.id);
  if(domain&&!review?.domains.includes(domain))continue;
if(allowedIds&&!allowedIds.has(r.id))continue;const date=dateField==='created'?kst(r.created_at):r.published_date;if((topic&&r.topic!==topic)||(ticker&&r.ticker!==ticker)||(author&&r.author_id!==author)||(module&&r.source_module!==module)||((from||to)&&(!date||(from&&date<from)||(to&&date>to))))continue;
  const discussion=descendants(map,r.id).filter(x=>['feedback','ai_answer'].includes(x.entry_kind)),linked=q&&includeDiscussion?discussion.filter(x=>text(x).includes(q)||matches.has(x.id)):[],direct=!q||text(r).includes(q);
  if(!direct&&!linked.length&&!matches.has(r.id))continue;
  const activity=Math.max(instant(r.created_at),...discussion.map(x=>instant(x.created_at)));
  const rank=ranks.indexOf(review?.priority);
  hits.push({record:r,direct,linked,attachmentMatch:matches.has(r.id),rank:rank<0?ranks.length:rank,activityAt:new Date(activity).toISOString()});
 }
 hits.sort((a,b)=>(sort==='priority'?a.rank-b.rank:0)||(sort==='discussion'?instant(b.activityAt)-instant(a.activityAt):0)||instant(b.record.created_at)-instant(a.record.created_at)||b.record.id.localeCompare(a.record.id));
 return {hits:hits.slice(offset,offset+limit),matched:hits.length,eligible:eligible.length,excluded:records.length-eligible.length,modelEligible:false};
}
function eventKey(r){if(r.source_module!=='12')return null;const link=forecastReopenLink(r.body);const x=link?parseSharedCompose(link.slice(link.indexOf('#')))?.forecast:null;return x?.event?x.ticker+'|'+x.event:null;}
// Evidence has already passed normalizeEvidence at entry or archive import.
// Only compare references, never retrieve content or infer independence.
function sourceKeys(evidence,id,cutoff){
 const keys=new Set();
 for(const item of evidence.get(id)??[]){
  if(item.entryId!==id||!item.observedDate||item.observedDate>cutoff)continue;
  if(item.kind==='url'&&item.url)keys.add('url:'+item.url);
  if(item.kind==='file'&&/^[a-f0-9]{64}$/.test(item.sha256))keys.add('file:'+item.sha256);
 }
 return keys;
}
export function relatedSharedWorkspace(records,id,{asOf,limit=10,evidence=new Map()}={}){
 req(Number.isInteger(limit)&&limit>=1&&limit<=30,'관련자료 한도 오류');
 const rows=eligibleSharedDemoRecords(records,{asOf}),r=rows.find(x=>x.id===id);
 if(!r)return {hits:[],matched:0,modelEligible:false};
 const roots=new Set(demoLineage(rows,id).rootIds),event=eventKey(r);
 const direct=new Set([...r.parent_ids,...rows.filter(x=>x.parent_ids.includes(id)).map(x=>x.id)]);
 const cutoff=kst(asOf),sources=sourceKeys(evidence,id,cutoff),hits=[];
 for(const x of rows){
  if(x.id===id||direct.has(x.id))continue;
  const common=[...sourceKeys(evidence,x.id,cutoff)].filter(key=>sources.has(key));
  const sharedRoot=demoLineage(rows,x.id).rootIds.some(v=>roots.has(v));
  const sameEvent=!!event&&event===eventKey(x);
  const topic=x.topic===r.topic&&(!r.ticker||!x.ticker||r.ticker===x.ticker);
  const reasons=[];
  if(sharedRoot)reasons.push('공통 원본 계보');
  if(sameEvent)reasons.push('동일 선언 사건 ID');
  if(common.some(k=>k.startsWith('url:')))reasons.push('동일 출처 URL');
  if(common.some(k=>k.startsWith('file:')))reasons.push('동일 파일 식별값');
  if(topic)reasons.push('동일 분야·지수 조건');
  if(reasons.length)hits.push({record:x,reasons,sharedRoot,sameEvent,topic,sourceCount:common.length,independentEvidenceVerified:false});
 }
 hits.sort((a,b)=>Number(b.sharedRoot)-Number(a.sharedRoot)||Number(b.sameEvent)-Number(a.sameEvent)||
  b.sourceCount-a.sourceCount||Number(b.topic)-Number(a.topic)||
  instant(b.record.created_at)-instant(a.record.created_at)||a.record.id.localeCompare(b.record.id));
 return {hits:hits.slice(0,limit),matched:hits.length,modelEligible:false};
}
