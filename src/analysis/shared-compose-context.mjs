// Only fixed module identity and explicitly public index selection cross pages.
export const SHARED_MODULES=Object.freeze({
 '01':'내 투자현황','02':'투자성과 분석','03':'가상거래 시뮬레이터','04':'실시간 투자전략 추적','05':'기업 투자분석','06':'시장 동향','07':'계좌·매매 기록 관리','08':'시장 종합현황','09':'과거 유사패턴 연구','10':'시장 구조·중장기 전망','11':'시장 주요 이벤트 연구','12':'예측성과·자료 관리','13':'공동 투자 지식센터','14':'기관 전망·투자동향'
});
export const PUBLIC_INDEX_SELECTORS=Object.freeze({'09':'symbol','10':'lsTicker','11':'ticker','12':'fvTicker','14':'institutionTicker'});
const validModule=m=>typeof m==='string'&&Object.hasOwn(SHARED_MODULES,m);
const validIndex=t=>['NDX','SPX'].includes(t);
export function sharedComposeLink(module,ticker=''){
 if(!validModule(module))throw Error('공통 연구 화면 오류');
 const p=new URLSearchParams({compose:module});
 if(Object.hasOwn(PUBLIC_INDEX_SELECTORS,module)&&validIndex(ticker))p.set('ticker',ticker);
 return 'knowledge-center.html#'+p.toString();
}
export function parseSharedCompose(hash){
 if(typeof hash!=='string'||!hash.startsWith('#')||hash.length>60)return null;
 const p=new URLSearchParams(hash.slice(1)),keys=[...p.keys()];
 if(!keys.includes('compose')||keys.some(k=>!['compose','ticker'].includes(k))||new Set(keys).size!==keys.length)return null;
 const module=p.get('compose'),ticker=p.get('ticker')??'';
 if(!validModule(module)||(p.has('ticker')&&(!Object.hasOwn(PUBLIC_INDEX_SELECTORS,module)||!validIndex(ticker))))return null;
 return {module,ticker};
}
