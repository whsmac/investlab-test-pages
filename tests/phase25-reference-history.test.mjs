import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceHistory} from '../src/phase25/reference-history.mjs';

test('saved display histories split observations and subsequent reports',()=>{
 const day='2026-12-29';
 const cnn=referenceHistory('cnn_fear_greed',day);
 assert.equal(cnn.count,143);
 assert.equal(cnn.after,1);
 assert.equal(cnn.late,0);
 const btc=referenceHistory('btc',day);
 assert.equal(btc.kind,'보고/대안');
 assert.equal(btc.last,day);
 assert.equal(btc.late,1);
 assert.equal(referenceHistory('btc','2020-01-01').last,'');
 assert.equal(referenceHistory('btc','2026-02-30'),null);
 assert.equal(referenceHistory('vix',day),null);
});
test('monthly gaps stay visible only within the observed span',()=>{
 for(const id of ['cpi_headline','cpi_core']){
  const h=referenceHistory(id,'2026-12-29');
  assert.equal(h.count,22);
  assert.match(h.label,/2025-10, 2026-10/);
  assert.doesNotMatch(referenceHistory(id,'2026-09-30').label,/2026-10/);
 }
 assert.doesNotMatch(referenceHistory('pce_core','2026-12-29').label,/누락/);
});

test('CNN representative link precedes cutoff even for same-day and late reports',()=>{
 const h=referenceHistory('cnn_fear_greed','2026-12-29');
 assert.equal(h.sameDay,1);
 assert.equal(h.prior.date,'2026-12-24');
 assert.equal(h.prior.published,'2026-12-28');
 assert.equal(h.prior.value,54);
 assert.equal(h.url,h.prior.url);
 assert.equal(referenceHistory('cnn_fear_greed','2026-06-04').url,undefined);
});

test('daily public references require both actual sessions and keep operation scope',async()=>{
 const {referenceCoverage}=await import('../scripts/phase25-reference-coverage.mjs');
 const end='2026-12-29',start='2026-11-10';
 const previous=new Map([[end,'2026-12-28'],['2026-11-12','2026-11-11']]);
 const at=id=>referenceCoverage(id,previous,[{start,end},{start,end:'2026-11-12'}],end);
 for(const id of ['on_rrp','srf','sofr']){
  const h=at(id);
  assert.equal(h.matchedPairs,1);
  assert.equal(h.gaps.missing,1);
  assert.match(h.alignment,/2026-11-11/);
  assert.deepEqual(h.sessionRows.map(p=>p.date),['2026-12-28',end]);
 }
 assert.match(at('srf').pairBasis,/시험 포함/);
 assert.deepEqual(at('fear_greed').sessionRows.map(p=>p.value),[13,12]);
 assert.equal(at('m2'),null);
});

test('reference charts retain gaps, ranges and report cutoff without changing source values',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const at=id=>referencePlot(id,'2026-12-29');
 const cpi=at('cpi_headline');
 assert.deepEqual(cpi.labels.filter((_,i)=>cpi.breaks[i]),['2025-11','2026-11']);
 for(const id of ['cpi_headline','cpi_core']){
  const missing=at(id).samples.filter(p=>p.monthly?.gap);
  assert.deepEqual(missing.map(p=>p.date),['2025-11-01','2026-11-01']);
  assert.ok(missing.every(p=>!p.monthly.url&&!p.monthly.label.includes('%p')));
 }
 const pce=at('pce_headline').samples.at(-1);
 assert.equal(pce.monthly.label,'전월 대비 -0.1%p');
 assert.notEqual(pce.value,3.8);
 assert.equal(at('cnn_fear_greed').labels.at(-1),'2026-12-24');
 const bitcoin=at('btc');
 assert.equal(bitcoin.labels.at(-1),'2026-12-29');
 assert.match(bitcoin.notice,/Coin Metrics/);
 const last=bitcoin.samples.at(-1);
 assert.equal(last.value,48051.7421656809);
 assert.equal(last.crossCheck.value,48033.08);
 assert.match(last.crossCheck.detail,/사후 참고/);
 assert.doesNotMatch(bitcoin.samples.at(-2).crossCheck.detail,/사후 참고/);
 assert.equal(bitcoin.lines['USD/BTC'].at(-1),last.value);
 assert.deepEqual(Object.values(at('fed_target_range').lines).map(v=>v.at(-1)),[4,4.25]);
 const sofr=at('sofr');
 assert.equal(sofr.breaks[sofr.labels.indexOf('2026-11-12')],true);
 assert.equal(at('vix'),null);
});

test('direct chart pins both H.10 endpoints, ignores fallback and rejects estimates',async()=>{
 const {directPlot}=await import('../src/phase25/reference-history.mjs');
 const input={id:'usdkrw',date:'2026-12-24',previousDate:'2026-12-23',previousValue:1339.2,
  fields:[1333.06],unit:'KRW/USD',estimated:false,publicSourceUrl:'https://www.federalreserve.gov/releases/h10/'};
 const source='Federal Reserve H.10 DEXKOUS';
 const rows=[{date:input.previousDate,value:input.previousValue,source},{date:input.date,value:1333.06,source},
  {date:'2026-12-29',value:1337,source:'Yahoo Finance KRW=X'}];
 const plot=fx=>directPlot(input,{id:input.id,unit:input.unit,rows},'2026-12-29',fx);
 const quote={source:'Yahoo Finance KRW=X',date:input.date,value:1334};
 const paired=plot({yahooEvidence:[quote,rows[2]]});
 assert.equal(paired.samples[1].crossCheck.value,1334);
 assert.deepEqual(paired.lines,plot().lines);
 for(const fx of [{yahooEvidence:[quote,quote]},{yahooEvidence:[{...quote,private:true}]},
  {yahooEvidence:[{...quote,estimated:true}]},{fallbackFailed:true,yahooEvidence:[quote]}])
  assert.deepEqual(plot(fx),plot());
 assert.deepEqual(plot().labels,['2026-12-23','2026-12-24']);
 rows[0].value++;
 assert.equal(plot(),null);
 rows[0].value--;
 rows[1].estimated=true;
 assert.equal(plot(),null);
});

test('sparse reports stay within their respective windows and never bridge long gaps',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 for(const id of ['dow','nasdaq','sox','nasdaq100_futures']){
  const plot=referencePlot(id,'2026-12-29');
  assert.equal(plot.labels.at(-1),'2026-12-29');
  assert.ok(plot.labels[0]>=(id==='nasdaq100_futures'?'2026-09-30':'2026-11-29'));
  assert.ok(plot.breaks.some(Boolean));
 }
});

test('1.5 report samples retain units, dates and separate estimates from reported prices',async()=>{
 const {reportSamples}=await import('../src/phase25/report-samples.mjs');
 const at=id=>reportSamples(id,'2026-12-29');
 assert.equal(at('margin_debt').labels.at(-1),'2026-11');
 const {hostedPlot,chartTiming}=await import('../src/phase25/reference-history.mjs');
 for(const id of ['vix','hy_spread']){
  assert.equal(at(id),null);
  assert.equal(hostedPlot(id,'2026-12-28'),null);
  assert.match(chartTiming(id,null,'2026-12-28',null,null),/FRED 그래프 종료일 2026-12-29 .*표시 보류/);
  assert.equal(chartTiming(id,null,'2026-12-29',null,hostedPlot(id,'2026-12-29')),'');
  assert.match(hostedPlot(id,'2026-12-29').image,/^https:\/\/fred\.stlouisfed\.org\/graph\/fredgraph\.png.*coed=2026-12-29/);
 }
 assert.equal(at('cdx_ig').lines.bp.at(-1),56.4);
 assert.equal(at('cdx_hy').lines['가격 포인트'].at(-1),105.94);
 assert.equal(at('algo_buying').samples.at(-1).value,2.75);
 assert.equal(at('institutional_buying').samples.at(-1).value,50.501);
 assert.equal(at('nasdaq100_forward_pe').samples.at(-1).value,16.86);
 const sox=at('sox_forward_pe').samples;
 assert.equal(sox.at(-1).value,21.89);
 assert.equal(sox.filter(p=>p.benchmark.repeated).length,4);
 assert.match(sox.at(-1).benchmark.detail,/5년 평균 22.12배 대비 -1.04%.*직전 표시판과 동일/);
 assert.match(at('nasdaq100_forward_pe').samples.at(-1).benchmark.detail,/10년 평균 23.12배 대비 -27.08%/);
 assert.equal(at('nand_price').samples.at(-1).value,9.236);
 assert.equal(at('gpu_price').kind,'추정');
 assert.equal(at('hbm_price').lines['USD/스택'].at(-1),432);
 assert.equal(at('dram_price').labels.at(-1),'2026-12-29');
 assert.equal(at('dram_price').samples.at(-1).value,49.141);
 assert.equal(reportSamples('dram_price','2026-12-31').samples.at(-1).session,'11:00 GMT+8');
 assert.equal(reportSamples('margin_debt','2026-11-15').labels.at(-1),'2026-10');
 assert.equal(at('retail_buying').samples.length,2);
 for(const id of ['institutional_buying','retail_buying','gpu_price'])
  assert.equal(reportSamples(id,'2026-12-28'),null);
 assert.equal(reportSamples('sp500_forward_pe','2026-11-12'),null);
 assert.equal(at('sp500_forward_pe').samples.at(-1).value,18.98);
 for(const id of ['btc_etf','vix','pension_buying','sp500_growth_margin','nasdaq100_growth_margin'])
  assert.equal(at(id),null);
});

test('non-series summaries separate provider estimates, missing margins and blank flow rows',async()=>{
 const {reportFacts}=await import('../src/phase25/report-samples.mjs');
 const at=id=>reportFacts(id,'2026-12-29');
 assert.deepEqual(at('btc_etf').facts.map(p=>p[1]),['690일','52일','16일']);
 assert.match(at('btc_etf').timing,/2026-12-28 공란은 공통 기간 밖 · CoinBoss 미수록 · 순유입 0이 아님/);
 assert.equal(at('nasdaq100_growth_margin').facts.at(-1)[1],'미확보');
 assert.equal(at('sp500_growth_margin').facts.length,3);
 assert.equal(at('pension_buying').links.length,2);
 for(const id of ['btc_etf','nasdaq100_growth_margin','pension_buying','sp500_growth_margin'])
  assert.equal(reportFacts(id,'2026-12-01'),null);
});

