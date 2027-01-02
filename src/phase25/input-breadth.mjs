import {GROUPS} from '../market/phase15-registry.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {issuedRoles} from './model-roles.mjs';

const groups=new Map(trackerDefinitions.map(d=>[d.id,d.group]));
const names=new Map(GROUPS);
export function inputGroups(ids){
 const keys=new Set(ids.map(id=>groups.get(id)));
 if(keys.has(undefined)||new Set(ids).size!==ids.length)throw Error('트래커 입력 목록 확인');
 return [...keys];
}
export function groupNames(ids){
 return ids.map(id=>names.get(id)).join(' · ');
}
export function breadthSummary(samples){
 if(!samples.length)return null;
 const counts=samples.map(s=>s.ids.length);
 const sizes=samples.map(s=>inputGroups(s.ids).length);
 const span=values=>{
  const v=[...values].sort((a,b)=>a-b);
  return [v[0],(v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2,v.at(-1)];
 };
 return {n:samples.length,inputs:span(counts),groups:span(sizes)};
}
export function breadthText(summary){
 return '동시 직접 입력 '+summary.inputs.join(' / ')+'개 · 지표군 '+summary.groups.join(' / ')+'개 (최소 / 중앙 / 최대)';
}
export function issuedBreadth(records,receipts){
 const samples=[],settled=[];
 for(const record of records){
  if(!issuedRoles(record))continue;
  const sample={ids:record.directIds};
  samples.push(sample);
  if(receipts.get(record)?.status==='일치')settled.push(sample);
 }
 return {all:breadthSummary(samples),settled:breadthSummary(settled)};
}
