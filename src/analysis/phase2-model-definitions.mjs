// Approved research configurations from requirement 16, 24-1/2.
// These describe intended profiles, NOT deployed engines or validated weights.
// IDs are local registry keys, not the existing v1-v5 benchmark versions.
const rows=[
 ['A','기술적 분석',100,0,0,0],
 ['B','거시경제 결합',75,25,0,0],
 ['C','파동 분석 결합',75,0,25,0],
 ['D','종합 분석',50,25,25,0],
 ['E','파생상품 수급 결합',60,0,0,40],
 ['F','종합 확장 분석',40,20,15,25]
];
export const RESEARCH_MODEL_DEFINITIONS=Object.freeze(rows.map(([id,label,technical,macro,wave,derivatives])=>Object.freeze({
 id,label,weights:Object.freeze({technical,macro,wave,derivatives}),
 definitionVersion:'approved-initial-20261213',implementationVerified:false,performanceVerified:false,modelEligible:false
})));
export function researchModelDefinition(id){
 return RESEARCH_MODEL_DEFINITIONS.find(r=>r.id===id)??null;
}

// Compare the existing local factorial policy without replacing its algorithms.
export function describeLocalModelCoverage(policy){
 return RESEARCH_MODEL_DEFINITIONS.map(d=>{
  const actual=policy?.models&&Object.hasOwn(policy.models,d.id)?policy.models[d.id]:null;
  const expected=[d.weights.technical,d.weights.macro,d.weights.wave].map(v=>v/100);
  const matched=d.weights.derivatives===0&&Array.isArray(actual)&&actual.length===3&&actual.every((v,i)=>v===expected[i]);
  return {...d,localResearchStatus:matched?'configuration-matches':actual?'configuration-review':'not-connected-to-local-factorial',localPolicyVersion:matched?policy.version:null};
 });
}
