// Public fields only, transcribed from 1.5 B223 (3e0466a1) and B224 (8228a087), unit corrected in B225 (6b484bcb).
// No owner keys, tracker contents, ingestion or implicit model eligibility.
const nasdaq='https://www.nasdaq.com/docs/global-indexes/biweekly-investment-insights/earnings-show-me-moment#page=1';
export const epsReferences=Object.freeze([
 {source:'Longbridge',published:'2026-12-04',period:'2027년',value:40.5,
  basis:'일회성 비영업손익을 제외한 증권사 컨센서스 보도',url:'https://longbridge.com/en/news/308283438'},
 {source:'Sterling Capital',published:'2026-12-07',period:'2027년',value:27,
  basis:'기업별 추정치 집계 · FactSet, Goldman Sachs, The Daily Shot 인용',url:'https://sterlingcapital.com/cdn/Weekly-Market-Recap-12-07-26.pdf#page=2'},
 ...[35,13].map((value,i)=>({source:'Nasdaq Global Indexes',published:'2026-10',period:'2027년 '+(i+1)+'분기',
  value,basis:'전년 동기 대비',url:nasdaq}))
].map(r=>Object.freeze({...r,id:'nasdaq100_growth_margin',metric:'EPS 성장률',unit:'%',kind:'추정',modelEligible:false})));
export const settlement=Object.freeze({
 id:'cdx_hy',source:'LSEG/LCH CDSClear',asOf:'2026-12-24',published:'2026-12-28',
 instrument:'CDX-NAHYS47V1-5Y',maturity:'2031-12-20',value:1.059721,unit:'표시 단위 미확인',
 kind:'보고',modelEligible:false,url:'https://www.lseg.com/en/post-trade/clearing/lch-services/cdsclear/essentials/pricing-data'
});

// B248, individual valuation row only. A settlement is not a closing spread.
export const igSettlement=Object.freeze({
 id:'cdx_ig',source:'Markit LCH Settlement Price',asOf:'2026-12-24',published:'2026-12-28',
 instrument:'CDX-NAIGS47V1-5Y',maturity:'2031-12-20',value:1.019349,unit:'원표 청산가격',
 kind:'보고',modelEligible:false,url:settlement.url
});
