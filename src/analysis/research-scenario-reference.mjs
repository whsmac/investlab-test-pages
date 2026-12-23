// Minimal research reference, not a prediction, quote, order, or account data.
export const RESEARCH_REFERENCE_FORMAT='INVESTLAB_RESEARCH_SCENARIO_REFERENCE_V1';
const keys=['format','ticker','asOf','horizon','model','historicalMedianPct','matchCount','sample'];
const ok=(v,m)=>{if(!v)throw Error(m);};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function validateResearchReference(r,{asOf=new Date().toISOString().slice(0,10)}={}){
 ok(day(asOf)&&asOf>='2000-01-01','검토 기준일 오류');
 ok(r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).sort().join('|')===keys.slice().sort().join('|'),'연구 참고파일 형식');
 ok(r.format===RESEARCH_REFERENCE_FORMAT&&['NDX','SPX'].includes(r.ticker)&&day(r.asOf)&&r.asOf>='2000-01-01'&&r.asOf<=asOf&&[20,63,126,252].includes(r.horizon)&&['A','B','C','D','TECHNICAL'].includes(r.model)&&!(r.model==='TECHNICAL'&&r.horizon!==20)&&typeof r.sample==='boolean','연구 참고 범위');
 ok(Number.isInteger(r.matchCount)&&r.matchCount>=20&&r.matchCount<=100&&Number.isFinite(r.historicalMedianPct)&&r.historicalMedianPct>-100&&r.historicalMedianPct<=100000,'연구 표본 또는 수치');
 return Object.freeze({...r});
}
export function researchReference(snapshot,period,model,{sample=false,derivedUseConfirmed=false}={}){
 ok(sample===true||derivedUseConfirmed===true,'파생 자료 이용권한 확인 필요');
 const p=snapshot.periods.find(x=>x.id===period),m=p?.models.find(x=>x.id===model);
 const x=model==='TECHNICAL'&&period==='short'?snapshot.technical:m;
 return validateResearchReference({format:RESEARCH_REFERENCE_FORMAT,ticker:snapshot.ticker,asOf:snapshot.asOf,horizon:model==='TECHNICAL'&&period==='short'?20:p?.horizon,model,historicalMedianPct:x?.terminal,matchCount:x?.count,sample});
}
export function manualTerminalAssumption({ticker,baseUsd,assumedPct}){
 ok(typeof ticker==='string'&&/^[A-Z0-9.^_-]{1,20}$/.test(ticker)&&!['NDX','SPX','^NDX','^GSPC'].includes(ticker),'거래 가능한 대상 종목 직접 선택');
 ok(typeof baseUsd==='number'&&Number.isFinite(baseUsd)&&baseUsd>0&&baseUsd<=1e9&&typeof assumedPct==='number'&&Number.isFinite(assumedPct)&&assumedPct>=-100&&assumedPct<=10000,'기준가격·가정 등락률 입력 필요');
 const terminalUsd=Math.round(baseUsd*(1+assumedPct/100)*1e8)/1e8;
 ok(Number.isFinite(terminalUsd)&&(terminalUsd>0||assumedPct===-100),'가정가격이 표시 정밀도보다 작습니다. 기준가격과 등락률을 확인하세요.');
 return Object.freeze({ticker,baseUsd,assumedPct,terminalUsd});
}
// Match the value written to the strategy. Preserve at least two decimals.
export function terminalUsdText(price){
 ok(Number.isFinite(price)&&price>=0,'가정가격 표시 오류');
 const text=price.toFixed(8).replace(/(\.\d\d\d*?)0+$/,'$1');
 return Number(text)===price?text:String(price);
}
