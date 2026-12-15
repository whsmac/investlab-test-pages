// Local metadata-only display contract. A valid file is not a verified study.
export const LABOR_READINESS_FORMAT='INVESTLAB_LABOR_SECTOR_READINESS_RESULT_V1';
export const MAX_LABOR_READINESS_BYTES=1000000;
const flags=['historicalCoverageVerified','sourceIdentityVerified','rightsVerified','firstAvailableVerified','calendarVerified','independentSampleVerified','actualPerformanceVerified','backtestEligible','modelEligible','sharedPublicationAllowed'];
const fields=['format','classification','visibility','sectorIds','benchmarkId','returnBasis','cutoff','monthLag','minUniqueLaborPairsPerGroup','minimumIsUserDeclaredNotStatistical','plannedCount','periods','crossBoundaryAnchors','outsidePeriodAnchors','allPlannedAnchorsAccounted','localExtractsMatched',...flags,'requests','databaseWrites'];
const statuses=['included','base-excluded','incomplete-common-window'];
const reasons=['labor:no-prior-publication','labor:edition-gap-or-order','labor:availability-missing-or-late','labor:availability-order','labor:missing-value','joint:base-excluded','joint:rate-missing-or-late','joint:rate-numeric-range'];
const sectorReasons=['missing-or-late','numeric-range'];
const req=(v,m)=>{if(!v)throw Error(m);};
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,k)=>obj(x)&&Object.keys(x).length===k.length&&k.every(s=>Object.hasOwn(x,s));
const n=x=>Number.isInteger(x)&&x>=0&&x<=10000;
const txt=(x,max=150)=>typeof x==='string'&&x.length>0&&x.length<=max&&x.trim()===x;
function date(x){if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x)||x<'1990-01-01')return false;const d=new Date(x+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===x;}
function counts(x,allowed,max){req(obj(x)&&Object.entries(x).every(([k,v])=>allowed.includes(k)&&n(v)&&v<=max),'제외 집계 오류');return Object.values(x).reduce((a,b)=>a+b,0);}
function group(g,min){req(exact(g,['anchors','uniqueLaborPairs','repeatedAnchors','declaredMinimumMet'])&&[g.anchors,g.uniqueLaborPairs,g.repeatedAnchors].every(n)&&g.uniqueLaborPairs+g.repeatedAnchors===g.anchors&&(g.anchors===0||g.uniqueLaborPairs>0)&&g.declaredMinimumMet===(g.uniqueLaborPairs>=min),'집단 표본 분모 오류');}
export function readLaborReadiness(p,{consent=false}={}){
 req(consent===true&&exact(p,fields)&&p.format===LABOR_READINESS_FORMAT&&p.visibility==='private-local-only'&&['synthetic','user-supplied-unverified'].includes(p.classification),'개인 로컬 자료 형식 및 동의 오류');
 req(flags.every(k=>p[k]===false)&&p.requests===0&&p.databaseWrites===0&&p.localExtractsMatched===true&&p.minimumIsUserDeclaredNotStatistical===true&&p.allPlannedAnchorsAccounted===true,'검증 상태 오류');
 req(Array.isArray(p.sectorIds)&&p.sectorIds.length>=2&&p.sectorIds.length<=13&&p.sectorIds.every(s=>txt(s))&&new Set(p.sectorIds).size===p.sectorIds.length&&txt(p.benchmarkId)&&!p.sectorIds.includes(p.benchmarkId)&&['price','total-return'].includes(p.returnBasis),'업종/비교지수 정의 오류');
 req(date(p.cutoff)&&Number.isInteger(p.monthLag)&&p.monthLag>=1&&p.monthLag<=6&&n(p.minUniqueLaborPairsPerGroup)&&p.minUniqueLaborPairsPerGroup>=1&&p.minUniqueLaborPairsPerGroup<=5000&&n(p.plannedCount)&&p.plannedCount<=5000,'연구 기준 오류');
 req(Array.isArray(p.periods)&&p.periods.length>=1&&p.periods.length<=100,'기간 목록 오류');
 let previous=null,total=0;const ids=new Set();
 for(const a of p.periods){
  req(exact(a,['id','start','end','plannedAnchors','includedAnchors','coverage','uniqueLaborPairs','repeatedLaborAnchors','sharedLaborPairsBetweenGroups','groups','declaredMinimumsMet','exclusionReasonCounts','sectorExclusionCounts'])&&txt(a.id,80)&&!ids.has(a.id)&&date(a.start)&&date(a.end)&&a.start<=a.end&&a.end<p.cutoff&&(previous===null||previous<a.start),'기간 중복/경계 오류');
  ids.add(a.id);previous=a.end;
  req([a.plannedAnchors,a.includedAnchors,a.uniqueLaborPairs,a.repeatedLaborAnchors,a.sharedLaborPairsBetweenGroups].every(n)&&counts(a.coverage,statuses,a.plannedAnchors)===a.plannedAnchors&&(a.coverage.included??0)===a.includedAnchors,'기간 분모 오류');
  req(exact(a.groups,['peak-signal','control']),'신호/대조군 오류');const s=a.groups['peak-signal'],c=a.groups.control;group(s,p.minUniqueLaborPairsPerGroup);group(c,p.minUniqueLaborPairsPerGroup);
  req(s.anchors+c.anchors===a.includedAnchors&&a.uniqueLaborPairs+a.repeatedLaborAnchors===a.includedAnchors&&a.sharedLaborPairsBetweenGroups<=Math.min(s.uniqueLaborPairs,c.uniqueLaborPairs)&&s.uniqueLaborPairs+c.uniqueLaborPairs-a.sharedLaborPairsBetweenGroups===a.uniqueLaborPairs&&a.declaredMinimumsMet===(s.declaredMinimumMet&&c.declaredMinimumMet),'고유 월간 표본 오류');
  const base=a.coverage['base-excluded']??0, incomplete=a.coverage['incomplete-common-window']??0;
  const excluded=counts(a.exclusionReasonCounts,reasons,base*2);req(excluded>=base&&excluded<=base*2,'기준 자료 제외 사유 오류');
  req(exact(a.sectorExclusionCounts,p.sectorIds),'업종 제외 목록 오류');let sum=0;
  for(const v of Object.values(a.sectorExclusionCounts)){const k=counts(v,sectorReasons,incomplete);req(k<=incomplete,'업종별 제외 분모 오류');sum+=k;}
  req(sum>=incomplete&&sum<=incomplete*p.sectorIds.length,'공통 관측창 제외 사유 오류');total+=a.plannedAnchors;
 }
 const dates=[p.crossBoundaryAnchors,p.outsidePeriodAnchors];req(dates.every(x=>Array.isArray(x)&&x.length<=5000&&x.every(date)&&x.every((d,i)=>i===0||d>x[i-1])),'제외 기준일 오류');
 const within=d=>p.periods.some(a=>a.start<=d&&d<=a.end);
 req(p.crossBoundaryAnchors.every(within)&&p.outsidePeriodAnchors.every(d=>!within(d))&&new Set(dates.flat()).size===dates[0].length+dates[1].length&&total+dates[0].length+dates[1].length===p.plannedCount,'전체 기준일 분모 오류');
 return {classification:p.classification,sectorIds:[...p.sectorIds],benchmarkId:p.benchmarkId,returnBasis:p.returnBasis,cutoff:p.cutoff,monthLag:p.monthLag,minUniqueLaborPairsPerGroup:p.minUniqueLaborPairsPerGroup,plannedCount:p.plannedCount,periods:p.periods,crossBoundaryAnchors:p.crossBoundaryAnchors,outsidePeriodAnchors:p.outsidePeriodAnchors,localExtractsMatchedDeclared:true,actualPerformanceVerified:false,backtestEligible:false,modelEligible:false,sharedPublicationAllowed:false};
}
