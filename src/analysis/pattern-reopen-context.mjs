// Declared pattern coordinates only; no record ID, prices, rank, private data or authenticity claim.
import {readPatternCase} from './pattern-knowledge-case.mjs';
import {patternSearchFrom,patternWindowByDates,PATTERN_PERIODS} from './phase2-pattern-window.mjs';
const keys=['ticker','queryStart','queryEnd','searchFrom','horizon','start','end','outcomeEnd'];
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='2000-01-01'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const req=(v,m)=>{if(!v)throw Error(m);};
function normalize(x){if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==keys.length||!keys.every(k=>Object.hasOwn(x,k))||!['NDX','SPX'].includes(x.ticker)||!PATTERN_PERIODS.includes(x.horizon)||!keys.filter(k=>!['ticker','horizon'].includes(k)).every(k=>day(x[k]))||!(x.searchFrom<=x.start&&x.start<=x.end&&x.end<x.outcomeEnd&&x.outcomeEnd<x.queryStart&&x.queryStart<=x.queryEnd))return null;return Object.fromEntries(keys.map(k=>[k,x[k]]));}
export function patternReopenHash(x){const v=normalize(x);return v?'#'+new URLSearchParams({patternCase:'1',...v}):null;}
export function parsePatternReopen(hash){if(typeof hash!=='string'||hash.length>280||!hash.startsWith('#patternCase='))return null;const p=new URLSearchParams(hash.slice(1)),k=[...p.keys()];if(k.length!==keys.length+1||new Set(k).size!==k.length||p.get('patternCase')!=='1'||!keys.every(x=>p.has(x)))return null;const v=normalize(Object.fromEntries(keys.map(k=>[k,k==='horizon'?Number(p.get(k)):p.get(k)])));return v&&patternReopenHash(v)===hash?v:null;}
export function patternReopenLink(packet,{asOf,consent=false}={}){
 try{const {case:c}=readPatternCase(packet,{asOf,consent}).packet,s=c.selected;const hash=patternReopenHash({ticker:c.ticker,queryStart:c.queryStart,queryEnd:c.queryEnd,searchFrom:c.searchFrom,horizon:c.horizon,start:s.start,end:s.end,outcomeEnd:s.outcomeEnd});return hash?'pattern-research.html'+hash:null;}catch{return null;}
}
export function preparePatternReopen(rows,raw){
 const x=normalize(raw);req(x&&Array.isArray(rows),'선언 조회 조건 및 시세 자료 확인');
 const range=patternWindowByDates(rows,x.queryStart,x.queryEnd);
 const years=[5,10,20,40].filter(y=>patternSearchFrom(x.queryEnd,y)===x.searchFrom);
 req(years.length>0,'현재 검색기간 선택지에서 선언 검색 시작일 재현 불가');
 req([x.start,x.end,x.outcomeEnd].every(d=>rows.some(r=>r.date===d)),'선언 과거 구간 또는 결과 종료일 미확보');
 return {range,lookback:years.at(-1),horizon:x.horizon,sourceVerified:false};
}
export function findReopenedPattern(result,raw,{ticker,searchFrom}={}){
 const x=normalize(raw);req(x&&ticker===x.ticker&&searchFrom===x.searchFrom&&result?.queryStart===x.queryStart&&result.queryEnd===x.queryEnd&&result.horizon===x.horizon&&Array.isArray(result.matches)&&result.matches.length<=20,'재검색 조회 조건 또는 후보 범위 불일치');
 const indices=result.matches.flatMap((r,i)=>r.start===x.start&&r.end===x.end&&r.outcomeEnd===x.outcomeEnd?[i]:[]);
 req(indices.length<=1,'동일 날짜 후보 중복');return {index:indices[0]??null,coordinateMatch:indices.length===1,sameOriginalVerified:false,modelEligible:false};
}
