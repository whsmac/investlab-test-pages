// Reuse the Phase 1.5 price join (a93f01f2) on the same public snapshot.
// Disclosed holdings and dated close pairs are diagnostics only, never votes.
import {marketPublicationDay} from '../src/phase25/public-inputs.mjs';
import {secFilingView} from '../src/market/phase15-sec-annual.mjs';
import {referenceSecPrices} from '../src/market/phase15-sec-price-reference.mjs';
import {SPY_SYMBOL_CHANGES,FUND_SECONDARY_ROSTERS,QQQ_OCT_CHANGE,SPY_SECONDARY_ROSTER,FUND_CURRENT_REFERENCE,QQQ_INDEX_CHANGE,spyIndexAdditionPrices,qqqIndexAdditionPrices,sectorSnapshot,sectorPriceCoverage,supplementFilingPrices} from '../src/market/phase15-heatmap-followup.mjs';

// Sector ETF moves and estimates from classified filing holdings have
// different populations. Neither is a return on the whole underlying index.
export function sectorReview(id,trends,period,view){
 const snapshot=sectorSnapshot(id,trends,period,view.priceDate,view.baseline);
 if(!snapshot||snapshot.date>view.priceDate)return null;
 const {rows,unassigned,ambiguous}=sectorPriceCoverage(snapshot,view);
 return {source:snapshot.source,url:snapshot.url,asOf:snapshot.date,
  unassigned:unassigned.length,ambiguous:ambiguous.length,
  rows:rows.map(({name,code,known,comparable,displayChange,displayBasis})=>({
   name,code,known,comparable,change:displayChange,basis:displayBasis
  }))};
}

function sectorLines(s){
 if(!s)return '';
 const details=s.rows.map(r=>{
  const basis=r.basis==='proxy'?'업종 ETF '+r.code+' 보고 종가 기준':r.basis==='filing-estimate'?'공시 종목 비중 가중 추정':'비교 보류';
  return '  - '+r.name+' · '+basis+(Number.isFinite(r.change)?' '+r.change.toFixed(2)+'%':'')+
   ' · 분류 종목 종가 '+r.known+'/'+r.comparable;
 });
 return ['','  - ['+s.source+']('+s.url+') · '+s.asOf+' 분류 기준 · 미분류 '+s.unassigned+' · 중복 분류 '+s.ambiguous,...details].join('\n');
}

// Issuer totals and index events never change the older SEC denominator.
export function compositionReview(id,trends,{date,baseline,priceDate}){
 const ref=FUND_CURRENT_REFERENCE[id];
 const issuer=ref&&date<ref.date&&ref.date<=priceDate?ref:null;
 const addition=event=>id==='QQQ'&&date<event.effective&&event.published<=priceDate&&event.effective<=priceDate?
  {...event,prices:qqqIndexAdditionPrices(trends,baseline,priceDate,event)}:null;
 const spChanges=id==='SPY'?spyIndexAdditionPrices(trends,baseline,priceDate,date).filter(e=>e.published<=priceDate):[];
 const r=id==='SPY'?SPY_SECONDARY_ROSTER:FUND_SECONDARY_ROSTERS[id];
 // A symbol match is not evidence of identity, a price pair, or ownership on the filing date.
 const roster=r&&(!r.oldDate||r.oldDate===date)&&date<r.date&&r.date<=r.checked&&r.checked<=priceDate?r:null;
 return {issuer,additions:addition(QQQ_INDEX_CHANGE),october:addition(QQQ_OCT_CHANGE),spChanges,roster};
}

