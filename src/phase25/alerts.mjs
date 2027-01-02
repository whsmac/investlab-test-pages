import {inputDepth,depthText,jointShort} from './input-depth.mjs';
import {weightWarning,weightLabel} from './weighted-cases.mjs';
import {blockWarning,blockText} from './block-rank.mjs';
import {startWarning,startText} from './start-risk.mjs';
import {frozenSplit,disjointText,fallComparison,frozenPool,pooledText,missedAll,fallRecord,bothBetter,marginText,savedWindow,splitTop,windowText} from './rank-window.mjs';
import {caseLabel} from './case-balance.mjs';
import {pairVsHold,missedFall,rankPairs,pairLabel,issuePairs,predictionLabel} from './rank-pairs.mjs';
import {dipObservations,recoveryAlert} from './rebound-observations.mjs';
import {dipLimit} from './leader-dip.mjs';
import {firstRankOutcome,rankContrast} from './period-leaders.mjs';
import {behindBoth,benchmarkText,leaderResult,rankLabel,issuedRank} from './period-rank.mjs';
import {overshoot} from './hold-loss.mjs';
import {changedVerdicts} from './maturity-revisions.mjs';
import {issueTrend,trendLabel,reboundTrace} from './issue-trend.mjs';
import {jointRise,issuedSpread,spreadLabel,settledRanges,interimFloor,floorTrace} from './issued-spread.mjs';
import {inputChanges,changeLabel,comparisonWait} from './input-changes.mjs';
import {closedBy,maturitySummary,issueBlock,approachingMaturity,evaluate,lateIssue,maturityDay,maturityGap} from './records.mjs';
import {releaseSessions} from './release-calendar.mjs';
import {reportingCalendar} from './receipt-calendar.mjs';
import {consecutiveIndexCloses,nextIndexSession} from './index-sessions.mjs';
import {horizons} from '../analysis/forecast-periods.mjs';
import {creditConditionSample} from './credit.mjs';
export const creditKinds={cdx_ig:'CDX IG 거래 중앙값',cdx_hy:'CDX HY 환산 추정'};
export {alertKey} from './records.mjs';
export function decide(condition,market,items,now=new Date(),issues=[],settlements=[],store){
 if(condition.paused)return {hit:false,reason:'조건 확인을 일시정지했습니다.'};
 const {symbol,kind,threshold,word}=condition;
 if(Object.hasOwn(creditKinds,kind)){
  const day=market?.indices.get('NDX')?.at(-1)?.date;
  const row=day&&day===market.indices.get('SPX')?.at(-1)?.date&&
   creditConditionSample(kind,day,now);
  if(!row)return {hit:false,reason:'두 지수와 같은 기준일의 당일 검토 표본 대기'};
  const {value,source}=row;
  const reason=day+' · '+source+' · '+creditKinds[kind]+' '+value+'bp · '+row.kind+
   (row.checked?' · '+row.checked+' KST 확인':'');
  // A rounded 347 bp estimate could represent a value below 347.
  if(row.rounded&&Math.abs(threshold-value)<0.5)return {hit:false,reason:reason+' · 반올림 전 값 미확인으로 판정 보류'};
  return {hit:Number.isFinite(threshold)&&threshold>0&&value>=threshold,reason};
 }
 if(kind==='event'){
  const matches=items.filter(r=>r.kind==='news'&&r.date===condition.date&&(r.title+' '+r.body).includes(word));
  return {hit:matches.length>0,reason:condition.date+' · '+word+' · '+matches.length+'건'};
 }
 const rows=market?.indices.get(symbol);
 if(kind==='pathFloor'||kind==='pathFloor2'){
  const days=kind==='pathFloor2'?2:1;
  const end=rows?.at(-1);
  if(!end||end.date>now.toISOString().slice(0,10)||!Number.isFinite(threshold)||threshold<=0)
   return {hit:false,reason:'보고 종가와 이탈률 기준 확인 필요'};
  let worst;
  const hits=[];
  const batches=new Map();
  for(const r of issues){
   if(!r.lineup||r.symbol!==symbol||r.horizon!==condition.horizon||r.date>=end.date||
      r.created>now.toISOString()||maturityDay(r)<=end.date)continue;
   if(!batches.has(r.date))batches.set(r.date,[]);
   batches.get(r.date).push(r);
  }
  for(const batch of batches.values()){
   const record=batch[0],spread=issuedSpread(batch,record);
   if(!spread)continue;
   const points=evaluate(record,rows),point=points.at(-1);
   if(point?.date!==end.date)continue;
   const gap=interimFloor(spread,point);
   if(!gap)continue;
   const prior=days===2?interimFloor(spread,points.at(-2)):gap;
   const hit=gap.shortfall>=threshold&&prior?.shortfall>=threshold;
   const observation=hit?{symbol,horizon:condition.horizon,days,threshold,date:record.date,
    created:record.created,day:end.date,close:end.close,floor:gap.floor}:undefined;
   if(hit){
    if(days===2)observation.previous={day:points.at(-2).date,close:points.at(-2).close,floor:prior.floor};
    hits.push(observation);
   }
   if(!worst||(hit&&!worst.hit)||(hit===worst.hit&&gap.shortfall>worst.shortfall))
    worst={...gap,hit,record,observation,trace:floorTrace(spread,points,threshold,days)};
  }
  if(!worst)return {hit:false,reason:'연속 종가가 확인된 만기 전 세 모델 동시 발행 대기'};
  return {hit:worst.hit,observation:worst.observation,otherHits:hits.filter(v=>v!==worst.observation),
   issueDate:worst.record.date,focusModel:worst.record.model,
   reason:(hits.length>1?'동시 충족 '+hits.length+'건 · 최대 이탈 ':'')+worst.record.date+' 발행 · '+end.date+' 경로 하단 추정 '+worst.floor.toFixed(2)+
    ' · Yahoo Finance 보고 종가 '+end.close.toFixed(2)+' · 하단 이탈률 '+Math.max(0,worst.shortfall).toFixed(3)+'%'+
    (days===2?(worst.hit?' · 2거래일 연속 확인':' · 2거래일 연속 미충족'):'')+
    (worst.trace.first?' · 현재 조건으로 재현한 첫 충족 '+worst.trace.first+' · 누적 '+worst.trace.count+'거래일':'')};
 }
 if(kind==='firstRankRecovery'){
  let seen;
  try{seen=dipObservations(store);}catch{return {hit:false,reason:'기기 하락 관측 기록 확인 필요'};}
  return recoveryAlert(condition,rows,issues,seen,now);
 }
 if(kind==='firstRankDip'){
  const end=rows?.at(-1),stamp=now.toISOString();
  if(!end||stamp<end.date+'T17:00:00.000Z'||!horizons.includes(condition.horizon))return {hit:false,reason:'보고 종가 확인 대기'};
  let worst;
  for(const r of issues){
   if(r.symbol!==symbol||r.horizon!==condition.horizon||issuedRank(r)?.rank!==1||
      r.created>stamp||r.values.at(-1)<r.values[0]||stamp>=maturityDay(r)+'T17:00:00.000Z')continue;
   const points=evaluate(r,rows),last=points.at(-1);
   if(last?.date!==end.date||last.i>=r.horizon)continue;
   const base=r.values[0],limit=base*(1-dipLimit/100);
   if(last.close>limit)continue;
   const loss=100*(base-last.close)/base;
   if(!worst||loss>worst.loss)worst={r,loss,first:points.find(p=>p.close<=limit).date};
  }
  if(!worst)return {hit:false,reason:'진행 중인 기간별 1위 상승·보합 전망의 하락 조건 미확인 · 연속 종가 필요'};
  const {r,loss,first}=worst;
  const dipObservation={symbol,model:r.model,horizon:r.horizon,date:r.date,created:r.created,threshold:dipLimit,day:end.date,close:end.close,base:r.values[0]};
  return {hit:true,dipObservation,focusModel:r.model,issueDate:r.date,reason:r.date+' 발행 당시 1위 '+r.model+' · 기준 '+r.values[0].toFixed(2)+
   ' · 만기 추정 '+r.values.at(-1).toFixed(2)+' · '+end.date+' Yahoo Finance 보고 종가 '+end.close.toFixed(2)+
   ' · '+loss.toFixed(2)+'% 하락 · 보고 경로 첫 도달 '+first+' · 만기 성과 제외'};
 }
 if(kind==='jointShort'||kind==='behindBoth'||kind==='partialCases'||kind==='blockSplit'||kind==='weightRise'){
  const end=rows?.at(-1),stamp=now.toISOString(),next=end&&nextIndexSession(end.date);
  const issue=next&&closedBy(end.date,stamp)&&stamp<next+'T17:00:00.000Z'&&issues.find(r=>r.symbol===symbol&&
   r.horizon===condition.horizon&&r.date===end.date&&r.created<=stamp&&!lateIssue(r)&&r.values[0]===end.close&&(kind==='jointShort'?jointShort(r):kind==='behindBoth'?behindBoth(r):kind==='partialCases'?inputDepth(r)?.partial.length:kind==='weightRise'?weightWarning(r):blockWarning(r)));
  if(kind==='behindBoth')return issue?{hit:true,focusModel:issue.model,issueDate:issue.date,reason:issue.date+' 발행 · '+issue.model+' · '+benchmarkText(issue)}:
   {hit:false,reason:'최근 발행 당시 1위의 방향 적중과 오차가 모두 기준보다 부진한 경우 없음 또는 비교 자료 부족'};
  if(kind==='jointShort')return issue?{hit:true,focusModel:issue.model,issueDate:issue.date,reason:issue.date+' 발행 · '+issue.model+' · '+depthText(issue)+' · 지표군 동시 비교 점검용'}:
   {hit:false,reason:'최신 v3 발행에서 전체 지표군 동시 비교 건수 부족이 확인되지 않았거나 발행 당시 기록이 없습니다.'};
  if(kind==='partialCases')return issue?{hit:true,focusModel:issue.model,issueDate:issue.date,reason:issue.date+' 발행 · '+issue.model+' · '+depthText(issue)}:
   {hit:false,reason:'최신 종가와 일치하는 v3 발행에서 일부 사례에만 입력된 지표 확인 대기'};
  if(kind==='weightRise')return issue?{hit:true,focusModel:issue.model,issueDate:issue.date,reason:issue.date+' 발행 · '+issue.model+' · 만기 추정 '+issue.values.at(-1).toFixed(2)+' · '+weightLabel(issue)}:
   {hit:false,reason:'최근 v3 상승 발행과 가중 후 하락 비중 증가 동시 확인 대기'};
  return issue?{hit:true,focusModel:issue.model,issueDate:issue.date,reason:issue.date+' 발행 당시 1위 '+issue.model+' · '+blockText(issue)}:
   {hit:false,reason:'최근 발행 당시 기간별 1위와 공통 표본 4위 이하 동시 확인 대기'};
 }
 if(kind==='v3FallRisk'){
  const end=rows?.at(-1);
  const issue=end&&closedBy(end.date,now.toISOString())&&issues.find(r=>r.symbol===symbol&&r.horizon===condition.horizon&&
   r.date===end.date&&r.created<=now.toISOString()&&!lateIssue(r)&&r.values[0]===end.close&&startWarning(r));
  return issue?{hit:true,focusModel:issue.model,issueDate:issue.date,reason:issue.date+' 발행 · '+issue.model+' · 만기 추정 '+issue.values.at(-1).toFixed(2)+' · '+startText(issue)}:
   {hit:false,reason:'최신 종가 기준 v3 상승·보합 발행과 모든 시작점의 하락 오차 열세 확인 대기'};
 }
 if(kind==='fallReversal'||kind==='outsidePool'||kind==='noFallCase'||kind==='windowSplit'||kind==='missedAll'){
  const end=rows?.at(-1),stamp=now.toISOString(),next=end&&nextIndexSession(end.date);
  const active=next&&stamp>=end.date+'T17:00:00.000Z'&&stamp<next+'T17:00:00.000Z';
  const issue=active&&issues.find(r=>r.symbol===symbol&&r.date===end.date&&r.created<=stamp&&
   horizons.includes(condition.horizon)&&r.horizon===condition.horizon&&issuedRank(r)?.rank===1&&
   !lateIssue(r)&&r.values[0]===end.close&&(kind==='windowSplit'?splitTop(savedWindow(r)):
    kind==='fallReversal'?fallComparison(savedWindow(r))?.reverse:
    kind==='outsidePool'?frozenPool(savedWindow(r))?.rank>3:
    kind==='missedAll'?r.values.at(-1)>=end.close&&missedAll(savedWindow(r)):
    r.values.at(-1)>end.close&&caseLabel(r)&&r.caseBalance.down===0));
  if(kind==='fallReversal')return issue?
   {hit:true,reason:issue.date+' 발행 1위 '+issue.model+' · '+disjointText(savedWindow(issue))+' · '+pooledText(savedWindow(issue)),focusModel:issue.model,issueDate:issue.date}:
   {hit:false,reason:'최신 발행 1위의 전체·하락 모의 오차 역전 대기 · 근거 미저장 및 하락 표본 부재 제외'};
  if(kind==='outsidePool')return issue?
   {hit:true,reason:issue.date+' 발행 1위 '+issue.model+' · '+disjointText(savedWindow(issue))+' · '+pooledText(savedWindow(issue)),focusModel:issue.model,issueDate:issue.date}:
   {hit:false,reason:'최신 발행 1위가 장기 비중복 모의 오차 4위 이하인 경우 대기 · 미기록 제외'};
  if(kind==='missedAll')return issue?
   {hit:true,reason:issue.date+' 발행 1위 '+issue.model+' · 기준 '+end.close.toFixed(2)+' · 만기 추정 '+issue.values.at(-1).toFixed(2)+' · '+(frozenSplit(savedWindow(issue))||fallRecord(savedWindow(issue))),focusModel:issue.model,issueDate:issue.date}:
   {hit:false,reason:'최신 1위 상승·보합 전망 중 모의 하락 적중 0건 대기 · 하락 표본 없는 경우 제외'};
  if(kind==='windowSplit')return issue?
   {hit:true,reason:issue.date+' 발행 1위 '+issue.model+' · '+windowText(savedWindow(issue)),focusModel:issue.model,issueDate:issue.date}:
   {hit:false,reason:'최근 발행 1위의 모의 오차 상위 3위 포함 여부 차이 대기 · 미기록 제외'};
  if(!issue)return {hit:false,reason:'하락 사례가 없는 최신 기간별 1위 상승 전망 대기 · 미기록 제외'};
  return {hit:true,reason:issue.date+' 기준 '+issue.model+' · '+caseLabel(issue)+' · 하락 위험이 없다는 뜻은 아닙니다.',
   focusModel:issue.model,issueDate:issue.date};
 }
 if(kind==='rankSplit'){
  const end=rows?.at(-1),stamp=now.toISOString();
  const next=end&&nextIndexSession(end.date);
  const pair=next&&stamp>=end.date+'T17:00:00.000Z'&&horizons.includes(condition.horizon)&&
   issuePairs(issues.filter(r=>r.symbol===symbol&&r.horizon===condition.horizon&&r.date===end.date&&r.created<=stamp))
    .find(p=>p.lead.values[0]===end.close&&stamp<next+'T17:00:00.000Z');
  if(!pair)return {hit:false,reason:'최신 보고 종가와 일치하는 기간별 1·2위 동시 저장 대기 · 다음 거래일 17시 UTC 이전'};
  return {hit:pair.direction==='opposite',reason:'Yahoo Finance 보고 종가 · '+predictionLabel(pair),focusModel:pair.lead.model,issueDate:pair.lead.date};
 }
 if(['rankUpset','pairFall','pairLoss'].includes(kind)){
  const end=rows?.at(-1),stamp=now.toISOString();
  const pair=end&&end.date<=stamp.slice(0,10)&&rankPairs(settlements.filter(v=>v.checked<=stamp&&v.record.created<=stamp))
   .find(v=>v.lead.symbol===symbol&&v.lead.horizon===condition.horizon&&v.date===end.date&&v.close===end.close);
  if(!pair)return {hit:false,reason:'최신 만기의 1·2위 동시 저장 기록과 최초 보고 종가 일치 확인 대기'};
  if(kind!=='rankUpset')return {hit:kind==='pairLoss'?pairVsHold(pair).bothLost:missedFall(pair),reason:predictionLabel(pair)+' · '+pairLabel(pair),
   focusModel:pair.lead.model,issueDate:pair.lead.date};
  return {hit:pair.second<pair.first,reason:pairLabel(pair),focusModel:pair.lead.model,issueDate:pair.lead.date};
 }
 if(kind==='windowLoss'||kind==='firstRankLoss'||kind==='firstRankDrop'){
  const drop=kind==='firstRankDrop';
  const end=rows?.at(-1),stamp=now.toISOString();
  const ranked=[];
  if(end&&end.date<=stamp.slice(0,10))for(const v of settlements){
   const r=v.record;
   if(r.symbol!==symbol||r.horizon!==condition.horizon||r.created>stamp||v.checked>stamp||
      v.status!=='일치'||v.date!==end.date||v.close!==end.close)continue;
   if(kind==='windowLoss'&&!bothBetter(savedWindow(r)))continue;
   const result=firstRankOutcome(v);
   if(result&&(drop?result.fall>0&&!result.decline:result.lost))ranked.push({r,...result});
  }
  if(drop){
   if(!ranked.length)return {hit:false,reason:'최근 만기 1위의 하락 미포착 사례 없음 · 최초 종가 일치 필요'};
   const {r,fall}=ranked.sort((a,b)=>b.fall-a.fall)[0];
   const prior=fallRecord(savedWindow(r));
   return {hit:true,focusModel:r.model,issueDate:r.date,reason:r.date+' 발행 당시 기간별 1위 '+r.model+
    ' · 기준 '+r.values[0].toFixed(2)+' · 추정 '+r.values.at(-1).toFixed(2)+' · '+end.date+' Yahoo Finance 보고 종가 '+end.close.toFixed(2)+' · '+fall.toFixed(2)+'% 하락'+(prior?' · 발행 당시 '+prior:'')};
  }
  if(!ranked.length)return {hit:false,reason:'최신 만기의 기간별 1위 초과 오차 미확인 · 최초 종가 일치 필요'};
  const worst=ranked.sort((a,b)=>b.excess-a.excess)[0];
  const {r,excess}=worst;
  const contrast=kind==='windowLoss'?marginText(savedWindow(r)):rankContrast(worst);
  return {hit:true,focusModel:r.model,issueDate:r.date,reason:r.date+' 발행 · 전체 후보 중 기간별 1위 '+ranked.length+'건 초과 · '+r.model+
   ' 추정 '+r.values.at(-1).toFixed(2)+' · '+end.date+' Yahoo Finance 보고 종가 '+end.close.toFixed(2)+' · 최대 초과 오차 '+excess.toFixed(3)+'%p'+(contrast?' · '+contrast:'')};
 }
 if(kind==='leaderLoss'||kind==='rangeExit'||kind==='jointRise'||kind==='jointLoss'){
  const end=rows?.at(-1);
  const v=end&&end.date<=now.toISOString().slice(0,10)&&settledRanges(settlements.filter(v=>v.record.created<=now.toISOString()&&(!v.checked||v.checked<=now.toISOString()))).find(s=>
   s.record.symbol===symbol&&s.record.horizon===condition.horizon&&s.date===end.date&&s.close===end.close);
  if(!v)return {hit:false,reason:'최근 거래일 만기의 세 모델 동시 발행 및 최초 보고 종가 일치 확인 대기'};
  if(kind==='leaderLoss'){
   const leader=leaderResult(v);
   if(!leader)return {hit:false,reason:'발행 당시 같은 기준일의 기간별 순위와 단독 선두 확인 대기'};
   const {r,s,lost,excess}=leader;
   return {hit:lost,issueDate:r.date,focusModel:r.model,reason:r.date+' 동시 발행 세 후보 중 '+r.model+' · '+rankLabel(s)+
    ' · 만기 추정 '+r.values.at(-1).toFixed(2)+' · '+v.date+' Yahoo Finance 보고 종가 '+v.close.toFixed(2)+
    ' · 종가 유지 대비 오차 차이 '+excess.toFixed(3)+'%p'};
  }
  if(kind==='jointLoss'){
   return {hit:v.comparison.lost,issueDate:v.record.date,focusModel:v.record.model,
    reason:v.record.date+' 동시 발행 → '+v.date+' Yahoo Finance 보고 종가 '+v.close.toFixed(2)+
     ' · 종가 유지 오차 '+v.comparison.hold.toFixed(3)+'% · 세 모델 중 최소 오차와 종가 유지의 차이 '+v.comparison.excess.toFixed(3)+'%p'};
  }
  if(kind==='jointRise'){
   const {up,missed,change}=jointRise(v);
   return {hit:missed,issueDate:v.record.date,focusModel:v.record.model,
    reason:v.record.date+' 기준 종가 '+v.record.values[0].toFixed(2)+' · '+(up?'세 모델 모두 상승 예상':'상승 전망 불일치 또는 보합·하락')+
     ' · 최저 전망 '+v.low.toFixed(2)+' · '+v.date+' Yahoo Finance 보고 종가 '+v.close.toFixed(2)+' ('+change.toFixed(2)+'%) · 최근 만기 기준, 비중복 집계와 구분'};
  }
  return {hit:v.side!==0,issueDate:v.record.date,focusModel:v.record.model,
   reason:v.record.date+' 추정 '+v.low.toFixed(2)+' ~ '+v.high.toFixed(2)+' · '+v.date+
    ' Yahoo Finance 보고 종가 '+v.close.toFixed(2)+' · '+v.position};
 }
 if(kind==='spread'){
  const latest=rows?.at(-1);
  const current=latest&&issues.find(r=>r.symbol===symbol&&r.horizon===condition.horizon&&r.lineup&&
   r.date===latest.date&&r.values[0]===latest.close&&r.created<=now.toISOString());
  const spread=issuedSpread(issues,current);
  if(!spread)return {hit:false,reason:'최신 보고 종가 기준 상위 세 모델의 동시 발행 대기'};
  return {hit:Number.isFinite(threshold)&&threshold>0&&spread.pct>=threshold,
   issueDate:current.date,focusModel:current.model,reason:spreadLabel(spread)};
 }
 if(['inputChange','groupLoss','counterRise'].includes(kind)){
  const latest=rows?.at(-1);
  const current=latest&&issues.find(r=>r.symbol===symbol&&r.model===condition.model&&r.horizon===condition.horizon&&
   r.date===latest.date&&r.values[0]===latest.close&&r.created<=now.toISOString());
  if(!current||lateIssue(current)||latest.date>now.toISOString().slice(0,10))return {hit:false,reason:'최신 보고 종가와 일치하는 사전 발행 대기'};
  if(kind==='counterRise'){
   const trend=issueTrend(current);
   return {hit:!!(trend?.falling&&trend.up),issueDate:current.date,reason:trendLabel(current)};
  }
  const changes=inputChanges(issues,current);
  if(!changes)return {hit:false,issueDate:current.date,reason:comparisonWait(current)};
  return {hit:kind==='groupLoss'?changes.lost.length>0:changes.added.length+changes.removed.length>0,issueDate:current.date,reason:changeLabel(changes)};
 }
 if(kind==='pathError'||kind==='reboundDrop'||kind==='bullDrop'){
  const bullish=kind==='bullDrop';
  const rebound=kind==='reboundDrop';
  const latest=rows?.at(-1)?.date;
  if(!latest||latest>now.toISOString().slice(0,10)||!horizons.includes(condition.horizon)||
     !Number.isFinite(threshold)||threshold<=0)return {hit:false,reason:'게시 종가 또는 오차 기준 확인 필요'};
  let worst=null,count=0;
  for(const r of issues){
   if(r.symbol!==symbol||r.model!==condition.model||r.horizon!==condition.horizon||r.created>now.toISOString()||
      r.date>=latest||maturityDay(r)<=latest)continue;
   if(bullish&&!(r.values.at(-1)>r.values[0]))continue;
   if(rebound){
    const trend=issueTrend(r);
    if(!trend?.falling||!trend.up)continue;
   }
   const points=evaluate(r,rows),point=points.at(-1);
   if(point?.date!==latest||point.i>=r.horizon)continue;
   count++;
   const error=(rebound||bullish)?100*(1-point.close/r.values[0]):Math.abs(point.error);
   if(!worst||error>worst.error)worst={error,point,r,date:r.date,base:r.values[0],
    trace:rebound?reboundTrace(r,points,threshold):null};
  }
  if(!worst)return {hit:false,reason:latest+(bullish?' 기준 · 만기 전 상승 전망과 연속 종가 대기':rebound?' 기준 · 만기 전 반등 전망과 연속 종가 대기':' 기준 · 연속 종가가 있는 만기 전 전망 대기')};
  const {date,error,point,r}=worst;
  const frozen=rebound&&Array.isArray(r.reboundThresholds)&&r.reboundThresholds.includes(threshold);
  const eligible=frozen&&now.toISOString()>=latest+'T17:00:00.000Z'&&now.toISOString()<maturityDay(r)+'T17:00:00.000Z';
  return {hit:error+4*Number.EPSILON*Math.max(100,threshold)>=threshold,issueDate:date,
   ...(eligible&&worst.trace.count&&error+4*Number.EPSILON*Math.max(100,threshold)>=threshold?
    {reboundObservation:{symbol,model:r.model,horizon:r.horizon,date,created:r.created,threshold,day:latest,close:point.close,base:worst.base}}:{}),
   reason:bullish?latest+' Yahoo Finance 보고 종가 '+point.close.toFixed(2)+' · 진행 중 상승 전망 '+count+'건 중 최대 하락 '+Math.max(0,error).toFixed(3)+
    '% · '+date+' 발행 기준 '+worst.base.toFixed(2)+' · 만기 추정 '+r.values.at(-1).toFixed(2)+' · 만기 성과 제외':
    rebound?latest+' Yahoo Finance 보고 종가 '+point.close.toFixed(2)+' · 반등 전망 '+count+'건 중 최대 추가 하락 '+Math.max(0,error).toFixed(3)+'% · '+date+' 기준 종가 '+worst.base.toFixed(2)+' 대비 · '+point.i+'거래일째'+
     (worst.trace.first?' · 현재 조건 재현 첫 도달 '+worst.trace.first+' · 총 '+worst.trace.count+'거래일':'')+' · 만기 성과 제외':
    latest+' Yahoo Finance 보고 종가 '+point.close.toFixed(2)+' · 진행 중 '+count+'건 중 최대 이탈 '+error.toFixed(3)+
    '% · '+date+' 기준 '+point.i+'거래일째 추정 '+point.predicted.toFixed(2)+' · 만기 성과 제외'};
 }
 if(kind==='recovered'||kind==='overshoot'){
  const latest=rows?.at(-1);
  const receipt=latest&&latest.date<=now.toISOString().slice(0,10)&&settlements.find(v=>
   v.record.symbol===symbol&&v.record.model===condition.model&&v.record.horizon===condition.horizon&&
   v.record.created<=now.toISOString()&&v.checked<=now.toISOString()&&v.status==='일치'&&
   v.date===latest.date&&v.close===latest.close&&maturityDay(v.record)===v.date&&!lateIssue(v.record));
  if(kind==='overshoot'){
   if(!receipt)return {hit:false,reason:'최근 만기의 최초 확인 종가와 현재 보고값 일치 대기'};
   const {record:r,close,date}=receipt,base=r.values[0],predicted=r.values.at(-1);
   const {lost,excess}=overshoot(base,predicted,close);
   if(!lost)return {hit:false,reason:date+' 방향 적중과 종가 유지 대비 초과 오차 동시 충족 안 됨'};
   return {hit:Number.isFinite(threshold)&&threshold>0&&excess+4*Number.EPSILON*Math.max(100,threshold)>=threshold,
    issueDate:r.date,reason:r.date+' 기준 종가 '+base.toFixed(2)+' · 만기 추정 '+predicted.toFixed(2)+' · '+date+
     ' Yahoo Finance 최초 보고 종가 '+close.toFixed(2)+' · 방향 적중 · 변동폭 과대 예측 · 종가 유지 대비 초과 오차 '+excess.toFixed(3)+'%p'};
  }
  if(!receipt?.low)return {hit:false,reason:'최근 만기의 최초 중간 종가 기록과 현재 만기 종가 일치 확인 대기'};
  if(receipt.changedLow)return {hit:false,reason:'중간 최저 종가 변경 · 최초 기록과 현재 보고값을 화면 12에서 확인하세요.'};
  const {record:r,low,close,date}=receipt,base=r.values[0];
  if(r.values.at(-1)<=base||close<=base)return {hit:false,reason:date+' 만기 상승 전망·실제 상승 동시 충족 안 됨'};
  return {hit:Number.isFinite(threshold)&&threshold>0&&low.loss+4*Number.EPSILON*Math.max(100,threshold)>=threshold,
   issueDate:r.date,reason:'최초 만기 확인 기준 · '+r.date+' 발행 기준 종가 '+base.toFixed(2)+' · '+low.date+
    ' 중간 최저 종가 '+low.close.toFixed(2)+' · 하락폭 '+low.loss.toFixed(3)+'% · '+date+' 만기 +'+(100*(close-base)/base).toFixed(2)+'%'};
 }
 if(kind==='worstDrop'||kind==='holdLoss'){
  const list=settlements.filter(({record:r,checked})=>r.symbol===symbol&&r.model===condition.model&&
   r.horizon===condition.horizon&&checked<=now.toISOString()&&r.created<=now.toISOString());
  const [group]=maturitySummary(list,{nonOverlapping:true});
  if(kind==='holdLoss'){
   const loss=group?.loss;
   if(!loss?.previous)return {hit:false,reason:'서로 겹치지 않는 만기 기록 2건 대기'};
   const {latest,previous}=loss;
   if([latest,previous].some(v=>v.status!=='일치'))return {hit:false,reason:'최근 두 만기의 최초 종가 재대조 필요'};
   return {hit:loss.current>=2,issueDate:latest.asOf,
    reason:'비중복 최초 만기 · 종가 유지 대비 오차 차이 · '+previous.date+' '+previous.excess.toFixed(3)+'%p → '+
     latest.date+' '+latest.excess.toFixed(3)+'%p · 양수일 때 모델 오차가 더 큽니다.'};
  }
  if(!group||!Number.isFinite(threshold)||threshold<=0)return {hit:false,reason:'최초 만기 종가 또는 기준 하락률 확인 필요'};
  const worst=group.risk.worst;
  if(!worst)return {hit:false,reason:'비중복 만기 '+group.n+'건 중 놓친 하락 없음'};
  return {hit:worst.drop+4*Number.EPSILON*Math.max(100,threshold)>=threshold,issueDate:worst.asOf,
   reason:'최초 만기 종가 기준 · 비중복 '+group.n+'건 중 놓친 최대 하락 '+worst.drop.toFixed(3)+'% · '+
    worst.asOf+' → '+worst.date+' · 전망 +'+worst.forecast.toFixed(3)+'% · 누적 기록'+(group.changes?' · 정정 또는 재대조 보류 포함':'')};
 }
 if(kind==='issueBlock'){
  const blocked=[];
  for(const r of issues){
   if(r.symbol!==symbol||r.model!==condition.model||r.horizon!==condition.horizon)continue;
   const reason=issueBlock(r,rows,now);
   if(reason)blocked.push({date:r.date,reason});
  }
  if(!blocked.length)return {hit:false,reason:rows?.length?'기준 종가 불일치 또는 연결 누락 없음':'게시 종가 확인 대기'};
  const latest=blocked.sort((a,b)=>b.date.localeCompare(a.date))[0];
  return {hit:true,issueDate:latest.date,reason:'성과 대조 보류 '+blocked.length+'건 · '+latest.reason+' · 발행 기록 유지'};
 }
 if(kind==='revisionImpact'){
  const scoped=settlements.filter(({record:r})=>r.symbol===symbol&&r.model===condition.model&&r.horizon===condition.horizon);
  if(!scoped.length)return {hit:false,reason:'해당 모델과 기간의 최초 만기 종가 확인 대기'};
  const changes=changedVerdicts(scoped,now);
  if(!changes.length&&scoped.some(v=>v.status==='재대조 보류'))return {hit:false,reason:'재대조 보류 중인 만기 기록이 있습니다. 화면 12에서 연속 종가를 확인하세요.'};
  if(!changes.length)return {hit:false,reason:'최초 만기 종가 대비 현재 방향 적중 또는 종가 유지 대비 오차 판정 변경 없음 · 만기 일치 여부는 12에서 확인'};
  const direction=changes.filter(v=>v.impact.directionChanged).length;
  const order=changes.filter(v=>v.impact.orderChanged).length;
  const {receipt,revision,impact}=changes[0];
  return {hit:true,issueDate:receipt.record.date,reason:'판정 변경 '+changes.length+'건 (방향 '+direction+'건 · 오차 우열 '+order+'건, 중복 가능) · 최근 확인 '+receipt.date+' 만기 Yahoo Finance 보고 종가 '+receipt.close.toFixed(2)+' → '+revision.close.toFixed(2)+' · '+impact.text+' · 최초 기록 유지'};
 }
 if(kind==='dueNext'||kind==='firstRankDue'){
  const latest=rows?.at(-1)?.date;
  if(!latest||latest>now.toISOString().slice(0,10))return {hit:false,reason:'게시 종가 확인 대기'};
  if(kind==='firstRankDue'){
   const leaders=issues.filter(r=>r.symbol===symbol&&r.horizon===condition.horizon&&issuedRank(r)?.rank===1&&
    r.created<=now.toISOString()&&!lateIssue(r)&&approachingMaturity(r,rows));
   if(!leaders.length)return {hit:false,reason:'발행 당시 전체 후보 중 기간별 1위의 다음 거래일 만기 기록 없음'};
   return {hit:true,focusModel:leaders[0].model,issueDate:leaders[0].date,
    reason:latest+' 게시 종가 기준 · '+maturityDay(leaders[0])+' 만기 예정 · '+leaders.map(r=>r.model+' 추정 '+r.values.at(-1).toFixed(2)).join(' · ')+' · 종가 확인 전'};
  }
  const due=issues.find(r=>r.symbol===symbol&&r.model===condition.model&&r.horizon===condition.horizon&&
   r.created<=now.toISOString()&&approachingMaturity(r,rows));
  return due?{hit:true,issueDate:due.date,reason:latest+' 게시 종가 기준 · '+due.date+' 전망 기준일 · 다음 거래일 '+maturityDay(due)+' 만기 예정 · 종가 확인 전'}:
   {hit:false,reason:latest+' 게시 종가 기준 · 다음 거래일 만기인 연속 관측 전망 없음'};
 }
 if(['maturity','excessError','missedDrop','missedRise'].includes(kind)){
  const {model,horizon}=condition;
  const end=rows?.at(-1);
  if(!end||!horizons.includes(horizon)||!Number.isFinite(threshold)||threshold<=0||
     end.date>now.toISOString().slice(0,10))return {hit:false,reason:'만기 종가 또는 오차 기준 확인 필요'};
  if(!closedBy(end.date,now.toISOString()))return {hit:false,reason:end.date+' 뉴욕 장 마감 전 · 만기 종가 확인 대기'};
  const r=issues.find(v=>v.symbol===symbol&&v.model===model&&v.horizon===horizon&&maturityDay(v)===end.date);
  const gap=r&&maturityGap(r,rows);
  if(gap)return {hit:false,reason:gap+'부터 연속 종가 확인 필요 · '+end.date+' 만기 오차 판정 보류'};
  const last=r&&evaluate(r,rows).at(-1);
  if(last?.i!==horizon||last.date!==end.date)return {hit:false,reason:end.date+' 만기의 사전 발행과 연속 종가 확인 대기'};
  const first=settlements.find(v=>v.record===r&&v.date===end.date);
  const revision=first&&first.close!==end.close?
   ' · 게시값 변경 · 최초 '+first.close.toFixed(2)+' (오차 '+Math.abs(100*(last.predicted/first.close-1)).toFixed(3)+'%) · 현재 게시값 기준 판정':'';
  if(kind==='excessError'){
   const error=100*Math.abs(last.predicted/end.close-1);
   const hold=100*Math.abs(r.values[0]/end.close-1);
   const excess=error-hold;
   return {hit:excess+4*Number.EPSILON*Math.max(100,threshold)>=threshold,issueDate:r.date,
    reason:r.date+' 기준 추정 '+last.predicted.toFixed(2)+' · '+end.date+' Yahoo Finance 보고 종가 '+end.close.toFixed(2)+
     ' · 절대 오차율 '+error.toFixed(3)+'% · 종가 유지 '+hold.toFixed(3)+'% · 차이 '+excess.toFixed(3)+'%p'+revision};
  }
  if(kind!=='maturity'){
   const base=r.values[0],change=100*(end.close-base)/base;
   const direction=kind==='missedRise'?1:-1;
   const missed=(last.predicted-base)*direction<=0&&change*direction>0;
   const predicted=last.predicted<base?'하락':last.predicted>base?'상승':'보합';
   return {hit:missed&&Math.abs(change)+4*Number.EPSILON*Math.max(100,threshold)>=threshold,issueDate:r.date,
    reason:r.date+' 기준 종가 '+base.toFixed(2)+' · 만기 추정 '+last.predicted.toFixed(2)+' ('+predicted+') · '+end.date+
     ' Yahoo Finance 보고 종가 '+end.close.toFixed(2)+' · 실제 등락률 '+change.toFixed(3)+'%'+revision};
  }
  return {hit:Math.abs(last.error)+4*Number.EPSILON*Math.max(100,threshold)>=threshold,issueDate:r.date,reason:r.date+' 기준 추정 '+last.predicted.toFixed(2)+' · '+end.date+' Yahoo Finance 보고 종가 '+end.close.toFixed(2)+' · 절대 오차율 '+Math.abs(last.error).toFixed(3)+'%'+revision};
 }
 if(kind==='balanceRelease'){
  const end=rows?.at(-1)?.date;
  const event=releaseSessions(rows??[],1,reportingCalendar)[0]?.events.find(e=>e.afterClose&&e.ids.includes('fed_assets'));
  if(!event||!end||end>now.toISOString().slice(0,10)||nextIndexSession(event.date)!==end)
   return {hit:false,reason:(end??'지수 확인 대기')+' · H.4.1 장 마감 후 발표에 대응하는 다음 거래일 종가 대기'};
  return {hit:true,sourceUrl:event.url,reason:event.period+' 수요일 잔액 · '+event.source+' H.4.1 · '+event.date+' 장 마감 후 발표 · '+end+' 보고 종가 대응'};
 }
 if(kind==='release'){
  const day=releaseSessions(rows??[],1,reportingCalendar)[0];
  const events=day?.events.filter(e=>['cpi_headline','ppi_headline','pce_headline','fed_target_range'].includes(e.ids[0]))??[];
  const labels={cpi_headline:'CPI',ppi_headline:'PPI',pce_headline:'PCE',fed_target_range:'FOMC'};
  return {hit:events.length>0,reason:events.length?events.map(e=>e.date+' · '+labels[e.ids[0]]+' · '+e.source+' 발표 · '+day.date+' 종가 대응').join(' / '):
   (rows?.at(-1)?.date??'지수 확인 대기')+' · 저장된 주요 발표 일치 없음 · 향후 일정 미확인'};
 }
 if(kind==='regime'||kind==='forecast'){
  if(!Number.isFinite(threshold)||threshold<=0)return {hit:false,reason:'변동폭 기준 필요'};
  return kind==='regime'?regime(rows,threshold):prediction(condition,rows,issues,now);
 }
 if(!['drop','turn'].includes(kind)||!Number.isFinite(threshold)||threshold<=0)
  return {hit:false,reason:'지수 조건 확인 필요'};
 if(!rows||rows.length<(kind==='turn'?3:2))return {hit:false,reason:'지수 확인 대기'};
 const latest=rows.at(-1),prev=rows.at(-2);
 const continuous=(a,b)=>a&&[a.close,b.close].every(v=>Number.isFinite(v)&&v>0)&&!b.breakBefore&&
  ((!a.date&&!b.date)||(a.date<b.date&&Date.parse(b.date)-Date.parse(a.date)<=7*86400000));
 const prior=rows.at(-3),canCompare=continuous(prior,prev);
 if(!continuous(prev,latest)||(kind==='turn'&&!canCompare))return {hit:false,reason:'연속된 지수 종가 확인 대기'};
 const change=100*(latest.close-prev.close)/prev.close;
 // Compare unrounded prices, allowing only floating-point error at equality.
 const tolerance=4*Number.EPSILON*Math.max(100,Math.abs(change));
 const reached=Math.abs(change)+tolerance>=threshold;
 const display=change.toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:6});
 const reversal=canCompare&&(latest.close-prev.close)*(prev.close-prior.close)<0;
 const hit=reached&&(kind==='drop'?change<0:reversal);
 return {hit,reason:latest.date+' · Yahoo Finance 보고 · '+symbol+' '+display+'% · '+(!canCompare?'방향 전환 확인 대기':reversal?'방향 전환':'방향 전환 없음')};
}

