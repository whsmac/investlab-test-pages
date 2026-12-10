// Only public research classification travels between pages, never draft text or account data.
import {TICKERS} from './knowledge-drafts.mjs';
export const CONTEXTS=Object.freeze({
 overview:{label:'시장 종합현황',topics:['market','liquidity','rates','credit','earnings']},
 pattern:{label:'단기 유사패턴 연구',topics:['market','technology'],selector:'symbol'},
 wave:{label:'파동·추세 연구',topics:['market'],selector:'waveTicker'},
 long:{label:'중장기 시장 전망',topics:['liquidity','rates','credit','earnings','market']},
 inflection:{label:'시장 주요 변곡점 연구',topics:['market','liquidity','rates','credit','earnings'],selector:'ticker'},
 evaluation:{label:'예측성과 관리',topics:['market','technology'],selector:'ticker'},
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
