// Validate a locally generated 803 research result; do not authenticate source or reconstruct raw filings.
export const CASH_CAPACITY_ISSUERS=Object.freeze(['MSFT','GOOGL','AMZN','META','TSLA','SPCX']);
export const CASH_CAPACITY_QUARTERS=Object.freeze(['2023-12-31','2024-03-31','2024-06-30','2024-09-30','2024-12-31','2025-03-31','2025-06-30','2025-09-30','2025-12-31','2026-03-31','2026-06-30','2026-09-30']);
export const CASH_CAPACITY_BASE=Object.freeze(['revenue','operatingIncome','cashPpe','operatingCash']);
export const CASH_CAPACITY_FIELDS=Object.freeze([...CASH_CAPACITY_BASE,'cashAfterPpe','cashPpeToOcfPct','operatingMarginPct']);
const statuses=new Set(['agreed','no-candidate','conflicting','invalid-sign']);
const requiredFalse=['sourceVerified','firstAvailableVerified','filingsReconciled','aiSpecificCapexVerified','aiRoiComputed','publicationAllowed','modelEligible'];
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const need=(ok,m)=>{if(!ok)throw Error(m);};
const value=v=>v===null||Number.isFinite(v);
const match=(a,b)=>a===null||b===null?a===b:Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(a),Math.abs(b));
const delta=(a,b)=>a===null||b===null?null:b-a;
export function reviewPrivateCashCapacity(packet,{consent=false}={}){
 need(consent===true&&exact(packet,['format','classification','captureCutoffExclusive','quarters','issuers',...requiredFalse,'databaseWrites','newExternalRequests'])&&packet.format==='INVESTLAB_SEC_CASH_CAPACITY_PRIVATE_V1'&&['stored-user-archive-unverified','synthetic'].includes(packet.classification),'로컬 연구자료 이용조건 및 형식 확인');
 need(requiredFalse.every(k=>packet[k]===false)&&packet.databaseWrites===0&&packet.newExternalRequests===0,'공개·모델·운영 또는 원문 인증 표시 금지');
 need(packet.captureCutoffExclusive==='2026-12-09'&&Array.isArray(packet.quarters)&&packet.quarters.length===12&&packet.quarters.every((d,i)=>d===CASH_CAPACITY_QUARTERS[i]),'803 보존 자료의 정확한 12분기 필요');
 need(Array.isArray(packet.issuers)&&packet.issuers.length===6&&new Set(packet.issuers.map(r=>r?.ticker)).size===6,'정확한 6개 기업 필요');
 const by=new Map();
 for(const r of packet.issuers){
  need(exact(r,['ticker','quarterStatus','windows'])&&CASH_CAPACITY_ISSUERS.includes(r.ticker)&&exact(r.quarterStatus,CASH_CAPACITY_BASE)&&Array.isArray(r.windows)&&r.windows.length===3,'기업별 분기·기간 형식 오류');
  for(const k of CASH_CAPACITY_BASE)need(Array.isArray(r.quarterStatus[k])&&r.quarterStatus[k].length===12&&r.quarterStatus[k].every(s=>statuses.has(s)),'분기 자료 상태 오류');
  const windows=r.windows.map((w,i)=>{
   need(exact(w,['firstQuarterEnd','lastQuarterEnd',...CASH_CAPACITY_FIELDS])&&w.firstQuarterEnd===CASH_CAPACITY_QUARTERS[4*i]&&w.lastQuarterEnd===CASH_CAPACITY_QUARTERS[4*i+3]&&CASH_CAPACITY_FIELDS.every(k=>value(w[k])),'정확한 4분기 결과 필요');
   const counts={};
   for(const k of CASH_CAPACITY_BASE){const s=r.quarterStatus[k].slice(4*i,4*i+4),n=s.filter(x=>x==='agreed').length;counts[k]={agreed:n,conflicting:s.filter(x=>x==='conflicting').length,missing:s.filter(x=>x==='no-candidate').length,invalid:s.filter(x=>x==='invalid-sign').length};need((n===4)===(w[k]!==null)&& (w[k]===null||Math.abs(w[k])<=8e15),'분기 확보·합계 불일치');}
   const {cashPpe:c,operatingCash:o,revenue:rev,operatingIncome:op}=w;
   need((c===null||c>=0)&&(rev===null||rev>=0),'설비지출·매출 부호 오류');
   const residual=c===null||o===null?null:o-c,ratio=c!==null&&o!==null&&o>0?100*c/o:null,margin=op!==null&&rev!==null&&rev>0?100*op/rev:null;
   need(match(w.cashAfterPpe,residual)&&match(w.cashPpeToOcfPct,ratio)&&match(w.operatingMarginPct,margin),'비율 또는 현금 차감 산술 불일치');
   return {firstQuarterEnd:w.firstQuarterEnd,lastQuarterEnd:w.lastQuarterEnd,revenue:rev,operatingIncome:op,cashPpe:c,operatingCash:o,cashAfterPpe:residual,cashPpeToOcfPct:ratio,operatingMarginPct:margin,coverage:counts};
  });
  const latestChange=Object.fromEntries(CASH_CAPACITY_FIELDS.map(k=>[k,delta(windows[1][k],windows[2][k])]));
  by.set(r.ticker,{ticker:r.ticker,windows,latestChange});
 }
 return {classification:packet.classification,captureCutoffExclusive:packet.captureCutoffExclusive,issuers:CASH_CAPACITY_ISSUERS.map(t=>by.get(t)),sourceVerified:false,aiRoiComputed:false,modelEligible:false,publicationAllowed:false};
}

