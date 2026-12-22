// Candidate relationships only. No fetch, redirect resolution, authentication, or independent evidence count.
const tracking=new Set(['utm_source','utm_medium','utm_campaign','utm_term','utm_content','utm_id','fbclid','gclid','mc_cid','mc_eid']);
export function sourceKey(raw){
 if(!raw)return '';
 if(typeof raw!=='string'||raw.length>2048)throw Error('원출처 URL 길이 오류');
 let u;try{u=new URL(raw.trim());}catch{throw Error('원출처 URL 오류');}
 if(u.protocol!=='https:'||u.username||u.password||u.hash)throw Error('HTTPS 원출처 URL만 허용 (인증정보·fragment 제외)');
 // Preserve path, port, non-tracking query values/order, and hostname. No www alias or redirect assumptions.
 const parts=u.search.slice(1).split('&').filter(Boolean);
 const kept=parts.filter(p=>{try{return !tracking.has(decodeURIComponent(p.split('=')[0]).toLowerCase());}catch{return true;}});
 u.search=kept.length?'?'+kept.join('&'):'';
 return u.href;
}
const key=r=>r.id+'|'+r.version;
export function relationship(a,b){
 const aSource=sourceKey(a.entry.sourceUrl),bSource=sourceKey(b.entry.sourceUrl),aOrigin=sourceKey(a.annotation.originUrl),bOrigin=sourceKey(b.annotation.originUrl);
 const reasons=[];
 if(aSource&&aSource===bSource)reasons.push('same_url');
 if((aOrigin&&(aOrigin===bSource||aOrigin===bOrigin))||(bOrigin&&bOrigin===aSource))reasons.push('declared_origin');
 const linked=(x,y)=>x.kind==='ai_response'&&x.related&&x.related.id===y.id&&x.related.version===y.version;
 if(linked(a.entry,b.entry)||linked(b.entry,a.entry))reasons.push('ai_derivative');
 // Two answers based on the same exact original version are not independent candidates,
 // even if the parent record is outside the current report window.
 const x=a.entry,y=b.entry;
 if(x.kind==='ai_response'&&y.kind==='ai_response'&&x.related&&y.related&&x.related.id===y.related.id&&x.related.version===y.related.version)reasons.push('shared_ai_parent');
 if(a.entry.id===b.entry.id)reasons.push('same_record');
 return reasons;
}
export function lineageGroups(rows){
 if(!Array.isArray(rows)||rows.length>100)throw Error('출처 검토 한도');
 const keys=rows.map(r=>key(r.entry));if(new Set(keys).size!==keys.length)throw Error('중복 자료 버전');
 const roots=rows.map((_,i)=>i),edges=[];
 const root=i=>{while(roots[i]!==i)i=roots[i];return i;};
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){const reasons=relationship(rows[i],rows[j]);if(reasons.length){roots[root(j)]=root(i);edges.push({from:keys[i],to:keys[j],reasons});}}
 const references=referenceReview(rows);
 const groups=new Map();for(let i=0;i<rows.length;i++){const k=root(i),a=groups.get(k)??[];a.push(rows[i]);groups.set(k,a);}
 return {groups:[...groups.values()].map(a=>{const members=a.map(r=>({key:key(r.entry),references:references.get(key(r.entry)),title:r.entry.title,claim:r.annotation.claim,direction:r.annotation.direction,sourceUrl:r.entry.sourceUrl||'',originUrl:r.annotation.originUrl||'',derived:r.entry.kind==='ai_response'||r.annotation.claim==='ai_interpretation'}));const ids=new Set(members.map(x=>x.key));return {members,links:edges.filter(e=>ids.has(e.from)&&ids.has(e.to)),status:members.length>1?'related_candidate':'unresolved_single',conflictingDirections:members.some(x=>x.direction==='risk_increase')&&members.some(x=>x.direction==='risk_ease')};}),recordCount:rows.length,independentSourcesVerified:false,verifiedIndependentCount:null,modelEligible:false};
}

// Direct references within reviewed versions only. Group membership alone
// is not a citation and must not supply a missing version.
function referenceReview(rows){
 const urls=new Map(),keys=new Set(rows.map(r=>key(r.entry)));
 for(const {entry} of rows){
  const u=sourceKey(entry.sourceUrl);
  if(!u)continue;
  if(!urls.has(u))urls.set(u,[]);
  urls.get(u).push(key(entry));
 }
 const refs=new Map();
 for(const {entry,annotation} of rows){
  const id=key(entry),origin=sourceKey(annotation.originUrl),items=[];
  if(origin){
   const candidates=(urls.get(origin)??[]).filter(k=>k!==id).sort();
   const status=candidates.length>1?'ambiguous':candidates.length?'candidate':
    origin===sourceKey(entry.sourceUrl)?'same-document':'missing';
   items.push({kind:'citation',status,candidates});
  }
  if(entry.kind==='ai_response'&&entry.related){
   const parent=key(entry.related),found=keys.has(parent);
   items.push({kind:'ai-parent',status:found?'candidate':'missing',parent,candidates:found?[parent]:[]});
  }
  refs.set(id,items);
 }
 // Traverse only unambiguous direct links. Do not promote any candidate
 // to an authenticated origin, even if the chain has a single endpoint.
 const graph=new Map([...refs].map(([id,items])=>[id,items.filter(x=>x.status==='candidate').map(x=>x.candidates[0])]));
 for(const [id,items] of refs)for(const item of items){
  if(item.status!=='candidate')continue;
  const pending=[...item.candidates],seen=new Set();
  while(pending.length){
   const k=pending.pop();
   if(k===id){item.status='cycle';break;}
   if(seen.has(k))continue;
   seen.add(k);pending.push(...graph.get(k));
  }
 }
 return refs;
}
