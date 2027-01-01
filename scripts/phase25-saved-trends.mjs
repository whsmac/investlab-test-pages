import {parseMarketTrendsReport} from '../src/market/market-trends-model.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
import {reportedMarketClose} from '../src/phase25/public-inputs.mjs';
import {quoteBreak} from '../src/phase25/public-breaks.mjs';
import {trackerAges,trackerDefinitions} from '../src/phase25/tracker-model.mjs';

// Review a retained edition independently. Never splice closes across editions,
// infer a futures session from an equity calendar or feed a finding back to v3.
export function savedTrendGaps(periods,saved){
 const edition=saved.generated_on;
 if(!validDay(edition)||edition>new Date().toISOString().slice(0,10)||!reportedMarketClose(saved))throw Error('시장 동향 보관본 출처·게시일 확인 필요');
 parseMarketTrendsReport(saved,{today:edition});
 const requests=new Map();
 for(const results of periods)for(const [symbol,result] of Object.entries(results)){
  for(const {id,shortages} of result.indicators){
   const def=trackerDefinitions.find(d=>d.id===id);
   if(def?.binding.route!=='market-trends'||!shortages.length)continue;
   const ticker=def.binding.symbol;
   const rows=saved.observations.filter(r=>r.ticker===ticker&&(id!=='wti'||r.trading_date<edition))
    .sort((a,b)=>a.trading_date.localeCompare(b.trading_date));
   for(const {asOf,first,ends,short,ticker:actual} of shortages){
    if(actual!==ticker||!validDay(first)||!validDay(asOf)||ends?.length!==short||
       new Set(ends).size!==short)throw Error(id+' 보관본 대조 대상 불일치');
    for(const end of ends){
     if(!validDay(end)||end>asOf)throw Error(id+' 비교 종료일 확인 필요');
     const key=id+'@'+end;
     if(!requests.has(key))requests.set(key,{id,ticker,end,unit:def.unit,first,savedFirst:rows[0]?.trading_date??null,
      ...inspect(rows,end),windows:[]});
     const request=requests.get(key);
     if(request.first!==first)throw Error(id+' 서로 다른 게시본 이력 시작일');
     if(!request.windows.some(w=>w.symbol===symbol&&w.asOf===asOf))request.windows.push({symbol,asOf});
    }
   }
  }
 }
 const rows=[...requests.values()].sort((a,b)=>b.end.localeCompare(a.end)||a.id.localeCompare(b.id));
 return {edition,source:saved.source,kind:'보고',scope:'보관본 단독 대조 · 모델 입력 제외',
  occurrences:rows.reduce((n,r)=>n+r.windows.length,0),unique:rows.length,rows};
}

function inspect(rows,end){
 const i=rows.findLastIndex(r=>r.trading_date<=end);
 if(i<0)return {hold:rows.length?'보관 이력 시작 전':'보관본에 해당 종목 없음'};
 if(i===0)return {hold:'직전 관측 없음'};
 const a=rows[i-1],b=rows[i],from=a.trading_date,to=b.trading_date;
 if(!reportedMarketClose(a)||!reportedMarketClose(b)||quoteBreak(a,b))return {hold:'보고값·연속성 확인 필요'};
 const limit=trackerAges['일간']*86400000;
 if(Date.parse(to)-Date.parse(from)>limit||Date.parse(end)-Date.parse(to)>limit)return {hold:'허용 간격 초과'};
 return {pair:{from,to,previous:Number(a.close_price),current:Number(b.close_price)}};
}
