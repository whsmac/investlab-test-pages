import {caseBalance,downsideWeight} from '../phase25/case-balance.mjs';
import {publicBreaks} from '../phase25/public-breaks.mjs';
import {markIndexGaps,previousSessions} from '../phase25/index-sessions.mjs';
import {reportedClose,reportedMarketClose,forecastFx,marketPublicationDay,publicInputIssues} from '../phase25/public-inputs.mjs';
import {yearStability} from '../phase25/year-stability.mjs';
import {h6Calendar} from '../phase25/receipt-calendar.mjs';
import {rateAdjustment,breadthAdjustment,rollingBreadth,bufferedBreadth,balanceReleases} from '../phase25/rate-events.mjs';
import {eventAdjustment} from '../phase25/release-calendar.mjs';
import {proximityWeights} from '../phase25/rolling.mjs';
import {companion,publishedSectors,bindCurrentSignals,currentAdjustment,rollingMode} from '../phase25/current-signals.mjs';
import {weigh,weightedMedian,weightedQuantile,pathAgreement} from '../phase25/tracker-model.mjs';
import {loadExistingFx} from '../market/load-published-portfolio-history.mjs';
import {loadPublishedMarketTrends} from '../market/load-published-market-trends.mjs';
import {loadPublishedMarketIndices} from '../market/load-published-market-indices.mjs';
import {adaptPhase1, phase15PublishedReadOrigin} from '../market/phase15-model.mjs';
import {closeBriefing} from '../market/phase15-analytics.mjs';
import {analyzeHistoricalPatterns} from './historical-patterns.mjs';

// Proposed research baseline only. Keep the matching engine's sample and distance safeguards.
export const proposal = {window:20, horizon:10, name:'유사 구간 중앙값'};