test('point sources follow the selected date and revised estimates wait for publication',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const {reportFacts}=await import('../src/phase25/report-samples.mjs');
 const day='2026-12-29';
 const cnn=referencePlot('cnn_fear_greed',day);
 assert.ok(cnn.samples.every((p,i)=>p.date===cnn.labels[i]&&p.published<day&&p.url.startsWith('https://')));
 assert.notEqual(cnn.samples[0].url,cnn.samples.at(-1).url);
 const range=referencePlot('fed_target_range',day).samples.at(-1);
 assert.match(range.url,/DFEDTARL/);
 assert.match(range.upperUrl,/DFEDTARU/);
 const early=reportFacts('pension_buying',day),later=reportFacts('pension_buying','2026-12-30');
 assert.match(early.facts[0][1],/^32 /);
 assert.match(later.facts[0][1],/^12 /);
 assert.ok(!early.citations.some(c=>c.url===later.citations[0].url));
 assert.match(later.citations[0].label,/2026-12-30/);
});

test('release evidence belongs to its exact period and cannot precede publication',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const sample=day=>referencePlot('cpi_core',day).samples;
 assert.ok(sample('2026-12-09').every(p=>p.date<'2026-11-01'));
 assert.equal(sample('2026-12-10').at(-1).date,'2026-11-01');
 assert.equal(sample('2026-12-29').at(-1).release.day,'2026-12-10');
 assert.equal(sample('2026-12-29').at(-2).release,null);
});

test('direct history matches every raw close and separates the active pair',async()=>{
 const {directPlot}=await import('../src/phase25/reference-history.mjs');
 const {verifyChartRows}=await import('../scripts/phase25-tracker-audit.mjs');
 const input={id:'us10y',fields:[4.3],date:'2026-12-24',previousDate:'2026-12-23',previousValue:4.2,
  estimated:false,unit:'%',publicSourceUrl:'https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json'};
 const rows=[4.1,4.2,4.3].map((value,i)=>({date:'2026-12-'+(22+i),value}));
 const raw=rows.map(r=>({ticker:'^TNX',trading_date:r.date,close_price:r.value}));
 const files=new Map([['market-trends-public-review',{observations:raw}]]);
 const plot=directPlot(input,{id:input.id,unit:input.unit,rows},input.date);
 assert.deepEqual(plot.samples.map(p=>p.role.startsWith('직접 입력')),[false,true,true]);
 const check=()=>verifyChartRows(input.id,plot,files,input.date);
 check();
 for(const patch of [{currency:'KRW'},{unit:'bp'},{source:'unverified'},{close:99},
  {close_price:99},{price_basis:'adjusted_close'},{source_symbol:'CL=F'}]){
  const altered=[{...rows[0],...patch},...rows.slice(1)];
  assert.equal(directPlot(input,{id:input.id,unit:input.unit,rows:altered},input.date),null);
 }
 for(const patch of [{url:'https://example.org/'},{source:'other'},{endpoint:'기준값'}]){
  const samples=[{...plot.samples[0],...patch},...plot.samples.slice(1)];
  assert.throws(()=>verifyChartRows(input.id,{...plot,samples},files,input.date),/원행 불일치/);
 }
 for(const lines of [{bp:plot.lines['%']},{'%':[4.1,4.1,4.3]},{'%':[4.1,4.2]}])
  assert.throws(()=>verifyChartRows(input.id,{...plot,lines},files,input.date),/그래프/);
 raw[0].close_price=4.0;
 assert.throws(check,/원행 불일치/);
 raw[0].close_price=4.1;
 raw[0].estimated=true;
 assert.throws(check,/원행 불일치/);
});

test('reference timing separates measurement periods without implying a change',async()=>{
 const {chartTiming}=await import('../src/phase25/reference-history.mjs');
 const day='2026-12-29';
 assert.match(chartTiming('btc',{date:day},day,{labels:[day]}),/장중 보도와 UTC 일말/);
 assert.equal(chartTiming('m2',{date:'2026-11-01'},day,{labels:['2026-11']}),'');
 assert.match(chartTiming('vix',{date:'2026-12-30'},day,null,{date:day}),/전망일 이후 참고/);
 assert.match(chartTiming('hbm_price',{date:'2026-10-26'},day,{labels:['2026-10-02']}),/스택당/);
});

test('secondary closes match the selected date only and stay outside plot values',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const cnn=referencePlot('cnn_fear_greed','2026-12-29');
 const p=cnn.samples.at(-1);
 assert.equal(p.date,'2026-12-24');
 assert.equal(p.crossCheck.difference,2);
 assert.match(p.crossCheck.detail,/전망일 이후 대조 2026-12-31/);
 assert.equal(cnn.samples.filter(x=>x.crossCheck).length,7);
 assert.deepEqual(Object.values(cnn.lines).map(values=>values.at(-1)),[54]);
 const nq=referencePlot('nasdaq100_futures','2026-12-29');
 const q=nq.samples.at(-1);
 assert.equal(q.value,28021.25);
 assert.equal(q.crossCheck.value,28201.5);
 assert.equal(q.crossCheck.difference,180.25);
 assert.match(q.crossCheck.detail,/정산가 미확인/);
 assert.ok(nq.samples.some(x=>!x.crossCheck));
});

test('display cutoff respects later releases and keeps separate collection evidence',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const {scalarReferences}=await import('../src/phase25/scalar-reference.mjs');
 for(const id of ['fed_assets','fed_treasuries','bank_reserves','tga']){
  assert.equal(referencePlot(id,'2026-12-28').labels.at(-1),'2026-12-16');
  assert.equal(referencePlot(id,'2026-12-29').labels.at(-1),'2026-12-23');
 }
 for(const [id,day] of [['ppi_core','14'],['pce_headline','22'],['m2','21']])
  assert.equal(referencePlot(id,'2026-12-'+day).labels.at(-1),'2026-10');
 assert.equal(referencePlot('pce_core','2026-09-15').labels.at(-1),'2026-08');
 assert.match(referenceHistory('sofr','2026-12-29').label,/그래프 제외 · 2026-12-29 다음 영업일 공표/);
 const at=id=>referencePlot(id,'2026-12-29').samples.at(-1);
 assert.equal(at('sofr').date,'2026-12-28');
 assert.equal(at('sofr').receipt.late,true);
 assert.equal(at('sofr').published,undefined);
 assert.match(scalarReferences('sofr','2026-12-29')[0].detail,/다음 영업일 공표/);
 for(const id of ['on_rrp','srf']){
  assert.equal(at(id).date,'2026-12-29');
  assert.equal(at(id).receipt.late,true);
  assert.equal(at(id).release,null);
 }
});

test('연준 수요일 잔액과 주간 평균 증감은 별도 근거로만 표시한다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 for(const [id,delta,average,change] of [
  ['bank_reserves',86680,2950373,-45340],['tga',-51874,900374,50698]
 ]){
  const plot=referencePlot(id,'2026-12-29'),last=plot.samples.at(-1);
  assert.equal(last.balance.prior,'2026-12-16');
  assert.equal(last.balance.delta,delta);
  assert.equal(last.balance.week.average,average);
  assert.equal(last.balance.week.change,change);
  assert.equal(last.balance.week.opposite,true);
  assert.equal(last.balance.week.url,last.release.link);
  assert.equal(last.value,plot.lines['USD 백만'].at(-1));
  assert.equal(plot.samples.filter(p=>p.balance?.week).length,1);
  assert.ok(referencePlot(id,'2026-12-28').samples.every(p=>!p.balance?.week));
 }
});

test('월간 잔액은 인접한 기간에만 같은 단위로 비교한다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const {balanceComparisons}=await import('../src/phase25/balance-comparison.mjs');
 for(const [id,delta] of [['m2',91.3],['margin_debt',-87646]]){
  const plot=referencePlot(id,'2026-12-29');
  assert.equal(plot.samples.at(-1).balance.delta,delta);
  assert.equal(plot.samples[0].balance,undefined);
  const samples=[plot.samples[0],{...plot.samples[2],balance:undefined}];
  balanceComparisons(id,{...plot,samples},'2026-12-29');
  assert.equal(samples[1].balance,undefined);
 }
});

test('일별 금리와 CDX 보고가격은 증감 단위와 사후 확인일을 구분한다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const at=id=>referencePlot(id,'2026-12-29').samples;
 const sofr=at('sofr');
 assert.equal(sofr.at(-2).daily.delta,3);
 assert.equal(sofr.at(-1).crossCheck.difference,0);
 assert.equal(at('us2y').filter(p=>p.crossCheck).length,5);
 for(const id of ['srf','on_rrp']){
  const check=at(id).at(-1).crossCheck;
  assert.equal(check.difference,undefined);
  assert.match(check.detail,/동일 기준 비교 제외/);
 }
 assert.equal(sofr.at(-2).daily.unit,'bp');
 assert.equal(sofr.at(-1).daily.prior,'2026-12-24');
 assert.match(sofr.at(-1).daily.detail,/전일 대비 아님/);
 assert.equal(at('on_rrp').at(-1).daily.delta,-125);
 assert.equal(at('srf').at(-1).daily.delta,0);
 const ig=at('cdx_ig').at(-1),hy=at('cdx_hy');
 assert.equal(ig.daily.delta,0.3);
 assert.equal(ig.daily.unit,'bp');
 assert.equal(ig.credit.spread,undefined);
 assert.equal(hy.at(-1).daily.delta,-0.02);
 assert.equal(hy.at(-1).daily.unit,'가격 포인트');
 assert.equal(hy.at(-1).credit.spread,347);
 assert.match(hy.at(-1).credit.detail,/전망 기준일 이후 확인.*환산 추정/);
 assert.equal(hy.at(-2).credit.spread,346.7);
 assert.ok(!hy[0].credit&&!hy[0].daily);
});

test('금리 관측 중복과 직접 입력 산정 기준 변경은 비교에서 제외한다',async()=>{
 const {dailyComparisons}=await import('../src/phase25/daily-comparison.mjs');
 const {directPlot}=await import('../src/phase25/reference-history.mjs');
 const rows=[4.1,4.2,4.3].map((value,i)=>({date:'2026-12-'+(22+i),value}));
 const samples=[rows[0],rows[1],{...rows[1]},rows[2]];
 dailyComparisons('us2y',{samples,lines:{'%':[]},breaks:[]},rows[2].date);
 assert.ok(samples.every(p=>!p.daily));
 const input={id:'us10y',fields:[4.3],date:rows[2].date,previousDate:rows[1].date,previousValue:4.2,
  estimated:false,unit:'%',publicSourceUrl:'https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json'};
 rows[1].breakBefore=true;
 const plot=directPlot(input,{id:input.id,unit:input.unit,rows},input.date);
 assert.equal(plot.samples[1].daily,undefined);
 assert.match(plot.samples[1].comparisonHold,/비교 제외/);
 assert.equal(plot.samples[2].daily.delta,10);
});

