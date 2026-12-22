import {source as checkFedUrl} from './phase2-fed-member-history.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';

export const FED_AI_FORMAT='INVESTLAB_FED_AI_LOCAL_V1';
const exact=(o,fields)=>o&&Object.keys(o).length===fields.length&&fields.every(k=>Object.hasOwn(o,k));
const requireValue=(ok,message)=>{if(!ok)throw Error(message);};
const text=(s,n)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=n;
export function reviewFedAi(p,{consent=false,asOf}={}){
 const cut=instant(asOf);
 requireValue(consent===true&&cut!==null,'기준시각과 이용조건을 확인하세요.');
 requireValue(exact(p,['format','records'])&&p.format===FED_AI_FORMAT&&Array.isArray(p.records)&&p.records.length<=500,'연준 AI 기록 형식을 확인하세요.');
 const seen=new Set(),rows=[];
 for(const r of p.records){
  requireValue(exact(r,['kind','title','sourceUrl','publishedAt','availableAt','claim'])&&['organization','report','speech'].includes(r.kind)&&text(r.title,200)&&text(r.claim,800),'자료 종류와 제목, 주장 내용을 확인하세요.');
  checkFedUrl(r.sourceUrl,'user-supplied-unverified');
  const u=new URL(r.sourceUrl);
  requireValue(!u.port&&u.pathname!=='/','공식 자료의 개별 주소가 필요합니다.');
  for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);
  u.searchParams.sort();
  const pub=instant(r.publishedAt),available=instant(r.availableAt);
  requireValue(pub!==null&&available!==null&&available>=pub,'발표·가용시각과 시간대를 확인하세요.');
  const key=JSON.stringify([u.hostname.replace(/^www\./,''),u.pathname.replace(/\/$/,''),u.search,pub]);
  requireValue(!seen.has(key),'같은 주소와 발표시각의 기록이 이미 있습니다.');
  seen.add(key);
  if(available<=cut)rows.push({...r});
 }
 rows.sort((a,b)=>instant(b.availableAt)-instant(a.availableAt)||instant(b.publishedAt)-instant(a.publishedAt));
 return {rows,withheld:p.records.length-rows.length,sourceVerified:false,organizationVerified:false,modelEligible:false};
}
