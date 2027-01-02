import {jointCoverage,jointText,gapText} from './joint-coverage.mjs';
import {proposal,models,minimumCases,horizons} from '../analysis/phase25-market-forecast.mjs';
import {minimumComparisons,trackerDefinitions} from './tracker-model.mjs';
import {validBalance} from './case-balance.mjs';

// Reserve the current pattern first. Every historical match, including
// its full outcome, occupies a disjoint interval even before filtering.
export function historyFloor(h,n){
 if(!horizons.includes(h)||!Number.isSafeInteger(n)||n<0)return;
 const w=proposal.window,required=Math.max(minimumCases[h],minimumComparisons(minimumCases[h]));
 const floor=w+required*(w+h);
 return {required,floor,capacity:Math.max(0,Math.floor((n-w)/(w+h))),short:Math.max(0,floor-n)};
}

const labels=new Map(trackerDefinitions.map(d=>[d.id,d.label]));
export function inputDepth(r){
 if(r.model!==models.consensus||r.inputConflict||!validBalance(r)||!horizons.includes(r.horizon)||
    !Array.isArray(r.comparisons)||!Array.isArray(r.inputs)||r.comparisons.length!==r.inputs.length||!Array.isArray(r.evidence)||r.inputs.length<2||r.inputs.length!==r.evidence.length||
    new Set(r.inputs).size!==r.inputs.length)return;
 const n=r.caseBalance.n,minimum=minimumComparisons(n);
 if(n<minimumCases[r.horizon]||n>30)return;
 const partial=[];
 for(const [i,v] of r.evidence.entries()){
  const count=r.comparisons[i];
  if(!v||v.id!==r.inputs[i]||!labels.has(v.id)||!Number.isSafeInteger(count)||count<minimum||count>n)return;
  if(count<n)partial.push(labels.get(v.id)+' '+count+'/'+n+'건');
 }
 return {n,minimum,partial,joint:jointCoverage(r.inputs,r.comparisons,r.caseMasks,n)};
}
export function weakestCases(r,d=inputDepth(r)){
 if(!d?.joint||!d.partial.length||r.windowCheck===undefined||!Array.isArray(r.caseWindows)||r.caseWindows.length!==d.n)return '';
 const sizes=r.caseWindows.map((_,i)=>r.caseMasks.filter(mask=>mask&(1<<i)).length);
 const min=Math.min(...sizes);
 const entries=r.caseWindows.filter((_,i)=>sizes[i]===min).sort((a,b)=>b[1].localeCompare(a[1]));
 const [start,end]=entries[0];
 return '비교 지표 최소 '+min+'/'+r.inputs.length+'개 · 해당 사례 '+entries.length+'건 · 최근 '+start+' ~ '+end;
}
export function depthText(r){
 const d=inputDepth(r);
 if(!d)return '';
 const weak=weakestCases(r,d);
 return '방향 가중 최소 '+d.minimum+'건 · '+(d.joint?[jointText(d.joint),gapText(d.joint)].filter(Boolean).join(' · ')+' · ':'')+(d.partial.length?'일부 사례에만 입력된 지표 '+d.partial.join(' · ')+' · 누락 사례는 중립 처리'+(weak?' · '+weak:''):'모든 지표가 '+d.n+'건 전부 비교 가능');
}

// Diagnostic only. Do not disqualify a forecast or change any weights.
export function jointShort(r){
 const d=inputDepth(r);
 return !!d?.joint&&d.joint.complete<d.minimum;
}