test('보류 근거는 비교 가능한 별도 자료만 계산하고 사후 보도는 분리한다',async()=>{
 const {comparisonEvidence,separateReference}=await import('../src/phase25/comparison-evidence.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const day='2026-12-29';
 const at=id=>comparisonEvidence(id,trackerReference(id,null,{},day),day,referencePlot(id,day));
 for(const [id,change] of Object.entries({btc:'-1.90%',retail_buying:'약 -69%',hbm_price:'+62 USD/스택',
  cpi_headline:'+1.0%p',cpi_core:'+0.3%p'})){
  const evidence=at(id);
  assert.equal(evidence.change,change);
  assert.ok(evidence.points.every(p=>p.date<=day&&p.url.startsWith('https://')));
 }
 for(const id of ['btc_etf','nasdaq100_futures','cnn_fear_greed','sp500_growth_margin',
  'nasdaq100_growth_margin','pension_buying','sox_forward_pe']){
  const evidence=at(id);
  assert.equal(evidence.points.length,2);
  assert.equal(evidence.change,undefined);
 }
 assert.match(at('btc').timing,/당일 일말.*종가 전 공개 미확인/);
 assert.match(at('nasdaq100_futures').basis,/보도값 차이 180.25 pt · 등락폭 아님/);
 assert.match(at('cnn_fear_greed').basis,/보도값 차이 1 점 · 등락폭 아님/);
 assert.match(at('btc_etf').basis,/공란 16일 제외 · 표시값 일치 690일 · 반올림 후 추가 일치 27일 · 반올림 후 불일치 25일/);
 assert.match(at('btc_etf').timing,/대조일 2026-12-29/);
 assert.match(at('nasdaq100_growth_margin').points[0].text,/자체 추정/);
 assert.match(at('btc').timing,/미확인/);
 assert.match(at('btc_etf').basis,/백만 USD.*-16.026/);
 assert.match(at('cnn_fear_greed').timing,/사후 참고/);
 assert.match(at('retail_buying').timing,/종가 전 공개 미확인/);
 assert.equal(at('pension_buying').points[0].value,32);
 assert.match(at('sox_forward_pe').basis,/2026-09-28 기준부터 확인된 5개 발표판/);
 for(const [id,marker] of [['sox_forward_pe','2026-10-28 기준'],['pension_buying','83 십억 USD']]){
  const ref=structuredClone(trackerReference(id,null,{},day));
  const row=ref.comparisons.find(c=>c.detail.includes(marker));
  assert.ok(row);
  ref.comparisons.push({...row});
  assert.equal(comparisonEvidence(id,ref,day),undefined);
  ref.comparisons.pop();
  row.detail=row.detail.replace(marker,'다른 판본');
  assert.equal(comparisonEvidence(id,ref,day),undefined);
 }
 const note=id=>separateReference(id,at(id),day);
 assert.match(note('pension_buying'),/Goldman 2026-12-18 32 십억 USD .*BofA 2026-12-17 83 십억 USD · 합산 제외/);
 const fund=trackerReference('btc_etf',null,{},day);
 for(const patch of [{date:'2026-12-28'},{conflict:false},{url:'https://example.org'}])
  assert.equal(comparisonEvidence('btc_etf',{...fund,...patch},day),undefined);
 assert.match(note('btc_etf'),/2026-12-28 공란 별도/);
 assert.match(note('btc_etf'),/742일 중 반올림 후 717일 일치 · 순유입 미확정/);
 assert.match(note('nasdaq100_futures'),/28,021.25 \/ 28,201.5 pt · 정산가 미확인/);
 assert.match(note('hbm_price'),/보도 추정 \+62 USD\/스택/);
 assert.equal(separateReference('retail_buying',at('retail_buying'),'2026-12-28'),undefined);
 assert.equal(note('cnn_fear_greed'),undefined);
 assert.match(note('cpi_headline'),/BLS 전년 동월비 보고 · 2025-11 2\.7% → 2026-11 3\.7% \(\+1\.0%p\)/);
 assert.match(note('cpi_core'),/2025-11 2\.6% → 2026-11 2\.9% \(\+0\.3%p\)/);
 const core=trackerReference('cpi_core',null,{},day);
 const compare=chart=>comparisonEvidence('cpi_core',core,day,chart);
 assert.equal(compare(referencePlot('cpi_headline',day)),undefined);
 for(const patch of [{estimated:true},{editionDate:'2026-12-30'},{value:3.2},{date:'2025-10-01'}]){
  const chart=structuredClone(referencePlot('cpi_core',day));
  Object.assign(chart.samples.find(p=>p.date==='2025-11-01'),patch);
  assert.equal(compare(chart),undefined);
 }
 const saved=referencePlot('cpi_core',day);
 assert.match(compare(saved).timing,/2025-11 최초 발표일 미확인/);
 const i=saved.samples.findIndex(p=>p.date==='2025-11-01');
 for(const change of [
  c=>{c.lines['%'][i]=c.samples[i].value=3.2},
  c=>c.samples.splice(i,0,c.samples[i]),
  c=>c.samples.push(c.samples.at(-1)),
  c=>{c.samples[i].release=c.samples.at(-1).release},
  c=>{c.samples.at(-1).release=null},
  c=>{c.samples[i].editionDate='2026-12-09'}
 ]){
  const chart=structuredClone(saved);
  change(chart);
  assert.equal(compare(chart),undefined);
 }
 assert.equal(at('sofr'),undefined);
 const btc=trackerReference('btc',null,{},day);
 assert.equal(comparisonEvidence('btc',{...btc,comparisons:[]},day),undefined);
});

test('Vanda 공통 인용판과 HBM 스택당 추정치는 보관본과 일치하는 쌍만 비교한다',async()=>{
 const {comparisonEvidence,separateReference}=await import('../src/phase25/comparison-evidence.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const day='2026-12-29';
 for(const id of ['retail_buying','hbm_price']){
  const read=chart=>comparisonEvidence(id,trackerReference(id,null,{},day),day,chart);
  const chart=referencePlot(id,day);
  const evidence=read(chart);
  const note=separateReference(id,evidence,day);
  assert.equal(read({...chart,basis:'다른 계약 또는 누적 기간'}),undefined);
  assert.equal(read({...chart,samples:chart.samples.map(p=>({...p,source:'다른 출처'}))}),undefined);
  assert.equal(read({...chart,samples:[chart.samples[0],...chart.samples]}),undefined);
  assert.ok(evidence.points.every(p=>p.text.includes(chart.samples.at(-1).source)));
  if(id==='retail_buying'){
   assert.match(note,/2025년 약 175 → 2026년 약 55 십억 USD/);
   assert.ok(evidence.points.every(p=>p.text.includes('2026-12-29 공통 인용판 · 최초 공개일 미확인')));
  }else assert.match(note,/370 → 432 USD\/스택/);
  for(const mutate of [
   p=>p.estimateChange.unit='USD/Gb',p=>p.estimateChange.delta++,
   p=>p.comparisonHold='보류',p=>p.published='2026-12-27'
  ]){
   const copy=structuredClone(chart);
   mutate(copy.samples.at(-1));
   assert.equal(read(copy),undefined);
  }
  const copy=structuredClone(chart);
  copy.samples.at(-1).value++;
  copy.samples.at(-1).estimateChange.delta++;
  copy.lines[evidence.unit][copy.samples.length-1]++;
  assert.equal(read(copy),undefined);
 }
});

test('물가 인용판과 최초 발표일을 구분하고 공백 월은 판본 범위에서 제외한다',async()=>{
 const {referencePlot,priceIds}=await import('../src/phase25/reference-history.mjs');
 const {priceCitations}=await import('../src/phase25/inflation-editions.mjs');
 const points=(id,asOf='2026-12-29')=>referencePlot(id,asOf).samples;
 for(const id of priceIds){
  const rows=points(id);
  assert.ok(rows.every(p=>p.edition&&!p.edition.includes('사후 참고')));
  assert.ok(priceCitations(rows).every(c=>rows.some(p=>p.url===c.url)));
 }
 const cpi=points('cpi_core').find(p=>p.date==='2025-11-01');
 assert.equal(cpi.release,null);
 assert.equal(cpi.edition,'BLS 2026-12-10 발표판');
 assert.equal(priceCitations(points('cpi_headline')).length,3);
 assert.match(points('cpi_core','2026-12-09').at(-1).edition,/사후 참고/);
 assert.deepEqual(points('ppi_core').flatMap(p=>p.firstRelease?[p.firstRelease]:[]),
  ['2026-05-13','2026-06-11','2026-07-15']);
 assert.ok(points('cpi_core').every(p=>!p.firstRelease));
 assert.match(points('pce_core')[0].edition,/BEA 2026-12-23/);
});

test('근원 PPI는 최초 발표 전 그래프에서 제외하고 판본이 바뀌는 전월 비교를 구분한다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const {priceCitations}=await import('../src/phase25/inflation-editions.mjs');
 for(const [month,before,release] of [
  ['2026-04','2026-05-12','2026-05-13'],
  ['2026-05','2026-06-10','2026-06-11'],
  ['2026-06','2026-07-14','2026-07-15']
 ]){
  const prior=referencePlot('ppi_core',before);
  assert.ok(!prior.labels.includes(month));
  assert.ok(!priceCitations(prior.samples).some(c=>c.detail.includes(release)));
  assert.ok(referenceHistory('ppi_core',before).excluded.get(month+'-01').includes(release));
  const current=referencePlot('ppi_core',release);
  assert.equal(current.labels.at(-1),month);
  assert.equal(current.samples.at(-1).monthly.previousEdition,current.samples.at(-2).edition);
 }
 const changes=id=>priceCitations(referencePlot(id,'2026-12-29').samples).filter(c=>c.detail.includes('판본 간 수정 가능'));
 assert.equal(changes('ppi_core').length,4);
 assert.equal(changes('ppi_headline').length,1);
 assert.equal(changes('cpi_core').length,0);
});

test('직접 입력 근거는 관측 쌍과 방향이 일치하는 공개 파일에만 연결한다',async()=>{
 const {inputPairSource}=await import('../src/phase25/public-inputs.mjs');
 const {directPlot}=await import('../src/phase25/reference-history.mjs');
 const day='2026-12-29';
 const input={id:'usdkrw',date:'2026-12-24',previousDate:'2026-12-23',previousValue:1339.2,
  fields:[1333.06],signs:[-1],unit:'KRW/USD',estimated:false,source:'Federal Reserve H.10 DEXKOUS',
  publicSourceUrl:'https://www.federalreserve.gov/releases/h10/'};
 const pair=inputPairSource(input,day);
 assert.equal(pair.ticker,'USDKRW');
 assert.equal(pair.file,'portfolio-public-history.json');
 assert.ok(pair.detail.includes("1339.2 → 1333.06 KRW/USD"));
 assert.match(pair.detail,/1,339.20 KRW\/USD → 2026-12-24 1,333.06 KRW\/USD/);
 for(const patch of [{private:true},{estimated:true},{currentOnly:true},{source:'Yahoo Finance KRW=X'},
  {signs:[1]},{unit:'USD/KRW'},{previousDate:input.date},{previousValue:undefined},{date:'2026-12-30'}])
  assert.equal(inputPairSource({...input,...patch},day),undefined);
 const rows=[{date:input.previousDate,value:input.previousValue},{date:input.date,value:input.fields[0]}]
  .map(p=>({...p,ticker:'USDKRW',source:input.source}));
 const item={id:input.id,unit:input.unit,rows};
 assert.deepEqual(directPlot(input,item,day).pair,pair);
 assert.equal(directPlot({...input,signs:[1]},item,day),null);
 assert.equal(directPlot(input,{...item,rows:[rows[0],{...rows[1],breakBefore:true}]},day),null);
 rows[0].ticker='SPX';
 assert.equal(directPlot(input,item,day),null);
});

test('참고 그래프의 발표일 집계에서 수집일과 기준일 이후 자료를 제외한다',async()=>{
 const {referenceUseNote}=await import('../src/phase25/input-routes.mjs');
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const day='2026-12-29';
 const note=samples=>referenceUseNote({samples},null,null,day);
 assert.match(note([{date:day,receipt:{checked:day}},{published:'2026-12-30'},
  {release:{day,afterClose:true}},{published:day}]),/연결 1건 · 그중 당일 종가 전 공개 미확인 1건 · 기준 종가 이후 발표·보도 2건 · 발표·보도일 미확인 1건/);
 assert.match(note(referencePlot('ppi_core',day).samples),/24건 · 발표·보도일 연결 4건/);
 assert.match(note(referencePlot('cnn_fear_greed',day).samples),/60건 · 발표·보도일 연결 60건/);
});

test('AP 마감 보도와 동일 규격 DDR5 관측은 원문 날짜와 세션을 보존한다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const {releaseBoundary}=await import('../src/phase25/receipt-calendar.mjs');
 for(const id of ['dow','nasdaq']){
  const plot=referencePlot(id,'2026-12-29');
  const ap=plot.samples.find(p=>p.date==='2026-12-28');
  assert.equal(ap.published,'2026-12-28');
  assert.match(ap.session,/21:42:51Z/);
  assert.match(releaseBoundary(ap,ap.date),/장 마감 후/);
  assert.equal(plot.samples.at(-1).published,undefined);
 }
 const samples=referencePlot('dram_price','2026-12-29').samples;
 assert.equal(new Set(samples.map(p=>p.date)).size,samples.length);
 const dec4=samples.find(p=>p.date==='2026-12-04');
 assert.equal(dec4.value,57.833);
 assert.equal(dec4.published,undefined);
 const dec14=samples.find(p=>p.date==='2026-12-14');
 assert.equal(dec14.value,54.167);
 assert.equal(dec14.session,'11:00 GMT+8');
 assert.equal(dec14.published,dec14.date);
 assert.equal(samples.at(-1).value,49.141);
});

