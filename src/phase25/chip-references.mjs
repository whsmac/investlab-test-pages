import {validDay} from '../market/phase15-model.mjs';
import {DRAM_SPOT_PRIOR_REPORT as priorSpot} from '../market/phase15-memory-spot-prior-report.mjs';
import {HBM4_ANNUAL_PRICE_REFERENCE as annual,HBM_TF_ROADSHOW_REFERENCE as road,
 MICRON_HBM_CONTRACT_DIRECTION as micron} from '../market/phase15-use-followup.mjs';
import {HBM4_CUSTOMER_PRICE_REFERENCE as hbm4,HBM4_PRIOR_CONTRACT_REPORT as contract,HBM4_INITIAL_LOT_REPORT as lot} from '../market/phase15-use-followup.mjs';
import {CFM_SERVER_CONTRACT_FORECAST as cfm,TF_SERVER_CONTRACT_SECONDARY as tf,serverContractSecondaryFor} from '../market/phase15-public-gap-followup.mjs';
// Reused from 1.5 through d946d67c src/ui/phase15-tracker-layout.mjs chipPriceViews.
// Only public references missing from the existing 2.5 display are included.
import {HBM_INDEX} from '../market/phase15-hbm-freshness.mjs';
// Publicly reported individual facts, not a licensed daily history. Preserve the
// owner-confirmed SKUs; the previously collected BOK index is never a price point.
const DRAM_HISTORY='https://tradebigdata.com/prices/dram-ddr5-16gb';
const DRAM_CHECK='https://www.ebee.com/blog/ddr5-spot-prices-below-50-dram-contract-talks-dec-24-2026/';
const DRAM_SECONDARY='https://iandeeptech.com/en/dram-nand-price-tracker/?lang=en';
export const DRAM_PREVIOUS_PUBLIC=Object.freeze({date:'2026-12-30',asOf:'2026-12-30T18:10:00+08:00',value:48.398,change:-1.51,kind:'보고',source:'TrendForce / DRAMeXchange',url:'https://www.trendforce.com/price/dram/gddr_spot',prior:Object.freeze({asOf:'2026-12-30T11:00:00+08:00',value:49.141,change:0,url:'https://www.trendforce.com/price/dram/dram_contract'}),corroboration:'https://www.dramexchange.com/?ReportID=5416fb36-982f-498f-8ffe-0eacfcd1ab72'});
export const DRAM_LATEST_PUBLIC=Object.freeze({date:'2026-12-31',asOf:'2026-12-31T11:00:00+08:00',value:47.729,change:-1.38,kind:'보고',source:'TrendForce / DRAMeXchange',url:'https://www.trendforce.com/price/dram/gddr_spot',prior:DRAM_PREVIOUS_PUBLIC,corroboration:'https://www.dramexchange.com/'});
const NAND_REPORTS=[
 ['2026-09-21',19.883,'https://www.trendforce.com/news/2026/09/23/insights-memory-spot-price-update-dram-spot-prices-hold-cautious-tone-ddr4-2gx8-drops-3-6'],
 ['2026-09-28',19.396,'https://www.trendforce.com/news/2026/09/30/insights-memory-spot-price-update-dram-market-quiet-amid-holidays-nand-buying-stays-weak/'],
 ['2026-10-05',18.833,'https://www.trendforce.com/news/2026/10/07/insights-memory-spot-price-update-dram-spot-largely-sideways-as-holidays-month-end-effects-weigh'],
 ['2026-10-19',18.592,'https://www.trendforce.com/news/2026/10/21/insights-memory-spot-price-update-ddr5-supply-tight-ddr4-trading-subdued-despite-0-84-gain-in-mainstream-prices'],
 ['2026-10-26',16.883,'https://www.trendforce.com/news/2026/10/28/insights-memory-spot-price-update-nand-spot-price-cuts-accelerate-amid-china-phone-discounts-512gb-tlc-sink-9-19'],
 ['2026-11-02',16.152,'https://www.trendforce.com/news/2026/11/04/insights-memory-spot-price-update-mainstream-ddr4-prices-dip-0-09-as-spot-premium-keeps-buyers-on-sidelines/'],
 ['2026-11-16',13.786,'https://www.trendforce.com/news/2026/11/25/insights-memory-spot-price-update-ddr4-ddr3-bear-the-brunt-of-weak-consumer-demand-mainstream-ddr4-down-1-61'],
 ['2026-11-30',12.659,'https://www.trendforce.com/news/2026/12/02/insights-memory-spot-price-update-512gb-tlc-wafer-spot-prices-fall-8-18-on-weak-nand-demand-outlook-for-the-coming-quarter/'],
 ['2026-12-07',10.069,'https://www.trendforce.com/news/2026/12/09/insights-memory-spot-price-update-512gb-tlc-nand-wafer-spot-prices-tumble-20-46-amid-inventory-sell-offs/'],
 ['2026-12-14',9.375,'https://www.trendforce.com/news/2026/12/16/insights-memory-spot-price-update-ddr5-prices-fall-5-28-nand-price-declines-expected-to-moderate/']
];
// 1.5 B239 corroboration and the Dec 23 link from the daily review.
// The weekly story describes the same wafer quote, not another session.
export const waferReport=Object.freeze({published:'2026-12-23',source:'TrendForce · 주간 대조 보도',
 url:'https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december'});