// Compare the same issuers across both non-overlapping four-quarter windows.
// Compute each ratio from sums, never an unweighted mean of company percentages.
export function compareCashCapacityPeers(review){
 const valid=w=>CASH_CAPACITY_BASE.every(k=>Number.isFinite(w[k]))&&w.revenue>0&&w.operatingCash>0;
 const included=review.issuers.filter(r=>r.windows.slice(1).every(valid));
 const excluded=review.issuers.filter(r=>!included.includes(r)).map(r=>{
  const reasons=[];
  for(const w of r.windows.slice(1))for(const k of CASH_CAPACITY_BASE){
   if(w[k]===null||(['revenue','operatingCash'].includes(k)&&w[k]<=0)){
    const c=w.coverage[k];
    reasons.push({end:w.lastQuarterEnd,field:k,missing:c.missing,conflicting:c.conflicting,invalid:c.invalid,nonpositive:w[k]!==null});
   }
  }
  return {ticker:r.ticker,reasons};
 });
 const result={tickers:included.map(r=>r.ticker),excluded,comparison:null};
 if(included.length<2)return result;
 function period(i){
  const sum=k=>included.reduce((n,r)=>n+r.windows[i][k],0);
  const base=Object.fromEntries(CASH_CAPACITY_BASE.map(k=>[k,sum(k)]));
  const metrics={...base,cashAfterPpe:base.operatingCash-base.cashPpe,
   cashPpeToOcfPct:100*base.cashPpe/base.operatingCash,operatingMarginPct:100*base.operatingIncome/base.revenue};
  need(Object.values(metrics).every(Number.isFinite),'기업 합계 범위 오류');
  return metrics;
 }
 const previous=period(1),latest=period(2);
 const changes=Object.fromEntries(CASH_CAPACITY_FIELDS.map(k=>[k,latest[k]-previous[k]]));
 need(Object.values(changes).every(Number.isFinite),'기업 변화량 범위 오류');
 result.comparison={previous,latest,changes,
  divergence:included.filter(r=>r.latestChange.operatingIncome>0&&r.latestChange.cashAfterPpe<0).map(r=>r.ticker)};
 return result;
}

// Separate matched samples for individual metrics. Do not combine their changes.
export function compareCashCapacityMetrics(review){
 return CASH_CAPACITY_FIELDS.map(field=>{
  const group=review.issuers.filter(r=>r.windows.slice(1).every(w=>Number.isFinite(w[field])));
  function value(i){
   if(group.length<2)return null;
   const total=k=>group.reduce((n,r)=>n+r.windows[i][k],0);
   if(field==='operatingMarginPct')return 100*total('operatingIncome')/total('revenue');
   if(field==='cashPpeToOcfPct')return 100*total('cashPpe')/total('operatingCash');
   return total(field);
  }
  const previous=value(1),latest=value(2),change=delta(previous,latest);
  need([previous,latest,change].every(v=>v===null||Number.isFinite(v)),'지표별 합계 범위 오류');
  return {field,previous,latest,change,tickers:group.map(r=>r.ticker)};
 });
}
