import {patternEvidenceFilter} from './phase2-pattern-evidence-filter.mjs';
import {compareTechnicalPatterns} from './technical-patterns.mjs';
export const ADVANCED_PATTERN_FACTORS=Object.freeze([
 ['price','주가 흐름',true],['moving-average','이동평균선',true],['volume','거래량',true],
 ['macro','경제환경 (연결된 금리·유동성·신용)',true],['wave','파동 구조 (3% 전환 순서)',true],['derivatives','파생상품 수급 (선물·옵션·레버리지)',true],['institution-cycle','기관 경영주기 (달력·평가월)',true],['institution-flow','기관 투자동향 (보유 수량·누적 순유입액)',true]
].map(([id,label,connected])=>Object.freeze({id,label,connected})));
export function compareAdvancedPatternFactors(features,selected,options){
 if(!Array.isArray(selected)||!selected.length||new Set(selected).size!==selected.length||selected.some(x=>!ADVANCED_PATTERN_FACTORS.some(r=>r.id===x)))throw Error('고급 비교 조건 한 개 이상 선택');
 const missing=ADVANCED_PATTERN_FACTORS.filter(x=>selected.includes(x.id)&&(!x.connected||(x.id==='institution-flow'&&!options?.evidence?.flow)||(x.id==='macro'&&!options?.evidence?.risk)||(x.id==='derivatives'&&!(options?.evidence?.ratio?options.evidence.position:options?.evidence?.derivatives)))).map(x=>x.id);
 if(missing.length)return {status:'UNCONNECTED_FACTORS',selected:[...selected],missing,matches:[],statistics:null};
 const evidenceFilter=selected.some(x=>x==='macro'||x==='derivatives'||x==='institution-flow')?patternEvidenceFilter(features,selected,{...options.evidence,ticker:options.ticker}):null;
 return {...compareTechnicalPatterns(features,{...options,evidenceFilter,method:'technical',selectedFactors:selected}),selected:[...selected],missing:[]};
}
