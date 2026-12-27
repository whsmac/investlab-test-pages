// D07 Board-only summaries. Private research editions, never delivery or external UI fetch.
import {FED_BRIEF_RECEIPTS} from './phase15-fed-briefing-receipts.mjs';
import {SEP_REUSE,projectExistingSep} from './phase15-sep-reuse.mjs';
const text=(x,n)=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=n;
const utc=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(x)&&Number.isFinite(Date.parse(x));
const check=x=>{if(!x)throw Error('연준 브리핑 판본·원천 확인 실패');};
export const BOARD_RIGHTS='https://www.federalreserve.gov/disclaimer.htm';
export const BOARD_FEEDS=Object.freeze({policy:'https://www.federalreserve.gov/feeds/press_monetary.xml',speech:'https://www.federalreserve.gov/feeds/speeches.xml'});
export function validBoardBrief(p){
 const policy=/^https:\/\/www\.federalreserve\.gov\/newsevents\/pressreleases\/monetary\d{8}[a-z]\.htm$/;
 const speech=/^https:\/\/www\.federalreserve\.gov\/newsevents\/speech\/[a-z]+\d{8}[a-z]\.htm$/;
 return p?.format==='INVESTLAB_PHASE15_BOARD_BRIEF_V1'&&p.sectionId==='fed_briefing'&&p.scope==='private-descriptive-only'&&p.source==='Federal Reserve Board'&&p.rightsUrl===BOARD_RIGHTS&&p.estimated===false&&p.modelEligible===false&&p.historicalPointInTimeEligible===false&&p.firstAvailableVerified===false&&utc(p.publishedAt)&&utc(p.collectedAt)&&Date.parse(p.publishedAt)<=Date.parse(p.collectedAt)&&p.asOf===p.publishedAt.slice(0,10)&&text(p.title,240)&&text(p.summary,2000)&&/[가-힣]/.test(p.summary)&&
 ((p.category==='policy-speech'&&speech.test(p.sourceUrl)&&p.releaseUrl===p.sourceUrl&&p.feedUrl===BOARD_FEEDS.speech&&p.opinion==='speaker-not-committee')||(p.category==='fomc-minutes'&&/^https:\/\/www\.federalreserve\.gov\/monetarypolicy\/fomcminutes\d{8}\.htm$/.test(p.sourceUrl)&&policy.test(p.releaseUrl)&&p.feedUrl===BOARD_FEEDS.policy&&p.opinion==='historical-meeting')||(p.category==='policy-statement'&&policy.test(p.sourceUrl)&&p.releaseUrl===p.sourceUrl&&p.feedUrl===BOARD_FEEDS.policy&&p.opinion==='committee')||(p.category==='policy-release'&&policy.test(p.sourceUrl)&&p.releaseUrl===p.sourceUrl&&p.feedUrl===BOARD_FEEDS.policy&&p.opinion==='board-release'));
}
export const briefIdentity=p=>[p.category,p.title,p.sourceUrl,p.releaseUrl,p.feedUrl,p.publishedAt,p.summary,p.opinion];
export async function briefDigest(p){
 const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(briefIdentity(p))));return Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function projectBoardBriefs(docs,{ownerId,manifest=FED_BRIEF_RECEIPTS,now=new Date()}={}){
 check(typeof ownerId==='string'&&ownerId&&Array.isArray(docs)&&Array.isArray(manifest)&&docs.length===manifest.length&&new Set(manifest.map(k=>k.key)).size===manifest.length);
 const output=[];
 for(const k of manifest){
  const rows=docs.filter(d=>d?.document_key===k.key);check(rows.length===1);const d=rows[0],p=d.payload;
  check(d.user_id===ownerId&&d.module==='research_reference'&&d.revision===1&&validBoardBrief(p)&&p.sourceUrl===k.url&&p.releaseUrl===k.releaseUrl&&p.publishedAt===k.publishedAt&&p.collectedAt===k.collectedAt&&p.version===k.version&&Date.parse(p.collectedAt)<=+now&&await briefDigest(p)===k.version);
  output.push({category:p.category,title:p.title,summary:p.summary,sourceUrl:p.sourceUrl,publishedAt:p.publishedAt,collectedAt:p.collectedAt,version:p.version,opinion:p.opinion});
 }
 return output.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));
}
const getOwner=async c=>{const r=await c.auth.getUser();check(!r.error&&typeof r.data?.user?.id==='string'&&/^[a-f0-9-]{36}$/i.test(r.data.user.id)&&r.data.user.is_anonymous!==true);return r.data.user.id;};
export function createBoardBriefReader({getClient,onChange=()=>{},manifest=FED_BRIEF_RECEIPTS,sepManifest=SEP_REUSE}={}){
 let epoch=0,items=[],sep=null,sepStatus='미조회',coverage=null,status='inactive',message='본인 연구 보관 브리핑 읽기 전용';
 function clear(reason='본인 브리핑 조회 해제'){++epoch;items=[];sep=null;sepStatus='미조회';coverage=null;status='inactive';message=reason;onChange();}
 async function open({consent=false}={}){
  if(!consent)return false;clear('인증 확인 중');const token=epoch;status='checking';onChange();
  try{
   const c=await getClient();if(token!==epoch)return false;const owner=await getOwner(c);if(token!==epoch)return false;
   const keys=[...manifest.map(k=>k.key),sepManifest.key],docs=[];check(new Set(keys).size===keys.length);
   for(let i=0;i<keys.length;i+=20){const part=keys.slice(i,i+20);const r=await c.from('investlab_phase2_documents').select('user_id,module,document_key,revision,payload').eq('user_id',owner).eq('module','research_reference').in('document_key',part).limit(part.length+1);if(token!==epoch)return false;check(!r.error&&Array.isArray(r.data)&&r.data.length<=part.length&&new Set(r.data.map(d=>d.document_key)).size===r.data.length&&r.data.every(d=>part.includes(d?.document_key)&&d.user_id===owner&&d.module==='research_reference'));docs.push(...r.data);}
   const result=[];
   for(const entry of manifest){
    const doc=docs.find(d=>d.document_key===entry.key);
    if(!doc)continue;
    try{result.push(...await projectBoardBriefs([doc],{ownerId:owner,manifest:[entry]}));}catch{/* Failed integrity check: never show that edition. */}
    if(token!==epoch)return false;
   }
   result.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));
   let existingSep=null;try{existingSep=await projectExistingSep(docs.find(d=>d.document_key===sepManifest.key),{ownerId:owner,manifest:sepManifest});}catch{/* Existing summaries still usable if SEP is missing or invalid. */}
   if(token!==epoch)return false;
   check(await getOwner(c)===owner);if(token!==epoch)return false;
   check(result.length>0||existingSep!==null);
   items=result;sep=existingSep;sepStatus=sep?'기존 SEP 보관판 확인':'기존 SEP 보관판 미복원/검증 실패';
   coverage={expected:manifest.length,restored:result.length,sepRestored:!!sep};
   status=result.length===manifest.length&&sep?'ready':'partial';
   message='본인 공식 Board 보관 요약 '+result.length+'/'+manifest.length+'건 복원 · '+(status==='partial'?'일부 보관판 미복원/검증 실패 · ':'')+'선택 자료, 전체 브리핑 이력 아님';
   onChange();return true;
  }catch{if(token===epoch)clear('본인 인증 또는 보관 요약 조회 실패');return false;}
 }
 return {open,clear,view:()=>({items:items.slice(),sep,sepStatus,coverage:coverage&&{...coverage},status,message})};
}
