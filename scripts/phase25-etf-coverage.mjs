// Reuse the Phase 1.5 price join (84f035ff) on the same public snapshot.
// Disclosed holdings and dated close pairs are diagnostics only, never votes.
import {marketPublicationDay} from '../src/phase25/public-inputs.mjs';
import {secFilingView} from '../src/market/phase15-sec-annual.mjs';
import {referenceSecPrices} from '../src/market/phase15-sec-price-reference.mjs';
import {sectorSnapshot,sectorPriceCoverage,supplementFilingPrices} from '../src/market/phase15-heatmap-followup.mjs';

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

export function etfCoverage(trends,portfolioPrices,now,period='1m'){
 if(!trends?.series?.size||!marketPublicationDay(trends.generatedOn,now))return [];
 if(!['1d','1w','1m'].includes(period))throw Error('ETF 비교 기간 확인 필요');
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
  reports.push({id,period,sectors:sectorReview(id,trends,period,view),excluded,unmapped,missingPair:missing-unmapped-excluded.length,filingDate:view.date,source:view.source,url:view.sourceUrl,
   start:view.baseline,end:view.priceDate,kind:'보고 종가 기준 계산',total:view.tiles.length,
   matched:pairs.length,weight:view.knownWeight,up,down,flat,missing,
   sources:[...new Set(pairs.flatMap(t=>[t.priceSourceUrl,t.baselinePriceSourceUrl]).filter(Boolean))]});
 }
 return reports;
}

export function etfLines(reports){
 if(!reports?.length)return [];
 const label={'1m':'월간','1w':'주간','1d':'일간'}[reports[0].period]??'월간';
 return ['','## ETF '+label+' 종가 대조 · 47개 지표 및 모델 입력에서 제외','',
  '비중은 공시 당시 기준입니다. 같은 종목의 두 날짜 종가가 있는 경우만 계산했습니다.','',
  ...reports.map(r=>'- ['+r.id+' · '+r.source+']('+r.url+') · '+r.filingDate+' 공시 기준 · '+
   r.start+' → '+r.end+' · '+r.kind+' · '+r.matched+'/'+r.total+'종목 ('+r.weight.toFixed(1)+
   '%) · 상승 '+r.up+' · 하락 '+r.down+' · 보합 '+r.flat+' · 미비교 '+r.missing+' (비교 제외 '+r.excluded.length+' · 종목 미연결 '+r.unmapped+' · 종가 쌍 부족 '+r.missingPair+')'+
   r.excluded.map(t=>' · ['+t.name+' '+t.reason+']('+t.url+')').join('')+sectorLines(r.sectors))];
}