test('같은 계열 종가 보도만 비교하고 선물 표본은 월물 미확인 상태로 보존한다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const plot=id=>referencePlot(id,'2026-12-29');
 for(const [id,delta] of [['dow',-25.98],['nasdaq',-154.3]]){
  const {samples}=plot(id);
  assert.equal(samples.at(-1).daily.delta,delta);
  assert.match(samples.at(-2).daily.detail,/전일 대비 아님/);
 }
 const sox=plot('sox').samples;
 assert.deepEqual(sox.filter(p=>p.daily).map(p=>p.daily.delta),[168.63]);
 assert.match(sox.at(-1).comparisonHold,/비교 보류/);
 const nq=plot('nasdaq100_futures');
 assert.equal(nq.labels[0],'2026-10-05');
 assert.ok(nq.breaks[1]&&nq.samples.every(p=>!p.daily));
});

test('참고 증감은 동일 판본끼리 비교하고 마감 보도가 충돌하면 보류한다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const rows=id=>referencePlot(id,'2026-12-29').samples;
 const btc=rows('btc').at(-1);
 assert.equal(btc.daily.delta,-886.856);
 assert.match(btc.role,/사후 참고/);
 assert.match(btc.crossCheck.detail,/등락률 아님/);
 assert.equal(rows('fear_greed').at(-1).daily.delta,-1);
 const cnn=rows('cnn_fear_greed');
 assert.equal(cnn[1].daily.url,cnn[0].url);
 assert.ok(cnn.at(-1).crossCheck.difference);
 assert.equal(cnn.at(-1).daily,undefined);
 assert.match(cnn.at(-1).comparisonHold,/불일치/);
 const nand=rows('nand_price');
 assert.equal(nand.at(-1).daily.delta,-0.139);
 assert.match(nand.find(p=>p.daily?.gap).daily.detail,/전주 대비 아님/);
 assert.match(rows('institutional_buying').at(-1).daily.detail,/추정값 .*\+22.309/);
 assert.deepEqual(rows('hbm_price').map(p=>p.value),[300,370,432]);
});

test('판본별 추정값 비교는 재수록·근삿값·날짜 충돌을 건너뛰어 연결하지 않는다',async()=>{
 const {reportSamples}=await import('../src/phase25/report-samples.mjs');
 const at=id=>reportSamples(id,'2026-12-29');
 const cta=at('algo_buying');
 assert.match(cta.sources[1],/근삿값/);
 assert.match(cta.sources[2],/날짜 불일치/);
 assert.ok(cta.samples.slice(1,4).every(p=>p.comparisonHold&&!p.estimateChange));
 assert.equal(cta.samples.at(-1).estimateChange.delta,6.29);
 assert.match(cta.samples.at(-1).estimateChange.detail,/실제 매매 제외/);
 const sox=at('sox_forward_pe');
 assert.ok(sox.samples.slice(-4).every(p=>p.comparisonHold&&!p.estimateChange));
 const ndx=at('nasdaq100_forward_pe').samples;
 assert.equal(ndx.at(-1).estimateChange.url,ndx.at(-2).url);
 assert.equal(ndx.at(-1).estimateChange.delta,-1.26);
 assert.equal(at('nand_price').samples.at(-1).session,'14:40 GMT+8');
 for(const [id,delta] of Object.entries({sp500_forward_pe:-0.33,hbm_price:62,gpu_price:8564,retail_buying:-120}))
  assert.equal(at(id).samples.at(-1).estimateChange.delta,delta);
});

test('목표 범위 결정은 효력일에만 증감을 표시하고 적용 기간에는 원문만 연결한다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const rows=referencePlot('fed_target_range','2026-12-29').samples;
 const start=rows.find(p=>p.date==='2026-12-10');
 assert.equal(start.release.day,'2026-12-09');
 assert.deepEqual(start.bounds.map(c=>[c.value,c.delta,c.url]),[[3.75,25,start.url],[4,25,start.upperUrl]]);
 assert.equal(rows.filter(p=>p.bounds).length,1);
 assert.equal(rows.at(-1).release,null);
 assert.equal(rows.at(-1).decision.url,start.decision.url);
 assert.ok(!rows.find(p=>p.date==='2026-12-09').decision);
 assert.ok(referencePlot('fed_target_range','2026-12-09').samples.every(p=>!p.decision));
});

test('DDR5 호가 출처가 달라지거나 선물 월물이 불명확하면 연속선과 증감을 보류한다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const dram=referencePlot('dram_price','2026-12-29');
 assert.deepEqual(dram.samples.filter(p=>p.daily).map(p=>p.daily.delta),[-2.067,-0.667,0]);
 assert.ok(dram.samples.every((p,i)=>!i||p.daily||p.comparisonHold&&dram.breaks[i]));
 assert.match(dram.samples.at(-2).daily.detail,/세션 미확인/);
 const nq=referencePlot('nasdaq100_futures','2026-12-29');
 assert.ok(nq.samples.every((p,i)=>p.comparisonHold&&!p.daily&&(!i||nq.breaks[i])));
 assert.equal(nq.samples.at(-1).crossCheck.difference,180.25);
});

test('마감 후 AP 보도는 당일 연결 수에서 제외하고 다음 기준일부터 집계한다',async()=>{
 const {referenceUseNote}=await import('../src/phase25/input-routes.mjs');
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 for(const id of ['dow','nasdaq']){
  const note=day=>referenceUseNote(referencePlot(id,day),null,null,day);
  assert.match(note('2026-12-28'),/발표·보도일 연결 0건 · 기준 종가 이후 발표·보도 1건/);
  assert.match(note('2026-12-29'),/발표·보도일 연결 1건/);
 }
});

test('47개 내역은 카드와 별도로 그래프 마지막 값과 날짜별 수집·결정 원문을 보존한다',async()=>{
 const {inputRoutes,routeCsv}=await import('../src/phase25/input-routes.mjs');
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const day='2026-12-29';
 const rows=inputRoutes({used:[],excluded:[]},true,{},day);
 const lines=routeCsv(rows,'NDX',day,'v3').trimEnd().split('\r\n').slice(1);
 for(const line of lines){
  const cells=line.slice(1,-1).split('","'),id=cells[3];
  const chart=referencePlot(id,day);
  if(!chart)continue;
  const p=chart.samples.at(-1),links=cells[14].split(' ');
  assert.ok(cells[25].includes('참고 그래프 마지막 관측'),id);
  assert.ok(cells[25].includes(chart.labels.at(-1)+' 기준'),id);
  for(const sample of chart.samples.filter(q=>q.sameSource)){
   assert.ok(links.includes(sample.sameSource.url));
   assert.ok(cells[25].includes(sample.date+' 기준'));
   assert.equal(cells[25].split(sample.sameSource.detail).length,2,id+' 동일 출처 비교 누락 또는 중복');
  }
  for(const url of [p.url,p.upperUrl,p.receipt?.url,p.decision?.url,p.release?.link,
   p.estimateChange?.url,p.daily?.url,p.monthly?.url].filter(Boolean))
   assert.ok(links.includes(url),id+' '+url);
  if(id==='hbm_price'){
   assert.equal(cells[21],'2026-10-26');
   assert.match(cells[25],/432 USD\/스택.*2026-10-02 기준/);
  }
 }
});

