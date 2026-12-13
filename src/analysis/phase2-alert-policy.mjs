// D2 pure decision contract. No sending, persistence or browser side effects.
// The server must atomically claim a user/KST-day before showing a popup.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&parseResearchInstant(d+'T00:00:00Z')!==null;
export function kstAlertDay(now){
 const ms=parseResearchInstant(now);if(ms===null)throw Error('알림 시각 오류');
 return new Date(ms+9*3600000).toISOString().slice(0,10);
}
export function alertView({userId,now,notices,receipt=null,readVersions=[]}){
 if(typeof userId!=='string'||!userId.trim()||!Array.isArray(notices)||!Array.isArray(readVersions))throw Error('알림 입력 오류');
 const day=kstAlertDay(now),cutoff=parseResearchInstant(now);
 if(receipt!==null&&(receipt.userId!==userId||!validDay(receipt.day)||receipt.day>day||!['shown','acknowledged'].includes(receipt.state)))throw Error('팝업 기록 오류');
 const byId=new Map(),seen=new Set();
 for(const n of notices){
  if(!n||typeof n.id!=='string'||!n.id.trim()||!Number.isSafeInteger(n.version)||n.version<1||!['important','warning','general'].includes(n.priority)||!['active','resolved'].includes(n.status)||parseResearchInstant(n.publishedAt)===null)throw Error('알림 자료 오류');
  if(parseResearchInstant(n.publishedAt)>cutoff)continue;
  const key=JSON.stringify([n.id,n.version]);if(seen.has(key))throw Error('중복 알림 버전');seen.add(key);
  if(!byId.has(n.id)||byId.get(n.id).version<n.version)byId.set(n.id,n);
 }
 const reads=new Set(readVersions.filter(r=>r?.userId===userId).map(r=>JSON.stringify([r.id,r.version])));
 const latest=[...byId.values()].sort((a,b)=>parseResearchInstant(b.publishedAt)-parseResearchInstant(a.publishedAt)||a.id.localeCompare(b.id));
 const unread=latest.filter(n=>!reads.has(JSON.stringify([n.id,n.version])));
 const warnings=latest.filter(n=>n.status==='active'&&['important','warning'].includes(n.priority));
 const important=unread.filter(n=>n.status==='active'&&n.priority==='important');
 const canClaim=important.length>0&&receipt?.day!==day;
 return {day,unreadCount:unread.length,latest,warnings,popupCandidates:canClaim?important:[],
  requestServerClaim:canClaim,showPopup:false,sendEmail:false};
}
