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
 if(typeof hash!=='string'||!hash.startsWith('#')||hash.length>320)return null;
 const p=new URLSearchParams(hash.slice(1)),keys=[...p.keys()];
 if(!keys.includes('compose')||new Set(keys).size!==keys.length)return null;
 if(p.get('compose')==='12'&&p.has('mode')){if(keys.some(k=>!['compose','ticker','mode','base','target','from','to','version','models','date','event'].includes(k))||!p.has('models'))return null;const x=normalizeForecastCompose({...Object.fromEntries([...p].filter(([k])=>k!=='compose'&&k!=='models')),models:p.get('models')?p.get('models').split(','):[]});return x?{module:'12',ticker:x.ticker,forecast:x}:null;}
 if(p.get('compose')==='11'&&p.has('date')){if(keys.some(k=>!['compose','ticker','date'].includes(k)))return null;const x=normalizeEventCompose({ticker:p.get('ticker'),date:p.get('date')});return x?{module:'11',ticker:x.ticker,event:x}:null;}
 if(keys.some(k=>!['compose','ticker'].includes(k)))return null;
 const module=p.get('compose'),ticker=p.get('ticker')??'';
 if(!validModule(module)||(p.has('ticker')&&(!Object.hasOwn(PUBLIC_INDEX_SELECTORS,module)||!validIndex(ticker))))return null;
 return {module,ticker};
}

// Explicitly selected public research coordinates only; never record IDs, hashes, values or account data.
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='2000-01-01'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString().slice(0,10)===v;
export function normalizeForecastCompose(x){
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!['ticker','mode','base','target','from','to','version','models','date','event'].includes(k)))return null;
 const {ticker,mode,base,target,from,to,version,models}=x,d=x.date??'',e=x.event??'';
 if(!validIndex(ticker)||!['declared-issued','historical-simulation'].includes(mode)||!['first','latest','all'].includes(version)||![base,target,from,to].every(date)||!(base<target&&base<=from&&from<=to&&to<=target)||!Array.isArray(models)||models.length>6||models.some(m=>!['A','B','C','D','E','F'].includes(m))||new Set(models).size!==models.length)return null;
 if(d&&(!date(d)||d<from||d>to))return null;
 if(e&&(typeof e!=='string'||!/^(DD|UP|MA)-/.test(e)||!date(e.slice(3))||e.slice(3)<from||e.slice(3)>to))return null;
 return {ticker,mode,base,target,from,to,version,models:[...models].sort(),date:d,event:e};
}
export function forecastComposeLink(input){const x=normalizeForecastCompose(input);if(!x)return null;const p=new URLSearchParams({compose:'12',ticker:x.ticker,mode:x.mode,base:x.base,target:x.target,from:x.from,to:x.to,version:x.version,models:x.models.join(',')});if(x.date)p.set('date',x.date);if(x.event)p.set('event',x.event);return 'knowledge-center.html#'+p.toString();}
export function forecastComposeText(input){const x=normalizeForecastCompose(input);if(!x)return '';return ['[예측 조회 조건 · 입력 연구자료, 독립 검증 전]',x.ticker+' · '+(x.mode==='declared-issued'?'발행 입력자료':'과거 모의예측')+' · '+({first:'최초',latest:'최신',all:'전체'}[x.version])+' 버전','예측 기준 '+x.base+' ~ '+x.target,'조회 '+x.from+' ~ '+x.to,'선택 모델 '+(x.models.join(', ')||'없음'),...(x.date?['선택 날짜 '+x.date]:[]),...(x.event?['이벤트 후보 '+x.event]:[])].join('\n');}

// Reopen only a strict canonical context reference. Text is a research declaration, not authenticated provenance.
export function forecastContextReference(x){const link=forecastComposeLink(x);return link?'조회 조건 참조: '+link.slice(link.indexOf('#')):'';}
export function forecastReopenLink(body){if(typeof body!=='string'||body.length>30000)return null;const refs=body.split('\n').filter(l=>l.startsWith('조회 조건 참조: '));if(refs.length!==1)return null;const hash=refs[0].slice('조회 조건 참조: '.length),x=parseSharedCompose(hash)?.forecast;if(!x||forecastContextReference(x)!==refs[0])return null;return 'model-review.html'+hash;}

// Explicit click transfers only public index identity and selected observation date, never event IDs, prices or source records.
export function normalizeEventCompose(x){if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==2||!Object.hasOwn(x,'ticker')||!Object.hasOwn(x,'date')||!validIndex(x.ticker)||!date(x.date))return null;return {ticker:x.ticker,date:x.date};}
export function eventComposeLink(input){const x=normalizeEventCompose(input);return x?'knowledge-center.html#'+new URLSearchParams({compose:'11',ticker:x.ticker,date:x.date}):null;}
export function eventComposeText(input){const x=normalizeEventCompose(input);return x?'[이벤트 연구 조회 조건 · 입력 연구자료, 독립 검증 전]\n'+x.ticker+' · 선택 관측일 '+x.date:'';}

// A date reference is a declared research coordinate, not an event ID or proof of the same record.
export function eventContextReference(input){const link=eventComposeLink(input);return link?'이벤트 조회 조건 참조: '+link.slice(link.indexOf('#')):'';}
export function parseEventReopen(hash){const x=parseSharedCompose(hash)?.event;if(!x)return null;return eventContextReference(x)==='이벤트 조회 조건 참조: '+hash?x:null;}
export function eventReopenLink(body,ticker){if(typeof body!=='string'||body.length>30000)return null;const prefix='이벤트 조회 조건 참조: ',refs=body.split('\n').filter(l=>l.startsWith(prefix));if(refs.length!==1)return null;const hash=refs[0].slice(prefix.length),x=parseEventReopen(hash);return x&&x.ticker===ticker?'market-inflection-research.html'+hash:null;}
