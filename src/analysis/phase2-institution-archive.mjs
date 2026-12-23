// Offline append-only research archive. No storage, network, or verified source claims.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {readTargetDisplayPacket} from './phase2-institution-outlook.mjs';
import {readInvestorPacket} from './phase2-investor-filings.mjs';
const req=(ok,m)=>{if(!ok)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const str=(x,n=160)=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=n;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,159}$/.test(x);
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const scope=r=>canonical([r.groupId,r.institution,r.ticker,r.target,r.precision,r.scenario,r.unit,r.unit==='return_pct'?r.baseDate:null,r.unit==='return_pct'?r.baseValue:null]);
export const ARCHIVE_FORMAT='INVESTLAB_INSTITUTION_ARCHIVE_LOCAL_V1';
export function reviewInstitutionArchive(packet,{consent=false,asOf}={}){
 const cutoff=instant(asOf);
 req(consent===true&&cutoff!==null&&exact(packet,['format','entries'])&&packet.format===ARCHIVE_FORMAT&&Array.isArray(packet.entries)&&packet.entries.length<=200,'보존 자료 형식·동의 오류');
 const by=new Map(),identities=new Set(),children=new Map(),entries=[];
 for(const e of packet.entries){
  req(exact(e,['id','kind','previousId','revisionType','recordedAt','reference','payload'])&&id(e.id)&&!by.has(e.id)&&['statement','13f'].includes(e.kind)&&str(e.reference,500)&&instant(e.recordedAt)!==null&&instant(e.recordedAt)<=cutoff,'보존 항목 오류');
  let p,sourceTime,identity;
  if(e.kind==='statement'){
   [p]=readTargetDisplayPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[e.payload]},{consent:true,asOf}).display;
   req(p,'조회 시각 이후의 발표자료');
   sourceTime=instant(p.publishedAt);identity='statement:'+p.id;
   req(e.previousId===null?e.revisionType==='initial-supplied':e.revisionType==='declared-revision','전망 이력 유형 오류');
  }else{
   p=readInvestorPacket(e.payload,{consent:true,asOf});
   req(p.format==='INVESTLAB_13F_LOCAL_V1','13F만 지원');
   sourceTime=instant(p.acceptedAt);identity='13f:'+p.cik+':'+p.accession;
   req(e.previousId===null?p.form==='13F-HR'&&e.revisionType==='original-supplied':p.form==='13F-HR/A'&&['restatement-declared','additional-declared','unknown-amendment'].includes(e.revisionType),'13F 개정 유형 오류');
  }
  req(sourceTime<=instant(e.recordedAt)&&!identities.has(identity),'수집 시점 또는 원자료 중복');
  if(e.previousId!==null){
   const prev=by.get(e.previousId);
   req(prev&&prev.kind===e.kind&&!children.has(e.previousId)&&prev.sourceTime<sourceTime&&instant(prev.recordedAt)<=instant(e.recordedAt),'선행 원본·개정 순서 또는 분기 충돌');
   req(e.kind==='statement'?scope(prev.payload)===scope(p):prev.payload.cik===p.cik&&prev.payload.period===p.period,'동일 전망 범위 또는 13F 기관·분기 필요');
   children.set(e.previousId,e.id);
  }
  const row={...structuredClone(e),sourceTime};by.set(e.id,row);identities.add(identity);entries.push(row);
 }
 const roots=entries.filter(e=>e.previousId===null).map(e=>{
  const versions=[];let cur=e;
  while(cur){versions.push(cur.id);cur=by.get(children.get(cur.id));}
  return {rootId:e.id,kind:e.kind,versionIds:versions,latestSuppliedId:versions.at(-1),amendmentReconciled:false};
 });
 // Separate declared chains with the same exact forecast scope are review
 // candidates, not proof of one original or of a missing revision relation.
 const statementScopes=new Map();
 for(const root of roots.filter(r=>r.kind==='statement')){
  const first=by.get(root.rootId),k=scope(first.payload),list=statementScopes.get(k)??[];list.push(root);statementScopes.set(k,list);
 }
 const statementLineageReview=[...statementScopes.values()].filter(list=>list.length>1).map(list=>{
  const slots=new Map();
  for(const root of list)for(const archiveId of root.versionIds){const e=by.get(archiveId),a=slots.get(e.sourceTime)??[];a.push({rootId:root.rootId,archiveId,statementId:e.payload.id});slots.set(e.sourceTime,a);}
  return {rootIds:list.map(r=>r.rootId).sort(),entryCount:list.reduce((n,r)=>n+r.versionIds.length,0),sameTimeSlots:[...slots.entries()].filter(([,a])=>a.length>1).sort((a,b)=>a[0]-b[0]).map(([time,entries])=>({publishedAt:new Date(time).toISOString(),entries:entries.sort((a,b)=>a.archiveId.localeCompare(b.archiveId))})),lineageVerified:false,merged:false};
 });
 return {packet:{format:ARCHIVE_FORMAT,entries:entries.map(({sourceTime,...e})=>e)},roots,statementLineageReview,entryCount:entries.length,sourceVerified:false,rightsVerified:false,firstAvailableVerified:false,completeHistoryVerified:false,amendmentsMerged:false,serverSaved:false,modelEligible:false};
}
export function appendInstitutionArchive(packet,incoming,opts){
 const prior=reviewInstitutionArchive(packet,opts).packet;
 req(Array.isArray(incoming)&&incoming.length<=200,'추가 자료 범위 오류');
 const by=new Map(prior.entries.map(e=>[e.id,e]));const next=structuredClone(prior);let duplicates=0;
 for(const e of incoming){
  req(e&&id(e.id),'추가 항목 식별 오류');
  if(by.has(e.id)){req(canonical(by.get(e.id))===canonical(e),'동일 ID 내용 충돌');duplicates++;continue;}
  const copy=structuredClone(e);next.entries.push(copy);by.set(e.id,copy);
 }
 return {...reviewInstitutionArchive(next,opts),duplicates};
}
