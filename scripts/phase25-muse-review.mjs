import {etfLines} from './phase25-etf-coverage.mjs';
import {weeklyCreditReference,settlementReference} from '../src/phase25/credit.mjs';
import {valuationHistory,valuationReferences} from '../src/phase25/valuation-history.mjs';
import {supplierEvidence,samsungInventory,inventoryFiling,memoryReferences} from '../src/phase25/memory-contract.mjs';
import {priorValuation,pairedValuation} from '../src/phase25/valuation-signal.mjs';
import {wtsEvidence} from '../src/phase25/sox-sensitivity.mjs';
import memoryReview from '../src/phase25/reviewed-dram-prior.mjs';
import {priorMemorySpotEvidence} from '../src/market/phase15-memory-spot-prior-report.mjs';
import hedge from '../src/phase25/reviewed-hedge.mjs';
import {hedgeFundEvidence} from '../src/market/phase15-hedge-fund-public-reference.mjs';
// Offline handoff proposal. Only public source definitions, never receipts,
// account availability, credentials, local paths or private observations.
import {disposition,sourceGap,hbmDisclosure,hbmStackReference,ndxReportScope,ndxExclusion,ndxConstituents} from '../src/phase25/source-gaps.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

export function museReview({results,date,etfs},now){
 const rows=['# 제안 · Muse 시장 지표 트래커 원행 대조','',
  date+' UTC 검토 · 1.5 보관 근거 재사용 · 미전달',
  '', '원행의 출처 URL, 기준일과 발표일, 시간대, 단위, 산식과 보고·추정 구분을 기존 대조 기록과 비교합니다. 같은 원문을 다시 수집하지 않습니다.',
  '', '## 공개 모델 사용 구분',''];
 const roles=new Map();
 for(const symbol of ['NDX','SPX']){
  const r=results[symbol];
  if(!r||r.definitions.length!==47)throw Error('지표 수 확인 필요');
  const byId=new Map(r.definitions.map(d=>[d.id,d]));
  if(byId.size!==47||trackerDefinitions.some(d=>!byId.has(d.id)))throw Error('지표 ID 확인 필요');
  roles.set(symbol,byId);
  const counts=new Map();
  for(const d of byId.values())counts.set(d.role,(counts.get(d.role)??0)+1);
  rows.push('- '+symbol+' · '+r.asOf+' 종가 기준 · '+r.model+' · '+[...counts].map(([k,n])=>k+' '+n+'개').join(' · '));
 }
 const conflicts=trackerDefinitions.filter(({id})=>[...roles.values()].some(byId=>byId.get(id).reference?.conflict));
 if(conflicts.length)rows.push('','원표 대조 우선 대상 · '+conflicts.map(d=>d.label).join(', ')+'. 각 출처의 날짜와 시각, 단위, 산식을 확인하기 전에는 값을 합치지 않습니다.');
 rows.push('','## 화면 11 대조 · 공개 47개 지표','',
  '참고값은 모델에 합산하지 않습니다. 관측일이 없으면 발표일이나 검토일을 표시합니다.','',
  '지표 | NDX / SPX | 직접 입력 근거 | 1.5 공개 참고 | 구분 및 대조 사항',
  '---|---|---|---|---');
 for(const {id,label} of trackerDefinitions){
  const a=roles.get('NDX').get(id),b=roles.get('SPX').get(id);
  const evidence=new Set(),notes=new Set(),refs=new Set();
  for(const {observation:v,reference:r} of [a,b]){
   if(v){
    const pair=v.publishedPair;
    const fmt=n=>n.toFixed(id==='us10y'?3:2);
    const quote=pair?v.previousDate+' '+fmt(pair.previousValue)+' → '+v.date+' '+fmt(v.values[0]):v.date+' '+v.values?.join(', ');
    evidence.add([quote,v.unit,v.classification,v.url?'['+v.source+']('+v.url+')':v.source,pair?.ticker,pair?.file].filter(Boolean).join(' '));
   }
   if(!r)continue;
   refs.add(r.date+' · '+r.display+' · '+r.kind+' · ['+r.source+']('+r.url+')');
   for(const c of r.comparisons??[])notes.add('['+c.source+']('+c.url+') · '+c.detail);
   if(r.note)notes.add(r.note+(r.comparisonUrl?' [대조 원문]('+r.comparisonUrl+')':''));
  }
  rows.push([label,a.role+' / '+b.role,...[evidence,refs,notes].map(set=>[...set].join(' / ')||'—')]
   .map(cell=>cell.replaceAll('|','&#124;')).join(' | '));
 }
 rows.push(...etfLines(etfs));
 const review=disposition(now);
 if(review)rows.push('','## 원자료 확보 상태 · '+review.checkedOn+' KST','',review.summary,
  '공급사 재고는 별도입니다. 나머지 33개는 동일 정의 차이가 따로 기록되지 않았으며 트래커 원행 일치를 뜻하지 않습니다.');
 rows.push('','## Muse 확인 제안','', '아래 기준일은 1.5 대조 자료의 원천 기준입니다. 공개 모델에 사용한 판본의 날짜와 다를 수 있습니다.');
 for(const {id,label} of [...trackerDefinitions,{id:'inventory',label:'공급사별 정량 재고 (47개 외 별도 확인)'}]){
  const gap=sourceGap(id,now);
  if(!gap)continue;
  const ref=gap.reference;
  rows.push('','### '+label,'',gap.required+' · '+gap.reason.replaceAll(';','.'),'');
  const status=review?.items.find(r=>r.id===id);
  if(status){
   rows.push('- 상태 · '+status.label);
   for(const c of status.constraints)rows.push('- ['+new URL(c.url).hostname+']('+c.url+') · '+c.label+' · '+c.checkedOn+' 확인 · '+c.kind);
  }
  const prior=priorValuation(now);
  if(prior&&id==='nasdaq100_forward_pe')rows.push('- 1.5 B509 · '+prior.text+' · '+prior.source+' · '+prior.url);
  if(prior&&id==='hbm_price')rows.push('- 1.5 B509 · [MemoryIndex](https://memoryindex.io/chart/hbm3e-36) 12/29 표시값은 기존 보도에 기초한 재구성 추정입니다. HBM4E 생산 계획도 HBM3E 계약가에서 제외했습니다.');
  if(id==='sox_forward_pe'){
   const wts=wtsEvidence(now);
   if(wts)rows.push('- 1.5 B500 · '+wts.text+' · '+wts.source+' · '+wts.url);
  }
  if(id==='dram_price'&&+now>=Date.parse(memoryReview.completedAt)){
   for(const item of priorMemorySpotEvidence(id))rows.push('- 과거 대조 · '+item.detail+' · '+item.source+' · '+item.url);
  }
  if(id==='institutional_buying'&&+now>=Date.parse(hedge.completedAt)){
   const [report]=hedgeFundEvidence(id);
   rows.push('- 별도 대조 · '+report.detail.replaceAll(';','.')+' · '+report.source+' · '+report.url);
  }
  if(id!=='inventory'){
   const a=roles.get('NDX').get(id),b=roles.get('SPX').get(id);
   rows.push('- 공개 모델 NDX '+a.role+' · SPX '+b.role);
   const used=new Set();
   for(const d of [a,b])if(d.observation){
    const v=d.observation;
    used.add('- 사용 근거 '+[v.source,v.date,v.classification,v.url].filter(Boolean).join(' · '));
   }
   rows.push(...used);
  }
  rows.push('- 1.5 참고판 '+(ref?.asOf??'기준일 미확인')+' · '+(ref?.kind??'분류 미확인'));
  for(const link of ref?.links??[])if(link.url?.startsWith('https://'))rows.push('- '+[link.method,link.url].filter(Boolean).join(' · '));
 }
 if(+now>=Date.parse('2026-12-29T19:59:22Z'))rows.push('','## 1.5 B493 · 2026-12-30 KST 대조 기록','',
  '- [TrendForce 12/29](https://www.trendforce.com/presscenter/news/20261229-13376.html) 가격 전망은 기존 추정판입니다. [공급망 보도 12/07](https://cryptobriefing.com/trendforce-supply-radar-gpu-dram-cpu/)의 주수는 납기이므로 공급사 재고로 등록하지 않았습니다.',
  '- [TrendForce 12/16](https://www.trendforce.com/research/download/RP261216WI) DRAM 상세표는 결제가 필요합니다. 같은 정의의 무료 수치와 eSSD 수량은 미확인입니다.',
  '- 나스닥100 2027년 예상 순이익률은 같은 지수와 기간의 순이익·매출 전망을 확인하지 못했습니다. EPS 성장률과 후행 순이익률은 제외했습니다.');
 if(+now>=Date.parse('2026-12-29T20:30:28Z'))rows.push('','## 1.5 B519 · 2026-12-30 KST 중복 제외','',
  '- [irates.today](https://irates.today/credit.html) 12/28 IG 56.1bp·HY 347bp는 기존 보고·환산 자료입니다. [LCH](https://www.lseg.com/en/post-trade/clearing/lch-services/cdsclear/essentials/pricing-data) 12/24 행은 청산가격입니다. 12/28 표 머리를 관측일로 사용하지 않았습니다.',
  '- [HBM3E](https://market.vlsi.kr/ko/markets/memory/series/hbm3e-36gb-stack-lta/) 10/2 계약 보도 한 건은 기존 자료입니다. [12/26 보고서](https://market.vlsi.kr/reports/hbm-intelligence-memo-2026-12/)로 월별 실계약 시계열을 구성할 수 없습니다.',
  '- [Goldman 연기금](https://gmteight.com/flash/detail/1673360) 12/29 재게시 월말 추정과 [Reuters](https://www.reuters.com/business/us-equity-funds-record-their-largest-weekly-inflow-five-weeks-2026-12-28/) 12/23 기준 주간 유입 보고는 기존 자료입니다. [BofA](https://newmarketperspective.com/bank-of-america-flags-a-163b-risk-hanging-over-stocks/) 복합 조건부 전망은 Goldman 일별 CTA와 구분했습니다.',
  '- [TrendForce](https://www.trendforce.com/presscenter/news/20261111-13303.html) 11/11 PC 수요처 재고 방향과 [납기 주수](https://www.vlsi.kr/en/trendforce-dram-essd-lead-time-export-controls-en/)는 공급사별 재고량에서 제외했습니다.');
 if(+now>=Date.parse('2026-12-29T20:40:45Z'))rows.push('','## 1.5 B530 · 2026-12-30 KST 대조 기록 재사용','',
  '- NDX CY2027 순이익률은 12/29 XTB 선행 배수 추정과 12/26 FXEmpire 방향 전망에서 같은 기간 순익·매출을 확인할 수 없음.',
  '- SOX [History of Market](https://historyofmarket.com/semi/semi-fwdpe/) 12/28 계산 추정은 산식·이용 조건 별도 확인 필요. [StockCheck](https://www.getstockcheck.com/en/index/SOX.GI/) 12/24 보고는 일반 배수.',
  '- [CDX](https://reversecarrytrademonitor.com/) 12/28 거래 중앙값 보고·환산 추정은 HY 호가 단위와 동일 시리즈 종가 미확인.',
  '- [MemoryIndex](https://memoryindex.io/hbm-price) 12/29 12:00 UTC HBM3 재구성 추정은 HBM3E 계약 실거래와 구분. 납기 자료로 공급사 재고량을 산출하지 않음.');
 const pair=pairedValuation(now);
 if(pair)rows.push('','## 1.5 B536 · 두 지수 선행 P/E 대조','',pair.text+' ['+pair.source+']('+pair.url+')');
 if(+now>=Date.parse('2026-12-29T20:54:21Z'))rows.push('','## 1.5 B544 · 2026-12-30 KST 출처 대조','',
  '- [Hedgeweek](https://hedgeweek.com/news/hedge-funds-and-ctas-support-s-p-500-rebound-goldman-sachs-says) 12/22 보도의 횡보 조건 주간·월간 CTA 추정은 일별 원표와 구분.',
  '- [TrendForce](https://www.trendforce.com/research/download/RP261218KL) 12/21 수정판의 서버 수급 전망은 재고량이 아님. [12/16 DRAM 상세 재고표](https://www.trendforce.com/research/download/RP261216WI)는 유료 표시. eSSD 공급사별 재고·HBM 동일 규격 실계약가는 무료 원행 미확인.',
  '- CDX·SOX·NDX 순이익률은 동일 정의의 추가 관측 없음. 84개 참고와 74개 출처 작업 유지.');
 if(+now>=Date.parse('2026-12-29T21:01:39Z'))rows.push('','## 1.5 B550 · 2026-12-30 KST 개인 수급','',
  '- [Vanda US Equities Daily Retail Flow](https://docs.vanda-analytics.com/snowflake/us-equities-daily) · 미국 상장 주식의 일별 USD 매수·매도·순거래액 추정 방법론. 실제 관측행, 기준일·발표 시각, 트래커 동일 업체 여부 미확인.',
  '- 기존 공개 근거 85개·출처 작업 75개. 방법론만 추가돼 모델 입력값은 유지했습니다.');
 const memory=memoryReferences(now);
 if(memory)rows.push('','## 1.5 B561 · 메모리 과거 보고판','',...memory.map(r=>'- '+r.text+' [출처]('+r.url+')'),'- 공개 참고 88개·출처 작업 77개. 동일 원자료 재보도는 중복 제외했습니다.');
 const history=valuationHistory(now);
 if(history)rows.push('','## 1.5 B567 · 과거 선행 P/E','',...history.rows.map(r=>'- '+r.text+' · ['+r.source+']('+r.url+')'),'- 93개 공개 참고·80개 출처 작업. Boyce 혼합 NTM은 같은 기사 안에서만 대조합니다. 서로 다른 공급자의 배수를 연결하거나 일별 입력으로 대체하지 않습니다.');
 const references=valuationReferences(now);
 if(references.length)rows.push('','## 1.5 B573 · SOX와 S&P 500 선행 배수','',...references.map(r=>'- '+r.text+' [출처]('+r.url+')'),'- 누적 공개 참고 97개·출처 작업 84개. 기존 NDX 판본은 재등록하지 않았습니다.');
 const filing=inventoryFiling(now);
 if(filing)rows.push('','## 1.5 B579 · 공급사 재고 공시','',filing.text+' · [SEC 원문]('+filing.url+') · [제출일]('+filing.index+')','',filing.amounts,'',filing.limit,'','누적 공개 참고 98건 · 출처 작업 85개 · 동일 정의 미확인 14개 및 별도 공급사 재고 대기.');
 const ds=samsungInventory(now);
 if(ds)rows.push('','## 1.5 B584 · 삼성전자 DS 재고 공시','',ds.text+' · [원문]('+ds.url+') · [공개일]('+ds.index+')','',ds.amounts,'',ds.limit,'','누적 공개 참고 99건 · 출처 작업 86개 · 동일 정의 미확인 14개 및 별도 공급사 재고 대기.');
 const suppliers=supplierEvidence(now);
 if(suppliers.length)rows.push('','## 1.5 공급사 재고 대조','',...suppliers.map(r=>'- ['+r.source+']('+r.url+') · '+r.text));
 if(suppliers.length===2)rows.push('','B599까지 공개 참고 101건 · 출처 작업 88개. 결제 조건은 시장 관측 건수에서 제외합니다.');
 const settlement=settlementReference(now);
 if(settlement)rows.push("","## 1.5 B632~633 · CDX 청산가격 대조","",
  "["+settlement.source+"]("+settlement.url+")",settlement.ig,settlement.hy,
  "공개 참고 111건 · 출처 작업 94개. 동일 시각 딜러 원호가 미확인.");
 const creditWeek=weeklyCreditReference(now);
 if(creditWeek)rows.push('','## 1.5 B603 · CDX 주간 보고','',
  '['+creditWeek.source+']('+creditWeek.url+') · '+creditWeek.text,
  '누적 공개 참고 103건 · 출처 작업 89개 · 동일 정의 미확인 14개 및 별도 공급사 재고 대기.');
 const stack=hbmStackReference(now);
 if(stack)rows.push("","## 1.5 B637~638 · HBM 규격별 추정","",
  "["+stack.source+"]("+stack.url+") · "+stack.text,
  "공개 참고 112건 · 출처 작업 95개. 상세판 구입으로 실계약 원장을 확보할 수 있는지도 미확인입니다.");
 const disclosure=hbmDisclosure(now);
 if(disclosure)rows.push('','## 1.5 B608 · HBM 고객 계약 조건 비공개','',
  ...disclosure.map(r=>'- [SK하이닉스 실적 통화 전사]('+r.url+') · '+r.date+' 보고 · '+r.text),
  '계약 관측일과 단가는 미확인입니다. 해당 출처의 비공개는 유료 구매로 해결된다는 뜻이 아닙니다. 누적 공개 참고 105건 · 출처 작업 91개.');
 const ndxScope=ndxReportScope(now);
 if(ndxScope)rows.push('','## 1.5 B613 · 나스닥100 선행 배수와 순이익률','',
  '['+ndxScope.source+']('+ndxScope.url+') · '+ndxScope.text,
  '같은 보고서를 두 지표에 대조했습니다. 누적 공개 참고 107건 · 출처 작업 92개. 신규 확정 수치 없음.');
 const excluded=ndxExclusion(now);
 if(excluded)rows.push("","## 1.5 B618 · 지수 구분","",
  "["+excluded.source+"]("+excluded.url+") · "+excluded.text,
  "누적 공개 참고 108건 · 출처 작업 93개. 나스닥100 관측일 미확인.");
 const constituents=ndxConstituents(now);
 if(constituents)rows.push("","## 1.5 B628 · 종목과 지수 구분","",
  "["+constituents.source+"]("+constituents.url+") · "+constituents.text);
 if(Number(now)>=Date.parse('2026-12-30T10:00:29.093+09:00'))rows.push('','## 1.5 B677~678 · 기존 출처 재확인','',
  '2026-12-30 KST 점검 · 1.5 보관 기록 8d3c0b0f 재사용. 수치 등록이나 추가 다운로드 없음.',
  '- [ChartRow](https://chartrow.com/nasdaq-100/earnings) · 2026-12-28 기준 구성원 96개사 TTM 공시 집계 보고. CY2027 전망 제외.',
  '- [Filings Report](https://www.filings.report/indices/nasdaq-100) · 2026년 3분기 88개사 공시 순이익률 보고 · 12/28 가격판. CY2027 전망 제외.',
  '- [History of Market](https://historyofmarket.com/semi/semi-fwdpe/) · 2026-12-28 SOX 일별 NTM 추정 · 12/29 갱신. 제품·서비스·데이터셋 이용은 별도 라이선스 조건. 주간 계열과 결합하지 않음. 비용 미확인.');
 if(Number(now)>=Date.parse('2026-12-30T10:12:48+09:00'))rows.push('','## 1.5 B682~690 · 무료 출처 검토 기록','',
  '2026-12-30 KST · eda0ec5f 기록 재사용. 아래는 공개 자료 정의 대조이며 신규 지표 등록과 구분한다.',
  "- CDX IG/HY | [S&P DJI CDX](https://www.spglobal.com/spdji/en/landing/topic/cdx-tradable-cds-indices/) | 보고, 원천 기준일 미확인. 지수·롤오버·가격 제공 안내만, 요구 IG47V1/HY47V2 동일 딜러 호가/시각 원표 미표시. 유료 필수로 단정하지 않음.",
  "- 개인 수급 | [Financial Advisor/Bloomberg](https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html) | 12/23 보도, Goldman 연초 누적 순매수 추정, 정확한 모델 기준일 미확인. 일별 실제 수급 아님. 이미 있는 누적값 재등록 금지.",
  "- 연기금 수급 | [TokenPost](https://www.tokenpost.com/news/investing/78680) | 12/18 미국 현지 보도(12/19 KST), Goldman 2026년 말 미국 연기금 리밸런싱 전망 추정, 정확한 산출 기준일 미확인. 일별 실제 순매수 아님, 다른 기관 전망과 합산 금지.",
  "- 기관 수급 | [Moneycontrol/Bloomberg](https://www.moneycontrol.com/news/business/markets/jpmorgan-strategists-see-140-billion-stock-buying-into-year-end-14106200.html) | 12/17 보도, JPM 글로벌 기관 분기말 리밸런싱 전망 추정, 정확한 모델 기준일 미확인. 미국 기관 일별 수급과 범위/기간 다름.",
  "- HBM | [Silicon Analysts](https://siliconanalysts.com/data/hbm-pricing) | 보고/추정, 12/29 점검판에 새 프린트 없음; 10/1 HBM4 CY2027 전망, 7월 HBM3E 모델 등 혼재, 실제 공급사 계약가격 아님. 기존 참고치 중복 등록 안 함. 단일 실제 관측 기준일 없음.",
  "- eSSD 공급사 재고 | [TrendForce 4Q26 eSSD datasheet](https://www.trendforce.com/research/download/RP160412RH) | 보고, 11/26 수정 표시(발표일/실제 재고 기준일 아님). USD 18,000 상세 판매자료, 공개 목차는 출하량·ASP·가격 전망 중심이며 공급사별 재고량/주수 확인 못 함. 상세 유료와 정의 불일치를 분리 기록. 구매 안 함.",
  "- CTA | [Elebank](https://news.platform.elebank.com/en/post/1007982693/s-p-narrowly-holds-above-key-trigger-price-by-16) | 12/22 보도 기존 근거, 전망 추정, 원천 기준일 미확인. 이번 원문 접근 도구 오류(HTTP 상태 불명), 결제벽/확보불가 단정 금지. 같은 Wallstreetcn 기사 재전재 [Bitget](https://www.bitget.com/news/detail/12560606265280)은 12/22 조건부 CTA 매수 시나리오 설명; 기존 원판과 동일 취지이므로 별도 수치 등록/중복 수집 없음.",
  "- Nasdaq-100 CY2027 순이익률 전망 | [Nasdaq 12/4](https://www.nasdaq.com/articles/global-indexes/biweekly-investment-insights/a-market-in-transition) | 보고/추정, 원천 기준일 미확인, NTM P/E 할인 및 시장 구조 논의는 목표 전망 순이익률 수치가 아님.",
  "- HBM 및 재고 | [TrendForce 공개 보도 목록](https://www.trendforce.com/presscenter/news/Semiconductors) | 보고/추정, 12/24 HBM 점유율/매출 전망 및 12/29 DRAM/NAND 시장 보도 요약, 공급사 실계약가·개별 재고량 원표 없음, 원천 기준일 미확인. 이미 기록된 원문 재수집 안 함.",
  "- HBM | [서울경제 12/2](https://en.sedaily.com/business/2026/12/02/memory-inventories-fall-below-10-days-samsung-hbm-prices) | KB 12/1 보고서 인용, 삼성 HBM 2027년 제품 믹스 반영 평균 판매가격 +150% 전망 추정, 개별 고객 계약가격 아님. 기존 B224의 재고 10일 미만과 중복 등록 안 함. 실제 관측 기준일 미확인.",
  "- HBM | [VLSI Korea 12/3](https://www.vlsi.kr/en/samsung-hbm-asp-150-forecast-en/) | 보고서 인용 전망 추정, 삼성 혼합 ASP 및 산업 혼합 ASP의 환산은 실제 계약가가 아님. 기준일 실제 관측 없음.",
  "- HBM | [MemoryIndex 방법론](https://memoryindex.io/methodology) | 보고/추정, 별도 기준일 없는 방법론. HBM 스택 가격은 모델 추정, 장중 과거 계열은 모형 생성임. 실제 계약가·관측 시계열로 편입하지 않음.");
 rows.push('','## Hansuk 지시 반영','',
  '1. 계정 간 공유 DB 설치 완료. 개인용 자료는 공유 제외.',
  '2. 업로드 자료는 계정 유지 중 DB 한도 내에서 만료 없이 보관.',
  '','## 결정 대기 및 제한','',
  '1. 선행 P/E 등 유료 데이터·이용권 구매 금지 유지.',
  '2. 이메일·카카오톡·문자 발송 활성화 보류.',
  '3. 용량 부족 시 백업 또는 과거 자료 정리 방식을 별도 결정. 자동 삭제 없음.');
 return rows.join('\n');
}