function compositionLines({issuer,additions,october,spChanges=[],roster:r}){
 const out=[];
 if(issuer)out.push('  - ['+issuer.source+']('+issuer.url+') · '+issuer.date+' 보고 · '+issuer.scope+' '+issuer.count+'개 · 이전 공시 분모와 별도');
 if(Number.isFinite(issuer?.topTenWeight))out.push('  - '+issuer.source+' · '+issuer.date+' 상위 10종목 '+issuer.topTenKind+
  ' '+issuer.topTenWeight.toFixed(2)+'% · 반올림된 공시값 기준 · 전체 구성비 갱신 제외');
 if(r?.tickerCount){
  out.push('  - ['+r.source+']('+r.url+') · '+r.date+' 기준 · '+r.checked+' 확인 · 2차 보고 · 전체 '+r.count+
   '개 중 주식 티커 일치 '+(r.oldTickerMatches+r.additionTickerMatches)+'/'+r.tickerCount+' (비중 '+r.matchedWeight.toFixed(2)+
   '%) · 기타 '+r.otherPositions+'개 · 가격 확보와 별도 · 공시 분모 유지');
 }else if(r){
  out.push('  - ['+r.source+']('+r.url+') · '+r.date+' 기준 · '+r.checked+' 확인 · '+r.kind+
   ' · [보유 목록]('+r.csvURL+') 티커·공식 변경 대조 '+(r.oldTickerMatches+r.additionTickerMatches+r.renamedTickerMatches)+'/'+r.count+
   ' (비중 '+r.matchedWeight.toFixed(3)+'%, 반올림) · 공식 변경 '+r.renamedTickerMatches+'개 + 기존 공시 '+r.oldTickerMatches+'개 + 신규 편입 '+r.additionTickerMatches+'개',
   '    - 미확정 '+r.unresolved.map(v=>'['+v.ticker+']('+v.url+') ('+v.reference+')').join(' · ')+' · 종목 동일성·가격 확인과 별도 · 공시 분모 유지');
  for(const e of SPY_SYMBOL_CHANGES)out.push('    - '+e.from+' → '+e.to+' · '+e.effective+' 변경 · ['+e.source+']('+e.url+') 보고');
 }
 if(spChanges.length)out.push('  - S&P 500 편입 · 공시 보유 종목과 별도 · 편입 전 기간 포함 가능 · 지수 기여도 계산 제외');
 for(const p of spChanges){
  const removed=p.removedEffective<=p.current?' · '+p.removedEffective+' 제외 '+p.removed:'';
  const quote=p.priceUrl?'['+p.priceSource+']('+p.priceUrl+') 보고 종가 '+p.close.toFixed(2)+' USD':'종가 미확인';
  const change=Number.isFinite(p.change)?' · '+p.baseline+' 대비 계산 '+p.change.toFixed(2)+'%':' · 비교 보류';
  out.push('    - [S&P DJI]('+p.url+') '+p.published+' 발표 · '+p.effective+' 편입 '+p.ticker+removed+
   ' · '+p.current+' '+quote+change);
 }
 for(const event of [october,additions].filter(Boolean)){
  const {source,url,published,effective,removed,prices}=event;
  out.push('  - ['+source+']('+url+') · '+published+' 발표 · '+effective+' 나스닥100 편입 · 제외 '+removed.join(', '));
  out.push('  - 신규 편입 종목의 같은 기간 종가 비교 · 편입 전 기간이 포함될 수 있음 · 지수 기여도 계산 제외');
  for(const p of prices){
   const change=Number.isFinite(p.change)?' · 종가 기준 계산 '+p.change.toFixed(2)+'%':' · 비교 보류';
   const link=p.url?'['+p.source+']('+p.url+')':'출처 미확인';
   const base=p.baselineUrl&&p.baselineUrl!==p.url?' · [시작일 출처]('+p.baselineUrl+')':'';
   out.push('    - '+p.ticker+' · '+link+base+' · '+p.current+' '+(p.close===null?'종가 미확인':'보고 종가 '+p.close.toFixed(2)+' USD')+change);
  }
 }
 return out.length?'\n'+out.join('\n'):'';
}