function regime(rows,threshold){
 const series=rows?.slice(-21)??[];
 if(series.length!==21||!series.slice(1).every((r,i)=>consecutiveIndexCloses(series[i],r,7)))return {hit:false,reason:'연속 21거래일 보고 종가 대기'};
 const gap=i=>100*(series[i+19].close/(series.slice(i,i+20).reduce((a,r)=>a+r.close,0)/20)-1);
 const prev=gap(0),now=gap(1);
 const crossed=(prev<=0&&now>0)||(prev>=0&&now<0);
 return {hit:crossed&&Math.abs(now)>=threshold,reason:series.at(-1).date+' · Yahoo Finance 보고 · 20거래일 이동평균 대비 '+prev.toFixed(2)+'% → '+now.toFixed(2)+'%'};
}

function prediction(condition,rows,issues,now){
 const {symbol,model,horizon,threshold}=condition;
 const base=rows?.at(-1);
 const next=nextIndexSession(base?.date);
 if(!next||now.toISOString()>=next+'T17:00:00.000Z')return {hit:false,reason:'사전 판정 기한 경과 또는 거래일 미확인 · 다음 기준 종가 대기'};
 const issue=issues.find(r=>r.symbol===symbol&&r.model===model&&r.horizon===horizon&&r.date===base?.date&&r.values[0]===base.close&&r.values.length===horizon+1&&r.created<=now.toISOString());
 if(!issue||!horizons.includes(horizon))return {hit:false,reason:'같은 기준일의 사전 저장 전망 대기'};
 const change=100*(issue.values.at(-1)-base.close)/base.close;
 return {hit:Math.abs(change)>=threshold,issueDate:issue.date,reason:base.date+' · 최초 저장 전망 추정 '+change.toFixed(2)+'% · 발행 '+issue.created};
}
