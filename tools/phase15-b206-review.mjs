// Inputs are previously acquired files. No network, tracker reads or acceptance writes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseFeed} from '../scripts/phase15-account-collect.mjs';
import {readGiwWorkbook} from '../src/market/phase15-giw-local-history.mjs';
import {INDEPENDENT_CHIP_GLOSSARY} from '../src/market/phase15-independent-glossary.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
import {H41_BASIS_REFERENCE as basis} from '../src/market/phase15-h41-basis-reference.mjs';
import {hyAnnex,hySettlement,closeStory} from '../src/market/phase15-source-brief.mjs';
import {reviewMap} from './phase15-b202-review.mjs';
import {compareDisplay} from './phase15-b205-review.mjs';
const json=p=>JSON.parse(readFileSync(p));
const doc=name=>json('docs/phase15-'+name+'-20261229.json');
const key=c=>c.itemId+'/'+c.criterion;
const old=doc('b204-review'),prior=doc('b205-review');
const end='2026-12-28',previous='2026-12-24';
export function carry(){
 const live=doc('b192-live-acceptance'),audit=doc('b201-offline-evidence');
 const map=new Map(live.cells.map(c=>[key(c),c.decision]));
 assert.equal(map.size,354);assert.equal(live.cells.length,354);
 assert.equal(new Set(live.cells.map(c=>c.itemId)).size,59);
 assert.equal(new Set(live.cells.map(c=>c.criterion)).size,6);
 assert.equal(new Set(audit.cells.map(key)).size,354);
 for(const c of audit.cells)assert.equal(map.get(key(c)),c.previous);
 assert.deepEqual(reviewMap(audit),old.review);
 assert.deepEqual([...map].filter(([,v])=>v==='fail').map(([k])=>k).sort(),old.review.map(key).sort());
 for(const [decision,n] of Object.entries(prior.prior))assert.equal([...map.values()].filter(v=>v===decision).length,n);
 return old.review;
}
export function align(a,b,offset){
 const idx=new Map(a.map((r,i)=>[r.date,i]));
 const shifted=b.flatMap(({date,value})=>{
  if(!idx.has(date))return [];
  const peer=a[idx.get(date)+offset];return peer?[{date:peer.date,value}]:[];
 });
 const {common,sameAtTwoDecimals}=compareDisplay(a,shifted);
 return {offset,common,sameAtTwoDecimals};
}
function diagnoses(e){
 const v=old.checks;
 const q=old.revisions;
 const glossary=INDEPENDENT_CHIP_GLOSSARY.length;
 const byId={
  sp500:['12/24 전판이 보였고 보관 종가는 12/28까지 연장됨','12/28 같은 원천·종가'],
  nasdaq100:['이전 판 표시. NDX와 Trader N100 공통 245일 중 두 자리 차이 '+prior.ndxToN100.differenceDates.length+'일','N100 대체 없이 ^NDX 기준 대조'],
  market_summary:['12/24 상승과 12/28 하락은 다른 거래일. 두 지수 공통 종가로 하락 재현','기준일·전일·시장 범위'],
  us10y:['직전 기록 일치. 12/28 공통일 자료는 보관됨','^TNX와 재무부 금리 구분 및 마감 시점'],
  wti:['직전 기록 일치. 원유 가격에는 월물과 정산 기준이 필요','CL=F 롤과 동일 거래일 근월물'],
  dow:['이전 판 표시. 12/28 FRED와 AP 표시 일치','트래커 대응일과 화면 복원'],
  nasdaq:['GIW와 FRED 공통 '+e.comp.common+'일 중 두 자리 일치 '+e.comp.sameAtTwoDecimals+'일. 12/28은 이 비교에서 제외','GIW 후속판과 트래커 12/28'],
  sox:['GIW와 FRED 공통 '+e.sox.common+'일 중 두 자리 일치 '+e.sox.sameAtTwoDecimals+'일. 12/28은 이 비교에서 제외','SOX 종가와 후속판 시점'],
  nasdaq100_futures:['12/24 기존값은 Mar27 최종 체결, 정정 후보는 정산과 일치. 공유 '+q.nq.shared+'일 중 변경 1일','연속선물 롤·트래커 마감 정의'],
  vix:['Cboe는 12/28, 보관 VIXCLS는 12/24까지. 트래커 전값은 역산 근거','직접 관측행과 동일 원천'],
  hy_spread:['12/23 일치 후 12/24 자료 미반영. 보관 OAS 마지막 '+e.hy,'공개 후 12/28 OAS와 날짜 확인'],
  cnn_fear_greed:['공통 '+q.sentiment.shared+'일 중 12/28 한 건 정정 후보. 12/29 잠정행 별도','CNN 마감판과 2차 원천의 마감 시각'],
  bank_reserves:['H.4.1 수요일 잔액과 주간 일평균 열 차이','WRESBAL 일평균 표시'],
  tga:['H.4.1 수요일 잔액과 주간 일평균 열 차이','WTREGEN 일평균 표시, DTS 분리'],
  cdx_hy:['거래가격 환산 중앙값, LCH V1 청산가, V2 공지가 서로 다른 자료','실제 종가의 RED·판본·시각·가격 또는 bp'],
  sp500_growth_margin:['12/18 FactSet 보관판은 매출 성장·순이익률만 포함','동일 판본 CY2027 이익 성장 필드'],
  nasdaq100_growth_margin:['12/28 이익 성장 전망과 과거 전달판 차이. 매출·순이익률은 당시 트래커에도 없음','동일 판본 성장률. 별도로 CY2027 순이익률 원천'],
  usdkrw:['12/24 H.10과 1단계 일치, Yahoo는 다름. 날짜 이동은 보정 근거가 아님','트래커 제공처와 마감 시간대'],
  inventory:['보유 기간과 산업 재고량은 단위·모집단이 다름','트래커 3건의 원표·제품·단위·분기'],
  glossary:['당시 제목만 표시. 독립 정의 '+glossary+'개 확인','14개 용어별 대응과 출처']
 };
 const other={
  'us10y/history_reference':['12/21 ^TNX와 DGS10 차이 '+v.us10y.tnxMinusDgs10Bp+'bp','트래커 관측 시각과 실제 계열'],
  'wti/history_reference':['12/23 기존값은 Feb27 정산과 일치하고 마지막 체결과 차이','트래커의 월물·가격 필드'],
  'market_summary/interpretation':['기존 종가 요약에 사건 설명 누락. 12/28 미국장 보도 별도 연결','보도 출처와 요약 범위'],
  'fed_briefing/interpretation':['Board·SEP와 레포·유동성 종합 설명의 범위 차이. 검증된 관측별 분리','정규 SRF와 시험 거래 포함 대안 구별 및 설명 대조'],
  'inventory/interpretation':['주수·일수는 보유 기간. 공급사별 추정과 PC 구매사 보고를 연결할 수 없음','동일 기준 수량 증감 확인 후 기간 해석'],
  'glossary/interpretation':['당시 풀이 누락. 독립 설명 '+glossary+'개와 트래커 문구는 별개','용어별 의미·예시 대조']
 };
 return carry().map(c=>{
  const [cause,remaining]=c.criterion==='value_source'?byId[c.itemId]:other[key(c)];
  return {...c,cause,remaining,decision:'fail'};
 });
}
export async function review206(publicDir,fredDir,cache,personal){
 const read=(dir,f)=>readFileSync(join(dir,f));
 const evidence={};
 for(const [feed,id] of [['comp','nasdaq'],['sox','sox']]){
  const giw=await readGiwWorkbook(new Blob([read(personal,'Nasdaq_GIW_'+feed.toUpperCase()+'_EOD_20231215_20261224.xlsx')]),id,previous);
  const {rows}=await parseFeed(feed,read(fredDir,feed),end);
  evidence[feed]=compareDisplay(giw,rows);
 }
 const cboe=(await parseFeed('vix',read(cache,'vix'),end)).rows;
 const fred=read(cache,'vixfred').toString().trim().split(/\r?\n/);
 assert.equal(fred.shift(),'observation_date,VIXCLS');
 const vixfred=fred.map(s=>s.split(',')).filter(([d,n])=>d>='2023-12-15'&&n&&n!=='.').map(([date,n])=>({date,value:+n}));
 evidence.vix=compareDisplay(cboe,vixfred);
 evidence.candidateDates={};
 for(const feed of ['hy','nq','sentiment']){
  const {rows}=await parseFeed(feed,read(cache,feed),end);
  evidence.candidateDates[feed]=rows.at(-1).date;
 }
 evidence.hy=evidence.candidateDates.hy;
 assert.equal(evidence.hy,previous);assert.equal(cboe.at(-1).date,end);assert.equal(vixfred.at(-1).date,previous);
 const fx=file=>json(join(publicDir,file+'.json')).rows.filter(r=>r.ticker==='USDKRW').map(r=>({date:r.date,value:r.close})).sort((a,b)=>a.date.localeCompare(b.date));
 evidence.h10OffsetVsYahoo=[-1,0,1].map(n=>align(fx('portfolio-public-history'),fx('recent-usdkrw-history'),n));
 const indices=json(join(publicDir,'market-index-benchmarks.json')).observations;
 evidence.close=Object.fromEntries(['SPX','NDX'].map(t=>{
  const at=d=>+indices.find(r=>r.ticker===t&&r.date===d).close;
  assert.ok(at(end)<at(previous));return [t,{previous,end,direction:'down'}];
 }));
 assert.equal(closeStory.marketDay,end);
 evidence.lastReceipt=Object.fromEntries(['on_rrp','srf','sofr'].map(id=>[id,RECURRING_RECEIPTS.filter(r=>r.id===id).map(r=>r.last).sort().at(-1)]));
 evidence.weekly=Object.entries(basis.rows).map(([id,r])=>({id,observation:basis.observation,wednesdayMinusAverageUsdMillions:r.wednesday-r.average}));
 const rates=json(join(cache,'rates'));
 evidence.cdx=['2026-12-22','2026-12-23',previous].map(date=>{
  const r=rates[date].idx['CDX.NA.HY']['5y'];
  assert.equal(r.exp,hySettlement.maturity);assert.equal(r.model,'price');
  return {date,count:r.n,maturity:r.exp,fields:Object.keys(r).sort()};
 });
 evidence.cdxBasis={lch:hySettlement.instrument,annex:hyAnnex.name,commonCloseConfirmed:false};
 assert.ok(prior.reported.dow.match&&old.revisions.nq.archivedMatchesLast&&old.revisions.nq.revisionMatchesSettle&&old.checks.wti.matchesSettlement);
 const review=diagnoses(evidence);
 return {formalResult:null,trackerCompared:false,slots:354,prior:prior.prior,evidence,review};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(await review206(...process.argv.slice(2)),null,2));
