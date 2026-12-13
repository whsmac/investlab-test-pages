// Descriptive, immutable local research snapshots. Not point-in-time verified forecasts.
const FORMAT='INVESTLAB_PATTERN_TRACKING_V1',req=(ok,m)=>{if(!ok)throw Error(m);};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const finite=Number.isFinite,integer=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const configKeys=['ticker','priceBasis','window','horizon','caseCount','method','maProfile','lookback','threshold','distanceLimit','source'];
const snapshotKeys=['format','config','queryStart','queryEnd','queryPath','cases','modelEligible','firstAvailableVerified'];
const caseKeys=['rank','start','end','outcomeEnd','distancePct','forwardReturnPct','worstFromStartPct','maxDrawdownPct','historyPathPct','futurePathPct'];
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const vector=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(finite);
const project=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
export function validatePatternSnapshot(s){
 req(exact(s,snapshotKeys)&&s.format===FORMAT&&s.modelEligible===false&&s.firstAvailableVerified===false&&exact(s.config,configKeys),'연구기록 형식 오류');
 const c=s.config;req(['NDX','SPX','TSLA','QLD','USD'].includes(c.ticker)&&['index_close','split_adjusted_close'].includes(c.priceBasis)&&integer(c.window,3,240)&&integer(c.horizon,1,240)&&[3,5,10,20].includes(c.caseCount)&&['price','technical'].includes(c.method)&&['requested','legacy'].includes(c.maProfile)&&[5,10,20,40].includes(c.lookback)&&[3,5,10,15,20].includes(c.threshold)&&c.distanceLimit===8&&c.source==='Yahoo Finance unofficial chart endpoint','기록 분석조건 오류');
 req(day(s.queryStart)&&day(s.queryEnd)&&s.queryStart<=s.queryEnd&&vector(s.queryPath,c.window)&&Array.isArray(s.cases)&&s.cases.length<=c.caseCount,'연구구간 오류');
 for(const [i,m] of s.cases.entries()){
  req(exact(m,caseKeys)&&m.rank===i+1&&day(m.start)&&day(m.end)&&day(m.outcomeEnd)&&m.start<=m.end&&m.end<m.outcomeEnd&&m.outcomeEnd<s.queryStart&&finite(m.distancePct)&&m.distancePct>=0&&m.distancePct<=c.distanceLimit&&[m.forwardReturnPct,m.worstFromStartPct,m.maxDrawdownPct].every(finite)&&vector(m.historyPathPct,c.window)&&vector(m.futurePathPct,c.horizon),'사례 원본 오류');
  req(!s.cases.slice(0,i).some(x=>m.start<=x.outcomeEnd&&m.outcomeEnd>=x.start),'중복 사례 오류');
 }
 return JSON.parse(JSON.stringify(s));
}
export function freezePatternSnapshot(result,config){
 req(['RESEARCH_ONLY','INSUFFICIENT_MATCHES'].includes(result?.status)&&result.window===config.window&&result.horizon===config.horizon&&result.displayCount===config.caseCount&&result.method===config.method&&result.priceBasis===config.priceBasis&&result.maxDistancePct===config.distanceLimit&&result.crashThresholdPct===config.threshold,'완료된 동일 분석조건 필요');
 return validatePatternSnapshot({format:FORMAT,config:project(config,configKeys),queryStart:result.queryStart,queryEnd:result.queryEnd,queryPath:result.queryPathPct,cases:result.matches.map(m=>project(m,caseKeys)),modelEligible:false,firstAvailableVerified:false});
}
export function comparePatternSnapshots(before,after){
 const a=validatePatternSnapshot(before),b=validatePatternSnapshot(after);
 req(configKeys.every(k=>a.config[k]===b.config[k])&&b.queryEnd>a.queryEnd,'동일 분석조건의 이후 기준일 기록만 비교할 수 있습니다.');
 const key=m=>m.start+'|'+m.end,old=new Map(a.cases.map(m=>[key(m),m])),next=new Map(b.cases.map(m=>[key(m),m]));
 return [...new Set([...old.keys(),...next.keys()])].map(k=>{
 const x=old.get(k),y=next.get(k);
 return {start:(x??y).start,end:(x??y).end,priorRank:x?.rank??null,currentRank:y?.rank??null,priorDistance:x?.distancePct??null,currentDistance:y?.distancePct??null,distanceChange:x&&y?y.distancePct-x.distancePct:null,status:x&&y?'retained':x?'not-selected':'newly-selected'};
 });
}
