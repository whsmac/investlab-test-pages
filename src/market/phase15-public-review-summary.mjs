// Public reference and staged candidates are supplemental display only.
// Never mutate update ledger, account receipt, daily check or acceptance state.
import {CDX_PUBLIC_DAILY as CDX} from './phase15-cdx-public-daily.mjs';
import {FNG_PUBLIC as FNG} from './phase15-fng-public-reference.mjs';
import {FINRA_REFERENCE as FINRA} from './phase15-finra-reference.mjs';
import {MEMORY_SPOT as MEMORY} from './phase15-memory-spot-reference.mjs';
const cap='계정 저장/정기수집 성공과 별도';
export function publicReviewSummary(id,{reviewReader,fngReader}={}){
 let base,feed;
 if(['cdx_ig','cdx_hy'].includes(id)){
  feed='cdx-note';base='공개 거래 보고 '+CDX.asOf+' · '+(id==='cdx_hy'?'가격 보고/등가 스프레드 추정':'스프레드 보고');
 }else if(id==='fear_greed'){
  feed='fng-source';const r=fngReader?.status()?.current||FNG;
  base='Alternative.me 공개 보고 '+r.asOf+' · '+r.value+'포인트';
 }else if(id==='margin_debt'){
  feed='finra';base='FINRA 공개 원표 '+FINRA.rows[0][0]+' · 보고';
 }else if(['dram_price','nand_price'].includes(id)){
  feed='memory-spot';base=MEMORY.groups.filter(g=>g.id===id).map(g=>g.board+' '+g.asOf).join(' / ')+' · 공개 호가 보고';
 }else return null;
 const v=reviewReader?.view(feed),d=v?.data;
 let detail='';
 if(d){
  if(feed==='cdx-note')detail='공개 보도 후보 '+d.asOf+(d.status==='revision-review'?' · 수정/불일치 검토':'');
  else if(feed==='fng-source')detail='공개 API 후보 '+d.asOf+(d.status==='same-date-conflict'?' · 동일일 충돌':d.status==='gap-review'?' · 공백 검토':'');
  else if(feed==='finra'){const months=[...d.additions.map(r=>r[0]),...d.revisions.map(r=>r.month)].sort();detail='FINRA 후보 '+(months.at(-1)||'기준월 미확인')+(d.gap?' · 공백 검토':'')+(d.olderReports?.length?' · 이전 기준월 재공표 '+d.olderReports.length+'판 별도 보류':'');}
  else {const groups=d.groups.filter(g=>g.id===id);if(groups.length)detail=groups.map(g=>g.board+' 후보 '+g.asOf+(g.status==='revision-review'?' · 수정 검토':'')).join(' / ');}
 }
 return base+' · '+cap+(detail?' · '+detail+' · 미대조':'')+(v?.status==='error'?' · 후보 읽기 오류 (기존 참고값 유지)':'');
}
