import {compareTechnicalPatterns} from './technical-patterns.mjs';
export const ADVANCED_PATTERN_FACTORS=Object.freeze([
 ['price','주가 흐름',true],['moving-average','이동평균선',true],['volume','거래량',true],
 ['macro','경제환경',false],['wave','파동 구조 (3% 전환 순서)',true],['derivatives','파생상품 수급',false],['institution-cycle','기관 경영주기 (달력 경계만)',true],['institution-flow','기관 투자동향',false]
].map(([id,label,connected])=>Object.freeze({id,label,connected})));
export function compareAdvancedPatternFactors(features,selected,options){
 if(!Array.isArray(selected)||!selected.length||new Set(selected).size!==selected.length||selected.some(x=>!ADVANCED_PATTERN_FACTORS.some(r=>r.id===x)))throw Error('고급 비교 조건 한 개 이상 선택');
 const missing=ADVANCED_PATTERN_FACTORS.filter(x=>selected.includes(x.id)&&!x.connected).map(x=>x.id);
 if(missing.length)return {status:'UNCONNECTED_FACTORS',selected:[...selected],missing,matches:[],statistics:null};
 return {...compareTechnicalPatterns(features,{...options,method:'technical',selectedFactors:selected}),selected:[...selected],missing:[]};
}
