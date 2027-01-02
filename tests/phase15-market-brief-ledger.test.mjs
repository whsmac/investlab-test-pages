import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {marketBrief} from '../src/ui/phase15-mobile.mjs';
import {sectorMapLayout} from '../src/ui/phase15-overview-ui.mjs';
import {sectorSnapshot} from '../src/market/phase15-heatmap-followup.mjs';
import {compareIndices} from '../src/market/phase15-mobile.mjs';
import {CDX_LCH_DEC30,TF_SERVER_DEC31,HBM_PUBLIC_DEC26} from '../src/market/phase15-public-gap-followup.mjs';
const model=(dates,values)=>{const points=dates.map((date,i)=>({date,value:values[i]}));return {points,view:{latest:points.at(-1),baseline:points[0].date,change:{value:100*(values.at(-1)/values[0]-1),unit:'%'}}}};
test('summary single graph and actual comparable endpoints across six selections, no future events',()=>{
 const dates=['2026-11-30','2026-12-10','2026-12-30'];
 const pair=compareIndices(model(dates,[100,80,110]),model(dates,[100,95,90]));
 for(const period of ['1d','1w','1m','6m','1y','3y']){
  const html=marketBrief(pair,null,period,[{date:'2026-12-09',to:'fed',title:'정책 발표'},{date:'2026-12-31',to:'fed',title:'미래 발표'}]);
  assert.match(html,/두 지수 혼조/);assert.match(html,/\+10.00%/);assert.match(html,/-10.00%/);
  assert.match(html,/110.00/);assert.match(html,/90.00/);assert.match(html,/2026-12-30/);
  assert.match(html,/정책 발표/);assert.doesNotMatch(html,/미래 발표/);
  assert.equal((html.match(/<svg /g)||[]).length,1);assert.doesNotMatch(html,/NaN|Infinity/);
  assert.match(html,/<div class="summary-chart-legend"[^>]*>.*background:#58e4c0[^>]*><\/i>나스닥100.*background:#87aeff[^>]*><\/i>S&amp;P 500<\/span><\/div><svg /);
  assert.match(html,/<path [^>]*stroke="#58e4c0"[^>]*>/);
  assert.match(html,/<path [^>]*stroke="#87aeff"[^>]*>/);

  assert.match(html,/<details class="tracker-details summary-evidence">/);
 }
});
test('market and policy highlights survive recent semiconductor headlines; larger chart overrides shared compact CSS',()=>{
 const dates=['2026-11-30','2026-12-30'];
 const pair=compareIndices(model(dates,[100,110]),model(dates,[100,90]));
 const html=marketBrief(pair,null,'1m',[{date:'2026-12-29',to:'hbm',title:'HBM'},{date:'2026-12-28',to:'inventory',title:'재고'},{date:'2026-12-27',to:'chips',title:'가격'},{date:'2026-12-20',to:'close',title:'시장'},{date:'2026-12-09',to:'fed',title:'FOMC'}]);
 const preview=html.split('<details')[0];
 assert.match(preview,/시장.*FOMC.*HBM/s);assert.doesNotMatch(preview,/재고|>가격</);
 assert.match(html.split('<details')[1],/재고/);
 const css=readFileSync(new URL('../src/ui/phase15-overview.css',import.meta.url),'utf8');
 assert.match(css,/summary-brief \.summary-chart-card \.mb-chart\{[^}]*max-width:540px;max-height:332px/);
 assert.match(css,/summary-brief \.summary-chart-card \.mb-chart\{max-width:100%;max-height:none/);
});
test('different observation endpoints keep individually dated values rather than fabricated pair',()=>{
 const a=model(['2026-12-01','2026-12-29'],[100,120]),b=model(['2026-12-01','2026-12-30'],[100,95]);
 assert.equal(compareIndices(a,b),null);
 const html=marketBrief(null,null,'1m',[],new Map([['nasdaq100',a],['sp500',b]]));
 assert.match(html,/지수별 관측일 기준/);assert.match(html,/120.00/);assert.match(html,/95.00/);
 assert.match(html,/2026-12-29/);assert.match(html,/2026-12-30/);
 assert.equal((html.match(/<svg /g)||[]).length,2);
 assert.doesNotMatch(html,/동반 상승|혼조/);
 a.points[1].breakBefore=true;
 assert.equal((marketBrief(null,null,'1m',[],new Map([['nasdaq100',a],['sp500',b]])).match(/<svg /g)||[]).length,1);
});
test('fresh reference is not official continuous spread or revised quantitative forecast',()=>{
 assert.equal(CDX_LCH_DEC30.date,'2026-12-30');assert.equal(CDX_LCH_DEC30.ig,1.018630);assert.equal(CDX_LCH_DEC30.hy,1.057449);
 assert.match(CDX_LCH_DEC30.kind,/검색표 참고/);assert.match(CDX_LCH_DEC30.note,/시장 스프레드/);
 assert.equal(TF_SERVER_DEC31.published,'2026-12-31');assert.equal(TF_SERVER_DEC31.rows,undefined);
 assert.match(TF_SERVER_DEC31.note,/새|11\/30/);assert.match(HBM_PUBLIC_DEC26.note,/일별/);
});
test('single preparation ledger preserves every historical coordinate, all 26 failure dispositions and no formal promotion',()=>{
 const read=p=>JSON.parse(readFileSync(new URL('../docs/'+p,import.meta.url),'utf8'));
 const base=read('phase15-b192-live-acceptance-20261229.json');
 const ledger=read('phase15-acceptance-preparation-ledger-20270102.json');
 assert.equal(ledger.cells.length,354);assert.equal(new Set(ledger.cells.map(c=>c.key)).size,354);
 assert.deepEqual(ledger.historicalCounts,{pass:75,fail:26,blocked:253});
 assert.deepEqual(ledger.otherReport.counts,{pass:326,fail:18,blocked:10});
 assert.equal(ledger.otherReport.coordinateEvidenceAvailable,false);
 assert.equal(ledger.formalAcceptance,null);
 assert.equal(ledger.tracked,47);assert.equal(ledger.sections,13);assert.equal(ledger.items,59);
 const byKey=new Map(base.cells.map(c=>[c.itemId+'@'+c.criterion,c]));
 for(const c of ledger.cells){
  assert.equal(c.historicalDecision,byKey.get(c.key).decision);
  assert.deepEqual(c.historicalEvidenceRefs,byKey.get(c.key).evidenceRefs);
  assert.equal(c.currentAcceptance,null);
  if(c.historicalDecision==='fail'){assert.ok(c.originalCause&&c.latestReview&&c.evidence.length&&c.next);assert.equal(c.historicalNote,byKey.get(c.key).note)}
 }
 assert.equal(Object.values(ledger.failPreparationCounts).reduce((a,b)=>a+b,0),26);
});

test('all four sector maps use readable names or connected callouts at both layouts without changing weights',()=>{
 for(const id of ['SPY','QQQ','DIA','SOXX'])for(const compact of [false,true]){
  const rows=sectorSnapshot(id,null,'1m').rows;
  const {width,height,mapWidth,tiles}=sectorMapLayout(rows,{compact});
  assert.equal(tiles.length,rows.length);
  assert.deepEqual(tiles.map(r=>r.name).sort(),rows.map(r=>r.name).sort());
  const total=rows.reduce((n,r)=>n+r.weight,0);
  for(const r of tiles){
   assert.ok(r.label&&/[^0-9]/.test(r.label),id+' '+r.name);
   assert.ok(r.size>=(compact?13:18));
   assert.ok(Math.abs(r.w*r.h/(mapWidth*height)-r.weight/total)<1e-9);
   assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=mapWidth+1e-8&&r.y+r.h<=height+1e-8);
   if(r.callout){assert.ok(width>mapWidth);assert.ok(r.labelY>=r.size&&r.labelY<=height-r.size);}
  }
  const callouts=tiles.filter(r=>r.callout).sort((a,b)=>a.labelY-b.labelY);
  assert.ok(callouts.every((r,i)=>!i||r.labelY-callouts[i-1].labelY>=r.size+5));
  if(id==='SOXX')assert.ok(tiles.find(r=>r.name==='현금·파생').callout);
 }
 const css=readFileSync(new URL('../src/ui/phase15-mobile.css',import.meta.url),'utf8');
 assert.match(css,/tracker-sector-map-compact\{display:none\}/);
 assert.match(css,/tracker-sector-map-wide\{display:none\}/);
});
