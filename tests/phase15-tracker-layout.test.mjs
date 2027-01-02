import test from 'node:test';
import assert from 'node:assert/strict';
import {TRACKER_LAYOUT,AUXILIARY_IDS,BUYING_SUPPLEMENT_IDS,INFLATION_PAIRS} from '../src/market/phase15-tracker-layout.mjs';
import {INDICATORS,SECTIONS} from '../src/market/phase15-registry.mjs';
import {readFileSync} from 'node:fs';
import {chipPriceViews} from '../src/ui/phase15-tracker-layout.mjs';
test('Hansuk correction defines 13 sections in the exact order and keeps every original indicator once',()=>{
 assert.deepEqual(TRACKER_LAYOUT.map(x=>x.key),['summary','fed','indices','chip-prices','contracts','watch','heatmaps','inflation','sentiment','pe','earnings','credit','buying']);
 const all=TRACKER_LAYOUT.flatMap(x=>x.ids).concat(BUYING_SUPPLEMENT_IDS,AUXILIARY_IDS);
 assert.equal(all.length,new Set(all).size);
 assert.deepEqual(all.sort(),INDICATORS.map(x=>x.id).sort());
 assert.equal(all.length,48);assert.equal(INDICATORS.filter(x=>x.tracker).length,47);assert.equal(SECTIONS.length,12);
 const count=key=>TRACKER_LAYOUT.find(x=>x.key===key).ids.length;
 assert.equal(count('fed'),8);assert.equal(count('indices'),12);assert.equal(count('chip-prices'),4);assert.equal(count('sentiment'),3);assert.equal(count('pe'),3);assert.equal(count('earnings'),2);assert.equal(count('credit'),5);assert.equal(count('buying'),4);
 assert.equal(INFLATION_PAIRS.length,3);assert.deepEqual(INFLATION_PAIRS.flatMap(x=>x.slice(1)),TRACKER_LAYOUT.find(x=>x.key==='inflation').ids);
});
test('the new continuous dashboard is mounted; private data controls remain original, no separate primary nav',()=>{
 const ui=readFileSync('src/ui/phase15-tracker-layout.mjs','utf8'),mobile=readFileSync('src/ui/phase15-mobile.mjs','utf8');
 assert.match(mobile,/mountTrackerLayout\(root,chartRows,period/);assert.match(ui,/\$\('mb-nav'\).hidden=true/);
 assert.match(ui,/relocate\('il-watch','watch',null\)/);assert.match(ui,/relocate\('il-etfs','heatmaps',null\)/);assert.match(ui,/\['il-core','il-groups','il-admin'\]/);
 assert.match(ui,/chipPriceViews\(period,releases,marketEnd\)/);assert.match(ui,/tracker-chip-alternatives/);
});

test('confirmed chip specifications preserve dated observations and show honest HBM window coverage',()=>{
 for(const period of ['1d','1w','1m','6m','1y','3y']){
  const c=chipPriceViews(period);assert.deepEqual(c.map(x=>x.id),['dram_price','nand_price','hbm_price','gpu_price']);
  assert.deepEqual(c.map(x=>x.latest.value),[47.729,9.236,432,47811]);
  assert.deepEqual(c.map(x=>x.latest.date),['2026-12-31','2026-12-21','2026-10-02','2026-12-25']);
  assert.ok(c.every(x=>(x.id==='hbm_price'||x.shown.length>=2)&&x.points.every((r,i)=>!i||r.date>x.points[i-1].date)));
  assert.equal(c[0].delta,-1.38);assert.equal(c[1].delta,-1.48);
  assert.ok(c[2].note.includes('실측 계약일 미확인'));assert.ok(c[3].note.includes('중복'));
  assert.equal(c[2].fallback,false);
  assert.ok(c[2].shown.every(x=>x.date>=c[2].windowStart&&x.date<=c[2].windowEnd));
 }
});

test('public evidence is visible as a separate read-only reference, never overrides restored observations',async()=>{
 const {dashboardReference}=await import('../src/market/phase15-dashboard-reference.mjs');
 const item=id=>({...INDICATORS.find(r=>r.id===id),rows:[]});
 const f=dashboardReference(item('margin_debt'),'1d');
 assert.equal(f.value,1360714);assert.equal(f.points.length,6);assert.match(f.periodNote,/선택 기간 변화 아님/);
 const c=dashboardReference(item('cdx_hy'),'1w');
 assert.equal(c.value,105.94);assert.equal(c.unit,'가격 포인트');assert.match(c.note,/347bp/);assert.deepEqual(c.points.map(r=>r.value),[105.98,105.96,105.94]);
 const ig=dashboardReference(item('cdx_ig'),'1w');assert.equal(ig.value,56.4);assert.deepEqual(ig.points.map(r=>r.value),[56.1,56.1,56.4]);
 const ndx=dashboardReference(item('nasdaq100'),'1m');assert.equal(ndx.value,27755.77);assert.match(ndx.note,/27,747.73/);assert.equal(dashboardReference({...item('nasdaq100'),rows:[{date:'2026-12-29',value:27755.77}]},'1m'),null);
 assert.equal(dashboardReference({...item('cdx_hy'),rows:[{date:'2026-12-29',value:345}]},'1w'),null);
 const p=dashboardReference(item('nasdaq100_forward_pe'),'1w');
 assert.equal(p.value,18.9);assert.equal(p.asOf,null);assert.equal(p.discrete,true);assert.equal(p.points.length,2);
 assert.equal(dashboardReference(item('sox_forward_pe'),'1m').display,'12배 미만');
 assert.match(dashboardReference(item('nasdaq100_growth_margin'),'1m').note,/순이익률 전망은 미확보/);
 assert.equal(dashboardReference(item('nasdaq'),'1m').value,24729.82);
 assert.equal(dashboardReference({...item('nasdaq'),rows:[{date:'2026-12-28',value:25090.63}]},'1m').asOf,'2026-12-30');
 const shortNasdaq={...item('nasdaq'),rows:[{date:'2026-12-29',value:24936.33}]};
 assert.equal(dashboardReference(shortNasdaq,'1m').sparse,true);
 assert.equal(dashboardReference(shortNasdaq,'1d').asOf,'2026-12-30');
 const currentNasdaq={...shortNasdaq,rows:[...shortNasdaq.rows,{date:'2026-12-30',value:24729.82}]};
 assert.equal(dashboardReference(currentNasdaq,'1d'),null);
 assert.equal(dashboardReference({...currentNasdaq,rows:[{date:'2026-11-30',value:24479.21},...currentNasdaq.rows]},'1m'),null);
 assert.equal(dashboardReference(item('cpi_core'),'1m').value,2.9);
 assert.equal(dashboardReference({...item('cpi_core'),rows:[{date:'2026-11-01',value:2.888}]},'1m'),null);
});

test('follow-up keeps disclosed observations, report vintages and holdings comparisons separate',async()=>{
 const {annualForecasts,GPU_PUBLIC_MONTHS,gpuDisplayMonths,NASDAQ_NTM,SOX_NTM,NDX_GROWTH,LIPPER_US_EQUITY,CTA_PUBLIC_REFERENCE,PENSION_PRIOR_REPORTS,PENSION_REPORTS}=await import('../src/market/phase15-use-followup.mjs');
 assert.deepEqual(CTA_PUBLIC_REFERENCE.points.map(r=>[r.date,r.weekly,r.monthly]),[['2026-09-29',5.68,3.90],['2026-10-13',5.27,8.39],['2026-11-03',-4.41,-16],['2026-11-17',9.86,8.01],['2026-12-01',-3.54,4.63]]);
 assert.ok(CTA_PUBLIC_REFERENCE.points.every(r=>r.modelAsOf===null&&r.url.startsWith('https://www.tickmill.com/')));
 assert.equal(CTA_PUBLIC_REFERENCE.separate.referenceDate,'2026-12-04');assert.equal(CTA_PUBLIC_REFERENCE.separate.value,3.4);
 assert.equal(PENSION_PRIOR_REPORTS.quarter.value,-33);assert.equal(PENSION_PRIOR_REPORTS.quarter.target,'2026-09-30');assert.equal(PENSION_PRIOR_REPORTS.quarter.memoDate,'2026-09-28');assert.equal(PENSION_PRIOR_REPORTS.month.value,-14);
 assert.ok(PENSION_REPORTS.every(r=>r.publishedOn>PENSION_PRIOR_REPORTS.quarter.publishedOn));
 const flowUI=readFileSync(new URL('../src/ui/phase15-tracker-layout.mjs',import.meta.url),'utf8');
 assert.match(flowUI,/ctaForecastSeries\(points,'weekly'\)/);
 assert.match(flowUI,/ctaForecastSeries\(points,'monthly'\)/);
 assert.match(flowUI,/\[q,\.\.\.PENSION_REPORTS\]/);
 const {sectorSnapshot,supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const {spyAnnualView}=await import('../src/market/phase15-sec-annual.mjs');
 const first=annualForecasts()[0].record;
 const newer={...first,published:'2026-12-29',earningsGrowth:17};
 assert.equal(annualForecasts([newer])[0].record.earningsGrowth,17);
 assert.equal(annualForecasts([newer,{...newer,earningsGrowth:18}])[0].conflict,true);
 assert.equal(GPU_PUBLIC_MONTHS.length,11);
 const {CNN_CLOSE_REFERENCE,CNN_CLOSE_CORROBORATION,CNN_BENZINGA_HISTORY,GPU_PUBLIC_MTD,NDX_STERLING_EPS,NDX_SIBLIS_SEPT}=await import('../src/market/phase15-use-followup.mjs');
 assert.equal(CNN_CLOSE_REFERENCE.points.length,9);assert.equal(CNN_CLOSE_REFERENCE.points.at(-1).value,49);assert.equal(CNN_CLOSE_REFERENCE.points.at(-1).date,'2026-12-29');assert.equal(GPU_PUBLIC_MTD.value,42324);assert.ok(!GPU_PUBLIC_MONTHS.some(r=>r.date.startsWith('2026-12')));
 assert.equal(gpuDisplayMonths([{date:'2026-12-31',value:40000}]).length,12);
 assert.deepEqual(CNN_BENZINGA_HISTORY.points.map(r=>r.value),[54,42.1,40.1,33.5,27.6,29.7,34,40.9,39.3,32.7,37.3,34.7,27.5,25.9,25.5,24.8,26.5,31.3,32,31.9,45,43.5,42.3,47.3,49.5,44,43.3,46.3,41.8,37.1,37.6,41.1,43,39.7,39.4,40.1,38.6,32.3,39,42.5,46,58.2,60,60,63.7,64.43,60.7,62,66,59.9,54.3,56,52.5,55,55,58.6,55,58,54.4,49.6,44.2,33,35,41.9,40.5,38.9,31,33,31,28,26,29,29,34,35,35,36,37,34,32,31,27,31,43,47,45,38,45,46,45,32,31,18,23,27,32,20,21,27,34,36,35,26,23,19,27,20,22,32,33,37,40,39,31,25,25,19,10,17,17,16,25,29,35,32,47,40,32,31,29,24,24,24,22,23,32,40,40,44,49,54,52,49]);
 assert.ok(CNN_BENZINGA_HISTORY.points.every((r,i,a)=>r.date<=r.published&&r.url.startsWith('https://www.benzinga.com/')&&(!i||r.date>a[i-1].date)&&r.date<=CNN_CLOSE_REFERENCE.asOf));
 assert.equal(CNN_BENZINGA_HISTORY.points.length,143);assert.equal(CNN_BENZINGA_HISTORY.points.at(-1).url,CNN_CLOSE_CORROBORATION.url);
 assert.equal(CNN_BENZINGA_HISTORY.comparison.count,141);assert.equal(CNN_BENZINGA_HISTORY.comparison.sameRounded,38);
 assert.deepEqual(NDX_STERLING_EPS.points.map(p=>[p.year,p.value,p.estimate]),[[2025,20,false],[2026,46,true],[2027,27,true]]);assert.equal(NDX_STERLING_EPS.asOf,'2026-12-04');
 assert.match(flowUI,/b\.points\[0\]\.date\.slice\(5\)/);assert.match(flowUI,/NDX_STERLING_EPS/);assert.equal(NDX_SIBLIS_SEPT.date,'2026-09-30');assert.equal(NDX_SIBLIS_SEPT.value,23.26);
 const {supplierReports}=await import('../src/market/phase15-source-brief.mjs');
 const inventory=supplierReports.find(r=>r.url.includes('153590'));
 assert.equal(inventory.asOf,null);assert.equal(inventory.kind,'추정');assert.match(inventory.text,/약 3주/);
 assert.equal(NASDAQ_NTM.at(-1).date,'2026-12-15');
 assert.equal(NASDAQ_NTM[0].value,25.6);assert.match(NASDAQ_NTM[0].basis,/거래일 종가 아님/);assert.equal(NASDAQ_NTM.find(r=>r.date==='2026-01-20').value,24.65);assert.equal(NASDAQ_NTM.length,17);assert.equal(SOX_NTM.length,13);assert.equal(SOX_NTM[0].value,25.53);assert.equal(SOX_NTM.at(-1).value,21.89);
 assert.equal(NASDAQ_NTM.find(r=>r.date==='2026-06-02').value,24.96);
 for(const [date,ndx,sox] of [['2026-04-08',22.09,19.87],['2026-08-05',22.11,21.28],['2026-08-17',22.21,21.89],['2026-09-28',21.74,21.89]]){
  assert.equal(NASDAQ_NTM.find(r=>r.date===date).value,ndx);assert.equal(SOX_NTM.find(r=>r.date===date).value,sox);
 }
 for(const rows of [NASDAQ_NTM,SOX_NTM,LIPPER_US_EQUITY.points])assert.deepEqual(rows.map(r=>r.date),[...new Set(rows.map(r=>r.date))].sort());
 assert.equal(LIPPER_US_EQUITY.points.length,51);assert.equal(LIPPER_US_EQUITY.points[0].date,'2026-01-07');assert.deepEqual(LIPPER_US_EQUITY.points.slice(0,24).map(r=>r.value),[-26,28.18,-5.26,10.73,5.58,-1.42,11.77,2.01,-21.92,-7.77,-24.78,37.24,7.05,9.76,21.25,27.98,.911,-2.26,22.37,-12.05,1.97,7.43,-12.57,38.37]);
 assert.match(LIPPER_US_EQUITY.points.find(r=>r.date==='2026-09-23').basis,/전 주|직전 주/);
 assert.equal(LIPPER_US_EQUITY.points.find(r=>r.date==='2026-09-23').value,37.49);

 assert.equal(SOX_NTM.find(r=>r.date==='2026-06-02').value,28.13);
 assert.equal(NASDAQ_NTM.find(r=>r.date==='2026-03-05').value,24.46);
 assert.equal(SOX_NTM.find(r=>r.date==='2026-03-05').value,24.19);
 assert.equal(NDX_GROWTH.years.length,10);
 const {NDX_NET_INCOME_Q_REPORT:qIncome}=await import('../src/market/phase15-use-followup.mjs');
 assert.equal(qIncome.asOf,'2026-02-11');assert.equal(qIncome.points.length,12);assert.equal(qIncome.points.filter(r=>!r.forecast).length,10);
 assert.deepEqual(qIncome.points.filter(r=>r.forecast).map(r=>[r.date,r.value]),[['2025-12-31',16],['2026-03-31',20]]);
 assert.equal(qIncome.points.find(r=>r.date==='2025-06-30').value,36);assert.equal(qIncome.reportedWeight,72);

 assert.equal(NASDAQ_NTM.find(r=>r.date==='2026-02-04').value,24.16);assert.equal(SOX_NTM.find(r=>r.date==='2026-02-04').value,24.18);assert.equal(NASDAQ_NTM.find(r=>r.date==='2026-07-10').value,24.7);
 const filing=spyAnnualView({now:new Date('2026-12-30')});
 const fixture={...filing,priceMode:'latest-common',priceDate:'2026-12-29',baseline:'2026-12-22'};
 const view=supplementFilingPrices(fixture);
 const joined=view.tiles.filter(t=>t.mappingKind==='issuer-share-class');
 assert.equal(joined.length,473);
 assert.equal(joined.filter(t=>Number.isFinite(t.change)).length,468);
 const month=supplementFilingPrices({...fixture,baseline:"2026-11-27"});
 assert.equal(month.tiles.filter(t=>Number.isFinite(t.change)).length,472);
 assert.match(month.tiles.find(t=>t.ticker==='IP').priceUnavailableReason,/DS Smith/);
 for(const [ticker,a,b] of [['V',429.56,446.89],['ABBV',291.88,295.04],['MRK',141.32,138.08],['HD',362.15,330.36],['KO',97.40,94.70],['GOOG',272.44,281.75],['BRK.B',580.79,590.88],['LRCX',192.69,181.22],['PG',172.86,175.31],['UNH',351.41,353.85],['PANW',366.76,507.71],['PM',187.80,185.67],['NFLX',60.93,63.03],['CRWD',217.2,263.13],['GS',812.87,813.62],['TXN',281.85,292.01],['KLAC',140.86,139.43],['SNDK',85.36,86.52],['GEV',735.31,809.29],['RTX',198.48,208.96],['TMO',683.04,729.65],['WFC',82.28,79.33],['ORCL',107.13,115.26],['AMGN',474.08,476.59],['MS',170.88,166.79],['C',115.59,111.68],['ANET',174.73,232.72],['STX',509.66,602.76],['APH',75.14,78.38],['IBM',248.08,284.51],['QCOM',179.27,163.08],['ADI',346,358.64],['VZ',47.54,51.45],['CRM',198.21,156.29],['GILD',177.0,165.93],['DIS',127.24,135.5],['PEP',144.6,141.85]]){
  const t=month.tiles.find(t=>t.ticker===ticker);
  assert.equal(t.baselineClose,a);assert.equal(t.priceClose,b);assert.ok(Math.abs(t.change-(b/a-1)*100)<1e-8);
  assert.ok(t.priceSourceUrl&&t.baselinePriceSourceUrl);
 }
 assert.equal(supplementFilingPrices({...fixture,priceDate:'2026-12-30',baseline:'2026-11-27'}).tiles.filter(t=>Number.isFinite(t.change)).length,0);

 assert.ok(month.tiles.filter(t=>Number.isFinite(t.change)).every(t=>t.baselinePriceSourceUrl));
 for(const [ticker,a,b] of [['VEEV',271.60,277.20],['WAT',460.88,485.47],['COIN',107.04,96.40],['IQV',249.39,276.31],['PCG',14.43,14.95]]){const t=month.tiles.find(t=>t.ticker===ticker);assert.equal(t.baselineClose,a);assert.equal(t.priceClose,b);}
 assert.equal(month.tiles.find(t=>t.ticker==='KDP').mappingKind,'issuer-share-class');
 for(const [ticker,a,b] of [['RJF',165.15,152.78],['PHM',134.49,113.43],['RF',28.10,24.50],['SYF',69.77,62.71]]){const t=month.tiles.find(t=>t.ticker===ticker);assert.equal(t.baselineClose,a);assert.equal(t.priceClose,b);assert.ok(t.mappingSourceUrl);}
 const k=month.tiles.find(t=>t.line===392);assert.equal(k.ticker,'KVUE');assert.equal(k.change,null);assert.ok(k.priceUnavailableReason.includes('11/02'));assert.ok(k.priceUnavailableSourceUrl.includes('55785'));
 const bad={...fixture,tiles:fixture.tiles.map(t=>t.line===392?{...t,shares:t.shares+1}:t)};assert.equal(supplementFilingPrices(bad).tiles.find(t=>t.line===392).priceUnavailableReason,undefined);
 const primary={series:new Map([['GOOG',[{date:'2026-11-27',close:280},{date:'2026-12-29',close:290}]]]),stale:new Set()};
 assert.equal(supplementFilingPrices({...fixture,baseline:'2026-11-27'},primary).tiles.find(t=>t.ticker==='GOOG').priceClose,290);
 primary.series.set('GOOG',[{date:'2026-12-29',close:290}]);
 assert.equal(supplementFilingPrices({...fixture,baseline:'2026-11-27'},primary).tiles.find(t=>t.ticker==='GOOG').change,null);

 const altered={...fixture,tiles:fixture.tiles.map(t=>t.line===66?{...t,shares:t.shares+1}:t)};
 assert.equal(supplementFilingPrices(altered).tiles.find(t=>t.line===66).ticker,null);
 assert.equal(supplementFilingPrices({...fixture,baseline:'2026-12-20'}).tiles.find(t=>t.line===66).change,null);
 assert.equal(sectorSnapshot('SOXX',null,'1w','2026-12-29','2026-12-22').rows.every(r=>r.change===null),true);
});

test('public inflation fallback uses actual calendar and revised BEA edition',async()=>{
 const {PUBLIC_GAP_REFS:r}=await import('../src/market/phase15-public-gap-followup.mjs');
 for(const k of ['cpi_headline','cpi_core']){
  assert.equal(r[k].points.length,22);
  assert.equal(r[k].points[0].date,'2024-12-01');
  assert.equal(r[k].points.at(-1).date,'2026-11-01');
  assert.ok(!r[k].points.some(p=>['2025-10-01','2026-10-01'].includes(p.date)));
 }
 for(const k of ['pce_headline','pce_core','ppi_headline','ppi_core'])assert.equal(r[k].points.length,24);
 assert.equal(r.pce_headline.value.toFixed(1),'3.8');
 assert.equal(r.pce_headline.points.at(-2).value.toFixed(1),'3.9');
 assert.equal(r.pce_core.value.toFixed(1),'3.4');
});


test('cross-fund supplemental prices reuse exact filing identity, rejecting altered rows',async()=>{
 const {secFilingView}=await import('../src/market/phase15-sec-annual.mjs');
 const {referenceSecPrices}=await import('../src/market/phase15-sec-price-reference.mjs');
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const now=new Date('2026-12-31'),get=id=>({...referenceSecPrices(secFilingView(id,{now}),null,'1m',{now}),priceDate:'2026-12-29',baseline:'2026-11-27'});
 const counts={SPY:472,DIA:19,QQQ:88,SOXX:29};
 for(const [id,count] of Object.entries(counts))assert.equal(supplementFilingPrices(get(id)).priceCount,count);
 const dia=get('DIA'),qqq=get('QQQ');
 assert.equal(supplementFilingPrices(dia).tiles.find(t=>t.ticker==='GS').priceClose,813.62);
 assert.equal(supplementFilingPrices(qqq).tiles.find(t=>t.ticker==='GOOG').priceClose,281.75);
 for(const [id,ticker,a,b] of [['QQQ','RKLB',50.88,53.67],['QQQ','FER',60.25,61.87],['SPY','HOOD',67.92,72.07],['SPY','UPS',112.63,115.86],['SPY','MRSH',218.04,215.53],['SPY','GM',85.20,90.62],['SPY','APO',122.97,116.76],['SPY','PSA',338.2,325.34],['SPY','CVNA',70.08,79.76],['SOXX','TSM',353.34,342.59]]){const t=supplementFilingPrices(get(id)).tiles.find(t=>t.ticker===ticker);assert.equal(t.baselineClose,a);assert.equal(t.priceClose,b);}
 const broken={...qqq,tiles:qqq.tiles.map(t=>t.securityId==='CUSIP:02079K107'?{...t,value:t.value+1}:t)};
 assert.equal(supplementFilingPrices(broken).tiles.find(t=>t.securityId==='CUSIP:02079K107').ticker,null);
});

test('new verified close facts and complete DIA identity coverage use exact dates only',async()=>{
 const {secFilingView}=await import('../src/market/phase15-sec-annual.mjs');
 const {referenceSecPrices}=await import('../src/market/phase15-sec-price-reference.mjs');
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const now=new Date('2026-12-31'),get=id=>({...referenceSecPrices(secFilingView(id,{now}),null,'1m',{now}),priceDate:'2026-12-29',baseline:'2026-11-27'});
 const view=supplementFilingPrices(get('DIA'));
 assert.equal(view.mappedCount,30);
 for(const [ticker,a,b] of [['MMM',191.23,190.66],['BA',167.24,160.87],['HON',228.48,236.18],['NKE',37.32,33.42],['TRV',407.29,388.22]]){
  const t=view.tiles.find(t=>t.ticker===ticker);
  assert.equal(t.baselineClose,a);assert.equal(t.priceClose,b);assert.ok(t.priceSourceUrl&&t.baselinePriceSourceUrl&&t.mappingSourceUrl);
 }
 const spy=supplementFilingPrices(get('SPY'));
 for(const [ticker,a,b] of [['ABT',108.07,106.98],['T',23.21,24.41],['BLK',1166.96,1138.94],['COP',136.8,139.56],['DELL',316.96,357.18],['UNP',297.89,293.47],['ISRG',430.18,432.49],['NOW',92.8,80.25],['TJX',143.77,141.18],['UBER',66.63,58.86],['DHR',228.89,239.68]]){
  const t=spy.tiles.find(t=>t.ticker===ticker);assert.equal(t.baselineClose,a);assert.equal(t.priceClose,b);assert.ok(t.priceSourceUrl&&t.baselinePriceSourceUrl&&t.mappingSourceUrl);
 }
 const invalid=get('DIA');invalid.tiles=invalid.tiles.map(t=>t.line===88?{...t,value:t.value+1}:t);
 assert.equal(supplementFilingPrices(invalid).tiles.find(t=>t.line===88).ticker,null);
 assert.equal(supplementFilingPrices({...get('SPY'),priceDate:'2026-12-30'}).priceCount,0);
});

test('semiconductor prices share exact securities across funds and reject altered filing rows',async()=>{
 const {secFilingView}=await import('../src/market/phase15-sec-annual.mjs');
 const {referenceSecPrices}=await import('../src/market/phase15-sec-price-reference.mjs');
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const now=new Date('2026-12-31'),get=id=>({...referenceSecPrices(secFilingView(id,{now}),null,'1m',{now}),priceDate:'2026-12-29',baseline:'2026-11-27'});
 const base=get('SOXX'),view=supplementFilingPrices(base);
 for(const [ticker,a,b] of [['MPWR',1265.02,1426.06],['TER',222.96,220.31],['ALAB',206.84,197.75],['MCHP',60.37,67.37],['CRDO',115.57,89.53],['ON',66.24,67.55]]){
  const t=view.tiles.find(t=>t.ticker===ticker);assert.equal(t.baselineClose,a);assert.equal(t.priceClose,b);assert.ok(t.mappingSourceUrl&&t.baselinePriceSourceUrl&&t.priceSourceUrl);
 }
 const altered={...base,tiles:base.tiles.map(t=>t.securityId==='CUSIP:609839105'?{...t,value:t.value+1}:t)};
 assert.equal(supplementFilingPrices(altered).tiles.find(t=>t.securityId==='CUSIP:609839105').ticker,null);
});

test('additional cross-fund equities retain the exact listing and reuse SPCX closing reference',async()=>{
 const {secFilingView}=await import('../src/market/phase15-sec-annual.mjs');
 const {referenceSecPrices}=await import('../src/market/phase15-sec-price-reference.mjs');
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const {reportedWatchClose}=await import('../src/market/phase15-watchlist-quotes.mjs');
 const now=new Date('2026-12-31'),get=id=>({...referenceSecPrices(secFilingView(id,{now}),null,'1m',{now}),priceDate:'2026-12-29',baseline:'2026-11-27'});
 const spy=supplementFilingPrices(get('SPY')),qqq=supplementFilingPrices(get('QQQ')),soxx=supplementFilingPrices(get('SOXX'));
 for(const ticker of ['VRTX','BKNG','FTNT','SBUX','ADP','ADBE','DDOG','CDNS','TMUS']){
  const a=spy.tiles.find(t=>t.ticker===ticker),b=qqq.tiles.find(t=>t.ticker===ticker);
  assert.ok(Number.isFinite(a.change));assert.equal(a.change,b.change);
  assert.ok(a.baselinePriceSourceUrl&&b.mappingSourceUrl);
 }
 for(const ticker of ['ASML','ARM','ENTG','MTSI','ASX','UMC','STM','NVMI','TSEM','CBRS']){
  const t=soxx.tiles.find(t=>t.ticker===ticker); assert.ok(Number.isFinite(t.change));
  assert.ok(t.mappingSourceUrl);
 }
 assert.equal(qqq.tiles.find(t=>t.ticker==='SPCX').priceClose,reportedWatchClose('SPCX',+now).value);
 assert.equal(qqq.tiles.find(t=>t.ticker==='ASML').priceClose,soxx.tiles.find(t=>t.ticker==='ASML').priceClose);
 assert.equal(soxx.tiles.find(t=>t.securityId==='CUSIP:78392B206').ticker,'SKHY');
 const altered={...get('QQQ')};altered.tiles=altered.tiles.map(t=>t.securityId==='CUSIP:84615Q103'?{...t,value:t.value+1}:t);
 assert.equal(supplementFilingPrices(altered).tiles.find(t=>t.securityId==='CUSIP:84615Q103').ticker,null);
});


test('additional exact high-weight and cross-fund observations include the US-listed SKHY ADR',async()=>{
 const {secFilingView}=await import('../src/market/phase15-sec-annual.mjs');
 const {referenceSecPrices}=await import('../src/market/phase15-sec-price-reference.mjs');
 const {supplementFilingPrices,sectorMembers}=await import('../src/market/phase15-heatmap-followup.mjs');
 const now=new Date('2026-12-31'),get=id=>({...referenceSecPrices(secFilingView(id,{now}),null,'1m',{now}),priceDate:'2026-12-29',baseline:'2026-11-27'});
 const spy=supplementFilingPrices(get('SPY')),qqq=supplementFilingPrices(get('QQQ')),soxx=supplementFilingPrices(get('SOXX'));
 for(const [ticker,a,b] of [['BMY',61.12,56.41],['GLW',105.08,105.91],['NEM',106.87,106.37],['PH',912.36,959.06],['PGR',239.14,232.33],['SPGI',461.24,471.05],['COF',184.93,169.58],['CB',381.02,365.10],['MO',76.89,77.78],['ACN',241.84,230.71],['VLO',329.39,377.71],['MPC',359.8,376.57],['MDT',95.41,93.36],['CVS',82.61,80.39],['LMT',605.88,627.32]]){
  const t=spy.tiles.find(t=>t.ticker===ticker); assert.equal(t.baselineClose,a);assert.equal(t.priceClose,b);assert.ok(t.mappingSourceUrl&&t.baselinePriceSourceUrl&&t.priceSourceUrl);
 }
 for(const ticker of ['MAR','CEG','APP','LITE','CSX','SNPS','MNST','CTAS']){
  const a=spy.tiles.find(t=>t.ticker===ticker),b=qqq.tiles.find(t=>t.ticker===ticker);
  assert.ok(Number.isFinite(a.change));assert.equal(a.change,b.change);
 }
 assert.ok(sectorMembers(null,'XLV',spy).some(t=>t.ticker==='BMY'));
 const sk=soxx.tiles.find(t=>t.securityId==='CUSIP:78392B206');assert.equal(sk.ticker,'SKHY');assert.equal(sk.baselineClose,119.50);assert.equal(sk.priceClose,117.32);
 assert.ok(sk.mappingSourceUrl.includes('depositaryreceipts.citi.com')); assert.ok(sectorMembers(null,'반도체',soxx).some(t=>t.ticker==='SKHY'));
 const altered={...get('SOXX')};altered.tiles=altered.tiles.map(t=>t.securityId==='CUSIP:78392B206'?{...t,value:t.value+1}:t);
 assert.equal(supplementFilingPrices(altered).tiles.find(t=>t.securityId==='CUSIP:78392B206').ticker,null);
 const existing={series:new Map([['SKHY',[{date:'2026-11-27',close:120},{date:'2026-12-29',close:118}]]]),stale:new Set()};
 assert.equal(supplementFilingPrices(get('SOXX'),existing).tiles.find(t=>t.ticker==='SKHY').priceClose,118);
 existing.series.get('SKHY').pop();
 assert.equal(supplementFilingPrices(get('SOXX'),existing).tiles.find(t=>t.ticker==='SKHY').change,null);
});


test('cross-fund close expansion and inactive merger row preserve as-of identity and primary precedence',async()=>{
 const {secFilingView}=await import('../src/market/phase15-sec-annual.mjs');
 const {referenceSecPrices}=await import('../src/market/phase15-sec-price-reference.mjs');
 const {supplementFilingPrices,sectorMembers}=await import('../src/market/phase15-heatmap-followup.mjs');
 const now=new Date('2026-12-31'),get=id=>({...referenceSecPrices(secFilingView(id,{now}),null,'1m',{now}),priceDate:'2026-12-29',baseline:'2026-11-27'});
 const spy=supplementFilingPrices(get('SPY')),qqq=supplementFilingPrices(get('QQQ'));
 for(const ticker of ['CMCSA','REGN','INTU','DASH','ROST','MDLZ','ORLY','ABNB','AEP','PCAR','FAST','BKR','FANG','HONA','PYPL','XEL','ADSK','EXC']){
  const a=spy.tiles.find(t=>t.ticker===ticker),b=qqq.tiles.find(t=>t.ticker===ticker);
  assert.ok(Number.isFinite(a.change));assert.equal(a.change,b.change);
  assert.ok(a.baselinePriceSourceUrl&&b.mappingSourceUrl);
 }
 for(const ticker of ['NBIS','MSTR','PDD','CCEP']){const t=qqq.tiles.find(t=>t.ticker===ticker);assert.ok(Number.isFinite(t.change)&&t.mappingSourceUrl);}
 const bny=spy.tiles.find(t=>t.ticker==='BNY');assert.equal(bny.baselineClose,149.66);assert.equal(bny.priceClose,141.84);
 assert.ok(sectorMembers(null,'XLF',spy).some(t=>t.ticker==='BNY'));
 for(const d of [spy,qqq]){
  const w=d.tiles.find(t=>t.priceUnavailableSourceUrl?.includes('ECA2026-710'));
  assert.ok(w.priceUnavailableSourceUrl.includes('ECA2026-710'));assert.equal(w.change,null);
  assert.equal(d.priceDirections.up+d.priceDirections.down+d.priceDirections.flat+d.priceDirections.missing,d.tiles.length);
 }
 const source={series:new Map([['LOW',[{date:'2026-11-27',close:230},{date:'2026-12-29',close:240}]]]),stale:new Set()};
 assert.equal(supplementFilingPrices(get('SPY'),source).tiles.find(t=>t.ticker==='LOW').priceClose,240);
 source.series.get('LOW').pop();assert.equal(supplementFilingPrices(get('SPY'),source).tiles.find(t=>t.ticker==='LOW').change,null);
});

test('remaining SPY close samples preserve exact filing rows and explicit noncomparison reasons',async()=>{
 const {secFilingView}=await import('../src/market/phase15-sec-annual.mjs');
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const f={...secFilingView('SPY',{now:new Date('2026-12-31')}),priceDate:'2026-12-29',baseline:'2026-11-27',priceMode:'latest-common'};
 const view=supplementFilingPrices(f);
 for(const [ticker,a,b] of [['L',111.34,106.18],['INVH',27.85,27.53],['P',101.46,135.64],['VMRK',65.56,68.08],['PNR',73.41,66.35]]){
  const t=view.tiles.find(t=>t.ticker===ticker);
  assert.equal(t.baselineClose,a);assert.equal(t.priceClose,b);assert.ok(t.mappingSourceUrl&&t.priceSourceUrl);
 }
 const exclusions=view.tiles.filter(t=>t.priceUnavailableReason);
 assert.equal(exclusions.length,7);
 assert.match(exclusions.find(t=>t.ticker==='IP').priceUnavailableReason,/DS Smith/);
 assert.ok(exclusions.every(t=>!Number.isFinite(t.change)&&t.priceUnavailableSourceUrl));
 assert.equal(exclusions.find(t=>t.line===596).priceUnavailableLabel,'공시 근거');
 const invalid={...f,tiles:f.tiles.map(t=>t.line===125?{...t,value:t.value+1}:t)};
 assert.ok(!supplementFilingPrices(invalid).tiles.find(t=>t.line===125).priceUnavailableReason);
});

test('sector coverage uses existing same-window SEC closes, identifies distinct classification and never fills absent prices with zero',async()=>{
 const {sectorPriceCoverage,sectorSnapshot,sectorMembers,SPY_SECONDARY_ROSTER}=await import('../src/market/phase15-heatmap-followup.mjs');
 assert.equal(SPY_SECONDARY_ROSTER.oldTickerMatches+SPY_SECONDARY_ROSTER.additionTickerMatches+SPY_SECONDARY_ROSTER.renamedTickerMatches+SPY_SECONDARY_ROSTER.unresolved.length,SPY_SECONDARY_ROSTER.count);assert.equal(SPY_SECONDARY_ROSTER.matchedWeight,100);
 const tiles=[{ticker:'MSTR',category:'equity',weight:3,change:10,baselineClose:100,priceClose:110},{ticker:'NBIS',category:'equity',weight:1,change:-5,baselineClose:100,priceClose:95},{ticker:'TRI',category:'equity',weight:2,change:2,baselineClose:100,priceClose:102},{ticker:'PYPL',category:'equity',weight:1,change:4,baselineClose:100,priceClose:104}];
 const data={compositionScope:'sec-filing',priceMode:'latest-common',date:'2026-09-30',baseline:'2026-11-27',priceDate:'2026-12-29',tiles};
 const snap=sectorSnapshot('QQQ',null,'1m',data.priceDate,data.baseline);
 const result=sectorPriceCoverage(snap,data);
 assert.equal(result.rows.find(r=>r.code==='기술').estimate,10);
 assert.equal(result.rows.find(r=>r.code==='통신').estimate,-5);
 assert.equal(result.rows.find(r=>r.code==='산업재').estimate,2);
 assert.deepEqual(result.unassigned.map(t=>t.ticker),['PYPL']);
 assert.equal(result.ambiguous.length,0);
 const partial=sectorPriceCoverage(snap,{...data,tiles:[...tiles,{ticker:'AAPL',category:'equity',weight:1,change:null}]});
 assert.equal(partial.rows.find(r=>r.code==='기술').estimate,null);
 assert.equal(partial.rows.find(r=>r.code==='기술').known,1);
 assert.equal(sectorPriceCoverage(snap,{...data,baseline:'2026-09-29'}).rows.find(r=>r.code==='기술').estimate,null);
 assert.equal(sectorPriceCoverage({...snap,rows:snap.rows.map(r=>r.code==='기술'?{...r,change:0}:r)},data).rows.find(r=>r.code==='기술').displayChange,0);
 assert.equal(sectorMembers(snap,'통신',data)[0].ticker,'NBIS');
});

test('secondary holdings and October Nasdaq event preserve prior price coverage and use existing closes',async()=>{
 const {FUND_SECONDARY_ROSTERS,QQQ_OCT_CHANGE,qqqIndexAdditionPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 for(const r of Object.values(FUND_SECONDARY_ROSTERS)){assert.equal(r.oldTickerMatches+r.additionTickerMatches,r.tickerCount);assert.equal(r.tickerCount+r.otherPositions,r.count);assert.ok(r.matchedWeight<=100);}
 const rows=qqqIndexAdditionPrices(null,'2026-12-22','2026-12-29',QQQ_OCT_CHANGE);
 assert.equal(rows[0].ticker,'MRNA');assert.equal(rows[0].close,251);assert.ok(Math.abs(rows[0].change-(251/249.31-1)*100)<1e-9);
 assert.equal(qqqIndexAdditionPrices(null,'2026-12-22','2026-12-30',QQQ_OCT_CHANGE)[0].close,null);
 assert.equal(qqqIndexAdditionPrices(null,'2026-12-22','2026-12-29').length,5);
});
test('BofA reports retain sample and inferred week dates without inventing later amounts',async()=>{
 const {BOFA_CLIENT_FLOW,CNN_BENZINGA_HISTORY}=await import('../src/market/phase15-use-followup.mjs');
 assert.equal(BOFA_CLIENT_FLOW.institutional,6.1);assert.equal(BOFA_CLIENT_FLOW.retail,-2.1);assert.ok(BOFA_CLIENT_FLOW.periodInferred);assert.equal(BOFA_CLIENT_FLOW.direction.retail,'sell');assert.equal(BOFA_CLIENT_FLOW.direction.value,undefined);
 assert.equal(CNN_BENZINGA_HISTORY.points.filter(r=>r.date===r.published).length,1);assert.equal(CNN_BENZINGA_HISTORY.points.find(r=>r.date===r.published).date,'2026-11-10');
});

test('official SPY symbol changes correct exact historical filing rows without mixing pre-event periods',async()=>{
 const {secFilingView}=await import('../src/market/phase15-sec-annual.mjs');
 const {supplementFilingPrices,sectorMembers,SPY_SYMBOL_CHANGES,SPY_SECONDARY_ROSTER}=await import('../src/market/phase15-heatmap-followup.mjs');
 const f={...secFilingView('SPY',{now:new Date('2026-12-31')}),priceDate:'2026-12-29',baseline:'2026-11-27',priceMode:'latest-common'};
 const v=supplementFilingPrices(f);
 assert.equal(v.priceCount,472);assert.equal(v.tiles.length,504);
 const e=v.tiles.find(t=>t.line===252),sk=v.tiles.find(t=>t.line===495);
 assert.equal(e.ticker,'ECHO');assert.equal(e.formerTicker,'SATS');assert.equal(e.baselineClose,88.77);assert.equal(e.priceClose,101.77);assert.ok(e.change>0);
 assert.equal(sk.ticker,'SKYD');assert.equal(sk.baselineClose,6.62);assert.equal(sk.priceClose,8.68);assert.equal(sk.formerTicker,'PSKY');
 assert.ok(sectorMembers(null,'XLC',v).some(t=>t.ticker==='ECHO'));assert.ok(sectorMembers(null,'XLC',v).some(t=>t.ticker==='SKYD'));
 const p=supplementFilingPrices({...f,baseline:'2026-10-01'},{series:new Map([['SKYD',[{date:'2026-10-01',close:6},{date:'2026-12-29',close:8}]]]),stale:new Set()});
 assert.equal(p.tiles.find(t=>t.line===495).change,null);
 const primary={series:new Map([['ECHO',[{date:'2026-11-27',close:90},{date:'2026-12-29',close:100}]]]),stale:new Set()};
 assert.equal(supplementFilingPrices(f,primary).tiles.find(t=>t.line===252).priceClose,100);
 const wrong={...f,priceDate:'2026-12-30',tiles:f.tiles.map(t=>t.line===252?{...t,ticker:'SATS',change:1,baselineClose:90,priceClose:91}:t)};
 assert.equal(supplementFilingPrices(wrong).tiles.find(t=>t.line===252).change,null);
 const altered={...f,tiles:f.tiles.map(t=>t.line===252?{...t,shares:t.shares+1}:t)};
 assert.equal(supplementFilingPrices(altered).tiles.find(t=>t.line===252).ticker,null);
 assert.equal(SPY_SYMBOL_CHANGES.length,2);assert.equal(SPY_SECONDARY_ROSTER.unresolved.length,1);
});
test('OEM inventory and uncertain CNN close remain separately qualified',async()=>{
 const {PC_OEM_INVENTORY,CNN_PENDING_CLOSE,CNN_CLOSE_REFERENCE}=await import('../src/market/phase15-use-followup.mjs');
 assert.equal(PC_OEM_INVENTORY.rows.length,3);assert.equal(PC_OEM_INVENTORY.asOf,'2026-09-30');assert.equal(PC_OEM_INVENTORY.total,645.4);
 assert.ok(Math.abs(PC_OEM_INVENTORY.rows.reduce((a,r)=>a+r.value,0)-645.4)<.1);assert.equal(PC_OEM_INVENTORY.rows[0].priorDays,null);
 assert.equal(CNN_PENDING_CLOSE.sources.length,7);assert.equal(CNN_CLOSE_REFERENCE.asOf,'2026-12-29');assert.ok(CNN_PENDING_CLOSE.kind.includes('미대조'));
});

test('CCIR H100 executed medians remain a distinct sparse dated source series',async()=>{
 const {GPU_EXECUTED_ROLLING,GPU_PUBLIC_MONTHS,GPU_RETAIL_OFFER_REFERENCE}=await import('../src/market/phase15-use-followup.mjs');
 assert.deepEqual(GPU_EXECUTED_ROLLING.points.map(r=>[r.date,r.value,r.sample]),[['2026-11-07',27682,6],['2026-11-09',27682,6],['2026-11-16',27682,6],['2026-11-29',28500,8],['2026-12-13',27999,9],['2026-12-20',28500,8],['2026-12-27',28500,8]]);
 assert.ok(GPU_EXECUTED_ROLLING.points.every(r=>r.url.startsWith('https://')));
 assert.equal(GPU_EXECUTED_ROLLING.points.at(-1).published,null);assert.ok(GPU_EXECUTED_ROLLING.method.includes('표본 중복'));
 assert.equal(GPU_PUBLIC_MONTHS.length,11);assert.equal(GPU_RETAIL_OFFER_REFERENCE.ebayUsed,52000);
});

test('GPU Sold reported trade sample summaries are disjoint monthly samples, not a daily price or a CCIR extension',async()=>{
 const {GPU_SOLD_SAMPLE_MONTHS:g,GPU_EXECUTED_ROLLING:r,GPU_PUBLIC_MONTHS:m}=await import('../src/market/phase15-use-followup.mjs');
 assert.deepEqual(g.points.map(p=>[p.month,p.date,p.value,p.sample]),[['2026-08','2026-08-07',25445,2],['2026-09','2026-09-20',28500,2],['2026-10','2026-10-26',29280,2],['2026-11','2026-11-20',30000,3],['2026-12','2026-12-01',25880,1]]);
 assert.equal(g.points.reduce((n,p)=>n+p.sample,0),g.sample);assert.equal(g.sample,10);assert.equal(g.latest.date,g.last);assert.equal(g.latest.value,25880);
 assert.match(g.note,/개별 eBay 원거래 미대조.*CCIR 이동 집계와 합산 금지.*일별 시장 시세 아님/);
 assert.equal(g.url,'https://gpusold.com/gpu/h100-80');assert.equal(r.points.length,7);assert.equal(m.length,11);
 const ui=readFileSync('src/ui/phase15-tracker-layout.mjs','utf8');
 const block=ui.split('const sold=GPU_SOLD_SAMPLE_MONTHS')[1].split('card.append(soldDetail)')[0];
 assert.match(block,/points:sold.points.*connect:false/);assert.match(block,/월 마지막 확인 거래일/);assert.match(block,/sold.kind/);assert.match(block,/sold.note/);assert.match(block,/sold.url/);
});

test('historical public observations keep missing dates and explicit report limitations',async()=>{
 const {CNN_BENZINGA_HISTORY,GPU_EXECUTED_ROLLING}=await import('../src/market/phase15-use-followup.mjs');
 const oct=CNN_BENZINGA_HISTORY.points.filter(r=>r.date.startsWith('2026-10'));
 assert.deepEqual(oct.map(r=>r.date.slice(8)),['01','02','05','06','07','08','09','12','13','14','15','16','19','20','21','22','23','26','27','28','29','30']);
 assert.ok(GPU_EXECUTED_ROLLING.points[0].basis.includes('11/2'));
 assert.ok(GPU_EXECUTED_ROLLING.points[2].basis.includes('80GB 표기 생략'));
 assert.ok(GPU_EXECUTED_ROLLING.points.every((r,i,a)=>!i||r.date>a[i-1].date));
});

test('official November NDX P/E is dated while adviser and forward growth references remain separate',async()=>{
 const {NASDAQ_NTM,NDX_BOYCE_PE,NDX_NTM_EARNINGS_FORECAST}=await import('../src/market/phase15-use-followup.mjs');
 const n=NASDAQ_NTM.find(r=>r.date==='2026-11-20');
 assert.equal(n.value,16.75);assert.equal(n.published,'2026-11-26');assert.equal(n.average,null);
 assert.equal(NDX_BOYCE_PE.lastDate,null);assert.equal(NDX_BOYCE_PE.lastValue,17.3);
 assert.equal(NDX_NTM_EARNINGS_FORECAST.asOf,null);assert.equal(NDX_NTM_EARNINGS_FORECAST.value,43);
});

test('BofA client observations retain separate weekly and YTD bases, Lipper revisions stay separate',async()=>{
 const {BOFA_CLIENT_FLOW:r,LIPPER_US_EQUITY:l}=await import('../src/market/phase15-use-followup.mjs');
 assert.equal(r.weekly.weekEnding,'2026-12-11');assert.equal(r.weekly.published,'2026-12-17');assert.ok(r.weekly.periodInferred);
 assert.deepEqual([r.weekly.retail,r.weekly.institutional],[-5,-2.1]);
 assert.equal(r.ytd.reportDate,'2026-12-22');assert.deepEqual([r.ytd.retail,r.ytd.institutional],[-34.06,-28.12]);assert.match(r.ytd.basis,/연간 확정값 아님/);
 assert.equal(l.points.find(x=>x.date==='2026-07-15').value,-4.8);assert.equal(l.otherVintages.find(x=>x.date==='2026-07-15').value,-4.18);
 assert.equal(l.points.find(x=>x.date==='2026-06-24').value,-3.53);assert.equal(l.otherVintages.find(x=>x.date==='2026-06-24').value,-3.47);
});

test('CDX public transaction medians preserve maturity and unit boundaries',async()=>{
 const {CDX_MATTERFACT_HISTORY:r,CDX_TERMINALFIN}=await import('../src/market/phase15-use-followup.mjs');
 assert.equal(r.published,'2026-11-20');assert.equal(r.ig.unit,'bp');assert.equal(r.hy.unit,'가격 포인트');
 for(const [kind,counts] of [['ig',[23,2,3]],['hy',[22,2,3]]]){
  const s=r[kind].series;assert.deepEqual(s.map(x=>x.maturity),['2030-12','2031-06','2031-12']);assert.deepEqual(s.map(x=>x.points.length),counts);
  for(const x of s)assert.ok(x.points.every((p,i)=>p.date<=r.asOf&&(!i||p.date>x.points[i-1].date)&&Number.isFinite(p.value)));
 }
 assert.deepEqual(r.ig.series[2].points.map(x=>x.value),[56.3,58.3,64.2]);assert.deepEqual(r.hy.series[2].points.map(x=>x.value),[106.8,106.53,104.72]);
 assert.equal(r.ig.series[2].latestSample,656);assert.equal(CDX_TERMINALFIN.asOf,'2026-12-29');assert.match(r.basis,/공식 종가 아님/);
});

test('public reported HBM range, five-year PE comparator and intraday CNN stay separate from primary series',async()=>{
 const {HBM_LTA_RANGE_REFERENCE:h,NDX_SIGNAL_FRESCO_PE:n,CNN_PENDING_CLOSE:c,CNN_BENZINGA_HISTORY:b,LIPPER_US_EQUITY:l}=await import('../src/market/phase15-use-followup.mjs');
 assert.deepEqual([h.low,h.high],[370,510]);assert.equal(h.asOf,null);assert.equal(h.published,'2026-08-31');assert.equal(h.value,undefined);
 assert.equal(n.asOf,'2026-11-03');assert.equal(n.published,'2026-11-23');assert.equal(n.peakDate,null);assert.equal(n.averageYears,5);assert.deepEqual([n.value,n.peak,n.average],[19,25.3,24.2]);
 const intraday=c.sources.find(x=>x.source==='Finhacker');assert.equal(intraday.observedAt,'2026-12-30T11:24:00-05:00');assert.match(intraday.basis,/마감값 아님/);assert.ok(!b.points.some(x=>x.date===c.asOf));
 assert.equal(l.points.find(x=>x.date==='2026-06-17').value,38.37);assert.equal(l.otherVintages.find(x=>x.date==='2026-06-17').value,37.63);
});

test('extended public dated history uses first observed report and retains later differences',async()=>{
 const {CNN_BENZINGA_HISTORY:b,CNN_PENDING_CLOSE:c,LIPPER_US_EQUITY:l}=await import('../src/market/phase15-use-followup.mjs');
 assert.equal(b.points[0].date,'2026-06-03');assert.match(b.points.find(x=>x.date==='2026-09-11').basis,/9\/15 수정/);
 assert.deepEqual(b.points.slice(67,79).map(x=>x.date),['2026-09-11','2026-09-14','2026-09-15','2026-09-16','2026-09-17','2026-09-18','2026-09-21','2026-09-22','2026-09-23','2026-09-24','2026-09-25','2026-09-28']);
 assert.equal(c.sources.find(x=>x.source==='FearGreedFlow').value,44.4);
 assert.match(c.sources.find(x=>x.source==='FearGreedFlow').basis,/최종 시각 미확인/);
 assert.ok(!b.points.some(x=>x.date===c.asOf));
 assert.deepEqual(l.otherVintages.filter(x=>x.date==='2026-03-25').map(x=>x.value),[36.95,36.94]);
 assert.equal(l.points.find(x=>x.date==='2026-04-01').value,7.05);assert.equal(l.otherVintages.find(x=>x.date==='2026-04-01').value,5.42);
 assert.ok(l.points.every((x,i,a)=>x.date<=x.published&&(!i||((Date.parse(x.date)-Date.parse(a[i-1].date))/86400000===7))));
 assert.equal(l.points[0].date,'2026-01-07');assert.equal(l.points.at(-1).date,'2026-12-23');assert.equal(l.points.length,51);
 assert.deepEqual(l.otherVintages.filter(x=>x.date==='2026-01-07').map(x=>x.value),[-26.02,-25.89]);assert.match(l.points[7].basis,/지역별/);
 assert.ok(!l.points.some(x=>x.date==='2026-12-30'));
});

test('new partial report vintages and precision preserve date conflicts and distinct bases',async()=>{
 const {CNN_BENZINGA_HISTORY:b,NDX_Q2_EARNINGS_RELEASES:q,BOFA_CLIENT_FLOW:f}=await import('../src/market/phase15-use-followup.mjs');
 assert.equal(b.excluded.date,'2026-08-14');assert.ok(!b.points.some(p=>p.date===b.excluded.date));assert.ok(b.points.find(p=>p.date==='2026-08-17').breakBefore);
 assert.equal(b.points.find(p=>p.date==='2026-09-08').value,40.5);
 assert.deepEqual(q.map(p=>[p.asOf,p.published,p.growth,p.consensus]),[[null,'2026-08-12',75.1,28.9],['2026-08-31','2026-09-10',78,null]]);
 assert.deepEqual(f.ytd.breakdown.retail,{stock:-78.11,etf:44.06});assert.deepEqual(f.ytd.breakdown.institutional,{stock:-65.24,etf:37.12});
 assert.deepEqual(f.ytd.weeklyTotal,{weekEnding:'2026-12-18',stock:-6.5,etf:-4.5});assert.equal(f.ytd.weeklyTotal.retail,undefined);
});

test('new dated observations distinguish forecasts, breadth and repeated rolling prints',async()=>{
 const {PENSION_NOVEMBER_REPORT:p,NDX_Q3_BREADTH:n,GPU_EXECUTED_ROLLING:g,CNN_BENZINGA_HISTORY:c,CTA_PUBLIC_REFERENCE:a}=await import('../src/market/phase15-use-followup.mjs');
 assert.deepEqual([p.publishedOn,p.target,p.value,p.modelAsOf],['2026-11-26','2026-11-30',15.5,null]);assert.match(p.kind,/추정/);
 assert.deepEqual([n.published,n.asOf,n.earningsGrowth,n.lossMakingShare,n.consecutiveQuarters15Plus],['2026-12-03',null,53,4,14]);
 const old=g.points.find(x=>x.date==='2026-11-29');assert.equal(old.corroboration.published,'2026-12-07');assert.equal(old.corroboration.through,'2026-11-28');assert.ok(!g.points.some(x=>x.date==='2026-12-07'));
 assert.deepEqual([a.points[0].date,a.points[0].weekly,a.points[0].monthly,a.points[0].modelAsOf],['2026-09-29',5.68,3.9,null]);
 assert.equal(c.points.find(x=>x.date==='2026-08-10').value,64.43);assert.equal(c.points[0].date,'2026-06-03');
});

test('new dated secondary observations preserve distinct units, provisional data and forecast revisions',async()=>{
 const {CNN_BENZINGA_HISTORY:b,CNN_PENDING_CLOSE:c,GPU_EXECUTED_ROLLING:g,PENSION_REVISION_REFERENCE:p,CTA_PUBLIC_REFERENCE:a,CDX_TERMINALFIN:t}=await import('../src/market/phase15-use-followup.mjs');
 assert.equal(b.points.filter(x=>x.date<'2026-07-23').length,33);
 assert.deepEqual(b.points.slice(15,33).map(x=>x.value),[24.8,26.5,31.3,32,31.9,45,43.5,42.3,47.3,49.5,44,43.3,46.3,41.8,37.1,37.6,41.1,43]);
 assert.equal(c.sources.find(x=>x.source==='FGScore').marketTimestamp,'2026-12-30T16:56:00-05:00');assert.ok(!b.points.some(x=>x.date===c.asOf));
 assert.deepEqual([g.askComparison.asOf,g.askComparison.value,g.askComparison.executedMedian,g.askComparison.sample,g.askComparison.later.value],['2026-12-23',53500,28500,null,52000]);assert.ok(!g.points.some(x=>x.date===g.askComparison.asOf));
 assert.equal(p.priorBreakdown.monthly+p.priorBreakdown.quarterly,p.prior);assert.equal(p.latestDirection.amounts,null);assert.equal(p.target,'2026-12-31');
 assert.deepEqual([a.latestRange.target,a.latestRange.low,a.latestRange.high],['2027-01-04',13,21]);assert.equal(a.latestRange.reportDate,null);assert.equal(a.points.length,5);
 assert.match(t.kind,/명목금액 가중/);assert.match(readFileSync(new URL('../src/ui/phase15-tracker-layout.mjs',import.meta.url),'utf8'),/동일 12\/31 목표일 전망치 개정/);
});

test('latest DRAM session, dated NAND public points and reused Goldman forecast keep distinct vintages',async()=>{
 const {DRAM_LATEST_PUBLIC:d}=await import('../src/ui/phase15-tracker-layout.mjs');
 const {CTA_CORROBORATED_REFERENCE:a,ctaComparablePoints,PENSION_MID_REVISION:p}=await import('../src/market/phase15-use-followup.mjs');
 const {GS_FLOW}=await import('../src/market/phase15-public-gap-followup.mjs');
 assert.deepEqual([d.asOf,d.value,d.change,d.prior.value],['2026-12-31T11:00:00+08:00',47.729,-1.38,48.398]);
 const [dram,nand]=chipPriceViews('3y');assert.equal(dram.points.filter(x=>x.date===d.date).length,1);
 assert.equal(d.prior.prior.value,49.141);assert.equal(dram.points.filter(x=>x.date==='2026-12-30').length,1);assert.equal(dram.points.find(x=>x.date==='2026-12-30').value,48.398);
 assert.equal(dram.points.find(x=>x.date==='2026-12-04').value,57.833);
 assert.deepEqual(nand.points.slice(0,6).map(x=>x.value),[19.883,19.396,18.833,18.592,16.883,16.152]);
 assert.ok(!nand.points.some(x=>x.date==='2026-11-09'));assert.match(nand.note,/충돌/);
 assert.equal(ctaComparablePoints().length,10);assert.deepEqual([a.date,a.modelAsOf,a.weekly,a.monthly],['2026-12-22','2026-12-18',GS_FLOW.ctaWeek,GS_FLOW.ctaMonth]);
 assert.deepEqual([p.date,p.value,p.target,p.alternate.date,p.alternate.value],['2026-12-18',32,'2026-12-31','2026-12-17',83]);
 assert.match(p.kind,/추정/);assert.match(p.alternate.kind,/추정/);
});


test('earlier CTA reports omit unavailable monthly values and keep independent GPU and NDX benchmarks',async()=>{
 const {CTA_EARLIER_REPORTS,ctaComparablePoints,ctaForecastSeries,GPU_DIRECT_OFFER:g,NDX_KRUNGSRI_EPS:n}=await import('../src/market/phase15-use-followup.mjs');
 assert.deepEqual(CTA_EARLIER_REPORTS.map(r=>[r.date,r.weekly,r.monthly]),[['2026-04-14',43.5,61],['2026-04-21',20,null],['2026-05-27',0.9,2.4],['2026-06-30',-5.19,null]]);
 assert.equal(CTA_EARLIER_REPORTS[1].approximate,true);assert.match(CTA_EARLIER_REPORTS[2].basis,/불일치/);
 assert.ok(CTA_EARLIER_REPORTS.every(r=>r.kind.includes('추정')&&r.url.startsWith('https://www.tickmill.com/')));
 const points=ctaComparablePoints();assert.equal(ctaForecastSeries(points,'weekly').length,10);assert.equal(CTA_EARLIER_REPORTS[0].modelAsOf,'2026-04-13');assert.equal(ctaForecastSeries(points,'monthly').length,8);assert.ok(ctaForecastSeries(points,'monthly').every(r=>Number.isFinite(r.value)));
 assert.deepEqual([g.asOf,g.value,g.condition],['2026-12-30',20117.67,null]);assert.match(g.kind,/호가/);
 assert.deepEqual([n.asOf,n.publishedMonth,...n.points.map(r=>r.value)],['2026-05-31','2026-06',23.18,13.5]);assert.ok(n.points.every(r=>r.estimate));
});

test('new public historical observations retain report date, product basis and gaps',async()=>{
 const {CNN_BENZINGA_HISTORY:b,HBM_LTA_RANGE_REFERENCE:h,HBM_SPOT_REPORT:s,MEMORY_WIP_REPORT:w,NDX_Q3_PRESEASON:n}=await import('../src/market/phase15-use-followup.mjs');
 assert.deepEqual(b.points.slice(0,15).map(x=>x.value),[54,42.1,40.1,33.5,27.6,29.7,34,40.9,39.3,32.7,37.3,34.7,27.5,25.9,25.5]);
 assert.ok(!b.points.some(x=>x.date==='2026-06-04'));assert.ok(b.points.find(x=>x.date==='2026-06-05').breakBefore);
 assert.deepEqual([s.asOf,s.published,s.value], [null,'2026-08-31',2100]);assert.deepEqual(h.originalKRW,[500000,700000]);assert.equal(h.asOf,null);assert.match(s.basis,/시계열과 분리/);
 assert.deepEqual(w.rows.map(x=>[x.wip,x.wipChange]),[[29.71,35],[11.08,20]]);assert.equal(w.rows[1].total,undefined);assert.match(w.basis,/완제품 물량/);
 assert.deepEqual([n.asOf,n.published,n.epsGrowthApprox],[null,'2026-10-16',41]);assert.match(n.kind,/추정/);
});

test('Hansuk/Muse usability: QQQ uses exact-period sector ETF proxy only; SPCX reuses reported close facts',async()=>{
 const {sectorSnapshot,publicWatchClosePoints}=await import('../src/market/phase15-heatmap-followup.mjs');
 const series=new Map([['XLK',[{date:'2026-06-29',close:100},{date:'2026-12-29',close:120}]]]);
 const snap=(stale,baseline)=>sectorSnapshot('QQQ',{series,stale},'6m','2026-12-29',baseline).rows[0];
 assert.equal(snap(new Set(),'2026-06-29').change,20);
 assert.equal(snap(new Set(),'2026-06-30').change,null);
 assert.equal(snap(new Set(['XLK']),'2026-06-29').change,null);
 const rows=publicWatchClosePoints('SPCX');
 assert.equal(rows.length,4);
 assert.deepEqual(rows.map(p=>p.date),['2026-11-27','2026-12-22','2026-12-28','2026-12-29']);
 assert.ok(rows.every(p=>p.kind==='보고'&&p.sourceUrl.startsWith('https://')));
 assert.equal(rows.at(-1).value,154.5);
});

test('QQQ retrospective June-to-December close facts reuse existing endpoints, not a historic roster or sector return',async()=>{
 const {secFilingView}=await import('../src/market/phase15-sec-annual.mjs');
 const {referenceSecPrices}=await import('../src/market/phase15-sec-price-reference.mjs');
 const {supplementFilingPrices,sectorPriceCoverage,sectorSnapshot}=await import('../src/market/phase15-heatmap-followup.mjs');
 const now=new Date('2026-12-31T00:00:00Z');
 const base={...referenceSecPrices(secFilingView('QQQ',{now}),null,'6m',{now}),baseline:'2026-06-29',priceDate:'2026-12-29'};
 const result=supplementFilingPrices(base);
 assert.equal(result.priceCount,88);
 assert.equal(result.tiles.length,101);
 assert.ok(Math.abs(result.knownWeight-55.74088402115199)<1e-9);
 const mu=result.tiles.find(t=>t.ticker==='MU');
 assert.equal(mu.baselineClose,1145.28);assert.equal(mu.priceClose,712.35);
 assert.equal(mu.change,(712.35/1145.28-1)*100);
 assert.match(mu.baselinePriceSourceUrl,/finance.yahoo.com/);
 assert.match(mu.priceSourceUrl,/stockanalysis.com/);
 assert.match(mu.priceEvidence,/사후 비교/);
 const spcx=result.tiles.find(t=>t.ticker==='SPCX');assert.equal(spcx.baselineClose,164.19);assert.equal(spcx.priceClose,154.5);
 const qcom=result.tiles.find(t=>t.ticker==='QCOM');assert.equal(qcom.baselineClose,188.72);assert.equal(qcom.priceClose,163.08);
 assert.match(qcom.baselinePriceSourceUrl,/quantellect.ai/);assert.match(qcom.priceSourceUrl,/investor.qualcomm.com/);
 const hona=result.tiles.find(t=>t.ticker==='HONA'),hon=result.tiles.find(t=>t.ticker==='HON');
 assert.equal(hona.baselineClose,220.19);assert.equal(hona.priceClose,172.93);
 assert.match(hona.baselinePriceSourceUrl,/reuters.com/);
 assert.equal(hon.baselineClose,227.8);assert.equal(hon.priceClose,236.18);
 const ccep=result.tiles.find(t=>t.ticker==='CCEP');assert.equal(ccep.baselineClose,101.38);assert.equal(ccep.priceClose,116.91);
 const remaining=result.tiles.filter(t=>!Number.isFinite(t.change));
 assert.deepEqual(remaining.filter(t=>!t.priceUnavailableReason).map(t=>t.ticker).sort(),['AAPL','AMZN','AVGO','COST','GOOGL','LIN','META','MSFT','NVDA','PLTR','TSLA','WMT']);
 assert.equal(remaining.filter(t=>t.priceUnavailableReason).length,1);
 assert.match(remaining.find(t=>t.priceUnavailableReason).priceUnavailableReason,/거래 종료/);
 assert.equal(supplementFilingPrices({...base,baseline:'2026-06-28'}).priceCount,0);
 assert.equal(supplementFilingPrices({...base,priceDate:'2026-12-30'}).priceCount,0);
 assert.equal(supplementFilingPrices({...base,version:'different'}).priceCount,0);
 const primary={series:new Map([['MU',[{date:'2026-06-29',close:1000},{date:'2026-12-29',close:800}]]]),stale:new Set(),generatedOn:'2026-12-30'};
 assert.equal(supplementFilingPrices(base,primary).tiles.find(t=>t.ticker==='MU').priceClose,800);
 primary.series.get('MU').pop();assert.equal(supplementFilingPrices(base,primary).tiles.find(t=>t.ticker==='MU').change,null);
 const snapshot=sectorSnapshot('QQQ',null,'6m',base.priceDate,base.baseline);
 assert.ok(sectorPriceCoverage(snapshot,result).rows.every(r=>r.estimate===null));
 assert.match(readFileSync('src/ui/phase15-overview-ui.mjs','utf8'),/사후 비교 · 당시 구성\/ETF 수익률 아님/);
});

test('newer CNN after-hours observation does not promote a disputed daily close',async()=>{
 const {SENTIMENT_PUBLIC:s,CNN_PENDING_CLOSE:p,CNN_CLOSE_REFERENCE:c,CNN_BENZINGA_HISTORY:b}=await import('../src/market/phase15-use-followup.mjs');
 const now=s.cnn_fear_greed;
 assert.deepEqual([now.date,now.value,now.prior,now.observedAt],['2026-12-30',44,49,'2026-12-30T18:59:00-05:00']);
 assert.match(now.kind,/마감 미확정/);
 assert.equal(p.sources.find(x=>x.source==='The Stock Check').value,49);
 assert.equal(p.sources.find(x=>x.source==='The Papermates').value,44);
 assert.equal(p.sources.find(x=>x.source==='The Stock Check 마감 해설').value,44);
 assert.equal(c.points.length,9);assert.equal(b.points.length,143);
 assert.ok(c.points.every(x=>x.date<p.asOf)&&b.points.every(x=>x.date<p.asOf));
});

test('unchanged Q3 cohort facts are rechecked with current membership date, not an annual forecast',async()=>{
 const {NDX_Q3_REFERENCE:r}=await import('../src/market/phase15-public-gap-followup.mjs');
 assert.deepEqual([r.asOf,r.membershipAsOf,r.checkedOn,r.margin,r.revenue,r.marginSample,r.revenueSample,r.total],['2026-09-30','2026-12-30','2026-12-31',22.7,22.3,88,87,99]);
});

test('latest Yahoo VIX close is a dated report; prior close is comparable and no CNN estimate is promoted',async()=>{
 const {SENTIMENT_PUBLIC:s}=await import('../src/market/phase15-use-followup.mjs');
 assert.deepEqual([s.vix.date,s.vix.value,s.vix.priorDate,s.vix.prior,s.vix.kind],['2026-12-30',16.82,'2026-12-29',15.55,'보고']);
 assert.equal(Math.round((s.vix.value-s.vix.prior)*100),127);
 assert.equal(s.vix.observedAt,'2026-12-30T15:15:01-06:00');
 assert.match(s.vix.url,/finance.yahoo.com/);
 assert.match(s.cnn_fear_greed.kind,/마감 미확정/);
});

test('Alternative.me dated page report reuses B250 evidence without overriding owner data or immutable receipt',async()=>{
 const {FNG_PUBLIC,FNG_DISPLAY_PUBLIC:f,appendFngDisplayPoints}=await import('../src/market/phase15-fng-public-reference.mjs');
 const {SENTIMENT_PUBLIC:s}=await import('../src/market/phase15-use-followup.mjs');
 const {dashboardReference}=await import('../src/market/phase15-dashboard-reference.mjs');
 assert.equal(FNG_PUBLIC.asOf,'2026-12-29');assert.equal(FNG_PUBLIC.value,12);assert.equal(FNG_PUBLIC.accountWrites,0);
 assert.equal(s.fear_greed,f);
 assert.deepEqual(f.points.map(r=>[r.date,r.value]),[['2026-12-28',13],['2026-12-29',12],['2026-12-30',10],['2026-12-31',19]]);
 const prev=Object.freeze([Object.freeze({date:'2026-12-29',value:12})]);
 const added=appendFngDisplayPoints(prev);
 assert.equal(prev.length,1);assert.deepEqual(added.map(r=>r.value),[12,10,19]);assert.deepEqual(appendFngDisplayPoints(added),added);
 const conflict=[{date:'2026-12-30',value:11}];assert.equal(appendFngDisplayPoints(conflict)[0],conflict[0]);
 assert.deepEqual(appendFngDisplayPoints(prev,[{id:'fear_greed',asOf:'2026-12-30',state:'revision'}]).map(r=>r.value),[12,19]);
 const r=dashboardReference({id:'fear_greed',rows:[]},'1m');assert.equal(r.asOf,'2026-12-31');assert.equal(r.change,9);assert.equal(r.points.length,4);assert.match(r.note,/API 원행\/계정 저장 확인 아님/);
 assert.equal(dashboardReference({id:'fear_greed',rows:prev},'1m'),null);
});
test('ICI combined flow estimate is a separate five-week publication vintage, not ETF issuance or institutional trades',async()=>{
 const {ICI_DOMESTIC:etf,ICI_COMBINED_DOMESTIC:r}=await import('../src/market/phase15-public-gap-followup.mjs');
 const {LIPPER_US_EQUITY:l}=await import('../src/market/phase15-use-followup.mjs');
 assert.equal(r.published,'2026-12-30');assert.equal(r.kind,'추정/공개 발표');
 assert.deepEqual(r.points.map(p=>p.date),etf.points.map(p=>p.date));
 assert.deepEqual(r.points.map(p=>p.value),[-.639,7.038,1.784,-4.113,21.117]);
 assert.equal(etf.points.at(-1).value,50.501);assert.equal(l.points.at(-1).value,34.45);assert.match(r.note,/기관 실제 순매매 아님.*합산하지 않음/);
 const ui=readFileSync('src/ui/phase15-tracker-layout.mjs','utf8');assert.match(ui,/iciDetail=details\(/);assert.match(ui,/card.append\(iciDetail\)/);
});

test('BNP public P/E table uses only confirmed valuation dates and keeps fifteen-year reference separate',async()=>{
 const {BNP_FORWARD_PE_REFERENCE:b}=await import('../src/market/phase15-public-gap-followup.mjs');
 assert.deepEqual(b.tablePoints.map(r=>[r.date,r.value]),[['2024-10-07',26.70],['2026-03-16',23.92],['2026-11-26',19.30]]);
 assert.deepEqual([b.monthOnly.month,b.monthOnly.date,b.monthOnly.value],['2025-06',null,27.31]);
 assert.equal(b.ntm.asOf,null);assert.equal(b.ntm.averageYears,15);
 assert.deepEqual(b.ntm.ndx,{value:17.5,average:20.8});assert.deepEqual(b.ntm.sox,{value:13.1,average:17.9});
 assert.ok(b.tablePoints.every(r=>r.url.includes('#page=')));
 const ui=readFileSync('src/ui/phase15-tracker-layout.mjs','utf8');
 assert.match(ui,/points:b.tablePoints.*connect:false/);
 assert.match(ui,/15년 평균.*num\(v.average\)/);
 assert.match(ui,/정확한 평가일 미확인 \(그래프 제외\)/);
});

test('new HY clearing reference preserves previous settlement and does not become official spread history',async()=>{
 const {CDX_LCH_REFERENCE:p,CDX_LCH_HY_FOLLOWUP:h}=await import('../src/market/phase15-public-gap-followup.mjs');
 assert.deepEqual([p.date,p.hy],['2026-12-28',1.059532]);
 assert.deepEqual([h.date,h.published,h.series,h.version,h.tenor,h.value],['2026-12-29','2026-12-30',47,1,'5Y',1.059074]);
 assert.match(h.note,/원표 직접 재확인 미완료.*시장 스프레드와 별도/);
 const ui=readFileSync('src/ui/phase15-tracker-layout.mjs','utf8');assert.match(ui,/const next=ig\?CDX_LCH_IG_FOLLOWUP:CDX_LCH_HY_FOLLOWUP/);
});

test('IG S47 V1 5Y search-indexed settlement remains a separate reference alongside HY',async()=>{
 const {CDX_LCH_REFERENCE:p,CDX_LCH_IG_FOLLOWUP:i,CDX_LCH_HY_FOLLOWUP:h}=await import('../src/market/phase15-public-gap-followup.mjs');
 assert.deepEqual([p.date,p.ig],['2026-12-28',1.019253]);
 assert.deepEqual([i.date,i.published,i.publishedAt,i.series,i.version,i.tenor,i.maturity,i.value],['2026-12-29','2026-12-30','10:40 UTC',47,1,'5Y','2031-12-20',1.018994]);
 assert.equal(i.date,h.date);assert.equal(i.maturity,h.maturity);assert.equal(i.url,p.url);
 assert.match(i.source,/CDX-NAIGS47V1-5Y/);assert.match(i.kind,/검색표 참고/);assert.match(i.note,/원표 직접 재확인 미완료.*시장 스프레드와 별도/);
 const ui=readFileSync('src/ui/phase15-tracker-layout.mjs','utf8');
 const detail=ui.split("details('청산기관 정산가격 참고')")[1].split('card.append(d);')[0];
 assert.match(detail,/const next=ig\?CDX_LCH_IG_FOLLOWUP:CDX_LCH_HY_FOLLOWUP/);
 assert.match(detail,/next\.value/);assert.match(detail,/next\.kind/);assert.match(detail,/next\.note/);assert.doesNotMatch(detail,/pointLine\(|10000|\*100/);
});

test('CFM 2027 Q2 specific forecast remains distinct from confirmed TrendForce observations',async()=>{
 const {CFM_SERVER_CONTRACT_FORECAST:c,contractsWithPublic}=await import('../src/market/phase15-public-gap-followup.mjs');
 assert.deepEqual(c.server.map(r=>[r.quarter,r.lo,r.hi]),[['2027-Q1',0,0],['2027-Q2',0,0]]);
 assert.deepEqual(c.enterprise.map(r=>[r.quarter,r.lo,r.hi]),[['2027-Q1',0,0],['2027-Q2',-5,0]]);
 assert.match(c.kind,/전망/);assert.match(c.note,/별도/);assert.equal(c.published,'2026-12-16');
 const ui=readFileSync('src/ui/phase15-mobile.mjs','utf8');assert.match(ui,/CFM_SERVER_CONTRACT_FORECAST.enterprise.find\(r=>r.quarter===q\)/);assert.match(ui,/TrendForce 인용 전망과 별도, 실측 아님/);
});
test('Samsung DS division inventory reuses Q3 and preserves distinct accounting basis',async()=>{
 const {SAMSUNG_DS_INVENTORY:d}=await import('../src/market/phase15-public-gap-followup.mjs');
 assert.deepEqual(d.rows.map(r=>r.total),[28805919,30248252,38056737,40335449]);
 for(const r of d.rows){assert.equal(r.finished+r.wip+r.raw+r.transit,r.total);assert.match(r.source,/samsung\.com/);}
 assert.match(d.note,/제품별 실물 재고량 아님/);assert.match(readFileSync('src/ui/phase15-mobile.mjs','utf8'),/삼성전자 DS 부문 재고금액/);
});

test('HBM4 customer-specific prices remain separate reported references, with explicit units and no inferred contract dates',async()=>{
 const {HBM4_CUSTOMER_PRICE_REFERENCE:h,HBM4_PRIOR_CONTRACT_REPORT:p}=await import('../src/market/phase15-use-followup.mjs');
 assert.equal(h.asOf,null);assert.equal(h.published,'2026-08-13');assert.equal(h.unit,'USD/GB');
 assert.deepEqual(h.rows.map(r=>[r.buyer,r.perGB,r.perGb]),[['NVIDIA',32,4],['Broadcom',36,4.5],['AMD',40,5]]);
 for(const r of h.rows)assert.equal(r.perGB/8,r.perGb);
 assert.deepEqual(h.independent.nvidia,[31,32]);assert.deepEqual(h.independent.others,[35,36]);
 assert.deepEqual([p.asOf,p.published,p.supplyYear,p.value,p.unit],[null,'2025-11-05',2026,560,'USD/스택']);
 assert.match(h.basis,/계약 체결일.*미확인.*HBM3E LTA와 별도/);assert.match(p.basis,/계약서 및 원보도 직접 확인 미완료/);
 assert.match(readFileSync('src/ui/phase15-tracker-layout.mjs','utf8'),/const h4=HBM4_CUSTOMER_PRICE_REFERENCE;method.append/);
});
test('SK hynix four quarter carrying amounts retain original totals and distinguish finished goods and WIP',async()=>{
 const {SUPPLIER_INVENTORY:s}=await import('../src/market/phase15-public-gap-followup.mjs');
 const sk=s.find(r=>r.name==='SK하이닉스');
 assert.deepEqual(sk.rows.map(r=>r.total),[14289390,15974133,17985706,19355772]);
 assert.deepEqual(sk.rows.map(r=>r.finished),[2406965,3070088,3065710,3185138]);
 assert.deepEqual(sk.rows.map(r=>r.wip),[9207437,9627923,11078802,12223473]);
 assert.ok(sk.rows.every(r=>r.finished+r.wip<=r.total));assert.equal(sk.unit,'KRW 백만');
 const ui=readFileSync('src/ui/phase15-mobile.mjs','utf8');assert.match(ui,/inventoryBreakdown\(c\).*c.sources.map/);assert.match(ui,/연결 재고 장부금액 · 보고 · 제품별 실물 수량 아님/);
});

test('Micron four fiscal quarter inventory extends existing carrying amounts and keeps exclusive DRAM DIO ceilings separate',async()=>{
 const {MICRON_INVENTORY:m}=await import('../src/market/phase15-public-gap-followup.mjs');
 assert.deepEqual(m.rows.map(r=>r.date),['2026-02-26','2026-05-28','2026-09-03','2026-12-03']);
 assert.deepEqual(m.rows.map(r=>r.fiscal),['FY26 Q2','FY26 Q3','FY26 Q4','FY27 Q1']);
 assert.deepEqual(m.rows.map(r=>r.total),[8267,8567,10372,10993]);
 assert.deepEqual(m.rows.map(r=>r.finished),[812,621,958,1033]);
 assert.deepEqual(m.rows.map(r=>r.wip),[6514,6960,8252,8609]);
 assert.deepEqual(m.rows.map(r=>r.dio),[123,120,129,115]);
 assert.deepEqual(m.rows.map(r=>r.dramDioUpperExclusive),[120,120,null,115]);
 assert.ok(m.rows.every(r=>r.total===r.finished+r.wip+r.raw&&r.filed>=r.date&&r.dioPublished>=r.date&&r.url.startsWith('https://')&&r.dioUrl.startsWith('https://')));
 assert.match(m.note,/제품별 실물 수량/);assert.match(m.rows.at(-1).productDirection,/DRAM·NAND DIO 모두 전분기 대비 감소/);
 const ui=readFileSync('src/ui/phase15-mobile.mjs','utf8');
 assert.match(ui,/micronDetails='<details/);assert.match(ui,/graphInventory\('Micron 연결 재고금액',mu.rows,'억 달러',1,100/);
 assert.match(ui,/Number.isFinite\(r.dramDioUpperExclusive\)/);assert.match(ui,/r.dramDioUpperExclusive\+'일 미만'/);
});

test('HBM4 reported price corroboration and separate initial-lot report never imply a comparable time series',async()=>{
 const {HBM4_PRIOR_CONTRACT_REPORT:p,HBM4_INITIAL_LOT_REPORT:l}=await import('../src/market/phase15-use-followup.mjs');
 assert.deepEqual([p.asOf,p.value,p.corroboration.published,p.corroboration.value,p.corroboration.unit],[null,560,'2025-11-06',560,'USD/제품']);
 assert.match(p.corroboration.note,/새 계약 관측 아님/);assert.match(p.corroboration.url,/news\.nate\.com/);
 assert.deepEqual([l.asOf,l.published,l.value,l.unit],[null,'2025-11-11',580,'USD (보도 가격)']);
 assert.match(l.kind,/보고/);assert.match(l.note,/가격 단위·체결일·기존 \$560과 동일 계약 여부 미확인/);assert.match(l.note,/시계열에 사용하지 않음/);assert.match(l.url,/ebn\.co\.kr/);
 const ui=readFileSync('src/ui/phase15-tracker-layout.mjs','utf8');
 const part=ui.slice(ui.indexOf('const prior=HBM4_PRIOR_CONTRACT_REPORT;'),ui.indexOf('card.append(method);',ui.indexOf('const prior=HBM4_PRIOR_CONTRACT_REPORT;')));
 assert.match(part,/const confirm=prior.corroboration/);assert.match(part,/const lot=HBM4_INITIAL_LOT_REPORT/);assert.doesNotMatch(part,/pointLine|변동률/);
});

test('BuySellRam public completed-sale aggregate preserves sample range and does not expand GPU series',async()=>{
 const {GPU_BUYSELLRAM_SAMPLE:b,GPU_SOLD_SAMPLE_MONTHS:g,GPU_EXECUTED_ROLLING:r,GPU_PUBLIC_MONTHS:m}=await import('../src/market/phase15-use-followup.mjs');
 assert.deepEqual([b.first,b.last,b.asOf,b.published,b.value,b.sample,b.unit],['2026-08-27','2026-11-25','2026-11-26',null,29275,6,'USD/카드']);
 assert.match(b.kind,/보고/);assert.match(b.sku,/용량 명시 없음/);assert.match(b.note,/개봉품 포함/);assert.match(b.note,/표본 중복 가능, 합산 금지/);assert.match(b.note,/시계열에 사용하지 않음/);
 assert.equal(g.sample,10);assert.equal(g.points.length,5);assert.equal(r.points.length,7);assert.equal(m.length,11);
 const ui=readFileSync('src/ui/phase15-tracker-layout.mjs','utf8');const part=ui.slice(ui.indexOf('const batch=GPU_BUYSELLRAM_SAMPLE;'),ui.indexOf('card.append(soldDetail);',ui.indexOf('const batch=GPU_BUYSELLRAM_SAMPLE;')));
 assert.match(part,/batch.first.*batch.last.*batch.asOf.*batch.kind.*batch.note/);assert.match(part,/batch.source,batch.url/);assert.doesNotMatch(part,/pointLine|\.points|sold.sample\+/);
});


test('Server DRAM 2027 Q2 uses one dated TrendForce secondary forecast without replacing primary evidence', async()=>{
 const {TF_SERVER_CONTRACT_SECONDARY:t,serverContractSecondaryFor:ref,serverContractDisplayRows:display,contractsWithPublic}=await import('../src/market/phase15-public-gap-followup.mjs');
 assert.equal(t.published,'2026-11-30');assert.equal(t.asOf,null);assert.equal(t.unit,'% QoQ');assert.match(t.kind,/전망\/2차 인용/);
 assert.deepEqual(t.rows.map(r=>[r.quarter,r.lo,r.hi]),[['2026-Q4',10,15],['2027-Q1',3,8],['2027-Q2',0,5],['2027-Q3',0,0],['2027-Q4',0,0]]);
 assert.deepEqual(t.corroboration.prior.find(r=>r.quarter==='2027-Q2'),{quarter:'2027-Q2',lo:3,hi:8});
 assert.equal(t.corroboration.published,'2026-12-01');assert.match(t.note,/같은 전망.*실제 체결가 아님/);
 assert.match(t.primaryUrl,/RP261130FX/);assert.match(t.url,/45262/);assert.match(t.corroboration.url,/innovestx/);
 assert.equal(ref('2026-Q4'),null);assert.equal(ref('2027-Q3'),null);
 const restored={quarter:'2027-Q2',lo:0,hi:0,kind:'보고'};
 assert.equal(ref('2027-Q2',restored),null);assert.equal(ref('2027-Q1',{direction:'상승'}),null);
 const input=contractsWithPublic({server:[restored]}).server,old=JSON.stringify(input),rows=display(input);
 assert.equal(JSON.stringify(input),old);assert.equal(rows.find(r=>r.quarter==='2027-Q2'),restored);
 assert.deepEqual(rows.find(r=>r.quarter==='2027-Q1'),{quarter:'2027-Q1',lo:3,hi:8,kind:'전망',label:'서버 DRAM',secondary:true});
 assert.equal(display(contractsWithPublic({}).server).find(r=>r.quarter==='2027-Q2').hi,5);
 const ui=readFileSync('src/ui/phase15-mobile.mjs','utf8');
 assert.match(ui,/serverContractDisplayRows\(contracts.server\)/);assert.match(ui,/11\/30 · TrendForce 인용 전망/);
 assert.match(ui,/contractQuarterBars\(rows.server\)/);assert.match(ui,/같은 전망판의 두 인용이며 실제 체결가 아님/);
});


test('HBM annual price estimates, roadshow forecasts and issuer contract direction never become actual price observations',async()=>{
 const {HBM4_ANNUAL_PRICE_REFERENCE:y,HBM_TF_ROADSHOW_REFERENCE:r,MICRON_HBM_CONTRACT_DIRECTION:m,HBM_GB_REPORTS:g}=await import('../src/market/phase15-use-followup.mjs');
 assert.deepEqual([y.asOf,y.published,y.sku,y.unit,y.current.value,y.forecast.value],[null,'2026-10-01','HBM4 36GB 12-Hi','USD/스택',600,1300]);
 assert.equal(y.current.kind,'추정');assert.equal(y.forecast.kind,'전망');assert.match(y.note,/새 체결 관측 아님/);
 assert.deepEqual([r.asOf,r.eventDate,r.unit,r.blended.estimate2026,r.blended.forecast2027,r.blended.reportedGrowthPct,r.hbm4.estimate2026Lower,r.hbm4.forecast2027Low,r.hbm4.forecast2027High],[null,'2026-11-18','USD/Gb',1.67,3.7,122,2.05,3,5.5]);
 assert.match(r.kind,/2차 인용/);assert.deepEqual([r.prior.published,r.prior.reportedGrowthPct],['2026-09-29',121]);assert.match(r.note,/B142 재사용.*신규 관측.*단정하지 않음/);assert.equal(r.hbm4e.kind,'초기 제시 가격');
 assert.deepEqual([m.asOf,m.published,m.target,m.priceReset,m.value,m.unit],[null,'2026-12-17','CY2027','2027-01-01',null,null]);assert.match(m.kind,/정성/);assert.match(m.note,/조건부.*미공개/);
 assert.equal(g.length,2);
 const ui=readFileSync('src/ui/phase15-tracker-layout.mjs','utf8'),part=ui.slice(ui.indexOf('const yr=HBM4_ANNUAL_PRICE_REFERENCE'),ui.indexOf('card.append(method);',ui.indexOf('const yr=HBM4_ANNUAL_PRICE_REFERENCE')));
 assert.match(part,/2027년 HBM 가격 전망 · 실제 계약가격과 별도/);assert.match(part,/yr\.current\.value.*yr\.forecast\.value/);assert.match(part,/road\.hbm4\.forecast2027Low/);assert.match(part,/mu\.direction/);assert.doesNotMatch(part,/pointLine|\.points|\.value\s*=/);
 for(const v of [y.url,r.url,r.eventUrl,r.corroboration.url,r.prior.url,m.url,m.callUrl,m.premiumUrl])assert.match(v,/^https:\/\//);
});

test('graph-first contract presentation uses the same six quarter keys and explicit product-only forecast fallback',async()=>{
 const {contractsWithPublic}=await import('../src/market/phase15-public-gap-followup.mjs');
 const {contractPresentationRows,CONTRACT_QUARTERS}=await import('../src/ui/phase15-mobile.mjs');
 const {contractQuarterBars}=await import('../src/ui/phase15-mobile-charts.mjs');
 const source=contractsWithPublic({}),saved=structuredClone(source),r=contractPresentationRows(source);
 assert.deepEqual(r.server.map(x=>x.quarter),CONTRACT_QUARTERS);
 assert.deepEqual(r.enterprise.map(x=>x.quarter),CONTRACT_QUARTERS);
 assert.deepEqual(r.enterprise.slice(-2).map(x=>[x.lo,x.hi,x.kind,x.cfm]),[[0,0,'전망',true],[-5,0,'전망',true]]);
 assert.deepEqual(r.server.slice(-2).map(x=>[x.lo,x.hi,x.secondary]),[[3,8,true],[0,5,true]]);
 assert.deepEqual(source,saved);
 const primary={quarter:'2027-Q1',lo:4,hi:6,kind:'보고',label:'기업용 SSD'};
 const withPrimary=contractPresentationRows(contractsWithPublic({enterprise:[primary]}));
 assert.equal(withPrimary.enterprise[4],primary);
 for(const series of [r.server,r.enterprise]){
  const chart=contractQuarterBars(series);
  for(const q of ['26.1Q','26.2Q','26.3Q','26.4Q','27.1Q','27.2Q'])assert.ok(chart.includes(q));
  assert.doesNotMatch(chart,/NaN|undefined/);
 }
 const ssd=contractQuarterBars(r.enterprise);
 assert.match(ssd,/0% CFM 전망/);assert.match(ssd,/-5~0% CFM 전망/);
 assert.match(ssd,/상승폭 확대 전망/);assert.doesNotMatch(ssd,/NAND 전체/);
 const ui=readFileSync('src/ui/phase15-mobile.mjs','utf8');
 const main=ui.slice(ui.indexOf(' const contractMain='),ui.indexOf(' const mu=MICRON_INVENTORY'));
 assert.ok(main.indexOf('tracker-contract-graphs')<main.indexOf('tracker-contract-evidence'));
 assert.match(main,/<summary>분기별 가격 표 · 전망 근거 및 출처<\/summary>'\+contractTable/);
 assert.doesNotMatch(main,/<details[^>]* open/);
 assert.match(ui,/NAND-wide numbers remain in the reference table/);
});

test('supplier inventory cards show all four amounts directly, retain units, and use balanced responsive grid',async()=>{
 const {MICRON_INVENTORY,SUPPLIER_INVENTORY,SAMSUNG_DS_INVENTORY}=await import('../src/market/phase15-public-gap-followup.mjs');
 const {inventoryAmountBars}=await import('../src/ui/phase15-mobile-charts.mjs');
 for(const [c,unit,digits,divisor] of [[MICRON_INVENTORY,'억 달러',1,100],...SUPPLIER_INVENTORY.map(s=>[s,'조원',2,1e6]),[SAMSUNG_DS_INVENTORY,'조원',2,1e6]]){
  const chart=inventoryAmountBars(c.rows.map(r=>({date:r.date,value:r.total/divisor})),unit,digits);
  assert.equal((chart.match(/class="tracker-inventory-value"/g)||[]).length,4);
  for(const r of c.rows){
   const value=(r.total/divisor).toLocaleString('ko-KR',{minimumFractionDigits:digits,maximumFractionDigits:digits});
   assert.ok(chart.includes('>'+value+'</text>'));assert.ok(chart.includes(r.date+' '+value+' '+unit));
  }
  assert.doesNotMatch(chart,/NaN|undefined/);
 }
 const ui=readFileSync('src/ui/phase15-mobile.mjs','utf8'),css=readFileSync('src/ui/phase15-mobile.css','utf8');
 const grid=ui.slice(ui.indexOf(' const inventoryCharts='),ui.indexOf(' const inventorySources='));
 assert.match(grid,/tracker-inventory-grid/);assert.match(grid,/SUPPLIER_INVENTORY.map/);assert.match(grid,/삼성전자 DS 부문 재고금액/);assert.doesNotMatch(grid,/<details|c.sources|\.join\(' → '\)/);
 assert.match(ui,/inventoryCharts\+.*inventorySources\+inventoryReportsDetails/);
 assert.match(css,/tracker-inventory-grid\{grid-column:1\/-1;[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(max-width:700px\)\{\s*#il-markets-b198 #tracker-lead-contracts>.tracker-contract-graphs,\s*#il-markets-b198 #tracker-inventory>.tracker-inventory-grid\{grid-template-columns:minmax\(0,1fr\)/);
});

test('contract price title is explicit and adjacent negative axis labels do not overlap or alter scale',async()=>{
 const {contractsWithPublic}=await import('../src/market/phase15-public-gap-followup.mjs');
 const {contractPresentationRows}=await import('../src/ui/phase15-mobile.mjs');
 const {contractQuarterBars}=await import('../src/ui/phase15-mobile-charts.mjs');
 const {server,enterprise}=contractPresentationRows(contractsWithPublic({}));
 const ui=readFileSync('src/ui/phase15-mobile.mjs','utf8');
 assert.match(ui,/heading\('서버 DRAM','계약가격 변화율\(전분기 대비\)'\)\+contractQuarterBars\(rows.server\)/);
 assert.match(ui,/heading\('기업용 SSD','계약가격 변화율\(전분기 대비\)'\)\+contractQuarterBars\(rows.enterprise\)/);
 assert.match(ui,/inventoryMain:heading\('공급사 재고'/);
 assert.match(ui,/graphInventory\('Micron 연결 재고금액'/);
 assert.match(ui,/graphInventory\(c.name\+' 연결 재고금액'/);
 assert.match(ui,/graphInventory\('삼성전자 DS 부문 재고금액'/);
 assert.match(ui,/heading\('재고 수량 · '\+s.name/);
 const labels=chart=>Object.fromEntries([...chart.matchAll(/class="tracker-contract-axis-label" x="[^"]+" y="([^"]+)"[^>]*>(-?\d+)%<\/text>/g)].map(m=>[Number(m[2]),Number(m[1])]));
 const ssd=contractQuarterBars(enterprise),a=labels(ssd);
 assert.match(ssd,/aria-label="계약가격 변화율\(전분기 대비\)/);
 assert.ok(a[-5]-a[0]>=18);
 assert.match(ssd,/class="tracker-contract-axis-leader"/);
 const baseline=125-96*5/65;
 // Both the actual gridline and the low end of the -5% range stay fixed.
 assert.ok(ssd.includes('M42 '+baseline+'H347'));
 assert.ok(ssd.includes('M42 125H347'));
 assert.match(ssd,/-5~0% CFM 전망/);
 const dram=contractQuarterBars(server),b=labels(dram);
 assert.ok(b[0]-b[Math.max(...Object.keys(b).map(Number))]>=18);assert.doesNotMatch(dram,/tracker-contract-axis-leader/);
});

test('CNN tracker screenshot wins current and comparison display; one visible chart uses real dated reference points',async()=>{
 const {cnnTrackerView,cnnTrackerCard}=await import('../src/ui/phase15-tracker-layout.mjs');
 const {CNN_BENZINGA_HISTORY:b}=await import('../src/market/phase15-use-followup.mjs');
 const {Node,descendants}=await import('./helpers/phase15-dom-fixture.mjs');
 const view=cnnTrackerView();
 assert.deepEqual([view.current.date,view.current.value,...view.comparisons.map(r=>r[1])],['2026-12-30',49,49,51,30,46]);
 assert.deepEqual(view.points.at(-1).date,view.current.date);assert.equal(view.points.at(-1).value,49);
 assert.ok(view.points.slice(0,-1).every(p=>b.points.some(r=>r.date===p.date&&r.value===p.value)));
 assert.ok(view.points.every((p,i,a)=>!i||p.date>a[i-1].date));
 assert.deepEqual([view.points.at(-2).date,view.points.at(-2).value],['2026-12-29',49]);
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{value:{createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)},configurable:true});
 try{
  const archive=new Node('article');archive.append(new Node('svg'));
  const card=cnnTrackerCard({panel:archive});
  const visible=n=>n.children.flatMap(c=>c.tag==='details'&&!c.open?[c.children[0]]:[c,...visible(c)]);
  const shown=visible(card),txt=shown.filter(n=>!n.children.length).map(n=>n.textContent).join(' ');
  assert.equal(shown.filter(n=>n.tag==='svg').length,1);
  assert.match(txt,/49 점 · 중립/);assert.match(txt,/1주 전 51 · 중립/);assert.match(txt,/1개월 전 30 · 공포/);
  assert.match(txt,/과거 공개 마감 보도 참고 · 마지막 점 트래커/);assert.doesNotMatch(txt,/장후 44|출처별 차이|CNN 마감 2차 집계 · 별도 이력/);
  assert.ok(descendants(card).filter(n=>n.tag==='details').every(n=>!n.open));
  assert.match(card.textContent,/The Papermates 44점/);
  const graph=shown.find(n=>n.tag==='svg');
  assert.ok(descendants(graph).some(n=>n.tag==='title'&&n.textContent.includes('2026-12-30 · 49 점 · 형님 트래커')));
  assert.match(readFileSync('src/ui/phase15-tracker-layout.mjs','utf8'),/if\(key==='sentiment'&&c.model.item.id==='cnn_fear_greed'\)return cnnTrackerCard\(c\)/);
 }finally{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document;}
});

test('USD balance and flow presentation selects tracker units by metric and amount',async()=>{
 const {moneySpec,moneyNumber,moneyLabel,moneyChangeLabel}=await import('../src/ui/phase15-scalar-chart.mjs');
 const balance=moneySpec('USD 십억'),finra=moneySpec('USD 백만'),flow=moneySpec('USD 백만·분기(계절조정)',true);
 assert.equal(moneyLabel(23623.4,balance),'23.6 조달러');
 assert.equal(moneyChangeLabel(91.3,balance),'+913억 달러');
 assert.equal(moneyLabel(1360714,finra),'1.4 조달러');
 assert.equal(moneyChangeLabel(-87646,finra),'-876억 달러');
 assert.deepEqual([68381.25,58568.75,-16288].map(v=>moneyLabel(v,flow)),['684억 달러','586억 달러','-163억 달러']);
 assert.equal(flow.basis,'분기(계절조정)');assert.equal(moneyLabel(7.5,moneySpec('십억 USD',true)),'75억 달러');
 const rrp=moneySpec('USD 백만',false,{id:'on_rrp',value:600});
 const srf=moneySpec('USD 백만',false,{id:'srf',value:0});
 assert.equal(moneyLabel(600,rrp),'6억 달러');assert.equal(moneyLabel(0,srf),'0억 달러');
 assert.equal(moneyChangeLabel(400,rrp),'+4억 달러');assert.equal(moneyChangeLabel(-40000,srf),'-400억 달러');
 assert.equal(moneyChangeLabel(4000,finra),'+40억 달러');
 assert.equal(moneyChangeLabel(20000,finra),'+200억 달러');
 assert.equal(moneyChangeLabel(200000,finra),'+0.20 조달러');
 assert.equal(moneySpec('USD 백만',false,{id:'on_rrp',value:2500000}).unit,'억 달러');
 assert.equal(moneyLabel(10993,moneySpec('USD 백만',false,{value:10993})),'110억 달러');
 assert.equal(moneyLabel(0,moneySpec('USD 백만',false,{value:0})),'0억 달러');
 assert.equal(moneyNumber(25,rrp),'0.3');
 for(const [id,v,u,expected] of [['fed_assets',6758060,'USD 백만','6.8 조달러'],['fed_treasuries',4600000,'USD 백만','4.6 조달러'],['bank_reserves',3006150,'USD 백만','3.0 조달러'],['tga',872530,'USD 백만','0.9 조달러'],['m2',23623.4,'USD 십억','23.6 조달러'],['margin_debt',1360714,'USD 백만','1.4 조달러']])assert.equal(moneyLabel(v,moneySpec(u,false,{id,value:v})),expected);
 const mobile=readFileSync('src/ui/phase15-mobile.mjs','utf8');
 assert.match(mobile,/ON RRP 10억 달러 미만/);assert.doesNotMatch(mobile,/0\.0+\d*조달러/);
 assert.match(mobile,/name==='ON RRP'\?rrpMoney:moneySpec\(/);
 assert.match(mobile,/moneyChangeLabel\(H41.rows.bank_reserves.averageWeeklyChange,stockMoney\)/);
 for(const unit of ['%','bp','USD/트로이온스','USD','KRW/USD','배','조원'])assert.equal(moneySpec(unit),null);
 assert.equal(TRACKER_LAYOUT.find(r=>r.key==='indices').ids.filter(id=>id==='gold').length,1);
 assert.ok(!AUXILIARY_IDS.includes('gold'));
});
test('P/E has exactly one visible representative chart and one-decimal headline; balances and flows use their own units',async()=>{
 const {longCard}=await import('../src/ui/phase15-tracker-layout.mjs');
 const {Node,descendants}=await import('./helpers/phase15-dom-fixture.mjs');
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{value:{createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)},configurable:true});
 try{
  const mount=(id,values,unit,key)=>{
   const points=values.map((value,i)=>({date:'2026-0'+(i+1)+'-01',value}));
   const panel=new Node('article');panel.append(new Node('svg'));
   const item={id,label:id,unit,cadence:'월간',rows:points,references:[]};
   return longCard({model:{item,history:{points,unit,view:{latest:points.at(-1)},tag:'보고'}},panel},key);
  };
  const visible=n=>n.children.flatMap(c=>c.tag==='details'&&!c.open?[c.children[0]]:[c,...visible(c)]);
  for(const [id,v,label] of [['sp500_forward_pe',18.976,'19.0배'],['nasdaq100_forward_pe',19.29,'19.3배'],['sox_forward_pe',13.2,'13.2배']]){
   const card=mount(id,id==='sp500_forward_pe'?[19,19.2,19.3,19.4,19.5,19.6,19.7,19.8,18.976]:[20,v],'배','pe');
   const shown=visible(card);
   assert.equal(shown.filter(n=>n.tag==='svg').length,1,id);
   assert.ok(shown.some(n=>n.tag==='strong'&&n.textContent===label),id);
   assert.ok(descendants(card).filter(n=>n.tag==='details').every(n=>!n.open),id);
   assert.ok(descendants(card).filter(n=>n.tag==='svg').length>1,id);
  }
  for(const [id,vs,unit,key,headline,change] of [
   ['on_rrp',[200,600],'USD 백만','credit','6억 달러','+4억 달러'],
   ['srf',[40000,0],'USD 백만','credit','0억 달러','-400억 달러'],
   ['m2',[23532.1,23623.4],'USD 십억','credit','23.6 조달러','+913억 달러'],
   ['margin_debt',[1448360,1360714],'USD 백만','credit','1.4 조달러','-876억 달러'],
   ['retail_buying',[166629.75,68381.25],'USD 백만·분기(계절조정)','buying','684억 달러','-982억 달러'],
   ['institutional_buying',[73410,58568.75],'USD 백만·분기(계절조정)','buying','586억 달러','-148억 달러'],
   ['pension_buying',[6395,-16288],'USD 백만·분기(계절조정)','buying','-163억 달러','-227억 달러']
  ]){
   const card=mount(id,vs,unit,key),shown=visible(card),svg=shown.find(n=>n.tag==='svg');
   assert.ok(shown.some(n=>n.tag==='strong'&&n.textContent===headline),id);
   assert.ok(shown.some(n=>n.tag==='small'&&n.textContent.includes(change)),id);
   assert.match(svg.attrs['aria-label'],key==='buying'||['on_rrp','srf'].includes(id)?/억 달러/:/조달러/);
   assert.ok(descendants(svg).some(n=>n.tag==='title'&&n.textContent.includes(headline)),id);
   assert.ok(shown.some(n=>n.tag==='small'&&n.textContent==='단위: '+(key==='buying'||['on_rrp','srf'].includes(id)?'억 달러':'조달러')),id);
  }
 }finally{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document;}
});

test('overview cards and public fallback plots use the same readable money scale for RRP and SRF',async()=>{
 const {moneyFor,sign,referenceBlock}=await import('../src/ui/phase15-overview.mjs');
 const {moneyLabel}=await import('../src/ui/phase15-scalar-chart.mjs');
 const {Node,descendants}=await import('./helpers/phase15-dom-fixture.mjs');
 const m=(id,value,unit='USD 백만')=>({item:{id},unit,kind:'balance',view:{latest:{date:'2026-12-30',value}}});
 for(const [id,value,delta,amount,change] of [
  ['on_rrp',600,400,'6억 달러','+4억 달러'],['srf',0,-40000,'0억 달러','-400억 달러'],
  ['fed_assets',6758060,20000,'6.8 조달러','+200억 달러'],['fed_treasuries',4610000,30000,'4.6 조달러','+300억 달러'],
  ['bank_reserves',3006150,4000,'3.0 조달러','+40억 달러'],['tga',872530,-20000,'0.9 조달러','-200억 달러']
 ]){
  const model=m(id,value);assert.equal(moneyLabel(value,moneyFor(model)),amount,id);
  assert.equal(sign({value:delta,unit:'금액'},model),change,id);
 }
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{value:{createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)},configurable:true});
 try{
  for(const [id,value,prior,expected,delta] of [['on_rrp',600,200,'6억 달러','+4억 달러'],['srf',0,40000,'0억 달러','-400억 달러']]){
   const r={value,unit:'USD 백만',change:value-prior,changeUnit:' USD 백만',changeBasis:'직전 대비',asOf:'2026-12-30',source:'fixture',url:'https://example.com',kind:'보고',periodNote:'관측',points:[{date:'2026-12-01',value:prior},{date:'2026-12-30',value}]};
   const card=referenceBlock(r,false,id);
   assert.ok(descendants(card).some(n=>n.tag==='strong'&&n.textContent===expected));
   assert.ok(card.textContent.includes(delta.replace(/^\+/,'')));
   assert.doesNotMatch(card.textContent,/0\.0+\d*\s*조달러/);
   const svg=descendants(card).find(n=>n.tag==='svg');assert.match(svg.attrs['aria-label'],/억 달러/);
   assert.ok(descendants(svg).some(n=>n.tag==='text'&&n.textContent===String(value/100)));
  }
 }finally{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document;}
});


test('flow geometry uses real dates, a single bounded bar width, exact heights and a readable zero-inclusive axis',async()=>{
 const {flowBarGeometry}=await import('../src/ui/phase15-scalar-chart.mjs');
 const {RETAIL_REPORT,PENSION_PRIOR_REPORTS,PENSION_REPORTS,ctaComparablePoints,ctaForecastSeries}=await import('../src/market/phase15-use-followup.mjs');
 const series=[RETAIL_REPORT.points,[PENSION_PRIOR_REPORTS.quarter,...PENSION_REPORTS].map(r=>({date:r.publishedOn,value:r.value})),ctaForecastSeries(ctaComparablePoints(),'weekly'),ctaForecastSeries(ctaComparablePoints(),'monthly'),[{date:'2026-10-13',value:5.27},{date:'2026-11-03',value:-4.41},{date:'2026-11-17',value:9.86},{date:'2026-12-01',value:-3.54}], [{date:'2026-12-01',value:0},{date:'2026-12-02',value:0}], [{date:'2026-12-01',value:-.02},{date:'2026-12-02',value:.03}], [{date:'2026-01-01',value:1},{date:'2026-01-01',value:2},{date:'2026-01-02',value:-1}]];
 for(const points of series){
  for(const [left,right,top,bottom] of [[70,402,12,112],[7,230,13,115]]){
   const g=flowBarGeometry(points,{left,right,top,bottom,factor:10,maxWidth:18});
   assert.ok(g.width>0&&g.width<=18);assert.ok(g.ticks.includes(0));assert.ok(g.ticks.length<=6);
   assert.equal(new Set(g.ticks.map(g.tickLabel)).size,g.ticks.length);
   assert.equal(g.tickLabel(0),'0');
   if(points.every(p=>p.value>=0))assert.equal(g.min,0);
   if(points.every(p=>p.value<=0)&&points.some(p=>p.value<0))assert.equal(g.max,0);
   const bars=points.map(g.rect).sort((a,b)=>a.x-b.x);
   for(const [i,b] of bars.entries()){
    assert.ok(b.x>=left&&b.x+b.width<=right);assert.equal(b.width,g.width);
    assert.ok(b.y>=top-1e-8&&b.y+b.height<=bottom+1e-8);
    if(i)assert.ok(b.x>=bars[i-1].x+bars[i-1].width-1e-8,'bars do not overlap');
   }
   for(const p of points){const b=g.rect(p);assert.ok(Math.abs(b.height-Math.abs(g.y(p.value)-g.y(0)))<1e-8);}
   const days=[...new Set(points.map(p=>p.date))].sort();
   for(const d of days.slice(1,-1))assert.ok(Math.abs((g.x(d)-g.x(days[0]))/(g.x(days.at(-1))-g.x(days[0]))-(Date.parse(d)-Date.parse(days[0]))/(Date.parse(days.at(-1))-Date.parse(days[0])))<1e-8,'real date distance');
  }
 }
 const retail=flowBarGeometry(RETAIL_REPORT.points,{left:70,right:402,top:12,bottom:112,factor:10});
 assert.deepEqual(retail.ticks.map(retail.tickLabel),['0','500','1,000','1,500','2,000']);
});

test('all four buying cards and sparse public comparison charts render separate zero lines and unclipped same-width bars',async()=>{
 const {longCard}=await import('../src/ui/phase15-tracker-layout.mjs');
 const {Node,descendants}=await import('./helpers/phase15-dom-fixture.mjs');
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{value:{createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)},configurable:true});
 try{
  let chartCount=0;
  for(const id of ['retail_buying','institutional_buying','pension_buying','algo_buying']){
   const points=id==='algo_buying'?[{date:'2026-10-13',value:5.27},{date:'2026-11-03',value:-4.41},{date:'2026-11-17',value:9.86},{date:'2026-12-01',value:-3.54}]:Array.from({length:12},(_,i)=>({date:new Date(Date.UTC(2023,11+i*3+1,0)).toISOString().slice(0,10),value:(i%3===0?-10000:200000+i*4000)}));
   const unit=id==='algo_buying'?'십억 USD':'USD 백만·분기(계절조정)';
   const panel=new Node('article'),item={id,label:id,unit,cadence:id==='algo_buying'?'비정기':'분기',rows:points,references:[]};
   const card=longCard({model:{item,history:{points,unit,view:{latest:points.at(-1)},tag:'추정'}},panel},'buying');
   const charts=descendants(card).filter(n=>n.tag==='svg'&&descendants(n).some(c=>c.attrs.class==='tracker-bar'));
   assert.ok(charts.length>=2,id);
   for(const svg of charts){
    chartCount++;
    assert.match(svg.attrs['aria-label'],/억 달러/);
    const nodes=descendants(svg),bars=nodes.filter(n=>n.attrs.class==='tracker-bar'),zeros=nodes.filter(n=>n.attrs.class==='tracker-zero-line');
    assert.equal(zeros.length,1);assert.equal(zeros[0].attrs['stroke-width'],'1.6');
    assert.ok(nodes.some(n=>n.attrs.class==='tracker-bar-y-tick'&&n.textContent==='0'));
    const bw=Number(bars[0].attrs.width),zero=Number(zeros[0].attrs.y1);
    for(const [i,b] of bars.entries()){
     const {x,y,width,height,fill}=b.attrs;
     assert.ok(+x>=84&&+x+ +width<=402&&+width===bw&&bw<=18,id);
     assert.ok(i===0||+x>=+bars[i-1].attrs.x+ +bars[i-1].attrs.width-1e-8,id);
     assert.ok(Math.abs((fill==='#ff796f'?+y+ +height:+y)-zero)<1e-8,id);
     assert.match(b.children[0].textContent,/\d{4}-\d{2}-\d{2} · .*억 달러/);
    }
    for(const t of nodes.filter(n=>n.attrs.class==='tracker-bar-y-tick'))assert.ok(+t.attrs.x<84);
   }
  }
  assert.ok(chartCount>=12,'primary, public and collapsed subordinate charts');
 }finally{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document;}
});

test('public S&P FSR displays its original full monthly chart, without private history; public NDX/SOX show report series',async()=>{
 const {longCard}=await import('../src/ui/phase15-tracker-layout.mjs');
 const {Node,descendants}=await import('./helpers/phase15-dom-fixture.mjs');
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{value:{createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)},configurable:true});
 try{
  const mount=id=>longCard({model:{item:{id,label:id,unit:'배',cadence:'월간',rows:[],references:[]},history:{points:[],unit:'배',view:{latest:null},tag:''}},panel:new Node('article')},'pe');
  const visible=n=>n.children.flatMap(c=>c.tag==='details'&&!c.open?[c.children[0]]:[c,...visible(c)]);
  const sp=mount('sp500_forward_pe');const img=visible(sp).find(n=>n.tag==='img');assert.match(img.src,/FSR1126_F1\.4\.svg$/);assert.match(sp.textContent,/442개 관측/);assert.match(sp.textContent,/19\.0배/);assert.equal(visible(sp).filter(n=>n.tag==='svg').length,0);
  for(const [id,headline] of [['nasdaq100_forward_pe','16.9배'],['sox_forward_pe','21.9배']]){
   const c=mount(id),v=visible(c);assert.ok(v.some(n=>n.tag==='strong'&&n.textContent===headline),id);assert.equal(v.filter(n=>n.tag==='svg').length,1);assert.ok(v.filter(n=>n.tag==='line').length>10);
  }
 }finally{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document;}
});

test('latest heatmap supplemental closes are exact-date, reuse primary and preserve archived values',async()=>{
 const {secFilingView}=await import('../src/market/phase15-sec-annual.mjs');
 const {referenceSecPrices}=await import('../src/market/phase15-sec-price-reference.mjs');
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const now=new Date('2027-01-02T00:00:00Z');
 const get=(id,period='1m',date='2026-12-31',baseline='2026-11-30')=>referenceSecPrices(secFilingView(id,{now}),null,period,{now,storedComparison:{date,baseline}});
 for(const [id,count] of [['SPY',473],['QQQ',88],['DIA',19],['SOXX',29]]){
  for(const [period,baseline] of [['1d','2026-12-30'],['1w','2026-12-24'],['1m','2026-11-30']]){
   const r=supplementFilingPrices(get(id,period,'2026-12-31',baseline));
   assert.equal(r.priceCount,count-(id==='SPY'&&period==='1m'?1:0),id+period);assert.equal(r.baseline,baseline);assert.equal(r.priceDate,'2026-12-31');
   for(const t of r.tiles.filter(x=>Number.isFinite(x.change)))assert.equal(t.change,(t.priceClose/t.baselineClose-1)*100);
  }
 }
 const s=get('SPY'),latest=supplementFilingPrices(s);
 assert.equal(latest.tiles.find(t=>t.ticker==='MU').priceClose,680.03);
 assert.equal(latest.tiles.find(t=>t.ticker==='MU').baselineClose,690.46);
 assert.equal(latest.tiles.find(t=>t.ticker==='MU').priceCheckedOn,'2027-01-02');
 assert.equal(supplementFilingPrices(get('SPY','1m','2026-12-31','2026-11-27')).priceCount,0);
 const old=supplementFilingPrices(get('QQQ','6m','2026-12-29','2026-06-29'));
 assert.equal(old.tiles.find(t=>t.ticker==='MU').priceClose,712.35);
 assert.equal(old.tiles.find(t=>t.ticker==='MU').baselineClose,1145.28);
 const p={series:new Map([['MU',[{date:'2026-11-30',close:700},{date:'2026-12-31',close:800}]]]),stale:new Set(),generatedOn:'2027-01-01'};
 assert.equal(supplementFilingPrices(s,p).tiles.find(t=>t.ticker==='MU').priceClose,800);
 p.series.get('MU').pop();assert.equal(supplementFilingPrices(s,p).tiles.find(t=>t.ticker==='MU').change,null);
});

test('QQQ exact latest six-month reference reconciles the split basis and rejects mixed dates',async()=>{
 const {secFilingView}=await import('../src/market/phase15-sec-annual.mjs');
 const {referenceSecPrices}=await import('../src/market/phase15-sec-price-reference.mjs');
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const now=new Date('2027-01-02T00:00:00Z');
 const f=referenceSecPrices(secFilingView('QQQ',{now}),null,'6m',{now,storedComparison:{date:'2026-12-31',baseline:'2026-06-30'}});
 const r=supplementFilingPrices(f);
 assert.equal(r.priceCount,88);
 const mu=r.tiles.find(t=>t.ticker==='MU'),sndk=r.tiles.find(t=>t.ticker==='SNDK');
 assert.equal(mu.baselineClose,1154.29);assert.equal(mu.priceClose,680.03);
 assert.equal(sndk.baselineClose,284.22);assert.equal(sndk.priceClose,83.77);assert.match(sndk.priceCrossCheck.note,/8:1/);
 assert.equal(supplementFilingPrices({...f,baseline:'2026-06-29'}).priceCount,0);
 assert.equal(supplementFilingPrices({...f,version:'different'}).priceCount,0);
 assert.equal(supplementFilingPrices({...f,priceDate:'2026-12-30'}).priceCount,0);
});

test('HBM uses each selected market period, no fallback into out-of-window observations',()=>{
 const periods=['1d','1w','1m','6m','1y','3y'],counts=[0,0,0,1,1,3];
 const starts=['2026-12-30','2026-12-24','2026-11-30','2026-06-30','2025-12-31','2023-12-31'];
 for(const [i,p] of periods.entries()){
  const h=chipPriceViews(p,[],'2026-12-31').find(r=>r.id==='hbm_price');
  assert.equal(h.windowStart,starts[i]);assert.equal(h.windowEnd,'2026-12-31');
  assert.equal(h.shown.length,counts[i]);assert.equal(h.windowCount,counts[i]);
  assert.equal(h.latest.value,432);assert.equal(h.latest.date,'2026-10-02');
  assert.equal(h.points.length,3);assert.equal(h.fallback,false);
 }
});
test('numeric chart labels use the same 12 rendered CSS-pixel floor as major index axes',async()=>{
 const {chartLabelSize,CHART_LABEL_FLOOR}=await import('../src/ui/phase15-chart-labels.mjs');
 assert.equal(CHART_LABEL_FLOOR,12);
 for(const width of [280,320,360,390,420,600]){
  for(const [viewBox,original] of [[400,12],[420,12],[350,11.5],[400,9],[322,11.5],[width,12]]){
   const scale=width/viewBox,size=chartLabelSize(original,scale);
   assert.ok(size*scale>=12-1e-7);assert.ok(size>=original);
  }
 }
 assert.equal(chartLabelSize(15,1),15);assert.equal(chartLabelSize(12,0),null);
});
