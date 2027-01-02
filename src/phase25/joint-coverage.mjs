import {GROUPS} from '../market/phase15-registry.mjs';
import {trackerDefinitions} from './tracker-model.mjs';

const groupOf=new Map(trackerDefinitions.map(d=>[d.id,d.group]));

// One bit per historical match (at most 30). Zero change is a valid
// comparison. Absent or incompatible observations have no bit set.
export function jointCoverage(ids,counts,masks,n){
 if(!Number.isInteger(n)||n<1||n>30||!Array.isArray(ids)||!Array.isArray(counts)||
    !Array.isArray(masks)||ids.length!==counts.length||masks.length!==ids.length||
    new Set(ids).size!==ids.length)return;
 const groups=new Map(),sizes=Array(n).fill(0);
 for(const [i,id] of ids.entries()){
  const key=groupOf.get(id),mask=masks[i];
  if(!key||!Number.isInteger(mask)||mask<1||mask>=2**n)return;
  let count=0;
  for(let j=0;j<n;j++)if(mask&(1<<j)){sizes[j]++;count++;}
  if(count!==counts[i])return;
  groups.set(key,(groups.get(key)??0)|mask);
 }
 if(groups.size<2)return;
 const breadth=sizes.map((_,i)=>[...groups.values()].filter(mask=>mask&(1<<i)).length);
 const gaps={};
 for(const [key,mask] of groups){
  const missing=sizes.filter((_,i)=>!(mask&(1<<i))).length;
  if(missing)gaps[key]=missing;
 }
 return {n,gaps,groups:groups.size,min:Math.min(...breadth),complete:breadth.filter(k=>k===groups.size).length,
  thin:breadth.filter(k=>k<2).length,all:sizes.filter(k=>k===ids.length).length};
}
export function jointText(v){
 return v?'같은 사례에서 방향 입력 전부 비교 '+v.all+'/'+v.n+'건 · '+v.groups+'개 지표군별로 하나 이상 비교 '+v.complete+'건 · 최소 '+v.min+'개 지표군 · 2개 미만 '+v.thin+'건':'';
}

export function gapText(joint){
 if(!joint?.gaps)return '';
 const rows=GROUPS.filter(([id])=>joint.gaps[id]).map(([id,name])=>name+' '+joint.gaps[id]+'건');
 return rows.length?'비교 가능한 방향 입력이 없던 사례 · '+rows.join(' / ')+' · 한 사례가 여러 군에 포함될 수 있음':'';
}
