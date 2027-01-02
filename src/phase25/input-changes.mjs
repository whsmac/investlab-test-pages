import {inputGroups,groupNames} from './input-breadth.mjs';
import {issuedRoles} from './model-roles.mjs';
import {lateIssue} from './records.mjs';

// Input records come from readIssues, after first-issue conflict resolution.
// Never skip an intervening issue merely because its snapshot is unavailable.
export function inputChanges(records,current){
 if(!current||lateIssue(current))return null;
 const prior=records.filter(r=>r.symbol===current.symbol&&r.model===current.model&&
  r.horizon===current.horizon&&r.date<current.date&&!lateIssue(r))
  .sort((a,b)=>b.date.localeCompare(a.date))[0];
 if(!prior||prior.created>=current.created)return null;
 const before=issuedRoles(prior),after=issuedRoles(current);
 if(!before||!after)return null;
 const direct=new Set(prior.directIds);
 const oldGroups=inputGroups(prior.directIds),newGroups=inputGroups(current.directIds);
 return {from:prior.date,to:current.date,lost:oldGroups.filter(k=>!newGroups.includes(k)),
  added:after.filter(v=>v.role==='직접 입력'&&!direct.has(v.id)),
  removed:after.filter(v=>v.role!=='직접 입력'&&direct.has(v.id))};
}
export function changeLabel({from,to,added,removed,lost=[]}){
 const names=rows=>rows.map(r=>r.label).join(' · ');
 return [from+' → '+to,lost.length&&'직접 입력이 사라진 지표군 '+groupNames(lost),added.length&&'추가 '+names(added),removed.length&&'제외 '+names(removed),
  !added.length&&!removed.length&&'직접 입력 구성 동일'].filter(Boolean).join(' · ');
}