export const models={path:'지수 경로 유사사례',wave:'파동 분석',indicator:'지표 움직임 유사사례',macro:'거시경제 결합',combined:'종합 분석',brother:'형님 지표 기반',institution:'기관 시장전망',trend:'지수 추세',risk:'변동성·낙폭',median:proposal.name+' v1',tracker:'트래커 가중 중앙값 v1',balanced:'트래커 축별 균형 v2',consensus:'트래커 방향 합의 v3',contextual:'시장 여건 조정 v4',sentiment:'시장 심리 방향 합의 v5',scenario:'수급·메모리 전망 시나리오 v6',earnings:'미국 기업이익 전망 반영 v7',retail:'개인 누적 순매수 시나리오 v8',margin:'개인 수급·신용잔고 균형 v9',spot:'DRAM 현물 방향 v10',quarterly:'나스닥100 분기 EPS 변화 v11',sentimentPair:'주식·가상자산 심리 비교 v12',rolling:'게시일별 유사도 가중 v13',releaseDays:'경제지표 발표일 등락 v14',creditSample:'공개 신용거래 표본 v15',rateEvents:'발표일 지수·금리 교차 비교 v16',memoryMix:'게시일별 금리·HBM 시나리오 v17',breadthEvents:'발표일 양대 지수·금리 합의 v18',policyEvents:'목표금리 변경 이후 발표 반응 v19 (12월 28일 대조판)',rollingBreadth:'발표일·기타 거래일 균형 v20',crossPath:'지수·지표 동행 구간 v21',releaseMix:'발표 종류별 빈도 조정 v22',jointStrength:'양대 지수·금리 변동 강도 v24',sectorBreadth:'11개 업종 동행 확인 v25',flashSpot:'NAND 칩 현물 대조 v26',weeklyClose:'연준 주평균·수요일 잔액 대조 v27',stockBreadth:'업종 ETF·대표 종목 교차 확인 v29',releaseExcess:'발표 대응일 초과 변동 비교 v31',rollingRelease:'게시일별 발표·업종 대조 v32',bufferedRelease:'제안 · 발표 다음 날을 비교군에서 제외 v43',marginHistory:'제안 · 발표 비교군과 신용잔고 13개월 대조 v47',segmentAgreement:'제안 · 금리·환율·유가 구간별 일치도 v52',creditPrecision:'제안 · CDX 표시 정밀도와 신호 강도 v54',creditHistory:'제안 · CDX와 신용잔고 13개월 대조 v59',releasePersistence:'제안 · 발표 다음 거래일 방향 확인 v63',relativeLeadership:'제안 · 두 지수 상대 강세 대조 v67',h6Release:'제안 · M2 발표일 포함 25거래일 대조 v73',pairedMoves:'제안 · 두 지수 변동폭 대조 v79',confirmedMoves:'제안 · 발표 지속성과 변동폭 통합 v86',datedValuation:'제안 · NDX 선행 배수 부담 가정 v90',rollingFollow:'제안 · 후속 게시판 발표 지속성 v93',memoryConfirmation:'제안 · 동일 규격 DRAM 대조 v99',jointDecline:'제안 · 동반 하락 시점 대조 v118',rollingDecline:'제안 · 후속 게시판 동반 하락 대조 v119',yearReview:'제안 · 연도별 방향 안정성 v132',yearFollow:'제안 · 후속 게시판 연도별 방향 안정성 v133'};
// Current-only models share the same historical engine. A new edition must
// be explicitly registered before the audit or UI can select it.
export const currentVersions=Object.freeze({contextual:4,sentiment:5,scenario:6,earnings:7,retail:8,margin:9,spot:10,quarterly:11,sentimentPair:12,rolling:13,releaseDays:14,creditSample:15,rateEvents:16,memoryMix:17,breadthEvents:18,policyEvents:19,rollingBreadth:20,crossPath:21,releaseMix:22,jointStrength:24,sectorBreadth:25,flashSpot:26,weeklyClose:27,stockBreadth:29,releaseExcess:31,rollingRelease:32,bufferedRelease:43,marginHistory:47,segmentAgreement:52,creditPrecision:54,creditHistory:59,releasePersistence:63,relativeLeadership:67,h6Release:73,pairedMoves:79,confirmedMoves:86,datedValuation:90,rollingFollow:93,memoryConfirmation:99,jointDecline:118,rollingDecline:119,yearReview:132,yearFollow:133});
const needs={
 4:'게시 지수와 같은 기준일의 1.5 검토 자료 및 유사 사례',
 5:'같은 검토판의 지수와 세 판본의 심리 방향 합의',
 6:'v5 검토판과 수급·계약가격 전망',
 7:'같은 검토판의 시장·수급·메모리·기업이익 전망',
 8:'v7 검토판과 전년 연간 순매수를 넘는 개인 누적 추정 근거',
 9:'v8 검토판과 FINRA 월말 신용잔고 보고판',
 10:'v9 검토판과 동일 세션의 DRAM 현물 호가',
 11:'v10 검토판과 같은 보고서의 나스닥100 분기 EPS 전망',
 12:'v11 검토판과 Alternative.me의 연속된 두 날짜 보고',
 13:'두 지수의 같은 기준일 종가와 당일 게시판, 비교 가능한 두 축 이상',
 14:'v13 게시 조건과 최근 20거래일 중 공식 발표에 대응하는 종가 등락 3일 이상',
 15:'v14 조건과 같은 검토판의 CDX IG·HY 공개 거래 표본',
 16:'v15 조건과 발표 전후 지수 및 10년물 금리의 동일 거래일 관측 3쌍 이상',
 17:'두 지수의 동일 기준일과 발표일 금리 관측 3쌍 이상, 검토일에는 v16 및 HBM 혼합 ASP 근거',
 18:'두 지수와 금리의 공통 발표 거래일 3일 이상, 검토일에는 v17 근거',
 19:'목표범위 변경 효력일 이후 공통 발표 거래일 3일 이상과 1.5 대조 완료 기간 필요',
 20:'최근 20거래일 중 두 지수와 금리 공통 관측 10일 이상, 발표일 외 관측 3일 이상 및 당일 게시 확인',
 21:'v20 자료와 지표 2종 이상을 12일 이상 대조한 과거 구간 10건 이상 및 전체의 절반 이상',
 22:'v21 조건과 공식 발표 대응 거래일 3일 이상',
 24:'v22 조건과 두 지수 및 미국 10년물의 공통 변동폭 확인',
 25:'v21 지표 대조와 같은 게시일의 11개 업종 종가 및 두 지수·금리 공통 관측 10일 이상',
 26:'v25 조건과 12월 29일 검토판의 NAND 칩 현물 4종',
 27:'v26 자료와 같은 주의 연준 H.4.1 지급준비금·TGA 수요일 잔액 차이',
 29:'v27 검토판과 11개 업종 ETF 및 대표 종목 24개의 동일 거래일 종가',
 31:'v29 조건과 발표 대응 3일 및 기타 공통 거래일 10일 이상',
 32:'동일 게시일 양대 지수·지표 이력과 업종·대표 종목, 기타 공통 거래일 10일 이상',
 43:'최근 25거래일 중 발표 대응 3일과 발표 직후를 뺀 비교일 10일 이상',
 47:'v43의 비교일 조건과 12월 29일 검토한 FINRA 연속 13개월 보고판',
 52:'v32의 게시일 조건과 금리·환율·유가 중 2종 이상 경로 대조',
 54:'v52와 동일한 검토판의 CDX 공개 표본',
 59:'v54와 같은 검토판의 FINRA 연속 13개월 보고',
 63:'v59 검토판과 발표 다음 거래일 3쌍 이상, 기타 거래일 10일 이상',
 67:'v52 게시일 조건 및 두 지수 상대 강세 12쌍 이상',
 73:'v67 게시 조건 및 25거래일의 발표·일반 거래일 대조',
 79:'v73 게시 조건과 두 지수 공통 변동폭 12쌍 이상',
 86:'v79 공통 변동폭, FINRA 13개월과 발표 직후 대조 3일·기타 10일 이상',
 90:'v86 조건과 12월 29일 XTB 확인 후 미국 장 마감 전 검토판',
 93:'12월 28일 이후 새 종가와 동일 게시일의 두 지수·10년물·업종 및 비교군 10일',
 118:'v99 검토판 및 공통 하락 시점 대조 12쌍 이상',
 132:'v86 검토판과 종료 연도 3개 이상, 연도별 제외 후 각 10사례 이상',
 133:'v119 후속 게시판과 종료 연도 3개 이상, 연도별 제외 후 각 10사례 이상',
 119:'v93 후속 게시판 및 공통 하락 시점 대조 12쌍 이상',
 99:'v90 조건과 12월 29일 DRAM 과거 보도 확인 후 미국 장 마감 전 검토판'
};
// Single working candidate for the UI. Explicit choices and previously
// issued series retain their original identifiers and calculations.
export const focusModel='consensus';
import {study} from './forecast-study.mjs';
export const candidates=study.ranking.slice(0,3).map(row=>row.id);
import {horizons,minimumCases,factorVector,distanceLimit} from './forecast-periods.mjs';
export {horizons,minimumCases};
export const researchIds=['wave','path','indicator','institution','trend','macro','combined','brother','consensus','risk'];
export const basis={
 wave:'20거래일을 네 구간으로 나눠 상승·하락 폭이 유사한 과거 파동을 찾습니다.',
 path:'20거래일의 지수 경로와 일별 수익률 차이를 7대 3으로 비교해 이후 누적 수익률 중앙값을 씁니다.',
 indicator:'미국 10년물 금리·금·원유의 변화율이 비슷한 구간을 찾습니다.',
 macro:'미국 10년물 금리·원유·금·원달러(연준 H.10) 변화율을 지수 수익률과 함께 비교합니다.',
 combined:'지수·미국 10년물 금리·금 변화율에 나스닥100과 S&P 500의 로그 수익률 차이를 더해 비교합니다.',
 brother:'미국 10년물·금·원유·원달러 등락과 나스닥100의 S&P 500 대비 상대 수익률 방향을 비교합니다.',
 institution:'기준일 이전 공개된 기관별 동일 지수·만기의 목표치 중앙값을 사용합니다.',
 consensus:'20거래일 지수 경로가 비슷한 사례에 트래커 지표 방향으로 가중치를 주고, 상승·하락이 엇갈리면 전망 폭을 줄입니다.',
 trend:'기술적 분석 · 20거래일 구간의 등락과 마지막 5거래일 수익률이 가까운 사례의 이후 일별 누적 수익률 중앙값을 사용합니다.',
 risk:'20거래일 종가의 일별 로그 수익률 변동성과 최대 하락폭이 가까운 사례의 이후 일별 누적 수익률 중앙값을 사용합니다.'
};
export function chosenModel(value){
  return Object.hasOwn(models,value)?value:focusModel;
}
// Proposed v3 uses the same cases and eligibility as v2. A split vote
// shrinks the median toward a flat close. This is not a calibrated probability.
export function agreement(returns,weights){
  if(!returns.length||returns.length!==weights.length||!returns.every(Number.isFinite)||
     !weights.every(w=>Number.isFinite(w)&&w>0))throw Error('사례 가중치 확인 필요');
  const signed=returns.reduce((sum,v,i)=>sum+Math.sign(v)*weights[i],0);
  return Math.abs(signed)/weights.reduce((a,b)=>a+b,0);
}
export function matchOptions(model,items,window,horizon){
  const features=factorVector(items,model);
  const metric=features?'factors':['trend','risk','wave'].includes(model)?model:'path';
  return {priceBasis:'index_close',window,horizon,features,metric,minMatches:minimumCases[horizon],maxDistancePct:distanceLimit[window]};
}
export function forecast(rows,model='median',items=new Map(),includeCases=false,horizon=proposal.horizon) {
  const latest = rows.at(-1);
  const {window} = proposal;
  if(![10,30,...horizons].includes(horizon)||model==='institution'||horizon!==10&&!researchIds.includes(model))throw Error('전망 기간 확인 필요');
  const indexOnly=researchIds.includes(model)&&model!=='consensus';
  const result = analyzeHistoricalPatterns(rows,{
    ...matchOptions(model,items,window,horizon),asOf:latest.date
  });
  const actual = rows.slice(-window);
  if(!Object.hasOwn(models,model))throw Error('등록되지 않은 모델');
  const current=currentVersions[model];
  // Compare the actual calendar pair for disclosure only. Never fill a missing close.
  const prior=model==='consensus'?previousSessions(rows):null;
  const cases=prior?result.matches.map(m=>({...m,indexPrior:prior.get(m.end)})):result.matches;
  const coverage=!indexOnly&&model!=='median'?weigh(items,cases,latest.date,model==='balanced'||model==='consensus'||!!current,model==='consensus'&&horizons.includes(horizon)):null;
  if(model==='consensus'&&coverage.caseMasks?.length&&horizons.includes(horizon))
    coverage.caseWindows=cases.map(c=>[c.start,c.end,c.outcomeEnd]);
  const policy=model==='policyEvents';
  const downside=model==='jointDecline'||model==='rollingDecline'||model==='yearFollow';
  const forward=model==='rollingFollow'||model==='rollingDecline'||model==='yearFollow';
  const memory=model==='memoryConfirmation'||model==='jointDecline';
  const valuation=memory||model==='datedValuation';
  const confirmed=valuation||model==='confirmedMoves'||model==='yearReview';
  const persistence=confirmed||model==='releasePersistence';
  const combined=persistence||model==='creditHistory';
  const confirmMargin=combined||model==='marginHistory';
  const buffered=forward||persistence||model==='marginHistory'||model==='bufferedRelease';
  const precise=combined||model==='creditPrecision';
  const compareMoves=forward||confirmed||model==='pairedMoves';
  const extendedH6=compareMoves||model==='h6Release';
  const relative=extendedH6||model==='relativeLeadership';
  const segmented=relative||precise||model==='segmentAgreement';
  const dynamic=segmented||buffered||model==='rollingRelease';
  const excess=dynamic||model==='releaseExcess';
  const stocks=excess||model==='stockBreadth';
  const flash=stocks||model==='flashSpot'||model==='weeklyClose';
  const sector=model==='sectorBreadth'||flash;
  const strength=model==='jointStrength'||sector;
  const mix=model==='releaseMix'||strength;
  const cross=model==='crossPath'||mix;
  const balancedDays=model==='rollingBreadth'||cross;
  const breadth=model==='breadthEvents'||policy||balancedDays;
  const paired=model==='rateEvents'||model==='memoryMix'||breadth;
  const withCredit=model==='creditSample'||paired;
  const withEvents=model==='releaseDays'||withCredit;
  const rolling=model==='rolling'||withEvents;
  if(rolling&&result.matches.length){
    coverage.rolling=rollingMode(items,rows);
    coverage.weights=proximityWeights(result.matches,coverage.weights);
    if(cross){
      coverage.cross=pathAgreement(rows,result.matches,items,coverage,segmented,relative?(companion(items,rows)?.rows??null):undefined,compareMoves,downside);
      if(coverage.cross)coverage.weights=coverage.weights.map((w,i)=>w*coverage.cross.cases[i].factor);
    }
  }
  let path=result.statistics?.medianPathPct??[];
  if(coverage){
    path=coverage.used.length<2||(coverage.balanced&&coverage.groups<2)?[]:path.map((_,i)=>weightedMedian(
      result.matches.map(m=>m.futurePathPct[i]),coverage.weights));
  }
  // A matched observation is not an issued input when the candidate is held.
  if(model===focusModel&&!path.length){
    const reason={
      INSUFFICIENT_HISTORY:'지수 거래 이력 부족',
      STALE_HISTORY:'지수 거래 이력 지연',
      MISSING_QUERY_SESSIONS:'최근 비교 구간에 거래일 공백',
      INSUFFICIENT_MATCHES:'유사 구간 '+result.matchCount+'건 · 최소 '+minimumCases[horizon]+'건 필요'
    }[result.status]??'비교 가능한 지표 '+coverage.used.length+'개 · 독립 비교 축 '+coverage.groups+'개 (최소 2개 축 필요)';
    coverage.hold='전망 보류 · '+reason;
  }
  if((model==='consensus'||current)&&path.length){
    coverage.agreement=path.map((_,i)=>agreement(result.matches.map(m=>m.futurePathPct[i]),coverage.weights));
    path=path.map((v,i)=>v*coverage.agreement[i]);
  }
  if(current){
    const complete=path.length&&['sp500','nasdaq100'].every(id=>coverage.used.some(r=>r.id===id&&r.date===latest.date));
    let adjusted=!rolling?currentAdjustment(items,rows,coverage,path,current):
      !complete||!coverage.rolling||(forward&&coverage.rolling!=='history')||((confirmMargin||precise)&&coverage.rolling!=='reviewed')||(flash&&!dynamic&&coverage.rolling!=='reviewed')||(cross&&!coverage.cross)?null:
      (breadth||model==='memoryMix')?(coverage.rolling==='history'?path:currentAdjustment(items,rows,coverage,path,dynamic?32:flash?current:17,confirmMargin,precise,valuation,memory)):
      withCredit?currentAdjustment(items,rows,coverage,path,15):
      coverage.rolling==='history'?path:currentAdjustment(items,rows,coverage,path,12);
    if(adjusted&&withEvents){
      coverage.events=balancedDays?(buffered?
        bufferedBreadth(rows,adjusted,items,coverage,companion(items,rows),persistence||forward,extendedH6?h6Calendar:undefined,forward):
        rollingBreadth(rows,adjusted,items,coverage,companion(items,rows),extendedH6?25:20,extendedH6?h6Calendar:undefined)):
        breadth?breadthAdjustment(rows,adjusted,items,coverage,companion(items,rows),policy):
        paired?rateAdjustment(rows,adjusted,items,coverage):eventAdjustment(rows,adjusted);
      if(mix){
        if(extendedH6)coverage.h6Calendar=true;
        const quotes=sector?publishedSectors(items,rows):undefined;
        const sample=coverage.events;
        // Once the reviewed calendar rolls off, leave unmatched releases
        // outside the comparison. Never divide sparse releases into the other days.
        const historyOnly=dynamic&&coverage.rolling==='history'&&sample?.sessions.length===0;
        const insufficient=dynamic&&sample&&sample.other.length<10;
        coverage.events=(sector&&!quotes)||insufficient?null:
          balanceReleases(sample,adjusted,latest.close,strength,quotes,stocks,excess&&!historyOnly);
        if(dynamic&&coverage.events)coverage.publicationDay=quotes.generatedOn;
        if(sector&&!coverage.events){
          const reason=buffered&&(!sample||insufficient)?needs[forward?93:persistence?63:43]:!sample?'두 지수와 10년물 공통 거래일 부족':excess&&((!historyOnly&&sample.sessions.length<3)||sample.other.length<10)?'발표 대응 3일 또는 기타 거래일 10일 미만':!quotes?
            '지수와 업종 자료의 게시일 불일치 또는 미게시':stocks?'11개 업종·대표 종목의 동일 거래일 종가 누락 또는 기한 경과':'11개 업종의 동일 거래일 종가 누락 또는 기한 경과';
          coverage.hold='v'+current+' 보류 · '+reason;
        }
      }
      adjusted=coverage.events?adjusted.map((v,i)=>v*coverage.events.factors[i]):null;
    }
    if(adjusted&&(model==='yearReview'||model==='yearFollow')){
      const study=yearStability(result.matches,coverage.weights,latest.date);
      if(study){
        coverage.stability=study;
        adjusted=adjusted.map((v,i)=>v*study.sessions[i].factor);
      }else adjusted=null;
    }
    if(!adjusted)coverage.hold??='v'+current+' 보류 · '+needs[current]+' 확인 필요';
    path=adjusted??[];
  }
  if(mix&&path.length){
    coverage.distribution=path.map((_,i)=>{
      const values=result.matches.map(m=>m.futurePathPct[i]);
      const [low,middle,high]=[.25,.5,.75].map(q=>weightedQuantile(values,coverage.weights,q));
      return {session:i+1,low,middle,high};
    });
  }
  const estimates = path.map((pct,i)=>({
    session:i+1, close:latest.close*(1+pct/100)
  }));
  // All current-signal factors are positive. The direction used by the
  // subsequent event adjustment is unchanged in each comparison.
  if(coverage?.soxStudy){
    const {arms,...study}=coverage.soxStudy;
    if(path.length===proposal.horizon)coverage.soxStudy={...study,paths:arms.map(arm=>
      path.map((v,i)=>latest.close*(1+v*arm[i]/coverage.adjustment.factors[i]/100)))};
    else delete coverage.soxStudy;
  }
  if(path.length&&coverage?.adjustment?.comparisons){
    coverage.sensitivity=coverage.adjustment.comparisons.map(({key,ids,factors})=>({
      key,ids,closes:factors.map((factor,i)=>latest.close*(1+path[i]*factor/coverage.adjustment.factors[i]/100))
    }));
  }
  return {actual, estimates, ...(path.length&&horizons.includes(horizon)?{caseBalance:caseBalance(result.matches,horizon),...(model==='consensus'?{downsideWeight:downsideWeight(result.matches,horizon,coverage.weights)}:{})}:{}), matches:result.matchCount,coverage,model,...(includeCases?{cases:result.matches}:{})};
}