export function waferEvidence(spot,sku,value){
 if(spot.board!=='Wafer Spot Price'||spot.asOf!=='2026-12-21T14:40:00+08:00'||
    sku!=='512Gb TLC wafer'||value!==9.236)return;
 const [date,prior,url]=NAND_REPORTS.at(-1);
 if(Date.parse(spot.asOf.slice(0,10))-Date.parse(date)!==7*86400000||!(prior>0))return;
 return {prior:{date,value:prior,url},report:waferReport};
}
const GPU_REPORT='https://aliteq.com/h100-price';
// Same three-listing average as 1.5 d946d67c chipPriceViews. The Dec 30
// article repeats the second sample, not a third observation.
export const gpuOfferPair=Object.freeze({
 published:'2026-12-29',sku:'H100 PCIe 80GB',priorDate:'2026-12-22',prior:39247,date:'2026-12-25',value:47811
});

const p=(date,value,url)=>({date,value,url});
const secondary={...p('2026-12-04',57.833,DRAM_SECONDARY),source:'Ian Deep Tech · TrendForce 인용'};
// Only the matching chip and speed bin. Keep the morning quote distinct
// from closing prices and the original article date.
const morningQuotes=priorSpot.rows.filter(r=>r.sku==='DDR5 16Gb (2Gx8) 4800/5600'&&
 r.reportDate===priorSpot.updatedOn&&r.asOf===r.reportDate&&r.session).map(r=>({
 date:r.asOf,value:r.value,published:r.reportDate,session:r.session,
 source:priorSpot.source+' · 갱신 보도',url:priorSpot.url
}));
const dram=[p('2026-10-30',61.5,DRAM_HISTORY),p('2026-12-01',59.433,DRAM_HISTORY),p('2026-12-16',52.5,DRAM_CHECK),p('2026-12-21',50.833,DRAM_HISTORY),p('2026-12-22',50.167,DRAM_CHECK),p('2026-12-23',49.5,DRAM_CHECK),p('2026-12-24',49.167,DRAM_HISTORY),p('2026-12-28',49.167,DRAM_HISTORY)];
const hbm=[p('2025-08-10',300,HBM_INDEX),p('2025-11-05',370,HBM_INDEX),p('2026-10-02',432,HBM_INDEX)];
export function stackHistory(asOf){
 return hbm.filter(p=>p.date<=asOf).map(p=>({...p}));
}
// Only compare the two latest reports in the same stack series. These
// points are neither USD/Gb prices nor dates of executed contracts.
export function stackReports(asOf){
 return stackHistory(asOf).slice(-2);
}
function stackReportChange(){
 const [prev,last]=stackReports(hbm.at(-1).date);
 const delta=last.value-prev.value;
 return '직전 보도 추정치 대비 '+(delta>0?'+':'')+delta+' USD/스택 · 실제 계약가 증감 아님';
}
const format=rows=>rows.map(r=>r.date+' '+r.value).join(' / ');
// Keep intraday sessions distinct even when the provider reuses its URL.
const sessions=[DRAM_LATEST_PUBLIC,DRAM_PREVIOUS_PUBLIC];
// Only the two retained DDR5 sessions have a provider-matched preceding
// quote. Session timestamps matter even when the prices or URLs repeat.
export function dramSessionAt(time){return sessions.find(s=>s.asOf===time);}
export function dramSessionCheck(r){
 const edition=dramSessionAt(r?.asOf);
 const prior=r?.prior;
 if(!edition||!prior||r.date!==edition.date||r.source!==edition.source||
    r.url!==edition.url||r.value!==edition.value||prior.asOf!==edition.prior.asOf||
    prior.value!==edition.prior.value||prior.url!==edition.prior.url||
    prior.asOf>=r.asOf||!Number.isFinite(prior.value)||prior.value<=0)return;
 const rate=Number((100*(r.value/prior.value-1)).toFixed(2));
 if(rate!==r.change)return;
 return prior.asOf.slice(0,16).replace('T',' ')+' GMT+8 호가 '+prior.value+' → '+r.value+
  ' USD/칩 · 세션 변동률 검산 '+rate.toFixed(2)+'% · 전일 종가 대비 아님';
}
function serverForecast(product,points){
 const series=points.map(p=>p.quarter+' '+(p.lo===p.hi?p.lo:p.lo+'~'+p.hi)+'%').join(' / ');
 return [
  {source:cfm.source,url:cfm.url,published:cfm.published,
   detail:cfm.publishedAt+' · '+product+' 전분기 대비 '+series+' · '+cfm.kind+' · 실제 계약가·현물 호가 및 모델 입력과 분리'},
  {source:cfm.source+' 원표',url:cfm.tableUrl,published:cfm.published,detail:cfm.note}
 ];
}
// One edition with two citations. Restored server rows (including disputed rows)
// take precedence over the display-only fallback. An SSD row cannot fill this slot.
export function serverOutlook(bands=[]){
 return ['2027-Q1','2027-Q2'].flatMap(quarter=>{
  if(bands.some(r=>r.product==='DRAM'&&r.quarter===quarter&&
    (r.conflict||Number.isFinite(r.hi)||!serverContractSecondaryFor(quarter,r))))return [];
  const row=serverContractSecondaryFor(quarter);
  return row?[row]:[];
 });
}
export function serverRange(r){
 return r.quarter+' +'+r.lo+'~'+r.hi+'%';
}
// Only match the same product and target quarter. The prior bands are
// quoted in the follow-up, not separate observations on its release date.
export function serverRevisionNote(points,edition=tf){
 const other=edition.corroboration;
 if(edition.product!=='서버 DRAM 고정가'||edition.unit!=='% QoQ'||!validDay(edition.published)||
    !validDay(other?.published)||other.published<edition.published||!other.url?.startsWith('https://')||
    !edition.url?.startsWith('https://')||other.url===edition.url)return;
 const unique=(rows,q)=>{
  const matches=rows?.filter(p=>p.quarter===q)??[];
  const [p]=matches;
  return matches.length===1&&Number.isFinite(p.lo)&&Number.isFinite(p.hi)&&p.lo<=p.hi?p:null;
 };
 const notes=[];
 for(const {quarter} of points){
  if(!serverContractSecondaryFor(quarter))return;
  const row=unique(points,quarter),current=unique(edition.rows,quarter),prior=unique(other.prior,quarter);
  if(!row||row.conflict||!current||!prior||row.lo!==current.lo||row.hi!==current.hi)return;
  const diff=(a,b)=>Number((a-b).toFixed(2))+'%p';
  notes.push(quarter+' 하한 '+diff(row.lo,prior.lo)+' · 상한 '+diff(row.hi,prior.hi));
 }
 if(notes.length)return '종전 전망 대비 (계산) · '+notes.join(' / ')+' · 종전 발표일 미확인 · 실제 가격 변동 아님';
}
function serverRevisionCheck(asOf){
 if(!validDay(asOf)||asOf<=tf.corroboration.published)return;
 const note=serverRevisionNote(serverOutlook());
 if(note)return {note,comparisonSource:tf.published+' 전망판 인용 · '+tf.source,comparisonUrl:tf.url};
}
const corroboration=tf.corroboration;
const serverCitations=[
 {source:tf.source,url:tf.url,published:tf.published,
  detail:'TrendForce '+tf.published+' 전망판 · '+tf.product+' 전분기 대비 '+serverOutlook().map(serverRange).join(' / ')+
   ' · '+tf.kind+' · 실제 관측일 미확인 · '+tf.note},
 {source:corroboration.source,url:corroboration.url,published:corroboration.published,check:serverRevisionCheck,
  detail:tf.published+' 동일 전망판 2차 인용 · 추가 관측 제외 · 종전 전망 대비 하향 · 종전 판본 '+
   corroboration.prior.filter(r=>serverContractSecondaryFor(r.quarter)).map(serverRange).join(' / ')}
];
const morning=DRAM_PREVIOUS_PUBLIC.prior;
// Customer quotes are cross-sectional. The older stack report shares a
// source page with HBM3E, but neither the product nor the unit is the same.
const outlook=hbm4.independent,followup=contract.corroboration;
// The second report names NVIDIA only. Its "others" bucket cannot
// confirm either of the two remaining customer estimates.
export function hbmCustomerCheck(asOf,report=hbm4){
 const {rows,independent:other}=report;
 if(![asOf,report.reportDate,report.published].every(validDay)||report.reportDate>report.published||
    report.published>=asOf||report.unit!=='USD/GB'||report.sku!=='HBM4'||!rows.length||
    new Set(rows.map(r=>r.buyer)).size!==rows.length||
    !rows.every(r=>r.buyer&&Number.isFinite(r.perGB)&&r.perGB>0&&r.perGB/8===r.perGb))return;
 const conversion='단위 환산 (1 GB = 8 Gb) · '+rows.map(r=>r.buyer+' '+r.perGb).join(' / ')+' USD/Gb';
 const price=rows.find(r=>r.buyer==='NVIDIA')?.perGB;
 const [low,high]=other?.nvidia??[];
 if(!price||other?.published!==report.published||!other.source||!other.url?.startsWith('https://')||
    other.url===report.url||![low,high].every(Number.isFinite)||low<=0||low>high)return {note:conversion};
 const position=price<low?'하회':price>high?'상회':'범위 내';
 return {note:conversion+' · NVIDIA '+price+' USD/GB는 Fubon 전망 '+low+'~'+high+' USD/GB '+position+
  ' · 기타 고객 범위는 개별 고객과 대조 제외',comparisonSource:other.source,comparisonUrl:other.url};
}