test('FRED 외부 차트와 연기금 기관별 전망은 각각의 근거를 CSV에 연결한다',async()=>{
 const {inputRoutes,routeCsv}=await import('../src/phase25/input-routes.mjs');
 const {hostedPlot}=await import('../src/phase25/reference-history.mjs');
 const {reportFacts}=await import('../src/phase25/report-samples.mjs');
 for(const day of ['2026-12-29','2026-12-30']){
  const rows=inputRoutes({used:[],excluded:[]},true,{},day);
  const csv=routeCsv(rows,'SPX',day,'v3').split('\r\n');
  const cells=id=>csv.find(line=>line.includes('"'+id+'"')).split('","');
  for(const id of ['hy_spread','vix']){
   const chart=hostedPlot(id,day),row=cells(id);
   assert.ok(row[25].includes(chart.detail));
   assert.ok([chart.image,chart.url].every(url=>row[14].split(' ').includes(url)));
   assert.equal(row[18],'');
  }
  const {facts,citations}=reportFacts('pension_buying',day);
  const text=cells('pension_buying')[25];
  for(const [i,fact] of facts.entries()){
   assert.ok(citations[i].label.startsWith(fact.join(' ')));
   assert.ok(text.includes(citations[i].label+' · '+citations[i].url));
  }
 }
});

test('한 발표판의 여러 관측일과 재확인 보도를 최초 공개일로 간주하지 않는다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const {referenceUseNote}=await import('../src/phase25/input-routes.mjs');
 const day='2026-12-29';
 for(const id of ['retail_buying','institutional_buying','gpu_price','sp500_forward_pe']){
  const chart=referencePlot(id,day);
  const note=referenceUseNote(chart,null,null,day);
  assert.match(note,/인용판 1개/);
  assert.equal(note.includes('종가 전 공개 미확인'),id!=='sp500_forward_pe');
  assert.equal(new Set(chart.samples.map(p=>p.date)).size,chart.samples.length);
 }
 assert.match(referencePlot('nand_price',day).samples.at(-1).publicationKind,/재확인 보도/);
});

test('selected chart readings follow the saved observation and its comparison boundary',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const {observationReading}=await import('../src/phase25/input-routes.mjs');
 const day='2026-12-29';
 const notes=id=>referencePlot(id,day).samples.map(p=>observationReading(p,day));
 assert.match(notes('nasdaq100_futures').at(-1),/출처 간 차이 180[.]25 pt · 마감값 불일치 · 증감 비교 보류/);
 assert.match(notes('dram_price').at(-1),/호가 출처 다름 · 증감 비교 보류/);
 assert.match(notes('cnn_fear_greed').at(-1),/출처 간 차이 2 점 · 마감값 불일치 · 증감 비교 보류 · 기준일 이후 대조/);
 assert.match(notes('sofr').at(-1),/기준 종가 후 수집/);
 assert.doesNotMatch(notes('sofr').at(-2),/기준 종가 후 수집/);
 const edition=' · 인용판 2026-12-29 · 종가 전 공개 미확인';
 assert.deepEqual(notes('institutional_buying').slice(-2),[
  '2026-12-09 대비 -12.763 십억 USD'+edition,'2026-12-16 대비 +22.309 십억 USD'+edition
 ]);
 assert.match(notes('tga').at(-1),/-51,874 USD 백만 · 주간 평균과 방향 반대/);
 assert.deepEqual(notes('fed_target_range').filter(Boolean),['2026-12-09 대비 상·하한 각각 +25 bp']);
 assert.equal(notes('btc').at(-1),'사후 참고 · 계산 제외');
 assert.equal(notes('cpi_core').at(-1),'전월 공표 공백 · 비교 제외');
 assert.equal(notes('sox_forward_pe').at(-1),'증감 비교 보류');
 assert.equal(observationReading({daily:{prior:'2026-12-28',delta:null,display:'하락 (반올림 전)'}}),'2026-12-28 대비 하락 (반올림 전)');
});

test('외부 그래프와 집계 자료의 날짜를 발표일로 대체하지 않는다',async()=>{
 const {referenceUseNote}=await import('../src/phase25/input-routes.mjs');
 const {referencePlot,hostedPlot}=await import('../src/phase25/reference-history.mjs');
 const {reportFacts}=await import('../src/phase25/report-samples.mjs');
 const note=(id,day='2026-12-29')=>referenceUseNote(referencePlot(id,day),hostedPlot(id,day),reportFacts(id,day),day);
 for(const id of ['vix','hy_spread']){
  assert.match(note(id),/12-29 종가 · 2026-12-31 KST 대조 · 전망 기준일 이후 확인/);
  assert.doesNotMatch(note(id,'2026-12-31'),/기준일 이후 확인/);
 }
 assert.match(note('btc_etf'),/12-24 · Farside 자료일 2026-12-28 · 2026-12-29 대조/);
 assert.match(note('pension_buying'),/12-18 기준 → 2026-12-23 보도/);
 assert.match(note('pension_buying','2026-12-30'),/12-28 기준 → 2026-12-30 보도/);
 assert.match(note('nasdaq100_growth_margin'),/산정일 미확인/);
 assert.match(note('sp500_growth_margin'),/12-18 발표 · CY2027/);
 assert.match(note('cnn_fear_greed'),/기준일 이후 출처 대조 7건/);
 assert.match(note('sofr'),/기준 종가 후 수집 1건/);
});

test('동일 출처 별도 비교는 직전 관측 보류와 그래프 단절을 유지한다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const {observationReading}=await import('../src/phase25/input-routes.mjs');
 const day='2026-12-29';
 for(const [id,expected] of [['sox',[-108.45]],['dram_price',[-8.6,-2.333,-1.666]]]){
  const {samples,breaks}=referencePlot(id,day);
  assert.deepEqual(samples.filter(p=>p.sameSource).map(p=>p.sameSource.delta),expected);
  samples.forEach((p,i)=>{
   if(!p.sameSource)return;
   assert.ok(breaks[i]&&p.comparisonHold&&!p.daily);
   assert.match(observationReading(p,day),/직전 비교 보류 · 동일 출처/);
  });
 }
 const hy=referencePlot('cdx_hy',day).samples;
 assert.match(observationReading(hy.at(-1),day),/-0.02 가격 포인트 · 등가 347 bp .*정수 반올림.*기준일 이후 확인/);
 assert.doesNotMatch(observationReading(hy.at(-2),day),/정수 반올림|기준일 이후 확인/);
});

test('BTC 사례 대조는 두 미국 거래일의 직전 UTC 일말값만 사용한다',async()=>{
 const {sessionEvidenceFor}=await import('../src/phase25/public-history-reference.mjs');
 const {PUBLIC_BTC_ROWS}=await import('../src/market/phase15-index-public-history.mjs');
 const start='2026-04-01',end='2026-04-13',prior='2026-04-10';
 const previous=new Map([[end,prior]]);
 const rows=PUBLIC_BTC_ROWS.filter(p=>p.date>=start&&p.date<=end);
 const check=points=>sessionEvidenceFor('btc',[{start,end}],previous,end,points).windows;
 assert.deepEqual(check(rows),[{prior,end,from:'2026-04-09',to:'2026-04-12',
  fromValue:rows.find(p=>p.date==='2026-04-09').value,toValue:rows.find(p=>p.date==='2026-04-12').value}]);
 const sunday=rows.find(p=>p.date==='2026-04-12');
 const other=rows.filter(p=>p!==sunday);
 for(const points of [other,[...rows,sunday],[...other,{...sunday,estimated:true}],
  [...other,{...sunday,source:'StatMuse'}],rows.filter(p=>p.date!=='2026-04-09')])
  assert.deepEqual(check(points),[]);
 assert.deepEqual(sessionEvidenceFor('btc',[{start,end}],previous,prior,rows).windows,[]);
});

test('연방기금금리 사례는 두 효력일의 상한·하한과 출처를 모두 요구한다',async()=>{
 const {sessionEvidenceFor,historySeries}=await import('../src/phase25/public-history-reference.mjs');
 const start='2026-04-01',end='2026-04-13',prior='2026-04-10';
 const previous=new Map([[end,prior]]);
 const [a,b]=historySeries.get('fed_target_range').filter(p=>[prior,end].includes(p.date));
 const check=(points,day=end)=>sessionEvidenceFor('fed_target_range',[{start,end}],previous,day,points).windows;
 assert.deepEqual(check([a,b]),[{prior,end,from:prior,to:end,fromValue:a.value,toValue:b.value}]);
 for(const patch of [{upperUrl:null},{value:{lower:3}},{value:{upper:4}},
  {value:{lower:5,upper:4}},{estimated:true}])
  assert.deepEqual(check([a,{...b,...patch}]),[]);
 assert.deepEqual(check([a,b],prior),[]);
 assert.deepEqual(check([a,a,b]),[]);
});

test('H.4.1 대조는 종료일 전 두 수요일 실측만 사용하고 결측 주를 건너뛰지 않는다',async()=>{
 const {sessionEvidenceFor,historySeries}=await import('../src/phase25/public-history-reference.mjs');
 const start='2026-04-01',end='2026-04-15',prior='2026-04-14';
 const previous=new Map([[end,prior]]);
 const check=(id,rows)=>sessionEvidenceFor(id,[{start,end}],previous,end,rows);
 for(const id of ['fed_assets','fed_treasuries','bank_reserves','tga']){
  const e=check(id);
  assert.equal(e.unit,'백만 USD');
  assert.deepEqual(e.windows.map(w=>[w.from,w.to]),[[start,'2026-04-08']]);
 }
 const rows=historySeries.get('tga').filter(p=>p.date>=start&&p.date<=end);
 const [a,b,c]=rows;
 for(const points of [[a,c],[a,b,b],[a,{...b,estimated:true}],[a,{...b,sourceUrl:'other'}]]){
  const e=check('tga',points);
  assert.equal(e.windows.length,0);
  assert.match(e.missing[0].reason,/누락/);
 }
 assert.equal(check('tga',[a,{...b,value:0}]).windows[0].toValue,0);
});

