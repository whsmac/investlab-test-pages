import {TOP_PATTERNS} from '../src/analysis/phase2-pattern-claims.mjs';
const h='a'.repeat(64),day=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),patterns=TOP_PATTERNS.map(x=>x[0]);
function packet(){
 const windows=[],observations=[],signals=[];
 for(const [k,i] of [1,8,15,22].entries()){
  const anchor=day(i),issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z',sessions=[1,2,3,4,5].map(n=>day(i+n));
  windows.push({anchor,issuedAt,inputAvailableThrough,sessions});
  const values=k%2===0?[100,105,89,92,95,98]:[100,101,102,103,104,105];
  observations.push(...[anchor,...sessions].map((date,n)=>({date,close:values[n],availableAt:date+'T21:00:00Z',sourceRef:'fixture'})));
  signals.push(...patterns.map((pattern,j)=>({id:'s'+k+'-'+j,anchor,pattern,definitionHash:h,state:k<2,publishedAt:anchor+'T20:00:00Z',availableAt:inputAvailableThrough,sourceUrl:'https://example.org/'+pattern,sourceVersion:'v1',evidenceHash:h})));
 }
 return {format:'INVESTLAB_TOP_PATTERN_COHORT_LOCAL_V1',classification:'synthetic',plan:{ticker:'NDX',horizon:5,dropPct:10,windows,definitionHashes:Object.fromEntries(patterns.map(p=>[p,h])),sourceRef:'fixture',lockedAt:'2023-12-01T00:00:00Z'},observations,signals}
}
export {packet,day};
