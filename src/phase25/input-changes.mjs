import {inputGroups,groupNames} from './input-breadth.mjs';
import {issuedRoles} from './model-roles.mjs';
import {lateIssue,previousIssue} from './records.mjs';

// Input records come from readIssues, after first-issue conflict resolution.
// Never skip an intervening issue merely because its snapshot is unavailable.
export function inputChanges(records,current){
 if(!current||lateIssue(current))return null;
 const prior=previousIssue(records,current);
 if(!prior)return null;
 const before=issuedRoles(prior),after=issuedRoles(current);
 if(!before||!after)return null;
 const previous=new Map(before.map(v=>[v.id,v]));
 const transitions=after.filter(v=>previous.get(v.id).role!==v.role).map(v=>({...v,prior:previous.get(v.id)}));
 const oldGroups=inputGroups(prior.directIds),newGroups=inputGroups(current.directIds);
 return {pinned:current.previousIssue!==undefined,from:prior.date,to:current.date,lost:oldGroups.filter(k=>!newGroups.includes(k)),
  added:transitions.filter(v=>v.role==='직접 입력'),
  reclassified:transitions.filter(v=>v.role!=='직접 입력'&&v.prior.role!=='직접 입력'),
  removed:transitions.filter(v=>v.prior.role==='직접 입력')};
}
export function changeLabel({pinned,from,to,added,removed,lost=[]}){
 const names=rows=>rows.map(r=>r.label+(r.prior?' ('+r.prior.role+' → '+r.role+')':'')).join(' · ');
 return [pinned?'발행 때 고정한 기준':'기존 기록 순서 기준',from+' → '+to,lost.length&&'직접 입력이 사라진 지표군 '+groupNames(lost),added.length&&'추가 '+names(added),removed.length&&'제외 '+names(removed),
  !added.length&&!removed.length&&'직접 입력 구성 동일'].filter(Boolean).join(' · ');
}

export function comparisonWait(issue){
 if(issue.previousConflict)return '직전 발행 기준 충돌 · 입력 비교 보류';
 if(issue.previousIssue===null)return '저장 당시 직전 사전 발행 없음';
 if(issue.previousIssue)return '저장 당시 직전 발행 원본 또는 지표 기록 확인 필요';
 return '최신 종가와 일치하는 사전 발행 및 직전 발행의 지표 기록 대기';
}