// Compare the published percentage to rounded annual estimates within
// one edition. This is neither a forecast revision nor a spot return.
export function blendedPriceCheck(asOf,report=road){
 const {estimate2026:start,forecast2027:end,reportedGrowthPct:reported}=report.blended;
 if(!validDay(asOf)||!validDay(report.published)||report.published>=asOf||report.unit!=='USD/Gb'||
    ![start,end,reported].every(Number.isFinite)||start<=0||end<=0)return;
 const rate=(end/start-1)*100;
 return {note:'표시값 기준 혼합 가격 상승률 '+rate.toFixed(2)+'% (계산) · '+
  (Math.round(rate)===reported?'정수 반올림 시 보도값 일치':'보도값과 차이 · 원수치 확인 보류')};
}
const hbm4Reports=[
 {source:hbm4.source,url:hbm4.url,published:hbm4.published,check:hbmCustomerCheck,
  detail:hbm4.reportDate+' 보고서 인용 · '+hbm4.vendor+' '+hbm4.sku+' · '+hbm4.kind+' · '+
   hbm4.rows.map(r=>r.buyer+' '+r.perGB).join(' / ')+' '+hbm4.unit+' · '+hbm4.basis},
 {source:outlook.source,url:outlook.url,published:outlook.published,
  detail:hbm4.sku+' · '+outlook.kind+' · NVIDIA '+outlook.nvidia.join('~')+' / 기타 고객 '+
   outlook.others.join('~')+' '+hbm4.unit+' · 고객별 계약가로 확정하지 않음'},
 {source:contract.source,url:contract.url,published:contract.published,
  detail:contract.supplyYear+'년 공급분 · '+contract.sku+' · '+contract.value+' '+contract.unit+
   ' · '+contract.kind+' · 계약일 미확인 · '+contract.basis+' · GB당 가격으로 환산하지 않음'},
 {source:followup.source,url:followup.url,published:followup.published,
  detail:'HBM4 '+followup.value+' '+followup.unit+' · '+followup.kind+' · '+contract.published+
   ' 보도의 후속 요약 · 계약일 미확인 · '+followup.note},
 {source:lot.source,url:lot.url,published:lot.published,
  detail:lot.vendor+' → '+lot.buyer+' · '+lot.sku+' · 약 '+lot.value+' '+lot.unit+
   ' · '+lot.kind+' · '+lot.note}
];
// Publication dates qualify these references only. None has a dated transaction.
const {blended,hbm4:generation,hbm4e,prior}=road;
const annualReferences=[
 {source:annual.source,url:annual.url,published:annual.published,
  detail:annual.sku+' · '+annual.unit+' · '+annual.current.year+'년 약 '+annual.current.value+' '+annual.current.kind+
   ' → '+annual.forecast.year+'년 약 '+annual.forecast.value.toLocaleString('en-US')+' '+annual.forecast.kind+
   ' · '+annual.kind+' · 기존 보도 대조 · 계약일·원계약 미확인 · 신규 체결 제외'},
 {source:prior.source,url:prior.url,published:prior.published,
  detail:'2027년 HBM 혼합 평균판매가격 전년 대비 +'+prior.reportedGrowthPct+'% 전망 · 기존 발표 재사용'},
 {source:road.source,url:road.url,published:road.published,check:blendedPriceCheck,
  detail:road.kind+' · '+road.unit+' · 혼합 평균판매가격 2026년 '+blended.estimate2026+' 추정 → 2027년 '+
   blended.forecast2027.toFixed(2)+' 전망 (보도 +'+blended.reportedGrowthPct+'%) · 기존 전망 유지 발언 · 수정폭 계산 제외 · '+
   'HBM4 2026년 '+generation.estimate2026Lower+' 이상 추정 → 2027년 '+generation.forecast2027Low+'~'+
   generation.forecast2027High+' 전망 · 2027년 HBM4E '+hbm4e.kind+' '+hbm4e.initialQuoteLower+' 이상 · 실제 계약가 아님'},
 {source:road.corroboration.source,url:road.corroboration.url,published:road.corroboration.published,
  detail:'HBM4 전망 범위 대조 · 동일 로드쇼 2차 인용 · 추가 관측 제외'},
 {source:'TrendForce · 한국 로드쇼 행사 안내',url:road.eventUrl,date:road.eventDate,
  detail:road.eventDate+' 행사일 확인 · 수치 원표 및 게시일 미확인'},
 {source:micron.source,url:micron.url,published:micron.published,
  detail:micron.kind+' · '+micron.target+' HBM 계약가격·공급량 확정 · 단가·계약일 미공개 · 수치 추정 제외'},
 {source:'Micron CEO 질의응답 · 가격 재설정',url:micron.callUrl,date:micron.published,
  detail:micron.published+' 실적발표 질의응답 보고 · '+micron.priceReset+' 가격 재설정 · 전년 대비 큰 폭 인상 · 전사본 게시일 미확인'},
 {source:'Micron CEO 질의응답 · 추가 물량',url:micron.premiumUrl,date:micron.published,
  detail:micron.published+' 실적발표 질의응답 보고 · 추가 공급 시 계약가보다 높은 가격 · 조건부 · 별도 체결 제외'}
];
export const chipReferences={
 dram_price:[
  ...sessions.flatMap(r=>{
   const time=r.date+' '+r.asOf.slice(11,16)+' GMT+8';
   return [{source:r.source,url:r.url,date:r.date,changeNote:dramSessionCheck(r),
    detail:time+' · DDR5 16Gb 4800/5600 현물 평균 '+r.value+' USD/칩 보고 · 세션 대비 '+r.change+'% · 일말 종가·체결가 미확인'},
    {source:'DRAMeXchange',url:r.corroboration,date:r.date,
     detail:time+' · 동일 세션 대조 · 추가 관측 제외'}];
  }),
  {source:DRAM_PREVIOUS_PUBLIC.source,url:morning.url,date:morning.asOf.slice(0,10),
   detail:morning.asOf.slice(0,16).replace('T',' ')+' GMT+8 · DDR5 16Gb 4800/5600 현물 평균 '+morning.value+' USD/칩 보고 · 세션 대비 '+morning.change+'% · 12/29 18:10과 별도 세션 · 체결가 미확인'},
  ...serverCitations,
  ...serverForecast('서버 DDR5 RDIMM',cfm.server),
  {...secondary,detail:secondary.date+' 기준 · DDR5 16Gb 4800/5600 현물 평균 '+secondary.value+' USD/칩 · 2차 보고 · 원발표 시각 미확인'},
  ...morningQuotes.map(q=>({...q,detail:q.date+' '+q.session+' · DDR5 16Gb 4800/5600 현물 평균 '+q.value+' USD/칩 · 오전 호가 보고 · 일말 종가 아님'})),
  ...[DRAM_CHECK,DRAM_HISTORY].map(url=>({
   source:url===DRAM_CHECK?'eBee':'TradeBigData',url,
   date:dram.filter(r=>r.url===url).at(-1).date,detail:'DDR5 16Gb 4800/5600 현물 평균 보고 (USD/칩) · '+format(dram.filter(r=>r.url===url))+' · 관측일 기준 · 최초 게시시각 미확인'
  }))
 ],
 nand_price:[...serverForecast('기업용 eSSD',cfm.enterprise),...NAND_REPORTS.map(([date,value,url])=>({
  date,published:url.split('/news/')[1].slice(0,10).replaceAll('/','-'),source:'TrendForce · 주간 현물 호가',url,
  detail:date+' 기준 · 512Gb TLC 웨이퍼 현물 평균 '+value+' USD/wafer 보고 · 주간 표본 · 체결가 미확인'
 }))],
 hbm_price:[{source:'VLSI Korea Market · 언론 보도',url:HBM_INDEX,date:hbm.at(-1).date,changeNote:stackReportChange(),
  detail:'HBM3E 36GB 12-Hi 장기 계약가 추정 (USD/스택) · 보도일 기준 · '+format(hbm)+
   ' · 계약일·상대방·조건 미확인 · 8/31 환산 범위와 구분 · 실제 계약으로 집계하지 않음'},...hbm4Reports,...annualReferences],
 gpu_price:[{source:'Aliteq · eBay 매물 3건 평균',url:GPU_REPORT,date:gpuOfferPair.published,
  detail:gpuOfferPair.priorDate+' 참고 · '+gpuOfferPair.sku+' 호가 추정 '+gpuOfferPair.prior.toLocaleString('en-US')+' USD/카드 · 12/29 보도에서 인용한 1주 전 값 · 12/25 호가의 12/30 재보도는 신규 관측 제외'}]
};

// Use the same dated facts as the citations above, without deriving any
// earlier price from a rounded percentage or mixing intraday sessions.
export function spotSamples(id){
 if(id==='dram_price')return [...dram.map(p=>({...p,source:p.url===DRAM_CHECK?'eBee':'TradeBigData'})),
  {...secondary},...morningQuotes.map(q=>({...q}))].sort((a,b)=>a.date.localeCompare(b.date));
 if(id==='nand_price')return NAND_REPORTS.map(([date,value,url])=>({
  date,value,url,source:'TrendForce',published:url.split('/news/')[1].slice(0,10).replaceAll('/','-')
 }));
 return [];
}