export async function readForecast({origin,fetcher,context=false,clock=()=>new Date(),today=clock()}) {
  const trends = new URL('./market-trends.html',origin);
  const breaks=publicBreaks();
  const opts={acceptClose:breaks.accept(reportedClose),origin:phase15PublishedReadOrigin(trends.href),today,fetcher};
  const marketOpts={...opts,acceptClose:breaks.accept(reportedMarketClose)};
  // Independent saved files. Only the index series is mandatory.
  const [{series:indices,generatedOn},quotes,fx]=await Promise.all([
    loadPublishedMarketIndices({...marketOpts,includeMetadata:true}),
    context?loadPublishedMarketTrends(marketOpts).catch(()=>null):undefined,
    context?loadExistingFx(opts).catch(()=>null):undefined
  ]);
  for(const [symbol,rows] of indices)breaks.apply(symbol,rows);
  markIndexGaps(indices);
  // As in 1.5 B220, exclude every unconfirmed futures session, even
  // when more than one trailing session was included by the publisher.
  if(quotes){
    quotes.generatedOn=marketPublicationDay(quotes.generatedOn,today);
    // Only compare quality flags within the confirmed session range.
    // Never join the observations on either side of a rejected close.
    const futures=new Set(['CL=F','GC=F']);
    quotes.unconfirmed=new Set(quotes.unconfirmedRows.filter(r=>!futures.has(r.ticker)||
      quotes.generatedOn&&r.date<quotes.generatedOn).map(r=>r.ticker));
    for(const key of quotes.unconfirmed)quotes.series.delete(key);
    for(const key of futures){
      const series=quotes.series.get(key);
      if(series)quotes.series.set(key,quotes.generatedOn?series.filter(r=>r.date<quotes.generatedOn):[]);
    }
  }
  for(const [symbol,rows] of quotes?.series??[])breaks.apply(symbol,rows);
  breaks.apply('USDKRW',fx?.rows);
  breaks.apply('USDKRW',fx?.yahooEvidence);
  const modelFx=forecastFx(fx,today.toISOString().slice(0,10));
  const items=adaptPhase1({indices,today,trends:quotes,fx:modelFx});
  for(const item of items.values()){
    breaks.apply(item.binding?.symbol,item.rows);
    if(item.binding?.route!=='market-indices')continue;
    const series=indices.get(item.binding.symbol);
    for(const [i,row] of item.rows.entries())if(series[i].breakBefore)row.breakBefore=true;
  }
  if(context)bindCurrentSignals(items,indices,generatedOn,today,clock,quotes);
  return {indices,briefing:closeBriefing(items),items,fx,quotes,inputIssues:context?publicInputIssues(quotes,fx,modelFx):{},
    publication:{indexDay:generatedOn,marketDay:quotes?.generatedOn??null}};
}
