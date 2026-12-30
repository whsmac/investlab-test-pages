import {CONTRACT_POSTQUARTER_EVIDENCE} from './phase15-contract-source-candidates.mjs';
import {isoDay} from './phase15-account-daily.mjs';
import {WEEKLY} from './phase15-account-weekly.mjs';
import {repoSourceWindow,REPO_SOURCE,REPO_ALTERNATIVE} from './phase15-nyfed-repo-policy.mjs';
import {sofrSourceWindow,SOFR_SOURCE} from './phase15-nyfed-sofr-policy.mjs';

const dramQ3=CONTRACT_POSTQUARTER_EVIDENCE['dram@2026-Q3'];
export const supplierReports=Object.freeze([
 {date:'2026-12-17',source:'연합인포맥스 · 삼성증권 12/10 보고서 인용',title:'메모리 공급사 3사 재고',
  period:'2026-Q4',window:'in-quarter',kind:'추정',unit:'주',asOf:null,
  text:'12/10 보고서 · 12/17 보도 · 추정 약 3주 (2023년 침체기 15~20주) · 미국 하이퍼스케일러는 약 5~6주 · 개별 공급사·품목별 실물 수량 및 정확 관측일 미공개',
  url:'https://en.infomaxai.com/news/articleView.html?idxno=153590'},
 {date:'2026-08-05',source:'金融界 · Goldman Sachs 인용',title:'삼성전자·SK하이닉스 DRAM·NAND',
  period:'2026-Q2',window:'quarter-end',kind:'추정',unit:'주',low:2,high:4,asOf:null,
  text:'2026년 2분기 말 추정 · 재고 2~4주 이내',url:'https://stock.jrj.com.cn/2026/08/05133558022300.shtml'},
 {date:'2026-09-07',source:'파이낸셜뉴스 · KB증권 인용',title:'삼성전자·SK하이닉스 메모리',
  period:'2026-Q3',window:'in-quarter',kind:'추정',unit:'일',exclusiveUpper:10,asOf:null,
  text:'2026년 3분기 중 추정 · 재고 10일 미만',url:'https://www.fnnews.com/news/202609071558267595'},
 {date:'2026-11-26',source:'한국은행 · 경제전망보고서 그림 45',title:'국내 메모리 재고 변화 · HBM 제외',
  period:'2026-Q4',window:'October-only',kind:'추정',asOf:null,
  text:'2026년 4분기 중 10월 자료 · 재고 감소세 지속 추정 · 최종재 메모리 수입·수출 비율 기준, 재고 수량 미확인',
  url:'https://www.bok.or.kr/portal/bbs/P0002359/view.do?menuNo=200443&nttId=11067100'},
 {date:'2026-12-04',source:'TrendForce · DRAM Industry Analysis 4Q26',title:'DRAM 공급사 재고 수준',
  period:'2026-Q3',window:'in-quarter',kind:'보고',asOf:null,
  text:'2026년 3분기 회고 · 공급사 재고가 매우 낮은 수준을 유지. 서버용 우선 공급, 제품별 분기 말 재고 수량 미공개',
  url:'https://www.trendforce.com/research/download/RP261204YG'},
 {date:'2026-04-08',source:'TrendForce · NAND Flash Market Bulletin',title:'NAND 공급사 재고와 기업용 SSD 수요',
  period:'2026-Q2',window:'in-quarter',kind:'보고',asOf:null,
  text:'4월 초 주요 NAND 공급사 재고가 여러 분기 중 낮은 수준에 도달 · 기업용 SSD 수요 강세와 공급사 재고 수량은 별도',
  url:'https://www.trendforce.com/research/download/RP260211AY2'},
 {date:'2026-07-29',source:'TrendForce · NAND Flash Market Bulletin',title:'NAND 공급사와 클라우드 구매사',
  period:'2026-Q3',window:'in-quarter',kind:'보고',asOf:null,
  text:'2026년 3분기 중 · 공급사 재고는 매우 낮고 클라우드 구매사 재고는 증가. 기업용 SSD 분기 말 수량은 미확인',
  url:'https://www.trendforce.com/research/download/RP260729KA'},
 {date:'2026-12-23',source:'TrendForce · DRAM Market Bulletin',title:'DRAM 현물시장 연말 재고 정리',
  period:'2026-Q4',window:'in-quarter',kind:'보고',asOf:null,
  text:'연말 재고 정리 부담으로 현물 거래 부진 · 서버 DRAM 분기 말 보유 수량은 미확인',
  url:'https://www.trendforce.com/research/download/RP261223GF'},
 {date:'2026-12-23',source:'TrendForce · NAND Flash Market Bulletin',title:'소비자용 NAND 재고와 기업용 SSD 구분',
  period:'2026-Q4',window:'in-quarter',kind:'보고',asOf:null,
  text:'소비자용 부문의 높은 재고 수준 보고 · 기업용 SSD 가격 협상 진행 중, 기업용 재고 수량은 미확인',
  url:'https://www.trendforce.com/research/download/RP261223LV'},
 {date:'2026-09-30',source:'TrendForce · DRAM Market Bulletin',title:'서버 DRAM 공급사 재고 감소',
  period:'2026-Q3',window:'in-quarter',kind:'보고',asOf:null,
  text:'일부 클라우드 사업자의 추가 매입으로 공급사 재고가 감소했다는 보고. 분기 말 수량 미확인',
  url:'https://www.trendforce.com/research/download/RP260929DY'},
 {date:'2026-12-16',source:'TrendForce · NAND Flash Market Bulletin',title:'NAND 유통·구매사 재고 부담',
  period:'2026-Q4',window:'in-quarter',kind:'보고',asOf:null,
  text:'모듈 업체와 PC·스마트폰 업체의 재고 부담이 증가. 기업용 SSD 공급사 보유량과 구분',
  url:'https://www.trendforce.com/research/download/RP261216BP'},
 {date:'2026-11-18',source:'TrendForce · NAND Flash Market Bulletin',title:'중국 클라우드 사업자 조달 축소',
  period:'2026-Q4',window:'in-quarter',kind:'보고',asOf:null,
  text:'중국 클라우드 사업자의 높은 재고와 GPU 부족 등으로 구매 축소 · 구매사 동향이며 기업용 SSD 공급사 기말 수량은 미확인',
  url:'https://www.trendforce.com/research/download/RP261118TU'},
 {date:'2026-11-25',source:'TrendForce · NAND Flash Market Bulletin',title:'NAND 현물시장 재고',
  period:'2026-Q4',window:'in-quarter',kind:'보고',asOf:null,
  text:'최종 수요가 약한 가운데 현물시장 재고가 높은 수준 · 기업용 SSD 공급사의 분기 말 수량은 미확인',
  url:'https://www.trendforce.com/research/download/RP261125QD'},
 {date:'2026-12-16',source:'TrendForce · DRAM Market Bulletin',title:'중국 클라우드 업체 관련 서버 메모리 재고',
  period:'2026-Q4',window:'in-quarter',kind:'보고',asOf:null,
  text:'중국 클라우드 업체에 대한 미국 수출 통제 영향으로 서버 메모리 재고 증가 보고 · 세계 공급사 분기 말 수량은 미확인',
  url:'https://www.trendforce.com/research/download/RP261216WI'},
 {date:dramQ3.corroboratingDate,source:'TrendForce · 3Q26 서버 DRAM 공급사 보고',title:'서버 DRAM 공급사와 구매사 재고',
  period:'2026-Q3',window:'in-quarter',kind:'보고',asOf:null,
  text:'3분기 실적 보고서에서 공급사 재고는 낮고 클라우드 구매사 재고는 증가한다고 설명 · 분기 말 보유 수량은 미확인',
  url:dramQ3.corroboratingUrl},
 {date:'2026-09-30',source:'TrendForce · NAND Flash Market Bulletin',title:'NAND 공급사 재고와 고성능 저장장치 수요',
  period:'2026-Q3',window:'in-quarter',kind:'보고',asOf:null,
  text:'클라우드·AI 저장장치 수요로 공급사 재고가 낮은 수준 · 기업용 SSD만의 기말 수량은 미확인',
  url:'https://www.trendforce.com/research/download/RP260930DA'},
 {date:'2026-10-28',source:'TrendForce · DRAM Market Bulletin',title:'DRAM 공급사와 PC 제조사 재고',
  period:'2026-Q4',window:'in-quarter',kind:'보고',asOf:null,
  text:'AI 수요로 공급사 재고는 낮은 수준. PC 제조사 재고는 증가 · 서버 DRAM 분기 말 수량 미확인',
  url:'https://www.trendforce.com/research/download/RP261028TO'},
 {date:'2026-10-28',source:'TrendForce · NAND Flash Market Bulletin',title:'NAND 공급사와 모듈 업체 재고',
  period:'2026-Q4',window:'in-quarter',kind:'보고',asOf:null,
  text:'공급사 재고는 낮고 모듈 업체 재고는 증가 · 기업용 SSD 분기 말 수량 미확인',
  url:'https://www.trendforce.com/research/download/RP261028TH'},
 {date:'2026-07-29',source:'TrendForce · DRAM Market Bulletin',title:'DRAM 공급사와 서버 구매사의 재고 차이',
  period:'2026-Q3',window:'in-quarter',kind:'보고',asOf:null,
  text:'공급사 재고는 매우 낮은 수준. 클라우드 사업자는 재고를 늘렸고 서버 제조사의 재고는 상대적으로 적었음. 제품별 기말 수량 미확인',
  url:'https://www.trendforce.com/research/download/RP260729YF'},
 {date:'2026-09-09',source:'TrendForce · Server DRAM Industry Analysis',title:'일반 DRAM 공급사 재고와 구매사 비축',
  period:'2026-Q3',window:'in-quarter',kind:'보고',asOf:null,
  text:'HBM 우선 생산으로 일반 DRAM 재고가 낮아지고 구매사 비축이 증가. 서버 DRAM만의 기말 보유량은 미확인',
  url:'https://www.trendforce.com/research/download/RP260909GQ'},
 {date:'2026-06-11',source:'TrendForce · 기업용 SSD 시장 보고',title:'기업용 SSD 주요 공급사 재고',
  period:'2026-Q1',window:'in-quarter',kind:'보고',asOf:null,
  text:'주요 공급사 재고가 역사적으로 낮은 수준으로 하락했다는 분기 보고 · 분기 말 수량과 단위 미공개',
  url:'https://www.trendforce.com/presscenter/news/20260611-13092.html'},
 {date:'2026-04-29',source:'TrendForce · NAND Flash Market Bulletin',title:'NAND 현물 재고 처분',
  period:'2026-Q2',window:'in-quarter',kind:'보고',asOf:null,
  text:'현물시장의 재고 처분과 가격 하락 보고 · 기업용 SSD 공급사 기말 재고 수량과 구분',
  url:'https://www.trendforce.com/research/download/RP260429UK'},
 {date:'2026-05-20',source:'TrendForce · DRAM Market Bulletin',title:'DRAM 공급사 재고와 서버 우선 배정',
  period:'2026-Q2',window:'in-quarter',kind:'보고',asOf:null,
  text:'공급사 재고가 매우 낮은 수준에 이르러 서버용 물량을 우선 배정했다는 보고 · 제품별 분기 말 재고 수량 미확인',
  url:'https://www.trendforce.com/research/download/RP260520SX'},
 {date:'2026-12-09',source:'TrendForce · DRAM Market Bulletin',title:'DRAM 현물 구매사 재고 조정',
  period:'2026-Q4',window:'in-quarter',kind:'보고',asOf:null,
  text:'구매사의 연말 재고 소진과 수요 약화로 현물가격 하락 · 서버 DRAM 공급사 기말 수량 미확인',
  url:'https://www.trendforce.com/research/download/RP261209NK'},
 {date:'2026-12-09',source:'TrendForce · NAND Flash Market Bulletin',title:'NAND 유통사·모듈 업체 재고 조정',
  period:'2026-Q4',window:'in-quarter',kind:'보고',asOf:null,
  text:'유통사·모듈 업체의 현금 확보 목적 매각과 중국 내 재고 소진 우선 움직임 · 기업용 SSD 공급사 기말 수량 미확인',
  url:'https://www.trendforce.com/research/download/RP261209WP'}
].map(Object.freeze));
export const closeStory=Object.freeze({
 marketDay:'2026-12-28',publishedKst:'2026-12-29 06:18 KST',source:'연합뉴스',kind:'보도',
 title:'기술주 약세 속 미국 증시 하락',url:'https://www.yna.co.kr/amp/view/AKR20261229010300072',
 text:'연합뉴스는 기술주 약세와 미국의 쿠바 공습을 이날 뉴욕 증시 하락의 배경으로 짚었습니다.'
});
// RED Index Codes, pages 5 and 12. Index factor describes the surviving basket.
export const hyRedUrl='https://www.spglobal.com/spdji/en/documents/additional-material/spgmi-red-cds-index-codes.pdf';
export const hyOriginal=Object.freeze({
 name:'CDX.NA.HY.47-V1',red:'2I65BRAI7',annex:'2026-09-28',indexFactor:1,url:hyRedUrl
});
export const hyAnnex=Object.freeze({
 indexFactor:0.99,
 name:'CDX.NA.HY.47-V2',red:'2I65BRAK0',announced:'2026-12-22',annex:'2026-12-23',
 url:'https://www.spglobal.com/spdji/en/documents/index-news-and-announcements/20261222-new-versions-of-cdx-indices-issued-due-to-credit-event-on-csc-holdings-llc.pdf'
});
const money=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:6});
const direction=d=>d===0?'변동 없음':money(Math.abs(d))+'백만 달러 '+(d>0?'증가':'감소');
// Use the latest observation of each independent, validated account route.
// Overnight accepted amounts cannot be treated as an outstanding balance or net liquidity.
export function liquidityBrief(items,releases){
 const lines=[];
 for(const id of ['on_rrp','srf','sofr']){
  const item=items.get(id),r=item?.rows?.at(-1),rate=id==='sofr';
  if(!item?.private||item.id!==id||!isoDay(r?.date)||!Number.isFinite(r.value)||item.unit!==(rate?'%':'USD 백만')||
     item.binding?.route!=='private-research-reference-existing'||r.source!==(rate?SOFR_SOURCE:REPO_SOURCE))continue;
  const span=(rate?sofrSourceWindow:repoSourceWindow)(r.sourceUrl);
  if(!span||r.date<span.first||r.date>span.last||!rate&&item.alternativeDefinition!==REPO_ALTERNATIVE[id])continue;
  const title=rate?'SOFR 담보부 익일금리':id==='on_rrp'?'국채 담보 역레포 낙찰액':'익일물 레포 낙찰액';
  const prev=item.rows.at(-2);
  let change='';
  if(prev?.source===r.source&&isoDay(prev.date)&&prev.date<r.date&&Number.isFinite(prev.value)){
   const earlier=(rate?sofrSourceWindow:repoSourceWindow)(prev.sourceUrl);
   if(earlier&&prev.date>=earlier.first&&prev.date<=earlier.last){
    const diff=r.value-prev.value;
    change=' · '+prev.date+' 대비 '+(rate&&diff!==0?money(Math.abs(diff)*100)+'bp '+(diff>0?'상승':'하락'):direction(diff));
   }
  }
  lines.push({id,title,date:r.date,text:money(r.value)+(rate?'%':'백만 달러')+change,url:r.sourceUrl,source:'뉴욕연준'});
 }
 for(const [symbol,{id,series}] of Object.entries(WEEKLY)){
  const pack=releases.find(r=>r.id===id&&r.weekly);
  const r=pack?.weekly.at(-1),prev=pack?.weekly.at(-2);
  if(!r||r.series!==series||r.unit!=='USD 백만'||!Number.isFinite(r.value)||!isoDay(r.asOf))continue;
  const change=Number.isFinite(prev?.value)&&prev.series===series&&prev.unit===r.unit&&Date.parse(r.asOf)-Date.parse(prev.asOf)===604800000?
   ' · 전주 대비 '+direction(r.value-prev.value):'';
  lines.push({id,title:(id==='tga'?'TGA':'지급준비금')+' 주간 일평균',date:r.asOf,text:money(r.value)+'백만 달러'+change,url:r.url,source:'H.4.1 / FRED '+symbol});
 }
 return lines;
}
// LCH valuation and publication are different dates. No conversion to index spread or EOD.
export const hySettlement=Object.freeze({
 source:'Markit LCH Settlement Price',url:'https://www.lseg.com/en/post-trade/clearing/lch-services/cdsclear/essentials/pricing-data',
 publishedAt:'2026-12-28T10:40:00Z',valuation:'2026-12-24',instrument:'CDX-NAHYS47V1-5Y',
 series:47,version:1,maturity:'2031-12-20',fixedRate:500,indexFactor:1,rawPrice:1.059721,
 kind:'청산가격 보고',indexClose:null
});
