import {annualComparison,annualNoticeText,pendingAnnual,sameEndForecasts} from './common-maturity.mjs';
import {depthText,inputDepth,jointShort,weakestCases} from './input-depth.mjs';
import {weightLabel,weightWarning} from './weighted-cases.mjs';
import {blockText,blockWarning} from './block-rank.mjs';
import {startText,startWarning} from './start-risk.mjs';
import {splitLabel,fallComparison,frozenPool,missedAll,marginText,savedWindow,splitTop,windowText} from './rank-window.mjs';
import {caseLabel} from './case-balance.mjs';
import {directionText} from './pair-direction.mjs';
import {rankPairs,pairSummary,pairLabel,issuePairs,pairInputs,predictionLabel} from './rank-pairs.mjs';
import {dipLabel} from './leader-dip.mjs';
import {firstRankSummary,firstRankOutcome,rankContrast} from './period-leaders.mjs';
import {behindBoth,benchmarkText,issuedRank,rankLabel,leaderResult} from './period-rank.mjs';
import {lossText,overshoot} from './hold-loss.mjs';
import {interimLow,recoveredText} from './interim-loss.mjs';
import {missedText} from './downside.mjs';
import {pathConflicts,pairedVerdicts,changedVerdicts,revisionImpact} from './maturity-revisions.mjs';
import {dipObservations,dipOutcomes,reboundObservations,reboundOutcomes} from './rebound-observations.mjs';
import {breadthText,issuedBreadth} from './input-breadth.mjs';
import {trendLabel,fallingOutcomes,reboundText,reboundCohorts,reboundTrace} from './issue-trend.mjs';
import {observations,observedOutcomes,observedSummary,signalChange} from './alert-observations.mjs';
import {warningText,costText} from './floor-study.mjs';
import {jointRise,issuedSpread,spreadLabel,spreadOutcome,settledRanges,rangeSummary,interimFloor,floorTrace,savedThresholds,issuedWarnings} from './issued-spread.mjs';
import {inputChanges,changeLabel,comparisonWait} from './input-changes.mjs';
import {balanceLabel,holdComparison,worstLabel} from './direction-balance.mjs';
import {issuedRoles,roleHistory} from './model-roles.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {priorities} from './priorities.mjs';
import {periodHeaders,priorityLabel} from './selection.mjs';
import {periodLabel} from '../analysis/forecast-periods.mjs';
import {stabilityText} from './year-stability.mjs';
import {sharedOutcomes} from './shared-outcomes.mjs';
import {declineContrast,declineText} from './rolling.mjs';
import {pairedIssues,matchedInputs,stabilityImpact} from './issue-comparison.mjs';
import {crossPanel} from './cross-panel.mjs';
import {outcomePanel} from './release-outcomes.mjs';
import {releasePanel} from './release-panel.mjs';
import {models,candidates,horizons} from '../analysis/phase25-market-forecast.mjs';
import {beforeCloseIssues,closedBy,reviewCandidates,pendingMaturities,commonMaturities,maturitySummary,maturityDay,issueBlock,maturityGap,settleIssues,issueHorizon,lateIssue,evaluate,readStoredIssues,issuedBins} from './records.mjs';
import {linkIndex,el,fold,fmt,plot,select,indices} from './ui.mjs';
const sign=n=>['하락','보합','상승'][n+1];
export function reviewOptions(){
 return reviewCandidates(readStoredIssues(localStorage).records);
}
export function render(root,market){
 if(!market)return;
 const stamp=new Date().toISOString();
 const closed=new Map();
 for(const [symbol,rows] of market.indices){
  const available=rows.filter(r=>closedBy(r.date,stamp));
  if(available.length!==rows.length)el(root,'small',symbol+' · 뉴욕 장 마감 전 관측값은 만기 대조에서 제외합니다.');
  closed.set(symbol,available);
 }
 // The controls update their original object. Keep the filtered prices local
 // while reading model and horizon from the live selection on every redraw.
 const selection=market;
 market=Object.assign(Object.create(selection),{indices:closed});
 const {records,rejected,duplicates,conflicts,receiptError,legacyReceipts,unidentified=0,unmatched=[]}=readStoredIssues(localStorage);
 const all=records.reverse(),options=reviewCandidates(all);
 let requested=sessionStorage.getItem('phase25.issueDate');
 sessionStorage.removeItem('phase25.issueDate');
 if(receiptError)el(root,'p','만기 저장소를 읽을 수 없어 실제 성과 집계를 보류했습니다.');
 if(legacyReceipts)el(root,'small','이전 만기 기록 '+legacyReceipts+'건은 발행값 사본이 없어 기준 종가와 만기 전망값의 변경 여부를 확인할 수 없습니다.');
 if(duplicates)el(root,'p','중복·상충 발행 '+duplicates+'건 제외 · 같은 지수·모델·기준일·기간은 최초 발행만 사용하며 최초 시각의 전망값이 다르면 해당 묶음 전체를 보류합니다.');
 if(rejected)el(root,'p','발행 기록 일부를 확인할 수 없어 성과 집계에서 제외했습니다.');
 const ticker=select(root,'지수',indices);
 linkIndex(ticker);
 const matrix=el(root,'div');matrix.className='candidate-grid';
 el(root,'small','실제 발행분 · 만기 방향 적중 건수 / 검증 건수와 평균 절대 오차율 · 사후 모의 제외');
 const calendar=el(root,'div');
 const area=el(root,'section');
 const firstReceipts=new Map();
 const receipts=fold(root,'실제 발행 · 최초 확인한 만기 종가');
 try{
  const focus=sessionStorage.getItem('phase25.maturityFocus');
  sessionStorage.removeItem('phase25.maturityFocus');
  if(unidentified){
   const log=fold(root,'발행 대상을 식별할 수 없는 만기 기록 '+unidentified+'건');
   calendar.before(log);
   el(log,'small','지수·모델·기준일·기간을 백업 원본과 대조하세요. 최초 종가가 중복 저장되지 않도록 새 만기 대조를 보류합니다. 기존 정상 기록은 유지합니다.');
   if(focus==='unidentified'){log.open=true;requestAnimationFrame(()=>log.scrollIntoView({block:'center'}));}
  }
  if(unmatched.length){
   const log=fold(root,'발행 원본과 연결되지 않은 만기 기록 '+unmatched.length+'건');
   calendar.before(log);
   el(log,'small','성과 집계 제외 · 백업에서 같은 발행 시각의 원본을 확인하세요. 만기값으로 발행 내역을 복원하지 않습니다.');
   for(const r of unmatched)el(log,'small',r.symbol+' · '+r.model+' · '+periodLabel(r.horizon)+' · 기준일 '+r.date+' · 발행 '+r.created);
   if(focus==='unmatched'){log.open=true;requestAnimationFrame(()=>log.scrollIntoView({block:'center'}));}
  }
  const list=settleIssues(localStorage,all,market.indices);
  const conflictsByPath=pathConflicts(list);
  for(const v of list)firstReceipts.set(v.record,v);
  const settled=firstReceipts;
  const openIssues=all.filter(r=>!settled.has(r));
  const pending=pendingMaturities(openIssues,market.indices);
  const annual=pendingAnnual(openIssues,market.indices);
  if(pending.length){
   const schedule=fold(calendar,'실제 발행 · 만기 예정 일정');
   el(schedule,'small','지수별 마지막 보고 종가 기준 · 휴장 일정에 따른 예상일 · 만기 종가 확인 전 성과 제외');
   if(annual.length&&focus==='annual'){
    schedule.open=true;
    requestAnimationFrame(()=>schedule.scrollIntoView({block:'start'}));
   }
   for(const v of annual){
    el(schedule,'strong',v.symbol+' · '+v.model+' · '+v.due+' 만기 · 1년 기준가 미만 전망');
    el(schedule,'small','1년 기준 '+fmt(v.annualBase)+' · '+v.from+' '+periodLabel(v.h)+' 발행 당시 '+fmt(v.base)+' → 전망 '+fmt(v.predicted)+' · '+annualNoticeText(v));
   }
   for(const g of pending){
    const item=el(schedule,'article');
    el(item,'strong',g.due+' · '+g.symbol+' · '+g.remaining+'거래일 남음');
    el(item,'small',g.date+' 기준 · '+periodLabel(g.horizon));
    el(item,'p',[...g.models].join(' · '));
    const v3=all.find(r=>r.symbol===g.symbol&&r.horizon===g.horizon&&r.date===g.date&&g.models.has(r.model)&&startText(r));
    if(v3){
     el(item,'small','발행 당시 '+startText(v3));
     if(focus==='v3FallRisk'&&startWarning(v3)&&g.symbol===ticker.value&&g.horizon===market.horizon&&g.date===requested){
      schedule.open=true;
      requestAnimationFrame(()=>item.scrollIntoView({block:'start'}));
     }
    }
    const winners=all.filter(r=>r.symbol===g.symbol&&r.horizon===g.horizon&&r.date===g.date&&g.models.has(r.model)&&issuedRank(r)?.rank===1);
    if(winners.length)el(item,'small','발행 당시 전체 후보 중 기간별 1위 · '+winners.map(r=>r.model+' 추정 '+fmt(r.values.at(-1))).join(' · '));
    for(const r of winners){
     if(behindBoth(r))el(item,'small',r.model+' · '+benchmarkText(r));
     if(blockText(r))el(item,'small',r.model+' · '+blockText(r));
     if((focus==='behindBoth'&&behindBoth(r)||focus==='blockSplit'&&blockWarning(r))&&g.symbol===ticker.value&&g.horizon===market.horizon&&g.date===requested){
      schedule.open=true;
      requestAnimationFrame(()=>item.scrollIntoView({block:'start'}));
     }
     const w=savedWindow(r);
     if(!w)continue;
     el(item,'small',r.model+' · '+windowText(w));
     if(marginText(w))el(item,'small',marginText(w));
     const focused=focus==='fallReversal'&&fallComparison(w)?.reverse||focus==='outsidePool'&&frozenPool(w)?.rank>3||focus==='windowSplit'&&splitTop(w)||focus==='missedAll'&&missedAll(w)&&r.values.at(-1)>=r.values[0];
     if(focused&&g.symbol===ticker.value&&g.horizon===market.horizon&&g.date===requested){
      schedule.open=true;
      requestAnimationFrame(()=>item.scrollIntoView({block:'start'}));
     }
    }
    const evidence=all.filter(r=>r.symbol===g.symbol&&r.horizon===g.horizon&&r.date===g.date&&g.models.has(r.model)&&caseLabel(r));
    if(evidence.length){
     const detail=fold(item,'발행 당시 유사사례의 만기 방향');
     for(const r of evidence){
      el(detail,'small',r.model+' · '+caseLabel(r));
      if(depthText(r))el(detail,'small',depthText(r));
      if(weightLabel(r))el(detail,'small',weightLabel(r));
     }
     if((focus==='jointShort'&&evidence.some(jointShort)||focus==='partialCases'&&evidence.some(r=>inputDepth(r)?.partial.length)||focus==='noFallCase'||focus==='weightRise'&&evidence.some(weightWarning))&&g.symbol===ticker.value&&g.horizon===market.horizon&&g.date===requested){
      schedule.open=detail.open=true;
      requestAnimationFrame(()=>item.scrollIntoView({block:'start'}));
     }
    }
   }
  }
  const schedule=calendar.querySelector('details');
  let missing;
  if(conflicts.length){
   missing=fold(calendar,'만기 평가 보류 · 발행 기록 불일치 '+conflicts.length+'건');
   el(missing,'small','발행 시점 또는 최초 만기 대조 때와 시각·전망 경로·가격·지표 역할·출처·비교 사례 중 일부가 다릅니다. 원본을 유지하고 성과 집계에서 제외했습니다.');
   for(const r of conflicts){
    el(missing,'p',r.symbol+' · '+r.model+' · '+periodLabel(r.horizon)+' · '+r.date+' 기준 · '+r.created+' 발행');
    for(const d of r.differences)el(missing,'small',d.label+(d.saved===undefined?'':' · 만기 기록 '+d.saved+' → 복원본 '+d.current));
   }
  }
  for(const r of all){
   if(settled.has(r)&&settled.get(r).status!=='재대조 보류')continue;
   const gap=issueBlock(r,market.indices.get(r.symbol));
   if(!gap)continue;
   missing??=fold(calendar,'보고 종가 연속성 확인 · 만기 평가 보류');
   el(missing,'p',gap+' · '+r.symbol+' · '+r.model+' · '+periodLabel(r.horizon)+' · '+r.date+' 기준');
  }
  const early=beforeCloseIssues(all);
  let timing;
  if(early.length){
   timing=fold(calendar,'장 마감 전 발행 · 평가 제외 '+early.length+'건');
   el(timing,'small','기준 종가가 확정되기 전 저장된 전망입니다. 최초 기록은 보존하고 만기 성과와 발행 알람에서 제외합니다.');
   for(const r of early)el(timing,'p',r.symbol+' · '+r.model+' · '+periodLabel(r.horizon)+' · '+r.date+' 기준 · '+r.created+' 저장');
  }
  const target=focus==='timing'?timing:focus==='receipts'?receipts:focus==='schedule'?schedule:focus==='gap'?missing:null;
  if(target){
   target.open=true;
   requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));
  }
  el(receipts,'small','이 기기에 보관 · Yahoo Finance 보고 종가 · 위 성과표는 현재 게시값으로 재대조 · 사후 모의 제외');
  if(!list.length)el(receipts,'p','사전에 저장한 전망의 만기 종가 대기');
  if(list.length)el(receipts,'small','최초 만기 대조 때와 47개 지표 역할 일치 '+list.filter(v=>v.rolesChecked).length+' / '+list.length+'건 · 역할 사본이 없는 기록은 재구성하지 않습니다.');
  const checkedAt=new Date();
  const common=sameEndForecasts(list,checkedAt);
  if(common.length){
   const group=fold(receipts,'실제 발행 · 같은 모델의 기간별 공통 만기 '+common.length+'묶음');
   el(group,'small','같은 지수와 만기일의 발행 기록만 비교 · 방향과 종가 유지 오차는 각각의 발행 기준 종가로 계산 · 모의 제외');
   let focused=false;
   for(const g of common){
    const item=fold(group,g.date+' · '+g.symbol+' · '+g.model+' · '+(g.held?'비교 보류 · '+g.held:g.points.length+'개 기간'));
    if(focus==='calendar'&&g.held){
     receipts.open=group.open=item.open=true;
     if(!focused)requestAnimationFrame(()=>item.scrollIntoView({block:'start'}));
     focused=true;
    }
    if(!g.held)for(const p of annualComparison(g.points)){
     if(p.below)el(item,'small',periodLabel(p.h)+' 전망이 1년 기준가 '+fmt(p.annualBase)+' 미만 · '+(p.alreadyBelow?'발행 당시 이미 기준 미만':'발행 당시 기준 이상')+' · '+(p.close<p.annualBase?'실제 연간 하락':'연간 하락 아님'));
    }
    for(const v of g.points){
     el(item,'p',periodLabel(v.h)+' · '+v.from+' 기준 · '+v.created+' 발행');
     el(item,'small','기준 '+fmt(v.base)+' · 전망 '+fmt(v.predicted)+' · 최초 만기 종가 '+v.close);
     el(item,'small',v.direct?'발행 당시 직접 입력 '+v.direct.length+'/47개 · '+v.direct.join(' · '):'발행 당시 지표 역할 기록 없음');
     if(!g.held)el(item,'small',(v.hit?'적중':'미적중')+' · 절대 오차율 '+v.error.toFixed(3)+'% / 종가 유지 '+v.hold.toFixed(3)+'%');
    }
   }
  }
  const paired=pairedVerdicts(list,checkedAt);
  if(paired.length){
   const comparison=fold(receipts,'종가 정정 전후 · 동일 발행분 성과 비교');
   el(comparison,'small','최초 확인 → 현재 보고 · 재대조가 가능한 실제 만기만 포함 · 같은 기준일은 최초 발행 1건');
   for(const {before:a,after:b} of paired){
    el(comparison,'p',a.symbol+' · '+a.model+' · '+periodLabel(a.horizon)+' · '+a.n+'건 중 종가 정정 '+a.changes+'건');
    el(comparison,'small','방향 적중 '+a.hits+' → '+b.hits+'건 · 평균 절대 오차율 '+a.error.toFixed(3)+'% → '+b.error.toFixed(3)+'% · 종가 유지 '+a.hold.toFixed(3)+'% → '+b.hold.toFixed(3)+'%');
   }
  }
  const changed=changedVerdicts(list,checkedAt);
  if(changed.length){
   const panel=fold(receipts,'만기 종가 정정으로 판정이 달라진 전망 '+changed.length+'건');
   el(panel,'small','최초 확인과 현재 게시값 비교 · 원래 종가와 성과는 그대로 보관합니다.');
   for(const {receipt:v,revision,impact} of changed){
    el(panel,'p',v.record.symbol+' · '+v.record.model+' · '+periodLabel(v.record.horizon)+' · '+v.date+' 만기 '+fmt(v.close)+' → '+fmt(revision.close));
    el(panel,'small',impact.text);
   }
  }
  const issued=issuePairs(all);
  if(issued.length){
   const history=fold(calendar,'동시 저장한 기간별 1·2위 · 발행 당시 전망과 47개 지표');
   el(history,'small','만기 전 포함 · 저장 당시의 입력 근거만 표시 · 현재 자료로 소급하지 않습니다.');
   for(const pair of issued){
    const r=pair.lead;
    const item=fold(history,r.symbol+' · '+periodLabel(r.horizon)+' · '+r.date+' · '+({same:'같은 방향',opposite:'상승·하락 엇갈림',flat:'한쪽 보합'})[pair.direction]);
    el(item,'p',predictionLabel(pair));
    el(item,'small','Yahoo Finance 보고 종가 기준 · 저장 '+new Date(r.created).toLocaleString('ko-KR')+' · 순위 기준 '+r.periodRank.asOf);
    item.ontoggle=()=>{
     if(!item.open||item.dataset.loaded)return;
     item.dataset.loaded='1';
     const inputs=pairInputs(pair);
     if(!inputs)return el(item,'small','두 전망의 47개 역할 기록이 모두 필요합니다.');
     const groups=new Map();
     for(const v of inputs){
      const key='1위 '+v.first.role+' / 2위 '+v.second.role;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(v);
     }
     for(const [key,group] of groups){
      const detail=fold(item,key+' · '+group.length+'개');
      for(const v of group){
       el(detail,'strong',v.label);
       for(const [i,x] of [v.first,v.second].entries())el(detail,'small',(i+1)+'위 · '+x.reason+(x.source?' · '+x.source:''));
      }
     }
    };
    if(focus==='rankSplit'&&r.symbol===ticker.value&&r.horizon===market.horizon&&r.date===requested){
     history.open=item.open=true;
     requestAnimationFrame(()=>item.scrollIntoView({block:'start'}));
    }
   }
  }
  const pairs=rankPairs(list);
  if(pairs.length){
   const panel=fold(receipts,'발행 당시 기간별 1·2위 · 동시 저장한 실제 성과');
   el(panel,'small','같은 시각·순위 기준일·기준 종가·최초 만기 종가가 일치한 기록 · 지수와 기간별로 겹치는 구간 제외');
   for(const g of pairSummary(pairs)){
    el(panel,'strong',g.symbol+' · '+periodLabel(g.horizon)+' · '+g.n+'건 · 중복 제외 '+g.skipped+'건');
    el(panel,'small','종가 유지보다 오차가 작은 경우 · 1위 '+g.better1+'건 / 2위 '+g.better2+'건 · 둘 다 큰 경우 '+g.bothLost+'건');
    const split=fold(panel,'발행 당시 방향별 실제 성과');
    el(split,'strong','1·2위 모두 상승 예상 후 하락 '+g.missedFalls+'건');
    for(const text of directionText(g.directions))el(split,'small',text);
    el(panel,'p','방향 적중 1위 '+g.hit1+'건 / 2위 '+g.hit2+'건 · 2위의 오차가 더 작은 경우 '+g.secondWins+'건');
    el(panel,'small','평균 절대 오차율 1위 '+fmt(g.first/g.n)+'% / 2위 '+fmt(g.second/g.n)+'% / 종가 유지 '+fmt(g.hold/g.n)+'%');
   }
   const log=fold(panel,'발행별 대조 · 중복 구간 포함');
   for(const pair of pairs.slice().reverse()){
    const line=el(log,'p',pair.lead.symbol+' · '+periodLabel(pair.lead.horizon)+' · '+predictionLabel(pair)+' · '+pairLabel(pair));
    if(['rankUpset','pairFall','pairLoss'].includes(focus)&&pair.lead.symbol===ticker.value&&pair.lead.horizon===market.horizon&&pair.lead.date===requested){
     receipts.open=panel.open=log.open=true;
     requestAnimationFrame(()=>line.scrollIntoView({block:'start'}));
    }
   }
  }
  const leaders=firstRankSummary(list);
  if(leaders.length){
   const panel=fold(receipts,'전체 후보 중 발행 당시 기간별 1위 · 실제 만기 성과');
   el(panel,'small','최초 확인 종가 · 공동 1위 포함 · 지수·모델·기간별 중복 구간 제외 · 순위 미기록분 제외');
   for(const g of leaders){
    el(panel,'p',g.symbol+' · '+periodLabel(g.h)+' · '+g.model+' · 방향 적중 '+g.hits+'/'+g.n+'건 · 종가 유지보다 큰 오차 '+g.losses+'건');
    el(panel,'small','평균 절대 오차율 '+fmt(g.error/g.n)+'% / 종가 유지 '+fmt(g.hold/g.n)+'%');
    el(panel,'small','같은 구간 항상 상승 예상 시 '+g.up+'/'+g.n+'건 적중');
    if(g.compared)el(panel,'small','발행 당시 두 모의 구간 모두 종가 유지보다 오차가 작았던 '+(g.bothBetter??0)+'/'+g.compared+'건 · 그중 실제 만기 오차가 더 컸던 경우 '+(g.bothReversed??0)+'건');
    if(g.weakFalls)el(panel,'small','발행 당시 종가 유지보다 전체 모의 오차는 작고 하락 시 오차는 컸던 전망 · 실제 하락 '+g.weakFalls+'건 중 종가 유지보다 오차가 큰 경우 '+g.weakLoss+'건');
    if(g.bothOutside)el(panel,'small','이전·기준 구간 각각 모의 오차 4위 이하 '+g.bothOutside+'건 · 그중 실제 오차가 종가 유지보다 큰 경우 '+g.bothOutsideLoss+'건');
    if(g.behindN)el(panel,'small','발행 당시 모의 적중과 오차 모두 열세 '+g.behindN+'/'+g.benchN+'건 · 해당 만기의 실제 방향 적중 '+g.behindHits+'건 / 항상 상승 '+g.behindUp+'건 · 종가 유지보다 큰 실제 오차 '+g.behindLoss+'건');
    if(g.blockN)el(panel,'small','발행 당시 최근 720거래일 공통 표본 모의 4위 이하 '+(g.blockSplit??0)+'/'+g.blockN+'건 · 그중 실제 오차가 종가 유지보다 큰 경우 '+(g.blockLoss??0)+'건');
    if(g.rankedLong)el(panel,'small','발행 당시 장기 비중복 모의 오차 4위 이하 '+(g.outside??0)+'/'+g.rankedLong+'건 · 그중 실제 오차가 종가 유지보다 큰 경우 '+(g.outsideLoss??0)+'건');
    if(g.unprovenFalls)el(panel,'small','발행 당시 비중복 모의에서 하락을 한 번도 맞히지 못한 경우 · 실제 하락 '+g.unprovenFalls+'건 중 '+g.repeatMiss+'건 미포착');
    if(g.windows)el(panel,'small','발행 당시 두 모의 순위 기록 '+g.windows+'/'+g.n+'건 · 상위 3위 포함 여부가 다른 '+g.split+'건 중 실제 오차가 종가 유지보다 큰 경우 '+g.splitLoss+'건');
    if(g.priorBetter)el(panel,'small','발행 당시 모의 평균 오차가 종가 유지보다 작았던 '+g.priorBetter+'건 중 실제 오차가 더 컸던 경우 '+g.reversed+'건 · 당시 오차 미기록분 제외');
    if(g.dips.n)el(panel,'small','최초 만기 확인 때 저장한 중간 최저 종가 기준 · '+dipLabel(g.dips)+' · 알람 수신 이력과 별도');
    if(splitLabel(g))el(panel,'small','실제 만기 · '+splitLabel(g));
    if(g.falls)el(panel,'small','실제 하락 적중 '+g.fallHits+'/'+g.falls+'건 · 오차 '+fmt(g.fallError/g.falls)+'% / 종가 유지 '+fmt(g.fallHold/g.falls)+'%');
    if(g.worst)el(panel,'small','놓친 최대 하락 '+g.worst.from+' → '+g.worst.date+' · −'+fmt(g.worst.fall)+'%');
    if(g.roleCount){
     const audit=fold(panel,'발행 당시 직접 입력 '+g.usage.size+'/47개 · 역할 기록 '+g.roleCount+'/'+g.n+'건');
     for(const [label,n] of g.usage)el(audit,'small',label+' · '+n+'/'+g.roleCount+'건');
    }
    if(g.changed)el(panel,'small','게시값 변경 또는 대조 보류 '+g.changed+'건 · 최초 종가 유지');
   }
  }
  const ranges=settledRanges(list);
  if(ranges.length){
   const panel=fold(receipts,'세 모델 동시 발행 · 만기 종가와 전망 범위 비교');
   if(['jointRise','jointLoss','leaderLoss'].includes(focus)){
    receipts.open=panel.open=true;
    const batch=ranges.find(v=>v.record.symbol===ticker.value&&v.record.horizon===market.horizon&&v.record.date===requested);
    const leader=batch&&focus==='leaderLoss'&&leaderResult(batch);
    if(batch&&(focus==='leaderLoss'?leader?.lost:focus==='jointLoss'?batch.comparison.lost:jointRise(batch).missed)){
     el(panel,'strong','알람 대상 · '+ticker.value+' · '+periodLabel(market.horizon)+' · '+requested+' 기준 '+fmt(batch.record.values[0]));
     if(leader)el(panel,'p',leader.r.model+' · '+rankLabel(leader.s)+' · 종가 유지 대비 초과 오차 '+leader.excess.toFixed(3)+'%p');
     if(focus==='jointLoss')el(panel,'p','종가 유지 오차 '+fmt(batch.comparison.hold)+'% · 최소 초과 오차 '+batch.comparison.excess.toFixed(3)+'%p');
     for(const peer of batch.peers)el(panel,'p',peer.model+' · 만기 전망 '+fmt(peer.values.at(-1))+
      (focus==='jointLoss'?' · 오차 '+fmt(100*Math.abs(peer.values.at(-1)/batch.close-1))+'%':''));
     el(panel,'p',batch.date+' 만기 보고 종가 '+fmt(batch.close)+' · '+jointRise(batch).change.toFixed(2)+'%');
     el(panel,'small','알람은 최근 만기 기준입니다. 아래 비중복 집계에서는 앞선 발행과 기간이 겹치면 제외합니다.');
    }else el(panel,'small','알람 대상 발행분의 세 모델 또는 만기 종가 일치 여부를 다시 확인하세요.');
    requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}));
   }
   el(panel,'small','최초 확인 종가와 현재 보고값이 일치한 발행분 · 지수·기간별 첫 만기부터 겹치는 구간 제외 · 경계값 포함');
   for(const g of rangeSummary(ranges)){
    el(panel,'p',g.symbol+' · '+periodLabel(g.horizon)+' · 범위 내 '+g.inside+'/'+g.total+'건 · 하단 미만 '+g.below+'건 · 상단 초과 '+g.above+'건');
    if(g.leaders)el(panel,'small','세 후보 중 발행 당시 기간별 단독 선두가 종가 유지보다 오차가 큰 구간 '+g.leaderLosses+'/'+g.leaders+'건 · 순위 미확인 및 공동 선두 제외');
    el(panel,'small','세 모델 모두 종가 유지보다 오차가 큰 구간 '+g.jointLosses+'/'+g.total+'건');
    el(panel,'small','세 모델 모두 상승 전망 '+g.allUp+'건 중 실제 하락 '+g.missed+'건'+
     (g.largest?' · 최대 하락 '+g.largest.from+' → '+g.largest.date+' · '+g.largest.change.toFixed(2)+'%':''));
   }
   try{
    const seen=observedOutcomes(ranges,market.indices,observations(localStorage));
    const actual=fold(panel,'기기에서 확인한 경로 알림과 만기 결과 · '+seen.filter(v=>v.match).length+'건 일치');
    el(actual,'small','발행 당시 설정별 첫 관측만 표시합니다. 만기일 17시 UTC 이전 확인분만 포함하며 미관측일은 판정하지 않습니다. 발행 간 기간 중복 가능 · 아래 경로 재계산과 별도');
    el(actual,'small','보고일 17시 UTC부터 다음 거래일 17시 UTC 전까지와 이후 확인분을 나누고 시각 불명은 요약에서 제외합니다. 관측 종가 대비 변화는 매매 수익률이 아닙니다.');
    for(const g of observedSummary(seen)){
     const item=el(actual,'article');
     el(item,'strong',g.symbol+' · '+periodLabel(g.horizon)+' · '+g.days+'거래일 '+g.threshold+'% 이탈 · '+g.timing+' · 비중복 '+g.n+'건');
     el(item,'p','만기 종가가 발행 기준 미만 '+g.belowBase+'건 · 관측 종가 미만 '+g.belowSignal+'건');
     el(item,'small','관측 때 발행 기준 미만에서 만기에 기준 이상 회복 '+g.recovered+'건 · 기간 중복 제외 '+g.overlap+'건 · 아래 전체 내역 포함');
    }
    for(const {first:v,date,base,close,match,timing} of seen.reverse()){
     const item=el(actual,'article');
     el(item,'strong',v.symbol+' · '+periodLabel(v.horizon)+' · '+v.days+'거래일 '+v.threshold+'% 이탈');
     el(item,'p',v.date+' 발행 기준 '+fmt(base)+' → '+date+' 만기 '+fmt(close)+' · '+(match?sign[Math.sign(close-base)+1]:v.days===2&&!v.previous?'전일 관측 근거 없음 · 보류':'경로 재대조 불일치 · 보류'));
     if(match)el(item,'p',timing+' · '+signalChange({first:v,close}));
     el(item,'small',v.day+' 보고 종가 '+fmt(v.close)+' · 추정 하단 '+fmt(v.floor)+' · 최초 확인 '+new Date(v.checked).toLocaleString('ko-KR'));
    }
   }catch{el(panel,'small','기기 알림 기록 확인 필요');}
   const warnings=issuedWarnings(ranges,market.indices);
   if(warnings.length){
    const check=fold(panel,'발행 당시 조건별 하락 포착 · 보고 종가 재현');
    el(check,'small','기간·조건별 비중복 발행분 · 기준 종가 대비 만기 하락 여부와 비교 · 현재 보고 경로로 재현하며 실제 알림 수신 이력은 포함하지 않습니다.');
    for(const g of warnings){
     el(check,'strong',g.symbol+' · '+periodLabel(g.horizon)+' · '+g.threshold+'% 이탈'+(g.days===2?' 2거래일 연속':'')+' · '+g.total+'건');
     for(const line of warningText(g))el(check,'p',line);
    }
    for(const g of issuedWarnings(ranges,market.indices,true)){
     el(check,'strong',g.symbol+' · '+periodLabel(g.horizon)+' · '+g.threshold+'% 하루·이틀 조건 동시 설정 '+g.total+'건');
     el(check,'p',costText(g.cost));
    }
   }
   const log=fold(panel,'전체 동시 발행 내역 · 중복 기간 포함');
   for(const v of ranges.reverse())el(log,'p',v.record.symbol+' · '+periodLabel(v.record.horizon)+' · '+v.record.date+' 전망 '+fmt(v.low)+' ~ '+fmt(v.high)+' → '+v.date+' 보고 '+fmt(v.close)+' · '+v.position);
  }
  const summaries=maturitySummary(list);
  if(summaries.length){
   const summary=fold(receipts,'최초 만기 종가 기준 · 모델별 성과');
   if(focus==='downside'){
    receipts.open=summary.open=true;
    requestAnimationFrame(()=>summary.scrollIntoView({block:'start'}));
   }
   const common=fold(summary,'상위 후보 공통 발행분 · 비중복 비교');
   el(common,'small','세 후보의 기준일·기준 종가·만기일·최초 만기 종가가 같은 경우만 포함합니다. 발행 시각은 다를 수 있습니다.');
   const matched=commonMaturities(list,candidates.map(id=>models[id]));
   if(!matched.length)el(common,'p','같은 기준의 세 후보 만기 기록 대기');
   for(const symbol of ['NDX','SPX'])for(const h of horizons){
    const peers=candidates.map(id=>matched.find(v=>v.symbol===symbol&&v.horizon===h&&v.model===models[id])).filter(Boolean);
    if(!peers.length)continue;
    const block=el(common,'article'),first=peers[0];
    el(block,'strong',symbol+' · '+periodLabel(h)+' · 공통 '+first.n+'건');
    el(block,'small','항상 상승 적중 '+first.up+'건 · 종가 유지 오차 '+fmt(first.hold)+'%');
    if(first.down){
     const drops=fold(block,'공통 실제 하락 '+first.down+'건 · 종가 유지 오차 '+fmt(first.downHold)+'%');
     for(const g of peers){
      el(drops,'p',g.model+' · 하락 적중 '+g.downHits+'/'+g.down+' · 평균 절대 오차율 '+fmt(g.downError)+'%');
      el(drops,'small',balanceLabel(g));
     }
     if(first.down<5)el(drops,'small','하락 표본 5건 미만 · 우열 판단 보류');
    }
    for(const g of peers){
     el(block,'p',g.model+' · 방향 '+g.hits+'/'+g.n+' · 평균 절대 오차율 '+fmt(g.error)+'%');
     el(block,'small',holdComparison(g));
     el(block,'small',worstLabel(g.worst));
    }
   }
   const independent=maturitySummary(list,{nonOverlapping:true});
   el(summary,'small','비중복 평가는 모델·지수·기간별로 첫 발행부터 직전 만기일 이후(당일 포함)에 발행한 전망만 사용합니다.');
   for(const g of summaries){
    const line=el(summary,'article');
    el(line,'strong',g.symbol+' · '+g.model+' · '+periodLabel(g.horizon));
    el(line,'p','방향 '+g.hits+'/'+g.n+' · 평균 절대 오차율 '+fmt(g.error)+'% · 종가 유지 '+fmt(g.hold)+'%');
    const subset=independent.find(v=>v.model===g.model&&v.symbol===g.symbol&&v.horizon===g.horizon);
    if(subset)el(line,'small','비중복 '+subset.n+'건 · 방향 '+subset.hits+'건 / 항상 상승 '+subset.up+'건 적중 · 평균 절대 오차율 '+fmt(subset.error)+'% / 종가 유지 '+fmt(subset.hold)+'%');
    if(subset)el(line,'small','비중복 하락 예상 '+subset.predictedDown+'건 · 하락을 예상했으나 보합·상승 '+(subset.predictedDown-subset.downHits)+'건 · 놓친 하락 '+(subset.down-subset.downHits)+'건');
    if(subset?.documented)el(line,'small','비중복 발행 당시 사례 기록 '+subset.documented+'/'+subset.n+'건 · 하락 사례 없이 상승 예상 '+(subset.noFallRise??0)+'건 · 그중 실제 하락 '+(subset.noFallMiss??0)+'건');
    if(subset?.loss){
     el(line,'small','비중복 방향 적중 '+subset.hits+'건 중 변동폭 과대 예측으로 종가 유지보다 오차가 큰 경우 '+subset.overshoots+'건');
     el(line,'small','비중복 최초 만기 · '+lossText(subset.loss));
     if(focus==='holdLoss'&&g.symbol===ticker.value&&g.horizon===market.horizon&&g.model===models[sessionStorage.getItem('phase25.candidate')]){
      receipts.open=summary.open=true;
      requestAnimationFrame(()=>line.scrollIntoView({block:'start'}));
     }
    }
    if(subset?.recovered.hits)el(line,'small','최초 만기 확인 때 중간 종가를 저장한 비중복 발행분 · '+recoveredText(subset.recovered));
    if(subset?.risk.worst)el(line,'small','비중복 '+missedText(subset.risk));
    if(subset)el(line,'small','비중복 '+balanceLabel(subset));
    if(subset)el(line,'small','비중복 '+holdComparison(subset));
    if(subset)el(line,'small','비중복 '+worstLabel(subset.worst));
    if(subset?.jointN)el(line,'small','비중복 실제 만기 중 동시 비교 기록 '+subset.jointN+'건 · 모든 지표군을 비교한 사례가 최소 건수 미만인 발행 '+subset.jointShort+'건 · 2개 군 미만인 사례가 포함된 발행 '+subset.thinCases+'건');
    if(subset?.depthN)el(line,'small','비중복 · 일부 사례에만 입력된 지표가 있는 v3 발행 '+(subset.depthPartial??0)+'/'+subset.depthN+'건 · 그중 종가 유지보다 오차가 큰 경우 '+(subset.depthLoss??0)+'건');
    if(subset?.riseWeighted)el(line,'small','비중복 · v3 상승 전망 중 실제 하락 '+(subset.riseFalls??0)+'/'+subset.riseWeighted+'건'+(subset.heavier?' · 하락 비중 증가 시 실제 하락 '+(subset.heavierFalls??0)+'/'+subset.heavier+'건 · 증가 시 종가 유지보다 오차가 큰 경우 '+(subset.heavierLoss??0)+'건':' · 하락 비중 증가 사례 없음'));
    if(subset?.warned)el(line,'small','비중복 · v3 상승·보합 전망과 모든 시작점의 하락 오차 열세 '+subset.warned+'건 · 실제 하락 '+(subset.warnedFalls??0)+'건 · 그중 종가 유지보다 오차가 큰 경우 '+(subset.warnedLoss??0)+'건');
    if(subset?.down)el(line,'small','비중복 실제 하락 구간 · 하락 적중 '+subset.downHits+'/'+subset.down+'건 · 평균 절대 오차율 '+fmt(subset.downError)+'% / 종가 유지 '+fmt(subset.downHold)+'%');
    if(g.changes)el(line,'small','게시값 변경 또는 재대조 보류 '+g.changes+'건 · 최초 종가 유지');
   }
  }
  for(const r of list){
   const issue=r.record;
   const detail=fold(receipts,issue.symbol+' · '+issue.model+' · '+periodLabel(issue.horizon)+' · '+r.date+' · '+r.status);
   if((focus==='pathConflict'&&conflictsByPath.affected.has(r))||(focus==='interim'&&r.changedInterim)||(focus==='pathPending'&&r.interimPending)){
    detail.open=true;
    if(!receipts.open)requestAnimationFrame(()=>detail.scrollIntoView({block:'start'}));
    receipts.open=true;
   }
   if(blockText(issue))el(detail,'small','발행 당시 '+blockText(issue));
   if(startText(issue))el(detail,'small','발행 당시 '+startText(issue));
   if(r.beforeClose)el(detail,'small','장 마감 전 기록 '+r.beforeClose+' 제외 · 최초 마감 후 확인 '+r.checked);
   const frozen=issuedRank(issue);
   if(frozen)el(detail,'small',rankLabel(frozen));
   const window=savedWindow(issue);
   if(window)el(detail,'small','발행 당시 '+windowText(window));
   if(marginText(window))el(detail,'small',marginText(window));
   if(depthText(issue))el(detail,'small',depthText(issue));
   if(weightLabel(issue))el(detail,'small',weightLabel(issue));
   if(caseLabel(issue))el(detail,'small',caseLabel(issue));
   const contrast=rankContrast(firstRankOutcome(r));
   if(contrast)el(detail,'small',contrast);
   if(frozen?.rank===1&&issue.values.at(-1)>=issue.values[0]&&r.close<issue.values[0])
    el(detail,'small','기간별 1위 상승·보합 예상 후 하락 · 기준 '+fmt(issue.values[0])+' → 최초 만기 '+fmt(r.close)+' · −'+fmt(100*(1-r.close/issue.values[0]))+'%');
   const over=overshoot(issue.values[0],issue.values.at(-1),r.close);
   if(over.lost)el(detail,'small','방향 적중 · 변동폭 과대 예측 · 최초 만기 종가 기준 종가 유지 대비 초과 오차 '+over.excess.toFixed(3)+'%p');
   if(r.interim){
    const path=r.interim;
    if(path.belowDays!==undefined){
     const describe=v=>'기준 미만 '+v.belowDays+'거래일'+(v.firstRecovery?' · 첫 회복 '+v.firstRecovery:'')+(v.firstRelapse?' · 첫 재하회 '+v.firstRelapse:'');
     el(detail,'small','만기 전 최초 대조 · '+describe(path));
     if(r.changedInterim&&describe(r.changedInterim)!==describe(path))el(detail,'small','현재 보고 종가 · '+describe(r.changedInterim));
    }
    if(path.firstBelow!==undefined)el(detail,'small',path.firstBelow?
     '최초 대조 · 만기 전 첫 기준가 하회 '+path.firstBelow+' · '+(r.close>=r.record.values[0]?'만기 기준 회복':'만기 기준 미만'):
     '최초 대조 · 만기 전 기준가 하회 없음');
    if(path.firstBelow!==undefined&&r.changedInterim&&r.changedInterim.firstBelow!==path.firstBelow)
     el(detail,'small','현재 보고 종가로 재대조한 첫 하회 · '+(r.changedInterim.firstBelow??'없음'));
    el(detail,'small','최초 만기 대조 · 만기 전 '+path.n+'거래일 평균 절대 오차율 '+path.error.toFixed(3)+'% / 종가 유지 '+path.hold.toFixed(3)+'%');
    el(detail,'small','최대 오차일 '+path.date+' · 발행 전망 '+fmt(path.predicted)+' / Yahoo Finance 보고 종가 '+fmt(path.close)+' · '+Math.abs(100*(path.predicted/path.close-1)).toFixed(3)+'%');
    if(conflictsByPath.affected.has(r))el(detail,'small','동일 지수·기준일·만기의 최초 중간 종가 기록 불일치 · 모델 간 경로 비교 보류 · 최초 확인 '+r.checked);
    if(r.interimPending)el(detail,'small','중간 경로 재대조 보류 · 발행 기준가와 만기까지의 연속 종가 확인 필요 · 최초 대조 유지');
    if(r.pathEdits?.length){
     const edits=fold(detail,'중간 종가 변경일 '+r.pathEdits.length+'일');
     for(const x of r.pathEdits)el(edits,'p',x.date+' · 최초 '+x.initial+' → 현재 '+x.close);
    }else if(r.observedChanged&&!r.pathEdits)el(detail,'small','기존 기록 · 최초 일별 종가 미보관으로 변경일 특정 불가');
    if(r.observedChanged)el(detail,'small','최초 대조 이후 중간 보고 종가 경로 변경 · 만기 종가는 별도 대조');
    if(r.changedInterim)el(detail,'small','중간 경로 대조값 변경 · 현재 평균 오차 '+r.changedInterim.error.toFixed(3)+'% · 최대 오차일 '+r.changedInterim.date+' · 최초 기록 유지');
   }
   if(r.low)el(detail,'small','최초 만기 확인 당시 Yahoo Finance 보고 · 만기 전 최저 종가 '+r.low.date+' · '+fmt(r.low.close)+' · 발행 기준 대비 하락폭 '+r.low.loss.toFixed(2)+'%');
   if(r.changedLow)el(detail,'small','중간 최저 종가 변경 · 현재 Yahoo Finance 보고 '+r.changedLow.date+' · '+fmt(r.changedLow.close)+
    ' · 하락폭 '+r.changedLow.loss.toFixed(2)+'% · 집계는 최초 기록 유지');
   if(['firstRankDrop','windowLoss','firstRankLoss','recovered','overshoot'].includes(focus)&&issue.symbol===ticker.value&&issue.horizon===market.horizon&&issue.date===requested&&issue.model===models[sessionStorage.getItem('phase25.candidate')]){
    receipts.open=detail.open=true;
    requestAnimationFrame(()=>detail.scrollIntoView({block:'start'}));
   }
   if(r.revisions.length){
    const log=fold(detail,'만기 보고 종가 변경 이력 '+r.revisions.length+'건');
    el(log,'small','기기에서 확인한 시각 기준 · 최초 종가 성과 유지 · 재확인 전 중간 변경은 알 수 없음');
    el(log,'small',r.revisionsChecked?'정정 순서·종가·확인 시각 저장값 일치':'기존 정정 이력 · 검사값 없음');
    for(const v of r.revisions){
     el(log,'p',v.checked+' · 보고 '+fmt(v.close)+' · 최초 대비 '+revisionImpact(r,v).text);
    }
   }
   el(detail,'p','기준일 '+issue.date+' · 발행 '+issue.created+' · 최초 확인 '+r.checked);
   if(issue.identityCheck!==undefined)el(detail,'small','발행 시각·지수·모델·기간 저장값 일치');
   el(detail,'small',r.maturityCheck===undefined?'기존 기록 · 최초 만기 검사값 없음':'최초 만기일·보고 종가·확인 시각 저장값 일치');
   el(detail,'p','추정 '+fmt(r.predicted)+' · 보고 '+fmt(r.close)+' · 절대 오차 '+fmt(100*Math.abs(r.predicted/r.close-1))+'%');
  }
 }catch{el(receipts,'p','기기 용량과 만기 보관 기록을 확인하세요. 기존 전망은 유지됩니다.');}
 const ranking=el(root,'div');
 let archive=[],model;
 function draw(){
  matrix.replaceChildren();
  model={value:models[market.model]};
  archive=all.filter(r=>issueHorizon(r)===market.horizon);
  el(matrix,'strong','후보 · 검증 중');
  periodHeaders(matrix);
  const history=market.indices.get(ticker.value);
  const positions=new Map(history.map((row,i)=>[row.date,i]));
  function pendingLabel(records,h){
   if(!records.length)return '미발행';
   let excluded=0;
   for(const r of records){
    const i=positions.get(r.date);
    if(i===undefined||history[i].close!==r.values[0])continue;
    if(lateIssue(r,history[i+1]))excluded++;
    else if(maturityGap(r,history))return '연속성 확인';
    else if(!history[i+h])return '종가 대기';
   }
   return excluded===records.length?'평가 제외':'종가 확인';
  }
  for(const id of candidates){
   el(matrix,'strong',priorityLabel(id));
   for(const horizon of horizons){
    const symbol=ticker.value;
    const matching=all.filter(r=>r.model===models[id]&&r.symbol===symbol&&issueHorizon(r)===horizon);
    const score=issuedBins(matching,market.indices.get(symbol),{symbol,model:models[id],horizon}).find(([i])=>i===horizon)?.[1];
    const cell=el(matrix,'button',score?score.hits+' / '+score.count:pendingLabel(matching,horizon));
    if(score)el(cell,'small',fmt(score.error/score.count)+'%');
    cell.setAttribute('aria-label',models[id]+' '+periodLabel(horizon)+' '+cell.textContent);
    cell.setAttribute('aria-pressed',String(market.model===id&&horizon===market.horizon));
    cell.onclick=()=>market.choose(id,horizon);
   }
  }
  refresh();
  priorities(ranking,market,ticker.value);
 }
 function refresh(selectedPeer='',selectedTrend='all',selectedScope='all'){
  area.replaceChildren();
  const records=archive.filter(r=>r.model===model.value&&r.symbol===ticker.value);
  if(!records.length){
   el(area,'p','해당 지수·모델·기간의 저장된 전망이 없습니다. 08에서 전망을 확인한 뒤 이후 종가가 게시되면 검증합니다.');
   el(area,'a','08 시장 예측 →').href='market-forecast.html';return;
  }
  const usage=roleHistory(records);
  if(usage.n){
   const summary=fold(area,'지표 사용 이력 · 최초 발행 '+usage.n+'건');
   el(summary,'small','선택한 지수·모델·기간의 발행 당시 기록 · 만기 전 포함 · 역할 기록 없는 '+usage.missing+'건 제외');
   const b=issuedBreadth(records,firstReceipts);
   if(b.all)el(summary,'p','발행 '+b.all.n+'건 · '+breadthText(b.all));
   if(b.settled)el(summary,'p','최초 만기 종가 일치 '+b.settled.n+'건 · '+breadthText(b.settled));
   el(summary,'small','발행 당시 직접 입력을 1.5 지표군 기준으로 분류합니다.');
   for(const row of usage.rows){
    const v=row.latest;
    const detail=fold(summary,row.label+' · 직접 입력 '+row.direct+' · 참고 '+row.reference+' · 보류 '+row.held);
    el(detail,'p',v.date+' 기준 · '+v.model+' · '+v.role+' · '+v.reason);
    if(v.source)el(detail,'small',v.source);
    if(row.lastDirect)el(detail,'small','마지막 직접 입력 기준일 '+row.lastDirect);
   }
  }
  for(const [label,read,outcomes] of [
   ['기간별 1위 하락',dipObservations,dipOutcomes],
   ['반등 전망 추가 하락',reboundObservations,reboundOutcomes]
  ])try{
   const seen=outcomes(records,firstReceipts,market.indices.get(ticker.value)??[],read(localStorage));
   if(seen.length){
    const details=fold(area,'이 기기에서 확인한 '+label+' 알람 · '+seen.length+'건');
    el(details,'small',(read===dipObservations?'발행 당시 1위의 조건별 첫 관측':'발행 당시 설정과 일치한 조건별 첫 관측')+' · 미접속일 제외 · 기간 중복 가능 · 보고 종가 재현과 별도');
    for(const g of observedSummary(seen)){
     el(details,'strong',g.threshold+'% · '+g.timing+' · 비중복 만기 '+g.n+'건');
     el(details,'p','발행 기준 회복 '+g.recovered+'건 · 관측 종가보다 추가 하락 '+g.belowSignal+'건 · 중복 제외 '+g.overlap+'건');
    }
    for(const {first:v,status,timing,recovery} of seen.reverse()){
     el(details,'p',v.date+' 전망 · '+v.threshold+'% 기준 · '+v.day+' 보고 종가 '+fmt(v.close)+' · '+status);
     if(recovery)el(details,'small','보고 경로 재현 · 관측 종가 이후 '+recovery.sessions+'거래일 만에 '+recovery.recovered+' 첫 기준가 회복'+
      (v.checked>=recovery.recovered+'T17:00:00.000Z'?' · 기기 확인 전 회복으로 알람 제외':''));
     el(details,'small',new Date(v.checked).toLocaleString('ko-KR')+' 최초 확인 · '+timing);
    }
   }
  }catch{el(area,'small',label+' 알람 기록 확인 필요');}
  const falling=fallingOutcomes(records,firstReceipts);
  if(falling.n){
   const review=fold(area,'발행 전 20거래일 하락 · 실제 만기 '+falling.n+'건');
   el(review,'p','만기까지 하락한 '+falling.down+'건 중 하락 적중 '+falling.captured+'건');
   el(review,'p',reboundText(falling.rebound));
   const cohorts=reboundCohorts(records,firstReceipts,r=>evaluate(r,market.indices.get(r.symbol)??[]));
   for(const g of cohorts){
    el(review,'p','발행 당시 추가 하락 '+g.threshold+'% 기준 · '+g.n+'건 중 만기 전 도달 '+g.hit+'건 · 도달 후 만기 하락 '+g.down+'건 · 미도달 후 만기 하락 '+g.miss+'건');
   }
   if(cohorts.length)el(review,'small','기준별로 비중복 발행을 골라 보고 종가로 재현했습니다. 실제 알람 확인 이력과 별도입니다.');
   el(review,'p','상승 전망 '+falling.upForecasts+'건 중 실제 하락 '+falling.missed+'건');
   el(review,'small','발행 당시 기준 종가 보존·최초 만기 종가 일치 · 앞선 발행부터 겹치는 구간 제외');
  }
  const date=select(area,'전망 기준일',Object.fromEntries(records.map(r=>[r.date,r.date])));
  if(requested&&records.some(r=>r.date===requested))date.value=requested;
  requested=null;
  const grid=el(area,'div');grid.className='validation-grid';
  function show(){
   grid.replaceChildren();
   const r=records.find(r=>r.date===date.value);
   const history=market.indices.get(r.symbol);
   const base=history.find(row=>row.date===r.date);
   const results=evaluate(r,history);
   const actual=base?[base.close]:[];
   for(const v of results)actual[v.i]=v.close;
   const chart=el(grid,'div');chart.className='validation-chart';
   const box=el(grid,'div');box.className='validation-results';
   const frozen=issuedRank(r);
   if(frozen)el(box,'small',rankLabel(frozen));
   plot(chart,{'실제 보고':actual,'발행 전망(추정)':r.values},r.values.map((_,i)=>i?'+'+i+'거래일':r.date),[],{reference:base?.close===r.values[0]?0:-1,
    legendLabels:base?[r.date+' 실제 보고 '+fmt(base.close)]:[],
    readingNote:i=>{
     const v=results.find(point=>point.i===i);
     return v?v.date+' · 방향 '+(v.correct?'적중':'불일치')+' · 오차 '+fmt(v.error)+'%':undefined;
    }});
   el(fold(chart,r.date+' · 출처와 전망 저장 시각'),'small','Yahoo Finance · 이 기기의 전망 저장 시각 '+new Date(r.created).toLocaleString('ko-KR'));
   const latest=results.at(-1);
   if(latest&&latest.date===history.at(-1).date&&latest.i<r.horizon&&r.values.at(-1)>r.values[0]){
    const low=interimLow(r.values[0],results);
    el(box,'small','상승 전망 진행 중 · '+r.date+' 기준 '+fmt(r.values[0])+' → '+latest.date+' 보고 종가 '+fmt(latest.close)+
     ' ('+fmt(100*(latest.close/r.values[0]-1))+'%) · 기준 대비 최대 하락폭 '+low.loss.toFixed(2)+'%'+
     (low.loss?' ('+low.date+')':'')+' · 만기 성과 제외');
   }
   if(r.inputConflict)el(box,'small','같은 시각의 복원본 간 지표 근거가 달라 입력 비교에서 제외했습니다. 전망값은 일치합니다.');
   if(Array.isArray(r.directIds)){
    const labels=trackerDefinitions.filter(v=>r.directIds.includes(v.id)).map(v=>v.label);
    el(box,'small','발행 시점 트래커 직접 입력 · '+labels.join(' · '));
   }
   if(r.trend20)el(box,'small',trendLabel(r));
   if(Array.isArray(r.reboundThresholds)&&results.length)for(const limit of new Set(r.reboundThresholds)){
    const trace=reboundTrace(r,results,limit);
    if(trace)el(box,'small','발행 당시 추가 하락 '+limit+'% · 만기 전 보고 종가 재현 · '+(trace.first?trace.first+' 첫 도달 · 총 '+trace.count+'거래일':'관측 구간 미도달'));
   }
   const roles=issuedRoles(r);
   if(roles){
    const audit=fold(box,'발행 당시 지표 '+roles.length+'개 · 역할과 출처');
    if(r.windowCheck!==undefined&&Array.isArray(r.caseWindows)&&r.caseWindows.length===r.caseBalance?.n&&Array.isArray(r.caseMasks)){
     const windows=fold(audit,'유사사례별 직접 비교 지표 · '+r.caseWindows.length+'건');
     el(windows,'small','현재 패턴 '+r.queryStart+' ~ '+r.date+' · 발행 당시 비교 순서 · 이후 종가는 패턴 비교에서 제외');
     const minimum=weakestCases(r);
     if(minimum)el(windows,'strong',minimum);
     for(const [i,[start,end,outcome]] of r.caseWindows.entries()){
      const labels=trackerDefinitions.filter(d=>{
       const j=r.inputs.indexOf(d.id);
       return j>=0&&(r.caseMasks[j]&(1<<i));
      }).map(d=>d.label);
      el(windows,'p',(i+1)+'. '+start+' ~ '+end+' · 이후 만기 '+outcome);
      el(windows,'small',labels.length+'/'+r.inputs.length+'개 비교 · '+(labels.join(' · ')||'비교 입력 없음'));
     }
    }
    if(typeof r.roleSnapshot.sources?.gold==='string')el(audit,'small','보조 입력 · 금 선물(47종 외) · '+r.roleSnapshot.sources.gold);
    const changes=inputChanges(records,r);
    if(changes){
     el(audit,'strong','직전 발행 대비 · '+changeLabel(changes));
     for(const v of [...changes.removed,...changes.added,...changes.reclassified]){
      const pair=fold(audit,v.label+' · '+v.prior.role+' → '+v.role);
      for(const [date,item] of [[changes.from,v.prior],[changes.to,v]]){
       el(pair,'p',date+' · '+item.role+' · '+item.reason);
       if(item.role==='직접 입력')el(pair,'small',item.source);
      }
     }
    }else if(r.previousIssue!==undefined)el(audit,'small',comparisonWait(r));
    for(const role of ['직접 입력','참고','보류']){
     const group=roles.filter(v=>v.role===role);
     const section=fold(audit,role+' '+group.length+'개');
     for(const v of group){
      el(section,'p',v.label+' · '+v.reason);
      if(role==='직접 입력')el(section,'small',v.source);
     }
    }
   }else if(r.roleSnapshot)el(box,'small','발행 당시 지표 기록 확인 필요');
   const spread=issuedSpread(all,r);
   if(spread){
    const comparison=fold(box,spreadLabel(spread));
    el(comparison,'small','발행 당시 세 모델 · (최고 전망 − 최저 전망) ÷ 기준 종가 · 전망은 추정값');
    const point=results.at(-1);
    const gap=point?.date===history.at(-1)?.date&&interimFloor(spread,point);
    if(gap)el(comparison,'p',point.date+' 경로 하단 추정 '+fmt(gap.floor)+' · 보고 종가 '+fmt(point.close)+
     (gap.shortfall>0?' · 하단 이탈 '+fmt(gap.shortfall)+'%':' · 하단 이상'));
    if(results.length){
     for(const days of [1,2])for(const threshold of savedThresholds(spread.peers,days)){
      const trace=floorTrace(spread,results,threshold,days);
      if(trace)el(comparison,'p','발행 당시 하단 이탈 기준 '+threshold+'%'+(days===2?' 2거래일 연속':'')+' · '+results.at(-1).date+'까지의 보고 종가로 만기 전 구간 재현 · '+
       (trace.first?'첫 충족 '+trace.first+' · 누적 '+trace.count+'거래일':'이탈 없음'));
     }
    }
    try{
     const seen=observations(localStorage).filter(v=>v.symbol===r.symbol&&v.date===r.date&&v.created===r.created&&v.horizon===r.horizon);
     if(seen.length){
      const log=fold(comparison,'이 기기에서 확인한 경로 알림 '+seen.length+'건');
      el(log,'small','08·14에서 조건 판정 시 저장 · 과거 종가 재현과 별도 · 같은 종가일·조건은 최초 확인만 표시');
      for(const v of seen){
       if(v.previous){
        const prior=results.find(p=>p.date===v.previous.day);
        el(log,'small','연속 이탈 첫날 '+v.previous.day+' · 하단 추정 '+fmt(v.previous.floor)+' · Yahoo Finance 보고 '+fmt(v.previous.close)+
         (!prior?' · 재대조 대기':prior.close!==v.previous.close?' · 현재 보고 '+fmt(prior.close):''));
       }
       const point=results.find(p=>p.date===v.day);
       el(log,'p',v.day+' · '+v.threshold+'% · '+v.days+'거래일 기준 · 하단 추정 '+fmt(v.floor)+
        ' · Yahoo Finance 보고 '+fmt(v.close)+' · 확인 '+new Date(v.checked).toLocaleString('ko-KR')+
        (!point?' · 재대조 대기':point.close!==v.close?' · 현재 보고 '+fmt(point.close):''));
      }
     }
    }catch{el(comparison,'small','경로 알림 보관 기록 확인 필요');}
    const outcome=spreadOutcome(spread,firstReceipts);
    el(comparison,'p',outcome?outcome.date+' 최초 확인 종가 '+fmt(outcome.close)+' · '+outcome.position:
     '세 모델의 동일 만기·종가 대조 대기');
    if(outcome)el(comparison,'small','종가 유지 오차 '+fmt(outcome.comparison.hold)+'%'+
     (outcome.comparison.lost?' · 세 모델 모두 종가 유지보다 큰 오차':''));
    for(const peer of spread.peers)el(comparison,'p',peer.model+' · '+fmt(peer.values.at(-1))+
     (outcome?' · 오차 '+fmt(100*Math.abs(peer.values.at(-1)/outcome.close-1))+'%':''));
   }
   const due=maturityDay(r);
   const gap=maturityGap(r,history,results);
   if(gap)el(box,'p',gap+'부터 거래일과 보고 종가의 연속성 확인 필요 · 만기 평가 보류').className='validation-pending';
   else if(due&&base?.close===r.values[0]&&!lateIssue(r,history[history.indexOf(base)+1])&&results.length<r.horizon){
    el(box,'p','만기 예정 '+due+' · 거래일 달력 기준 추정 · 연속 종가 확인 '+results.length+'/'+r.horizon+'거래일');
   }
   outcomePanel(box,r,history,market.indices.get(r.symbol==='NDX'?'SPX':'NDX'));
   if(r.evidence?.length){
    const evidence=fold(box,'발행 당시 입력 근거 '+r.evidence.length+'개');
    if(Array.isArray(r.warnings))for(const warning of r.warnings)if(typeof warning==='string')el(evidence,'small','발행 당시 · '+warning);
    crossPanel(evidence,r.cross);
    if([models.yearReview,models.yearFollow].includes(r.model)){
     const check=fold(evidence,'제안 v134 · 발행 당시 연도별 방향 안정성');
     for(const line of stabilityText(r.stability))el(check,'p',line);
    }
    if(r.events)releasePanel(evidence,r.events.sessions,r.events.factors?.at?.(-1),'',r.events.policy,r.events.other,r.events.omitted,r.events.buffer);
    if(r.rolling)el(evidence,'p',r.rolling==='history'?'발행 당시 게시 이력만 사용':'게시 이력과 해당 검토판 신호 사용');
    if(r.reviewed)el(evidence,'p',r.reviewed+' 검토판 · 현재 신호는 전망 폭 조정에만 사용');
    for(const v of r.evidence)el(evidence,'p',v.label+' · '+(v.display?v.display+' · ':'')+(v.description?v.description+' · ':'')+v.source+' · '+(v.reportEstimate||v.mix?'보도일 '+v.date:v.scenario?(v.date?.length===7?'발표월 ':'발표일 ')+v.date:v.previousDate?v.previousDate+' → '+v.date:'기준일 '+v.date)+' · '+(v.estimated?'추정':'보고'));
   }
   if(!base)return el(box,'p','기준일 종가가 게시 이력 범위에 없어 비교를 보류합니다.');
   if(base.close!==r.values[0])return el(box,'p','발행 당시와 현재 게시 기준 종가가 달라 성과 집계에서 제외했습니다.');
   const check=sharedOutcomes(archive,market.indices,r.model,r.date);
   if(check){
    const review=fold(box,'제안 v123 · 발행 경로와 실제 상대 수익률');
    el(review,'small',r.date+' 기준 · 같은 모델의 두 발행 경로에서 공통 가정 '+check.combinations.toLocaleString('ko-KR')+'가지를 재계산합니다. 나스닥100 수익률에서 S&P 500 수익률을 뺀 값입니다. 통계적 신뢰구간이 아닙니다.');
    for(const v of check.checked)el(review,'p','+'+v.session+'거래일 · '+v.date+' Yahoo Finance 보고 종가 기준 실제 '+v.actual.toFixed(4)+'%p · 가정 '+v.low.toFixed(4)+' ~ '+v.high.toFixed(4)+'%p · '+v.state);
    if(!check.checked.length)el(review,'p','두 발행 이후 공통 1·5·10거래일 종가 대기');
   }
   const peers=archive.filter(p=>p.symbol===r.symbol&&p.date===r.date&&p.model!==r.model);
   if(peers.length){
    const panel=fold(box,'제안 v114 · 발행 당시 47개 지표 대조');
    el(panel,'small','같은 기준 종가의 발행 기록만 비교합니다. 저장된 근거가 같아도 산식·원값·발행 시각은 다를 수 있습니다.');
    const pick=select(panel,'대조할 발행 모델',Object.fromEntries(peers.map(p=>[p.model,p.model])));
    const detail=el(panel,'div');
    function compare(){
     detail.replaceChildren();
     const matches=peers.filter(p=>p.model===pick.value);
     const peer=matches[0];
     const pair=matches.length===1&&records.filter(x=>x.date===r.date).length===1&&pairedIssues(r,peer,history);
     if(!pair)return el(detail,'p','중복 기록 또는 발행 입력 근거·기준값 확인 필요');
     el(detail,'p','대조 모델 → 선택 모델 · 입력 표기 차이 '+pair.changes.length+'/47개');
     const impact=stabilityImpact(r,peer,pair,models);
     if(impact){
      el(detail,'p','제안 v135 · 연도별 조정으로 추정값이 달라진 '+impact.changed+'일 중 공통 검증 '+impact.n+'일');
      if(impact.n)el(detail,'small','조정 후 절대 오차 감소 '+impact.better+'일 · 조정 후 − 조정 전 평균 절대 오차 차이 '+impact.mean.toFixed(4)+'%p');
     }
     const contrast=!pair.changes.length&&declineContrast(peer.cross,r.cross);
     if(contrast)el(detail,'p',declineText(contrast));
     for(const {label,before,after} of pair.changes){
      const text=v=>[v.role,v.source].filter(Boolean).join(' · ');
      el(detail,'p',label+' · '+text(before)+' → '+text(after)+(text(before)===text(after)?' · 세부 근거 또는 반영 방식 차이':''));
     }
     el(detail,'small','제안 v115 · 두 모델이 모두 발행된 뒤의 공통 검증일만 집계합니다. 절대 오차 차이가 음수일 때 선택 모델의 오차가 작습니다. 특정 지표의 효과로 단정할 수 없습니다.');
     if(!pair.scores.length)el(detail,'p','공통 검증 종가 대기');
     for(const v of pair.scores)el(detail,'p','+'+v.i+'거래일 · '+v.date+' 실제 '+fmt(v.actual)+' · 절대 오차 차이 '+v.delta.toFixed(4)+'%p');
    }
    pick.onchange=compare;compare();
   }
   if(!results.length&&gap)return;
   if(!results.length){
    const next=history[history.indexOf(base)+1];
    const waiting=beforeCloseIssues([r]).length?'장 마감 전 저장 · 성과에서 제외':base&&lateIssue(r,next)?'첫 거래일 평가 시각 이후 저장 · 성과에서 제외':base?.close===r.values[0]?'발행 이후 비교 가능한 실제 종가 대기':'발행 기준 종가 확인 필요';
    el(box,'p',waiting).className='validation-pending';
    return;
   }
   const maturity=results.find(v=>v.i===market.horizon);
   el(box,'p',periodLabel(market.horizon)+' 만기 · '+(maturity?maturity.date+' 방향 '+(maturity.correct?'적중':'불일치')+' · 오차 '+fmt(maturity.error)+'%':'검증 가능한 종가 대기'));
   el(box,'h2','경로 방향 적중 '+results.filter(v=>v.correct).length+' / '+results.length);
   const table=fold(box,'거래일별 방향과 오차');
   for(const v of results)el(table,'p',v.date+' · '+(v.correct?'적중':'불일치')+' · 오차 '+fmt(v.error)+'%\n전망 '+fmt(v.predicted)+' '+sign(v.direction)+' / 실제 '+fmt(v.close)+' '+sign(v.actual));
  }
  date.onchange=show;show();
  const totals=fold(area,'실제 발행 누적 성과 · 거래일별');
  el(totals,'small','제안 · 현재 게시 이력에서 기준일까지 20거래일의 지수 등락으로 구분합니다. 두 모델의 공통 표본은 기준일과 검증일이 모두 같은 실제 발행분입니다. 발행 시각은 다를 수 있습니다.');
  const trend=select(totals,'기준일까지 시장 흐름',{all:'전체',1:'상승',0:'보합','-1':'하락'});
  const peers=[...new Set(archive.filter(r=>r.symbol===ticker.value&&r.model!==model.value&&options.some(k=>models[k]===r.model)).map(r=>r.model))];
  const peer=select(totals,'공통 표본 기준',{'':'선택 모델 전체',...Object.fromEntries(peers.map(m=>[m,m]))});
  const scope=select(totals,'제안 v71 · 발행 입력 대조',{all:'공통 기준일·검증일',same:'지표·출처·기준일·보고/추정 구분도 동일',exact:'제안 v117 · 47개 입력 표기 동일',single:'제안 v117 · 47개 중 한 항목만 다름'});
  const note=el(totals,'small','저장된 입력 목록과 판본 표기를 비교합니다. 입력 근거가 없는 기록은 동일 조건 대조에서 제외하며 수치 일치까지 확인하지 않습니다.');
  const swap=el(totals,'button','같은 표본으로 상대 모델 보기');
  const list=el(totals,'div');
  function summarize(){
   swap.hidden=scope.parentElement.hidden=note.hidden=!peer.value;
   list.replaceChildren();
   const strict=peer.value&&['exact','single'].includes(scope.value);
   const sample=strict?matchedInputs(archive,ticker.value,model.value,peer.value,Number(scope.value==='single')):archive;
   if(strict)el(list,'small','새 형식으로 저장된 47개 입력의 역할·발표일·신호 강도 등 근거 표기를 대조합니다. 중복 발행과 구형 기록은 제외합니다. 모델 산식 차이가 있어 인과관계를 뜻하지 않습니다.');
   const bins=issuedBins(sample,market.indices.get(ticker.value),{symbol:ticker.value,model:model.value,horizon:market.horizon,peer:peer.value,trend:trend.value,paired:true,sameInputs:scope.value==='same',compareHold:true});
   if(!bins.length)el(list,'p',peer.value||trend.value!=='all'?'조건에 맞는 실제 발행·검증 표본이 없습니다.':'발행 후 실제 종가 대기');
   for(const [i,b] of bins)
    el(list,'p','+'+i+'거래일 · 방향 적중 '+b.hits+'/'+b.count+' ('+fmt(100*b.hits/b.count)+'%) · 평균 절대 오차 '+fmt(b.error/b.count)+'%');
   if(bins.length){
    const comparison=fold(list,'제안 · 같은 검증일의 단순 보유와 비교');
    el(comparison,'small','발행 기준일 종가를 유지한 경우와 실제 발행 전망의 평균 절대백분율오차입니다. 다음 거래일과 이후 기간을 따로 비교합니다.');
    for(const [i,b] of bins){
     const loss=b.error/b.count,hold=b.holdError/b.count;
     el(comparison,'p','+'+i+'거래일 · '+b.count+'건 · 전망 '+loss.toFixed(5)+'% · 보유 '+hold.toFixed(5)+'% · 차이 '+(loss-hold).toFixed(5)+'%p');
    }
   }
   if(peer.value&&bins.length){
    const paired=fold(list,'제안 v69 · 공통 표본에서 두 모델의 오차 비교');
    el(paired,'small','기준일·검증일·거래일 차수가 같은 발행분만 비교합니다. 오차 차이는 선택 모델의 평균 절대 오차에서 상대 모델의 값을 뺀 수치입니다. 음수이면 선택 모델의 오차가 작습니다.');
    for(const [i,b] of bins){
     const c=b.comparison;
     el(paired,'p','+'+i+'거래일 · 선택 모델 오차가 작은 경우 '+c.wins+'건 · 큰 경우 '+c.losses+'건 · 동률 '+c.ties+'건 · 평균 차이 '+fmt((b.error-c.peerError)/b.count)+'%p · 방향 적중 '+b.hits+' 대 '+c.peerHits+' (각 '+b.count+'건)');
    }
   }
  }
  swap.onclick=()=>{
   if(!peer.value)return;
   const previous=model.value,flow=trend.value;
   const next=options.find(id=>models[id]===peer.value);
   if(!next)return;
   market.choose(next,market.horizon);
   refresh(previous,flow,scope.value);
  };
  peer.value=selectedPeer;
  trend.value=selectedTrend;
  scope.value=selectedScope;
  if(selectedPeer)totals.open=true;
  peer.onchange=trend.onchange=scope.onchange=summarize;
  summarize();
 }
 selection.onSelection=ticker.onchange=draw;
 draw();
}
