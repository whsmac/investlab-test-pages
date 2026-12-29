// Replay locally held files, keeping evidence separate from the acceptance register.
import {readFileSync} from 'node:fs';
import {join,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {carry} from './phase15-b206-review.mjs';
import {cmeColumns} from './phase15-b204-review.mjs';
import {loadPhase15} from '../src/market/phase15-model.mjs';
import {closeBriefing} from '../src/market/phase15-analytics.mjs';
import {parseFeed} from '../scripts/phase15-account-collect.mjs';
import {sentimentStatus} from '../scripts/phase15-source-timing.mjs';
import {preview2027} from '../src/market/phase15-annual-preview.mjs';
import {parseFactSetAnnualFacts} from '../src/market/phase15-factset-annual-local-report.mjs';
import {hyAnnex,hySettlement,supplierReports} from '../src/market/phase15-source-brief.mjs';
import {INDICATORS,SECTIONS} from '../src/market/phase15-registry.mjs';
const json=f=>JSON.parse(readFileSync(f));
const day='2026-12-28',today=new Date('2026-12-29T06:15:00Z');
const dated=(list,d)=>{const found=list.filter(r=>r.date===d);assert.equal(found.length,1);return found[0].value};
const dollars=v=>Math.round(v*100);
const read=(dir,f)=>readFileSync(join(dir,f),'utf8');
const reference=(dir,id)=>{
 const [head,...lines]=read(dir,id).trim().split(/\r?\n/);
 assert.equal(head,'observation_date,'+id);
 return lines.map(r=>r.split(',')).filter(([,n])=>n&&n!=='.').map(([date,n])=>({date,value:+n}));
};
const coordinate=c=>c.itemId+'/'+c.criterion;
const targets={
 sp500:'12/28 S&P 500 지수 종가·12/24 전일 및 공급처',
 nasdaq100:'12/28 NDX 기준·자릿수. Trader N100과 구별',
 market_summary:'12/28 미국장·12/24 대비·대상 지수',
 us10y:'12/28 금리의 계열명·관측 시각·표시 정밀도',
 wti:'12/28 계약월·연속선물 롤·정산 또는 체결',
 dow:'12/28 DJIA 종가·공급처·최근 두 관측일',
 nasdaq:'12/28 COMP 종가와 GIW·Trader 중 사용한 판본',
 sox:'12/28 SOX 종가·공급처·최종판 시점',
 nasdaq100_futures:'12/24 및 28일 NQ 3월물 또는 연속선물·롤일·마지막 체결/정산 구분',
 vix:'직접 12/24·28일 관측행 및 Cboe 또는 타 출처. 전일 역산 제외',
 hy_spread:'12/24·28일 OAS 관측일·발표일·백분율 또는 bp',
 cnn_fear_greed:'12/28 CNN 소수점 원표·기록 시각·수정 전후 판본. 정수만으로 판정 불가',
 bank_reserves:'12/23 종료 주간 일평균·발표판 유지 여부',
 tga:'12/23 종료 주간 일평균·발표판 유지 여부',
 cdx_hy:'12/24 RED·47 V1/V2·만기·산출처·마감 시간대·가격/bp·중간값 또는 호가',
 sp500_growth_margin:'12/18 FactSet CY2027 이익 성장·매출 성장·순이익률 각각 확인',
 nasdaq100_growth_margin:'12/28 CY2027 이익 성장의 원출처·조정 범위와 전달판. 이익률 제공 여부 별도',
 usdkrw:'12/23·24·28일 제공처, 한국/미국 날짜, 호가·종가 구분',
 inventory:'세 서술의 업체·제품·보유 주체·단위·분기 시점·근거 링크',
 glossary:'펼친 용어 14개 이름과 독립 작성 항목 대응'
};
const details={
 'us10y/history_reference':'12/21 과거 관측행의 ^TNX 또는 고정만기 10년물 여부와 반올림',
 'wti/history_reference':'12/23 과거 관측행의 2월물·최종 체결 또는 정산',
 'market_summary/interpretation':'12/28 사건별 보도와 지수 범위·해석 문맥',
 'fed_briefing/interpretation':'레포 범위·시험 거래 포함 여부·SOFR 기준일 및 유동성 해석',
 'inventory/interpretation':'재고 분기 비교의 기준과 증감 방향. 납기·재고 주수·수량 구분',
 'glossary/interpretation':'용어별 뜻·비교 예시와 자체 설명의 정확성'
};
const priorBasis=new Set(['bank_reserves','tga']);
export function boundaries(){
 const prev=json('docs/phase15-b206-review-20261229.json');
 assert.deepEqual(prev.review.map(({itemId,criterion,reason})=>({itemId,criterion,reason})),carry());
 const result=prev.review.map(c=>{
  const {itemId,criterion,cause}=c;
  const task=criterion==='value_source'?targets[itemId]:details[coordinate(c)];
  assert.ok(task);
  // B192 already identified the exact H.4.1 column on both sides. Revisit only if the vintage changes.
  return {itemId,criterion,priorCause:cause,requiresFreshTracker:!priorBasis.has(itemId),check:task,
   other:priorBasis.has(itemId)?'본인 계정 복원 후 두 열 분리 표시 확인. 판본 변경 때만 재대조':'신규 읽기 전용 대조 후 같은 판본의 실제 화면 확인'};
 });
 assert.equal(result.length,26);
 return result;
}
export async function review207(pub,cache,files){
 const state=await loadPhase15({origin:'http://127.0.0.1:8765/market-trends.html',today,fetcher:async url=>{
  const file=basename(new URL(url).pathname);
  return new Response(read(file.startsWith('fomc-')?'docs/phase2':pub,file),{headers:{'content-type':'application/json'}});
 }});
 assert.deepEqual(Object.keys(state.errors),[]);
 const item=id=>state.items.get(id),rows=id=>item(id).rows;
 const {current,baseline,lines}=closeBriefing(state.items);
 assert.equal(current,day);assert.equal(baseline,'2026-12-24');
 const pending=['wti','gold'].map(id=>({id,date:item(id).pendingSession.date,usedThrough:rows(id).at(-1).date}));
 assert.ok(pending.every(p=>p.date==='2026-12-29'&&p.usedThrough===day));
 const display=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:2});
 const ten=reference(cache,'DGS10').map(({date,value})=>({date,same:display(dated(rows('us10y'),date))===display(value),bp:+((dated(rows('us10y'),date)-value)*100).toFixed(4)}));
 const fx=reference(cache,'DEXKOUS').map(({date,value})=>({date,match:dated(rows('usdkrw'),date)===value}));
 const trader=readFileSync(join(cache,'trader'));
 const t=(await parseFeed('trader',trader,day)).rows;
 const table=trader.toString().trim().split(/\r?\n/).slice(1);
 const gaps=t.map(({date},i)=>({date,hundredths:dollars(dated(rows('nasdaq100'),date))-dollars(+table[i].split(',')[1])})).filter(r=>r.hundredths);
 assert.equal(gaps.length,10);
 const cme=json(join(cache,'cme'));
 const pair=cmeColumns(cme.cl,'Wednesday, 23 Dec 2026','FEB 27');
 const oil=[['2026-12-23',pair.last,pair.settle],['2026-12-24',80.63,80.93],[day,null,79.89]].map(([date,last,settle])=>{
  const cents=dollars(dated(rows('wti'),date));
  return {date,settleMatch:cents===dollars(settle),lastMatch:last===null?null:cents===dollars(last),basis:last===null?'WSJ settlement report':'CME FEB 27'};
 });
 const nq=cmeColumns(cme.nq,'Thursday, 24 Dec 2026','MAR 27');
 const datedFeed=async(feed,dir,file)=>(await parseFeed(feed,readFileSync(join(dir,file)),day)).rows;
 const nbase=await datedFeed('nq',files,'Yahoo_NQ_daily_20261224.csv'),nnext=await datedFeed('nq',cache,'nq');
 const roll={previousDate:baseline,last:dated(nbase,baseline)===nq.last,settle:dated(nnext,baseline)===nq.settle,
  differencePoints:nq.settle-nq.last,dec28SameContractConfirmed:false};
 const fear=await datedFeed('sentiment',cache,'sentiment'),fg=read(cache,'fgj');
 const at=json(join(cache,'sentiment.meta')).retrievedAt;
 const {asOf,newYorkDay,tail,tailAhead,latestAgrees}=sentimentStatus(fg,fear,at);
 const base=await datedFeed('sentiment',files,'FearGreedFlow_daily_20261229_postclose.csv');
 const before=dated(base,day),after=dated(fear,day);
 const sentiment={asOf,newYorkDay,tail,tailAhead,latestAgrees,archivedMatchesChartlog:before===52.3,
  changedBy:+(after-before).toFixed(1),sameAtInteger:Math.round(before)===Math.round(after),officialFinal:false};
 const annual=parseFactSetAnnualFacts(read(files,'FactSet_SP500_annual_margin_growth_20261218.json'),'2026-12-29');
 const cy=annual.rows.find(x=>'CY'+x.year===preview2027.target);
 assert.ok(cy.status==='estimate'&&annual.reportDate===preview2027.published&&cy.netMarginPct===preview2027.netMargin&&cy.revenueGrowthPct===preview2027.revenueGrowth);
 const review=boundaries();
 const summary={indicators:INDICATORS.filter(i=>i.tracker).length,sections:SECTIONS.length,slots:354,
  needsTracker:review.filter(r=>r.requiresFreshTracker).length,existingBasis:review.filter(r=>!r.requiresFreshTracker).length};
 return {formalResult:null,trackerCompared:false,summary,
  checks:{close:{current,baseline,included:lines.map(r=>r.id),pending},oil,roll,sentiment,
   tenYear:{common:ten.length,sameAtTwoDecimals:ten.filter(r=>r.same).length,dec21Bp:ten.find(r=>r.date==='2026-12-21').bp,
    minBp:Math.min(...ten.map(r=>r.bp)),maxBp:Math.max(...ten.map(r=>r.bp))},
   usdkrw:{common:fx.length,exactH10:fx.filter(r=>r.match).length,dec28Source:rows('usdkrw').at(-1).source},
   ndx:{common:t.length,differences:gaps.length,maxHundredths:Math.max(...gaps.map(r=>Math.abs(r.hundredths)))},
   sp500:{edition:preview2027.published,fields:['earningsGrowth','revenueGrowth','netMargin'],verifiedAgainstFile:['revenueGrowth','netMargin']},
   cdx:{annex:hyAnnex.name,clearing:hySettlement.instrument,versionMatch:false,snapVerified:false},
   inventory:{source:supplierReports.find(r=>r.date==='2026-11-26').source,window:supplierReports.find(r=>r.date==='2026-11-26').window,quantityVerified:false}
  },review};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 console.log(JSON.stringify(await review207(...process.argv.slice(2)),null,2));
