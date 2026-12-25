// Personal planning metadata only. No transport, credentials or access grants.
import {normalizePublicEvidenceUrl} from './shared-evidence-review.mjs';
import {validateSource} from './phase2-institution-collection.mjs';
import {isExactApprovedReportInline} from './phase2-confirmed-report-watch-targets.mjs';

export const watchFields=Object.freeze(['글로벌 투자전망','경제전망','통화정책','금융위험','기업실적·투자계획','기업신용','기관동향','파생상품','산업전망']);
export const watchFormat='INVESTLAB_PERSONAL_SOURCES_V1';
export const watchFileLimit=2000000;
const keys=['id','groupId','name','sourceUrl','cadence','paid','fields','enabled'];
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(key=>Object.hasOwn(x,key));
export function watchSource(row){
 const {id,groupId,name,sourceUrl,cadence,paid}=row;
 return validateSource({id,groupId,name,sourceUrl,cadence,paid,route:'none',rights:'unverified',paidApproved:false,permissionRef:null});
}
export function readWatchlist(raw){
 if(!exact(raw,['format','items'])||raw.format!==watchFormat||!Array.isArray(raw.items)||raw.items.length>500)
  throw Error('개인 목록 형식 또는 출처 수(최대 500개)를 확인하세요.');
 const ids=new Set(),entries=new Set();
 const items=raw.items.map(item=>{
  if(!exact(item,keys)||typeof item.enabled!=='boolean'||!Array.isArray(item.fields)||!item.fields.length||
   new Set(item.fields).size!==item.fields.length||item.fields.some(x=>!watchFields.includes(x)))
   throw Error('분야를 하나 이상 선택하고 개인 목록 형식을 확인하세요.');
  const {id,groupId,name,cadence,paid}=watchSource(item);
  const exactInline=isExactApprovedReportInline(item);
  if(/[\x00-\x1f\x7f]/.test(name)||(/[?#]/.test(item.sourceUrl)&&!exactInline))throw Error('기관명과 공개 주소를 확인하세요. 주소에 추가 매개변수를 넣지 마세요.');
  const sourceUrl=exactInline?item.sourceUrl:normalizePublicEvidenceUrl(item.sourceUrl);
  const identity=JSON.stringify([groupId,sourceUrl,name.normalize('NFC').toLowerCase()]);
  if(ids.has(id)||entries.has(identity))throw Error('이미 등록한 출처입니다. 제외된 목록도 확인하세요.');
  ids.add(id);entries.add(identity);
  return {id,groupId,name,sourceUrl,cadence,paid,fields:[...item.fields],enabled:item.enabled};
 });
 const result={format:watchFormat,items};
 if(new TextEncoder().encode(JSON.stringify(result)).length>watchFileLimit)throw Error('개인 목록은 2MB까지 저장할 수 있습니다.');
 return result;
}

// Attach existing retry outcomes only on an exact source identity match.
// A registered URL or matching name does not imply a verified publication.
export function watchRows(list,review,{field='',includeInactive=false,query=''}={}){
 const sources=new Map(review.sources.map(s=>[s.id,s]));
 const jobs=new Map();
 for(const job of review.results){
  if(!jobs.has(job.sourceId))jobs.set(job.sourceId,[]);
  jobs.get(job.sourceId).push(job);
 }
 const needle=query.trim().toLowerCase();
 return readWatchlist(list).items.filter(x=>(x.enabled||includeInactive)&&(!field||x.fields.includes(field))&&
  [x.name,x.id,x.groupId,x.sourceUrl].some(v=>v.toLowerCase().includes(needle))).map(x=>{
   const s=sources.get(x.id);
   const same=s&&s.groupId===x.groupId&&s.name===x.name&&s.paid===x.paid&&s.cadence===x.cadence&&s.sourceUrl===x.sourceUrl;
   const requests=same&&x.enabled&&!x.paid?jobs.get(x.id)??[]:[];
   return {...x,conflict:Boolean(s&&!same),requests:requests.length,
    manual:requests.filter(r=>r.state==='repeated-failure').map(r=>({id:r.id,title:r.title,reason:r.lastFailureReason})),
    automatic:false};
  }).sort((a,b)=>Number(b.enabled)-Number(a.enabled)||Number(a.paid)-Number(b.paid)||a.name.localeCompare(b.name,'ko')||a.id.localeCompare(b.id));
}
