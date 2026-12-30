// Disclosed sector allocations are not the dated SEC individual holdings.
import {MARKET_SECTORS} from './market-trends-model.mjs';
import {periodView,validDay} from './phase15-model.mjs';
const funds={
 SPY:{date:'2026-12-29',source:'State Street · 펀드 섹터 비중',url:'https://www.ssga.com/us/en/individual/etfs/state-street-spdr-sp-500-etf-trust-spy',rows:[['XLK',35.13],['XLF',12.34],['XLV',10.34],['XLY',9.75],['XLC',9.46],['XLI',8.41],['XLP',5.13],['XLE',3.68],['XLU',2.14],['XLRE',1.93],['XLB',1.69]]},
 DIA:{date:'2026-12-28',source:'State Street · 펀드 섹터 비중',url:'https://www.ssga.com/us/en/intermediary/etfs/state-street-spdr-dow-jones-industrial-average-etf-trust-dia',rows:[['XLF',26.72],['XLK',17.89],['XLV',14.45],['XLI',13.80],['XLY',10.92],['XLC',5.01],['XLP',4.65],['XLB',4.06],['XLE',2.51]]},
 QQQ:{date:'2026-11-30',source:'Invesco · 펀드 자체 섹터 분류',url:'https://www.invesco.com/qqq-etf/en/about.html',rows:[['기술',61.72],['경기소비재',18.31],['통신',6.13],['헬스케어',5.16],['산업재',3.42],['필수소비재',2.17],['소재',1.44],['유틸리티',1.19],['에너지',.47]]},
 SOXX:{date:'2026-12-28',source:'iShares · 펀드 업종 구성',url:'https://www.ishares.com/us/products/239705/SOXX',rows:[['반도체',83.77],['반도체 장비',16.14],['현금·파생',.09]]}
};
const sectorNames=new Map(MARKET_SECTORS.map(s=>[s.ticker,s.name==='임의소비재'?'경기소비재':s.name]));
export function sectorSnapshot(id,trends,period,priceDate,baseline){
 const fund=funds[id];if(!fund)return null;
 const rows=fund.rows.map(([code,weight])=>{
  const sourceRows=trends?.series?.get(code);
  const view=Array.isArray(sourceRows)&&!trends.stale?.has(code)?periodView({kind:'price',cadence:'일간'},sourceRows.map(r=>({date:r.date,value:r.close})),period):null;
  const change=view?.change&&view.latest?.date===priceDate&&view.baseline===baseline?view.change.value:null;
  return {name:sectorNames.get(code)||code,code,weight,change:Number.isFinite(change)?change:null};
 });
 const missing=Math.round((100-rows.reduce((s,r)=>s+r.weight,0))*100)/100;
 if(missing>.03)rows.push({name:'기타·미분류',code:null,weight:missing,change:null});
 return {...fund,rows,priceDate,baseline,proxy:rows.some(r=>r.change!==null)};
}
// Exact SEC identifiers, independently reviewed source documents. No name-based joins.
const sec='https://www.sec.gov/Archives/edgar/data/';
const links=[
 ['CUSIP:007903107','AMD','927972/000139834424010969/primary_doc.xml'],
 ['CUSIP:595112103','MU','1415995/000094040026051902/primary_doc.xml'],
 ['CUSIP:458140100','INTC','766285/000114554920023591/primary_doc.xml'],
 ['CUSIP:038222105','AMAT','919160/000139834424004897/primary_doc.xml'],
 ['CUSIP:573874104','MRVL','1291334/000094040026006886/xslFormNPORT-P_X01/primary_doc.xml'],
 ['CUSIP:874039100','TSM','100334/000119312525335026/primary_doc.xml'],
 ['ISIN:NL0009538784','NXPI','1503123/000094040026041144/xslFormNPORT-P_X01/primary_doc.xml']
];
const identities=new Map(links.map(([id,ticker,path])=>[id,{ticker,mappingSourceUrl:sec+path,mappingKind:id.startsWith('ISIN:')?'isin':'cusip'}]));
// Annual-report rows have no security ID. Require the exact filing and all row fields.
const spyRows=[
 [66,'Advanced Micro Devices, Inc. (a)',20195045,12354520729,'AMD','2488/000000248826000021/R1.htm'],
 [100,'Applied Materials, Inc.',9819548,5021520456,'AMAT','6951/000162828026078645/amat-20261025.htm'],
 [358,'Intel Corp. (a)',61478030,7391503547,'INTC','50863/000005086326000011/intc-20251227.htm'],
 [424,'Marvell Technology, Inc.',10844747,2865290605,'MRVL','1835632/000183563226000011/mrvl-20260131.htm'],
 [437,'Micron Technology, Inc.',13973547,14883364645,'MU','723125/000072312526000037/a202610karscopy.pdf#page=2'],
 [481,'NXP Semiconductors NV',3120136,741125904,'NXPI','1413447/000141344726000008/nxpi-20251231.htm']
];
const spyIdentity=(data,t)=>{
 if(data.version!=='0001193125-26-480231'||data.date!=='2026-09-30'||data.sourceUrl!==sec+'884394/000119312526480231/d149828dn30d.htm'||data.weightBasis!=='calculated-nav'||t.securityId!==null)return null;
 const r=spyRows.find(([line,name,shares,value])=>t.line===line&&t.name===name&&t.shares===shares&&t.value===value);
 return r?{ticker:r[4],mappingSourceUrl:sec+r[5],mappingKind:'issuer-share-class'}:null;
};
// Small, dated public closing-price sample, independent of the ongoing Yahoo feed.
// Null is missing, never zero or inferred. Use only exact dates of the existing comparison.
const dates=['2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-28','2026-12-29'];
const prices={
 AMD:[504.94,475.64,487.62,481.10,484.13,476.95],
 MU:[800,773.92,771.03,760.19,746.26,712.35],
 INTC:[59.20,56.87,58,57.07,58.44,57.50],
 AMAT:[null,299.95,302.12,297.52,303.99,298.04],
 MRVL:[174.90,161.53,164.58,160.61,161.91,159.62],
 TSM:[null,347.09,349.85,348.11,348.03,342.59],
 NXPI:[272.35,265.04,269.74,267.52,271.95,269.14]
};
export function supplementFilingPrices(data,trends){
 if(data?.compositionScope!=='sec-filing'||data.priceMode!=='latest-common'||!Array.isArray(data.tiles))return data;
 const baseline=data.baseline,current=data.priceDate,priceSources=[...(data.priceSources||[])];
 const sourceCounts=new Map();
 const tiles=data.tiles.map(t=>{
  if(t.category!=='equity'||Number.isFinite(t.change))return t;
  const identity=t.ticker?{ticker:t.ticker}:identities.get(t.securityId)||spyIdentity(data,t);if(!identity)return t;
  const tile={...t,...identity};
  if(!validDay(current)||!validDay(baseline)||baseline< data.date||baseline>=current)return tile;
  const sourceRows=trends?.series?.get(identity.ticker);
  // Existing price feed wins; an incomplete primary series does not silently splice.
  const primary=Array.isArray(sourceRows)&&!trends.stale?.has(identity.ticker);
  const a=primary?sourceRows.find(r=>r.date===baseline)?.close:prices[identity.ticker]?.[dates.indexOf(baseline)];
  const b=primary?sourceRows.find(r=>r.date===current)?.close:prices[identity.ticker]?.[dates.indexOf(current)];
  if(!(a>0)||!(b>0))return tile;
  const url=primary?'https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json':'https://stockanalysis.com/stocks/'+identity.ticker.toLowerCase()+'/history/';
  sourceCounts.set(url,(sourceCounts.get(url)||0)+1);
  return {...tile,baselineClose:a,priceClose:b,change:(b/a-1)*100,priceSourceUrl:url,priceGeneratedOn:primary?trends.generatedOn:null};
 });
 for(const [url,count] of sourceCounts)priceSources.push({url,count,generatedOn:null,label:url.includes('stockanalysis.com')?'Stock Analysis · 공개 종가 · 2026-12-29 이전 확인 표본':'1단계 Yahoo 종가'});
 const known=tiles.filter(t=>Number.isFinite(t.change));
 return {...data,tiles,mappedCount:tiles.filter(t=>t.ticker).length,priceCount:known.length,knownWeight:known.reduce((s,t)=>s+t.weight,0),priceDirections:{up:known.filter(t=>t.change>0).length,down:known.filter(t=>t.change<0).length,flat:known.filter(t=>t.change===0).length,missing:tiles.length-known.length},priceSources,priceSourceUrl:priceSources.length===1?priceSources[0].url:null,supplemented:sourceCounts.size>0};
}
export function sectorMembers(snapshot,code,filing){
 const base=MARKET_SECTORS.find(s=>s.ticker===code)?.stocks.map(s=>s[0])||[];
 const extras=code==='XLK'?['AMD','MU','INTC','AMAT','MRVL','TSM','NXPI','PLTR']:code==='반도체'?['AMD','MU','INTC','MRVL','TSM','NXPI','NVDA','AVGO']:code==='반도체 장비'?['AMAT']:[];
 return filing.tiles.filter(t=>[...base,...extras].includes(t.ticker)).sort((a,b)=>b.weight-a.weight);
}
export const INDEX_BREADTH={
 SPY:{date:'2026-12-29',total:499,up:205,down:290,flat:null,source:'ChartRow · S&P 500 가격확인 종목',url:'https://chartrow.com/sp500/market-breadth'},
 QQQ:{date:'2026-12-29',total:100,up:38,down:62,flat:0,source:'Opening Bell · Nasdaq-100 회사 기준',url:'https://aciliszili.com/en/piyasalar/nasdaq-100?sektor=a1&sektorYon=desc&sirala=degisim&yon=desc'}
};