export function etfCoverage(trends,portfolioPrices,now,period='1m'){
 if(!trends?.series?.size||!marketPublicationDay(trends.generatedOn,now))return [];
 if(!['1d','1w','1m','6m'].includes(period))throw Error('ETF 비교 기간 확인 필요');
 const reports=[],closes=new Map();
 for(const id of ['SPY','DIA','QQQ','SOXX']){
  const filing=secFilingView(id,{now});
  const base=referenceSecPrices(filing,trends,period,{now,portfolioPrices});
  if(!base?.baseline||!base.priceDate||base.priceDate>=trends.generatedOn)continue;
  const view=supplementFilingPrices(base,trends);
  const pairs=view.tiles.filter(t=>Number.isFinite(t.change));
  const {up,down,flat,missing}=view.priceDirections;
  if(pairs.length!==view.priceCount||pairs.length!==up+down+flat||
     pairs.length+missing!==view.tiles.length||pairs.some(t=>!(t.priceClose>0&&t.baselineClose>0)||
     Math.abs(t.change-100*(t.priceClose/t.baselineClose-1))>1e-8||!t.priceSourceUrl)){
   throw Error(id+' 공시 종목 수 또는 종가 쌍 불일치');
  }
  // Compare each listed ticker only on the same date across filings.
  for(const t of pairs){
   if(!t.ticker)throw Error(id+' 종가 종목 연결 누락');
   for(const [date,price] of [[view.baseline,t.baselineClose],[view.priceDate,t.priceClose]]){
    const key=t.ticker+'@'+date;
    if(closes.has(key)&&closes.get(key)!==price)throw Error(key+' ETF 간 종가 불일치');
    closes.set(key,price);
   }
  }
  const excluded=view.tiles.filter(t=>!Number.isFinite(t.change)&&t.priceUnavailableReason).map(t=>({name:t.name,reason:t.priceUnavailableReason,url:t.priceUnavailableSourceUrl}));
  const unmapped=view.tiles.filter(t=>!t.ticker&&!t.priceUnavailableReason).length;
  reports.push({id,period,composition:compositionReview(id,trends,view),sectors:sectorReview(id,trends,period,view),excluded,unmapped,missingPair:missing-unmapped-excluded.length,filingDate:view.date,source:view.source,url:view.sourceUrl,
   start:view.baseline,end:view.priceDate,kind:'보고 종가 기준 계산',total:view.tiles.length,
   matched:pairs.length,weight:view.knownWeight,up,down,flat,missing,
   // A list of unique URLs alone cannot trace a two-source closing pair.
   ...(id==='QQQ'&&period==='6m'?{reportedPairs:pairs.map(t=>({
    ticker:t.ticker,securityId:t.securityId,baselineClose:t.baselineClose,priceClose:t.priceClose,
    baselineSource:t.baselinePriceSourceUrl||t.priceSourceUrl,endSource:t.priceSourceUrl,
    changePct:t.change
   }))}:{}),
   sources:[...new Set(pairs.flatMap(t=>[t.priceSourceUrl,t.baselinePriceSourceUrl]).filter(Boolean))]});
 }
 return reports;
}

export function etfLines(reports){
 if(!reports?.length)return [];
 const label={'6m':'6개월','1m':'월간','1w':'주간','1d':'일간'}[reports[0].period]??'월간';
 return ['','## ETF '+label+' 종가 대조 · 47개 지표 및 모델 입력에서 제외','',
  '비중은 공시 당시 기준입니다. 같은 종목의 두 날짜 종가가 있는 경우만 계산했습니다.','',
  ...(reports.some(r=>r.start<r.filingDate)?['공시 구성 종목의 사후 비교입니다. 시작일 당시 구성과 ETF 전체 수익률은 확인할 수 없습니다.','']:[]),
  ...reports.map(r=>'- ['+r.id+' · '+r.source+']('+r.url+') · '+r.filingDate+' 공시 기준 · '+
   r.start+' → '+r.end+' · '+r.kind+' · '+r.matched+'/'+r.total+'종목 ('+r.weight.toFixed(1)+
   '%) · 상승 '+r.up+' · 하락 '+r.down+' · 보합 '+r.flat+' · 미비교 '+r.missing+' (비교 제외 '+r.excluded.length+' · 종목 미연결 '+r.unmapped+' · 종가 쌍 부족 '+r.missingPair+')'+
   r.excluded.map(t=>' · ['+t.name+' '+t.reason+']('+t.url+')').join('')+compositionLines(r.composition??{})+sectorLines(r.sectors))];
}
