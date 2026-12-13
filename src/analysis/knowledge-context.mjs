// Only public research classification travels between pages, never draft text or account data.
import {TICKERS} from './knowledge-drafts.mjs';
export const CONTEXTS=Object.freeze({
 overview:{label:'시장 종합현황',topics:['market','liquidity','rates','credit','earnings']},
 pattern:{label:'과거 유사패턴 연구',topics:['market','technology'],selector:'symbol'},
 wave:{label:'파동·추세 연구',topics:['market'],selector:'waveTicker'},
 long:{label:'시장 구조·중장기 전망',topics:['liquidity','rates','credit','earnings','market']},
 inflection:{label:'시장 주요 이벤트 연구',topics:['market','liquidity','rates','credit','earnings'],selector:'ticker'},
 evaluation:{label:'예측성과·자료 관리',topics:['market','technology'],selector:'ticker'},
 dashboard:{label:'유사패턴 연구 요약',topics:['market','technology'],selector:'metricTicker'},
 macro:{label:'시장 환경별 연구',topics:['rates','credit','liquidity','market'],selector:'ticker'}
});
export function contextLink(module,topic,ticker=''){
 const c=Object.hasOwn(CONTEXTS,module)?CONTEXTS[module]:null;
 if(!c||!c.topics.includes(topic))throw Error('연구 범위 오류');
 const p=new URLSearchParams({module,topic});
 if(TICKERS.includes(ticker))p.set('ticker',ticker);
 return 'knowledge-center.html#'+p.toString();
}
export function parseContext(hash){
 if(typeof hash!=='string'||hash.length>180||!hash.startsWith('#'))return null;
 const p=new URLSearchParams(hash.slice(1)),keys=[...p.keys()];
 if(!keys.includes('module')||!keys.includes('topic')||keys.some(k=>!['module','topic','ticker'].includes(k))||new Set(keys).size!==keys.length)return null;
 const module=p.get('module'),topic=p.get('topic'),ticker=p.get('ticker')??'';
 if(!Object.hasOwn(CONTEXTS,module)||!CONTEXTS[module].topics.includes(topic)||(ticker&&!TICKERS.includes(ticker)))return null;
 return {module,topic,ticker};
}

// Deterministic local keyword relevance; a match is not evidence or a validated signal.
const WAVE_TERMS=Object.freeze(['파동','엘리엇','elliott','zigzag','지그재그','다이버전스','divergence','피보나치','fibonacci','되돌림','추세선','trendline','상승 쐐기','rising wedge','고점 돌파','failed breakout','지지선 이탈','support break']);
export function waveKeywordReasons(record){
 const hay=[record.title,record.body,record.evidence,record.counterargument].filter(v=>typeof v==='string').join(' ').normalize('NFKC').toLocaleLowerCase('ko-KR');
 return WAVE_TERMS.filter(term=>hay.includes(term));
}