test('월간 사례는 종료월을 제외하고 연속 두 달의 자료와 인용판을 구분한다',async()=>{
 const {monthlyCaseEvidence,priceIds}=await import('../src/phase25/reference-history.mjs');
 const check=(id,end,asOf=end)=>monthlyCaseEvidence(id,[{start:'2025-01-02',end}],
  new Map([[end,'2025-01-03']]),asOf);
 for(const id of [...priceIds,'m2']){
  const e=check(id,'2026-01-30');
  assert.deepEqual(e.windows.map(w=>[w.from,w.to]),[['2025-11','2025-12']]);
  assert.equal(e.unit,id==='m2'?'십억 USD':'%');
  for(const key of ['fromUrl','toUrl'])assert.match(e.windows[0][key],/^https:\/\//);
  assert.equal(check(id,'2026-01-30','2026-01-29').windows.length,0);
 }
 for(const id of ['cpi_headline','cpi_core']){
  const right=check(id,'2025-12-08').missing[0];
  assert.match(right.reason,/2025-10/);
  assert.deepEqual([right.partial,right.to,right.fromValue,right.fromUrl],['to','2025-11',undefined,undefined]);
  assert.ok(Number.isFinite(right.toValue)&&right.toUrl.startsWith('https://'));
  const left=check(id,'2026-11-12').missing[0];
  assert.deepEqual([left.partial,left.from,left.toValue,left.toUrl],['from','2026-09',undefined,undefined]);
  assert.match(check(id,'2026-11-12').missing[0].reason,/2026-10/);
 }
 assert.match(check('ppi_core','2026-05-08','2026-12-29').missing[0].reason,/2026-05-13 최초 발표/);
});

test('같은 날 출처 대조는 단위와 원문, 직전 거래일을 확인한다',async()=>{
 const {comparisonEvidence}=await import('../src/phase25/comparison-evidence.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {priorCnnReport}=await import('../src/phase25/cnn-tracker.mjs');
 const {CNN_BENZINGA_HISTORY,CNN_CLOSE_CORROBORATION:c}=await import('../src/market/phase15-use-followup.mjs');
 const day='2026-12-29';
 const nq='nasdaq100_futures',cnn='cnn_fear_greed';
 const check=(id,patch)=>comparisonEvidence(id,{...trackerReference(id,null,{},day),...patch},day);
 for(const id of [nq,cnn])assert.equal(check(id,{conflict:false}),undefined);
 for(const display of ['28021.25 USD','28,021.25 pt','28021.25 pt extra'])
  assert.equal(check(nq,{display}),undefined);
 assert.equal(check(nq,{url:'https://example.org/'}),undefined);
 const [a,b]=CNN_BENZINGA_HISTORY.points.slice(-2);
 assert.equal(priorCnnReport([a,b],c),a);
 const monday={...b,date:'2026-12-28',published:'2026-12-29'};
 const report={...c,asOf:monday.date,published:monday.published};
 const thursday={...a,date:'2026-12-24',published:'2026-12-25'};
 assert.equal(priorCnnReport([thursday,monday],report),thursday);
 for(const date of ['2026-12-25','2026-12-27'])
  assert.equal(priorCnnReport([{...a,date,published:'2026-12-28'},monday],report),undefined);
 for(const rows of [[a,a,b],[a,b,b],[{...a,date:'2026-12-24'},b],[a,{...b,breakBefore:true}],
  [a,{...b,value:50}],[{...a,url:b.url},b],[{...a,published:b.published},b]])
  assert.equal(priorCnnReport(rows,c),undefined);
 assert.equal(check(cnn,{note:a.date+' 마감 2차 보고 50점'}),undefined);
});

test('BTC 일말 보고는 주말을 포함한 연속 날짜와 두 원문 표기를 요구한다',async()=>{
 const {btcDaily}=await import('../src/phase25/btc-daily.mjs');
 const {comparisonEvidence}=await import('../src/phase25/comparison-evidence.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const day='2026-12-28',r=trackerReference('btc',null,{},day);
 const pair=btcDaily(day),[a,b]=pair.points;
 assert.deepEqual(pair.points.map(p=>[p.date,p.value]),[['2026-12-27',49236.99],[day,48965.03]]);
 const check=comparisons=>comparisonEvidence('btc',{...r,comparisons},day);
 assert.equal(check(r.comparisons).change,'-0.55%');
 assert.equal(check(r.comparisons.filter(c=>!c.detail.startsWith(a.date+' 일말 종가'))),undefined);
 assert.equal(btcDaily('2026-12-22'),undefined);
 assert.equal(btcDaily('2026-12-30'),undefined);
 for(const points of [[a,a,b],[a,{...b,breakBefore:true}],[a,{...b,value:0}],[{...a,sourceUrl:'https://example.org/'},b]])
  assert.equal(btcDaily(day,{...pair,points}),undefined);
});

test('Goldman 전망 보도와 모델 기준일 확인, 후속 수정판을 시점별로 분리한다',async()=>{
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {comparisonEvidence}=await import('../src/phase25/comparison-evidence.mjs');
 const {referenceAvailability}=await import('../src/phase25/input-routes.mjs');
 const day='2026-12-27',pension='pension_buying';
 const at=(id,d)=>trackerReference(id,null,{},d);
 for(const id of ['algo_buying',pension]){
  const before=at(id,'2026-12-26'),on=at(id,day);
  assert.equal(before.date,'2026-12-22');
  assert.equal(before.modelDateProof,undefined);
  assert.equal(on.date,'2026-12-18');
  assert.equal(on.published,'2026-12-22');
  assert.equal(on.modelDateProof.published,day);
  assert.equal(before.display,on.display);
  assert.match(referenceAvailability(id,on,day).label,/확인 보도 당일/);
 }
 const ref=at(pension,day);
 assert.match(comparisonEvidence(pension,ref,day).timing,/확인 보도 당일/);
 for(const patch of [{modelDateProof:undefined},{display:'12 십억 USD'},
  {comparisons:ref.comparisons.filter(c=>c.url!==ref.modelDateProof.url)}])
  assert.equal(comparisonEvidence(pension,{...ref,...patch},day),undefined);
 assert.equal(comparisonEvidence(pension,ref,'2026-12-30'),undefined);
 const revised=at(pension,'2026-12-30');
 assert.equal(revised.modelDateProof,undefined);
 assert.match(revised.changeLabel,/-20 십억 USD/);
});

test('연간 성장률은 같은 연도와 출처의 고유한 전망판만 대조한다',async()=>{
 const {ndxAnnualReport}=await import('../src/phase25/annual-reports.mjs');
 const {NDX_CY_ESTIMATE:n}=await import('../src/market/phase15-use-followup.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {comparisonEvidence}=await import('../src/phase25/comparison-evidence.mjs');
 const day='2026-12-29';
 assert.equal(ndxAnnualReport('2026-12-28'),undefined);
 for(const patch of [{earnings:[...n.earnings,[2027,24.1]]},{revenue:[[2026,21.3]]},{earnings:[[2027,NaN]]}])
  assert.equal(ndxAnnualReport(day,{...n,...patch}),undefined);
 for(const id of ['sp500_growth_margin','nasdaq100_growth_margin']){
  const r=trackerReference(id,null,{},day);
  const evidence=comparisonEvidence(id,r,day);
  assert.equal(evidence.change,undefined);
  const sp=id==='sp500_growth_margin';
  assert.deepEqual(evidence.points.map(p=>p.value),sp?[16.4,16.4]:[24.1,21.3]);
  const comparisons=r.comparisons.map(c=>({...c,detail:c.detail.replace('CY2027','CY2026')}));
  assert.equal(comparisonEvidence(id,{...r,comparisons},day),undefined);
  if(sp)assert.equal(comparisonEvidence(id,{...r,display:'이익 성장률 16.4%'},day),undefined);
 }
});

test('이후 확인한 밸류에이션·CDX 집계 방식·HBM 페이지는 이전 기준일과 분리한다',async()=>{
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 for(const id of ['nasdaq100_forward_pe','sox_forward_pe','cdx_ig','hbm_price']){
  const rows=trackerReference(id,null,{},'2026-12-28').comparisons.filter(c=>c.detail.includes('2026-12-29'));
  assert.ok(rows.length);
  for(const c of rows)assert.match(c.detail,/전망 기준일 이후/);
 }
});

test('선행 P/E 카드·차트·보류 비교는 기준일 전 발표된 공통 대시보드만 사용한다',async()=>{
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {comparisonEvidence}=await import('../src/phase25/comparison-evidence.mjs');
 const {dashboardReports,dashboardEditions}=await import('../src/phase25/dashboard-valuation.mjs');
 const {reportSamples}=await import('../src/phase25/report-samples.mjs');
 const {checkChange}=await import('../scripts/phase25-change-audit.mjs');
 const id='nasdaq100_forward_pe',sox='sox_forward_pe';
 const ref=(id,day)=>trackerReference(id,null,{},day);
 assert.equal(ref(id,'2026-04-10'),null);
 assert.ok(ref(id,'2026-04-11').comparisonHold);
 for(const [day,prior,last] of [
  ['2026-08-21','2026-05-20','2026-08-05'],
  ['2026-10-05','2026-08-05','2026-09-28'],
  ['2026-12-17','2026-11-10','2026-12-02'],
  ['2026-12-18','2026-11-10','2026-12-02'],
  ['2026-12-19','2026-12-02','2026-12-15']
 ]){
  const r=ref(id,day);
  assert.equal(r.date,last);
  assert.ok(r.published<day);
  const audit=checkChange({id,reference:r,comparison:{change:r.changeLabel},connection:{}},day);
  assert.deepEqual([audit.old,audit.period],[prior,last]);
  const pair=comparisonEvidence(sox,ref(sox,day),day);
  assert.deepEqual(pair.points.map(p=>p.date),[prior,last]);
  if(day==='2026-12-18')assert.match(pair.basis,/4개 발표판/);
  if(day==='2026-10-05')assert.doesNotMatch(pair.basis,/평균 동일/);
  for(const key of [id,sox])
   assert.deepEqual(reportSamples(key,day).samples.slice(-2).map(p=>p.date),[prior,last]);
 }
 const day='2026-12-29';
 const rows=dashboardEditions(day).filter(p=>p.known);
 assert.equal(rows.filter(p=>p.sox.repeated).length,4);
 assert.equal(rows.find(p=>p.date==='2026-09-28').sox.repeated,false);
 const [n,s]=['NDX','SOX'].map(k=>dashboardReports(k,day).at(-1));
 for(const other of [[s,s],[{...s,url:'https://example.org/'}],[{...s,published:'2026-12-17'}]])
  assert.deepEqual(dashboardReports('NDX',day,{NASDAQ_NTM:[n],SOX_NTM:other}),[]);
});

test('ICI 발표 전에는 Lipper 주간 보도를 별도로 표시하고 같은 기사 안의 서로 다른 주간을 보존한다',async()=>{
 const {reportFacts,reportSamples}=await import('../src/phase25/report-samples.mjs');
 const id='institutional_buying';
 const prior=reportFacts(id,'2026-12-28');
 assert.match(prior.basis,/LSEG Lipper/);
 assert.match(prior.kind,/ETF 순발행 및 기관 순매매와 별도/);
 assert.deepEqual(prior.facts,[
  ['2026-12-09 종료 주간','-20.92 십억 USD'],
  ['2026-12-16 종료 주간','-8.1 십억 USD'],
  ['2026-12-09 주간 후속 보도','-20.37 십억 USD'],
  ['전주 대비','보도값 불일치 · 보류']
 ]);
 assert.equal(prior.citations.length,3);
 assert.equal(prior.citations[1].url,prior.citations[2].url);
 assert.match(prior.citations[2].label,/2026-12-09 종료 주간 · 2026-12-18 후속 보도/);
 assert.equal(prior.links.length,2);
 assert.equal(reportSamples(id,'2026-12-28'),null);
 assert.equal(reportFacts(id,'2026-12-29'),null);
 assert.equal(reportSamples(id,'2026-12-29').samples.at(-1).value,50.501);
 assert.equal(reportFacts(id,'2026-12-17').facts.at(-1)[1],'-21.61 십억 USD');
});

test('H.4.1 comparisons respect post-close publication and separate the weekly basis',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {displayComparisonContext}=await import('../src/phase25/input-routes.mjs');
 const {reviewedWeek}=await import('../src/phase25/balance-comparison.mjs');
 const before='2026-12-28',after='2026-12-29';
 for(const [id,delta] of [['bank_reserves','-45340'],['tga','+50698'],['fed_assets'],['fed_treasuries']]){
  const ref=day=>trackerReference(id,null,{},day);
  const context=day=>displayComparisonContext({route:{id},reference:ref(day)},day,referencePlot(id,day));
  assert.match(context(before),/^2026-12-16 수요일 잔액 .*2026-12-17 발표/);
  assert.doesNotMatch(ref(before).note,/같은 주 평균/);
  const points=referencePlot(id,after).samples;
  const receipt=points.at(-1).balance.priorReceipt;
  assert.equal(receipt.url,'https://www.federalreserve.gov/releases/h41/20261217/');
  assert.ok(receipt.detail.includes('2026-12-16 수요일 잔액 '+points.at(-2).value.toLocaleString('ko-KR')+' USD 백만 (보고)'));
  assert.equal(context(after).includes('주간 평균과 방향 반대'),!!delta);
  if(!delta){
   assert.doesNotMatch(ref(after).note,/같은 주 평균/);
   continue;
  }
  assert.ok(ref(after).note.includes('평균 전주 대비 '+delta+' USD 백만 · 2026-12-29 대조'));
  const {date,value,release}=referencePlot(id,after).samples.at(-1);
  assert.ok(reviewedWeek(id,date,value,release,after));
  assert.equal(reviewedWeek(id,date,value,release,before),undefined);
  assert.equal(reviewedWeek(id,date,value+1,release,after),undefined);
  assert.equal(reviewedWeek(id,date,value,{...release,link:''},after),undefined);
  assert.equal(reviewedWeek(id,date,value,{...release,day:after},after),undefined);
 }
});

test('CDX 관측일과 CNN 보도일에 사후 확인일을 소급하지 않는다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {displayComparisonContext,observationSplit}=await import('../src/phase25/input-routes.mjs');
 const row=(id,d)=>({route:{id},reference:trackerReference(id,null,{},d)});
 const context=(id,d)=>displayComparisonContext(row(id,d),d,referencePlot(id,d));
 const prior='2026-12-28',day='2026-12-29',checked='2026-12-31';
 for(const id of ['cdx_ig','cdx_hy']){
  assert.match(context(id,prior),/2026-12-28 관측 .*기준일 이후 확인 2026-12-29/);
  assert.match(context(id,day),/2026-12-29 관측분 기준일 이후 확인 2026-12-31/);
  assert.doesNotMatch(context(id,checked),/기준일 이후 확인/);
  assert.match(row(id,day).reference.note,/2026-12-31 KST 확인 · 전망 기준일 이후 확인/);
 }
 const id='cnn_fear_greed';
 assert.match(context(id,day),/54점 \/ 52점 .*2026-12-28 보도 · 2026-12-31 대조 확인 \(기준일 이후\)/);
 assert.equal(observationSplit(row(id,day),day).value,'');
 assert.match(row(id,day).reference.note,/마지막 보도 2026-12-30 · 전망 기준일 이후 공개/);
 assert.doesNotMatch(row(id,checked).reference.note,/전망 기준일 이후 공개/);
});

test('FINRA 월말 차변잔고의 조회일은 발표일로 쓰지 않는다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {displayComparisonContext,observationSplit}=await import('../src/phase25/input-routes.mjs');
 const id='margin_debt';
 for(const day of ['2026-12-28','2026-12-29']){
  const reference=trackerReference(id,null,{},day);
  const row={route:{id},reference};
  const prior=displayComparisonContext(row,day,referencePlot(id,day));
  assert.equal(reference.finraReview,'2026-12-29');
  assert.equal(reference.published,undefined);
  assert.equal(observationSplit(row,day).event,null);
  assert.match(prior,/2026-10 1,448,360 USD 백만 .*발표일 미확인/);
  assert.equal(prior.includes('기준일 이후 확인 2026-12-29'),day<reference.finraReview);
 }
});

test('발간 월과 관측일을 따로 대조하며 연말 전망 대상일은 사후 보도로 보지 않는다',async()=>{
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const notes=(id,day)=>trackerReference(id,null,{},day).comparisons.map(c=>c.detail);
 const quarter=day=>notes('nasdaq100_growth_margin',day).find(s=>s.startsWith('2026-07 발간'));
 assert.match(quarter('2026-06-30'),/발표일 미확인 · 전망 기준일 이후 발간/);
 assert.match(quarter('2026-07-31'),/발표일 미확인 · 기준일 종가 전 공개 미확인/);
 assert.match(quarter('2026-08-01'),/발표일 미확인$/);
 const pe=notes('nasdaq100_forward_pe','2026-06-20');
 assert.match(pe.find(s=>s.startsWith('2026-06-30 기준 · 2026-07')),/이후 발간/);
 assert.match(pe.find(s=>s.includes('23.26배')),/이후 관측/);
 assert.match(pe.find(s=>s.startsWith('2026-11 월간')),/이후 관측월/);
 assert.match(notes('hbm_price','2026-06-20').find(s=>s.includes('일일 보드와')),/이후 표기/);
 for(const id of ['dow','nasdaq']){
  const prior=d=>notes(id,d).find(s=>s.includes('직전 거래일 대비 비교 기준'));
  assert.match(prior('2026-12-27'),/이후 관측/);
  assert.doesNotMatch(prior('2026-12-28'),/이후 관측/);
 }
 assert.doesNotMatch(notes('pension_buying','2026-12-29').find(s=>s.includes('83 십억 USD')),/기준일 이후/);
});

test('보관본의 연간 EPS와 개인 고객 누적 수급은 후속 자료 공개 전에 별도 수치로만 연결한다',async()=>{
 const {reportFacts,reportSamples}=await import('../src/phase25/report-samples.mjs');
 const {sterlingFacts}=await import('../src/phase25/annual-reports.mjs');
 const {NDX_STERLING_EPS:s}=await import('../src/market/phase15-use-followup.mjs');
 const day='2026-12-28',eps='nasdaq100_growth_margin',retail='retail_buying';
 assert.equal(reportFacts(eps,s.published),null);
 assert.equal(sterlingFacts(day,{...s,points:[...s.points,s.points[2]]}),null);
 assert.equal(sterlingFacts(day,{...s,points:s.points.map(p=>({...p,estimate:true}))}),null);
 assert.deepEqual(reportFacts(eps,day).facts,[['2025년 보고','20%'],['2026년 추정','46%'],['2027년 추정','27%']]);
 assert.match(reportFacts(eps,day).timing,/순이익률 미확보/);
 assert.equal(reportFacts(retail,'2026-12-25'),null);
 assert.equal(reportSamples(retail,day),null);
 const prior=reportFacts(retail,day);
 assert.equal(prior.facts[0][1],'-34.06 십억 USD');
 assert.match(prior.timing,/세부 합계 -34\.05 .*합계−보고액 \+0\.01 .*원인 미확인/);
 assert.equal(reportFacts(retail,'2026-12-29'),null);
 assert.match(reportFacts(eps,'2026-12-29').basis,/Chart in Motion/);
});

test('H100 호가 비교판 이전에는 보도일이 확인된 중고 이동 표본만 표시한다',async()=>{
 const {reportFacts}=await import('../src/phase25/report-samples.mjs');
 const read=day=>reportFacts('gpu_price',day);
 assert.equal(read('2026-12-21').facts.at(-1)[0],'2026-12-13 기준 · 9건');
 const f=read('2026-12-28');
 assert.deepEqual(f.facts,[['2026-12-13 기준 · 9건','27,999 USD/카드'],['2026-12-20 기준 · 8건','28,500 USD/카드']]);
 assert.match(f.timing,/표본 중복 가능/);
 assert.match(f.kind,/호가와 별도/);
 assert.equal(read('2026-12-29'),null);
});

test('12월 28일 위험 지표에는 날짜가 있는 종가만, ETF에는 당시 표본 대조만 표시한다',async()=>{
 const {reportFacts}=await import('../src/phase25/report-samples.mjs');
 const at=id=>reportFacts(id,'2026-12-28');
 for(const id of ['vix','hy_spread','btc_etf']){
  assert.equal(reportFacts(id,'2026-12-27'),null);
  assert.doesNotMatch(JSON.stringify(at(id)),/2026-12-29|742일|717일|fredgraph/);
 }
 assert.deepEqual(at('vix').facts,[['2026-12-24','14.82점'],['2026-12-28','15.43점']]);
 assert.deepEqual(at('hy_spread').facts,[['2026-12-24','3.53 %'],['2026-12-28','3.52 %']]);
 assert.match(at('hy_spread').citations[0].label,/2026-12-25 발표판/);
 for(const id of ['vix','hy_spread']){
  assert.match(at(id).timing,/최초 공개 시각 미확인/);
  assert.equal(reportFacts(id,'2026-12-29'),null);
 }
 assert.deepEqual(at('btc_etf').facts,[['표본 일치','15건'],['누계','불일치'],['일별 순유입','미확정']]);
 assert.match(at('btc_etf').timing,/종가 전 대조 여부 미확인/);
});

test('관측값 이동은 실제 비교 기준만 연결하고 공표 공백과 출처 불일치를 제외한다',async()=>{
 const {referencePlot,comparisonIndex}=await import('../src/phase25/reference-history.mjs');
 const plot=id=>referencePlot(id,'2026-12-29');
 const prior=c=>c.labels[comparisonIndex(c,c.labels.length-1)];
 const sox=plot('sox');
 assert.equal(prior(sox),'2026-12-24');
 sox.samples.at(-1).sameSource.url=sox.samples.at(-2).url;
 assert.equal(prior(sox),undefined);
 assert.equal(prior(plot('cpi_core')),undefined);
 assert.equal(prior(plot('ppi_core')),'2026-10');
 assert.equal(prior(plot('m2')),'2026-10');
 assert.equal(prior(plot('sofr')),'2026-12-24');
 const fed=plot('fed_target_range'),i=fed.samples.findIndex(p=>p.bounds);
 assert.ok(i>0);
 assert.equal(comparisonIndex(fed,i),i-1);
 fed.samples[i].bounds[1].value+=1;
 assert.equal(comparisonIndex(fed,i),-1);
});

test('별도 근거 이동은 전월 공백·동일 추정치·금리 적용일을 직전 증감과 구분한다',async()=>{
 const {referencePlot,comparisonIndex,contextAnchor}=await import('../src/phase25/reference-history.mjs');
 const {comparisonEvidence}=await import('../src/phase25/comparison-evidence.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 for(const day of ['2026-12-28','2026-12-29']){
  for(const [id,date] of [['cpi_headline','2025-11'],['cpi_core','2025-11'],
     ['sox_forward_pe','2026-12-02'],['fed_target_range','2026-12-10']]){
   const chart=referencePlot(id,day);
   const evidence=comparisonEvidence(id,trackerReference(id,null,{},day),day,chart);
   const anchor=contextAnchor(id,chart,evidence);
   assert.equal(chart.labels[anchor.index],date);
   assert.equal(comparisonIndex(chart,chart.labels.length-1),-1);
   if(id==='fed_target_range'){
    assert.equal(chart.labels[comparisonIndex(chart,anchor.index)],'2026-12-09');
    chart.samples.at(-1).decision.effective='2026-12-11';
   }else{
    assert.equal(contextAnchor(id,chart),undefined);
    evidence.points[0].url+='?other-edition';
   }
   assert.equal(contextAnchor(id,chart,evidence),undefined);
  }
 }
});

test('외부 그래프의 날짜 없는 직전값 대신 보관 종가 두 건만 연결한다',async()=>{
 const {hostedCloseFacts,reportFacts}=await import('../src/phase25/report-samples.mjs');
 const {hostedPlot}=await import('../src/phase25/reference-history.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const day='2026-12-29';
 for(const [id,values] of [['vix',['15.43점','15.55점','+0.12점']],['hy_spread',['3.52 %','3.51 %','-1 bp']]]){
  const ref=trackerReference(id,null,{},day),graph=hostedPlot(id,day);
  const read=()=>hostedCloseFacts(id,day,ref,graph);
  assert.deepEqual(read().facts.map(f=>f[1]),values);
  assert.match(read().timing,/전망 기준일 이후 확인/);
  assert.equal(hostedCloseFacts(id,'2026-12-28',ref,graph),null);
  if(id==='vix')ref.cutoff.prior.date='2026-12-24';
  else ref.display='3.51 %';
  assert.equal(read(),null);
 }
 const etf=reportFacts('btc_etf',day);
 assert.match(etf.comparisonNote,/표시값 불일치 52일.*25일의 개별 날짜와 차이 원인은 미확인/);
 assert.equal(reportFacts('btc_etf','2026-12-28').comparisonNote,undefined);
 assert.equal(etf.exclusions.join(' ').match(/\d\d-\d\d/g).length,16);
 assert.ok(!etf.exclusions.join(' ').includes('12-28'));
 assert.equal(reportFacts('btc_etf','2026-12-28').exclusions,undefined);
});

test('weekly Lipper re-quotes link to the same week without revising the cutoff',async()=>{
 const {fundReportPair,fundFlowAt,fundFlowFacts}=await import('../src/phase25/fund-flow-reference.mjs');
 const {LIPPER_US_EQUITY:fund}=await import('../src/market/phase15-use-followup.mjs');
 const later=[...fund.otherVintages,fund.priorVintage];
 const pairs=later.map(p=>fundReportPair(p));
 assert.equal(new Set(later.map(p=>p.date)).size,20);
 assert.equal(pairs.filter(p=>p.note.includes('차액 산출 보류')).length,3);
 assert.equal(pairs.filter(p=>p.note.includes('전주 대비 아님')).length,19);
 const first=pairs[0].first;
 assert.equal(fundReportPair(later[0],[first,first]),undefined);
 assert.equal(fundReportPair({...later[0],published:first.published}),undefined);
 assert.equal(fundReportPair({...later[0],url:''}),undefined);
 assert.equal(fundFlowAt('2026-12-28').change,null);
 assert.match(fundFlowFacts('2026-12-28').citations.at(-1).label,/같은 주간 보도값 차이 0\.55/);
 const day='2026-12-29';
 assert.equal(fundFlowAt(day).change,42.55);
 const {inputRoutes,routeCsv}=await import('../src/phase25/input-routes.mjs');
 const rows=inputRoutes({used:[],excluded:[]},true,{},day);
 const cells=routeCsv(rows,'NDX',day,'v3').split('\r\n').find(l=>l.includes('"institutional_buying"')).split('","');
 const urls=cells[14].split(' ');
 const reports=rows.find(r=>r.route.id==='institutional_buying').reference.comparisons.filter(c=>c.comparisonSource?.endsWith('앞선 보도'));
 assert.equal(reports.length,22);
 for(const c of reports){
  const index=urls.indexOf(c.comparisonUrl);
  assert.ok(index>=0);
  assert.ok(cells[25].includes(c.comparisonSource+' · 참고 링크 '+(index+1)+'번'));
 }
});

test('DDR5 proof uses the preceding session, never a matching price on another day',async()=>{
 const {dramSessionCheck,DRAM_PREVIOUS_PUBLIC:a,DRAM_LATEST_PUBLIC:b}=await import('../src/phase25/chip-references.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 assert.match(dramSessionCheck(a),/12-30 11:00 GMT\+8.*49.141 → 48.398.*-1.51%/);
 assert.match(dramSessionCheck(b),/12-30 18:10 GMT\+8.*48.398 → 47.729.*-1.38%/);
 assert.equal(dramSessionCheck({...a,prior:{...a.prior,asOf:'2026-12-29T18:10:00+08:00'}}),undefined);
 assert.equal(dramSessionCheck({...b,change:-1.37}),undefined);
 for(const [day,count] of [['2026-12-29',0],[a.date,1],[b.date,2]]){
  const ref=trackerReference('dram_price',null,{},day);
  assert.equal(ref.comparisons.filter(c=>c.detail.includes('세션 변동률 검산')).length,count);
 }
});

test('CNN direction checks skip duplicate dates, missing sessions and later editions',async()=>{
 const {cnnClosePairs}=await import('../src/phase25/cnn-tracker.mjs');
 const {CNN_BENZINGA_HISTORY:h,CNN_CLOSE_REFERENCE:r}=await import('../src/market/phase15-use-followup.mjs');
 const pairs=cnnClosePairs(h.points,r);
 assert.deepEqual(pairs.filter(p=>p.interval&&p.interval.left!==p.interval.right).map(p=>p.date),['2026-12-21','2026-12-24']);
 const row=r.points.find(p=>p.date==='2026-12-23');
 const duplicate=cnnClosePairs(h.points,{...r,points:[...r.points,row]});
 assert.ok(!duplicate.some(p=>p.date===row.date));
 assert.equal(duplicate.find(p=>p.date==='2026-12-24').interval,undefined);
 assert.equal(cnnClosePairs(h.points,{...r,checked:r.asOf}).at(-1).date,'2026-12-28');
});

test('annual estimate spreads stay within an edition and never fill an NDX margin',async()=>{
 const {ndxYearGap,ndxAnnualReport,consensusGap}=await import('../src/phase25/annual-reports.mjs');
 const {NDX_CY_ESTIMATE:n,NDX_STERLING_EPS:s}=await import('../src/market/phase15-use-followup.mjs');
 const {trackerReference}=await import('../src/phase25/tracker-references.mjs');
 const {reportFacts}=await import('../src/phase25/report-samples.mjs');
 const day=n.asOf,prior='2026-12-28',id='nasdaq100_growth_margin';
 const details=d=>trackerReference(id,null,{},d).comparisons.map(r=>r.detail).join(' / ');
 assert.equal(ndxYearGap([...s.points,s.points[1]]),undefined);
 assert.equal(ndxYearGap(s.points.map(p=>({...p,estimate:false}))),undefined);
 assert.equal(ndxAnnualReport(day,{...n,earnings:[[2027,24.1]]}).comparisonNote,undefined);
 assert.equal(consensusGap(null,19.4),'');
 assert.doesNotMatch(details(prior),/-22\.4%p|\+0\.7%p/);
 assert.match(details(day),/23\.18% → 2027년 13\.50% \(-9\.68%p/);
 assert.match(details(day),/44\.5%.*\+1\.3%p.*21\.1%.*\+1\.7%p/);
 assert.match(details(day),/실적\+추정 혼합.*\+10\.1%p.*매출 미확인/);
 assert.match(reportFacts(id,prior).comparisonNote,/-19%p/);
 const current=reportFacts(id,day);
 assert.match(current.comparisonNote,/-22\.4%p.*\+0\.7%p/);
 assert.deepEqual(current.facts.at(-1),['순이익률','미확보']);
 assert.match(reportFacts('sp500_growth_margin',day).comparisonNote,/이익 성장률 − 매출 성장률 \+6\.5%p/);
});
