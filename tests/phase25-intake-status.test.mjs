import test from 'node:test';
import assert from 'node:assert/strict';
import {intakeStatus,restoredIntake} from '../src/phase25/intake-status.mjs';
import {inputRoutes,routeCsv,observationHeld,laterCaption,observationSplit,observationComparison} from '../src/phase25/input-routes.mjs';
import {ndxExclusion,ndxConstituents} from '../src/phase25/source-gaps.mjs';

test('dated receipt join keeps late observations, estimates and excluded sources separate',()=>{
 const now=new Date('2026-12-29T22:36:05.415Z');
 const audit=intakeStatus('2026-12-28',now);
 assert.equal(audit.rows.length,47);
 assert.equal(audit.fresh,11);
 assert.equal(audit.later,7);
 assert.deepEqual(audit.rows.flatMap(r=>r.extra.map(d=>[r.id,d.date,d.kind])).sort(),
  [["nasdaq","2026-12-23","보고"],["nasdaq","2026-12-24","보고"]]);
 assert.equal(intakeStatus("2026-12-28",new Date(+now-1)).rows.flatMap(r=>r.extra).length,0);
 assert.match(audit.rows.find(r=>r.id==='cdx_hy').kind,/추정/);
 assert.match(audit.rows.find(r=>r.id==='cdx_ig').kind,/보고/);
 assert.notEqual(intakeStatus('2026-12-28',new Date(+now-1))?.completedAt,audit.completedAt);
 assert.equal(ndxExclusion(now),null);
 assert.match(ndxExclusion(new Date('2026-12-29T22:47:12Z')).text,/S&P 500/);
});

test('owner receipts require matching date, source and CDX quote type, never export values',()=>{
 const now=new Date('2026-12-29T22:36:05.415Z');
 const a=intakeStatus('2026-12-28',now),r=a.rows.find(x=>x.id==='cdx_hy');
 const row={date:r.date,sourceUrl:r.url,kind:'보고',value:99999};
 const items=new Map([[r.id,{rows:[row]}]]);
 assert.equal(restoredIntake(a,items,[]).matched,0);
 row.kind='추정';
 const result=restoredIntake(a,items,[]);
 assert.equal(result.matched,1);
 assert.ok(!JSON.stringify(result).includes('99999'));
 row.sourceUrl='https://example.org';
 assert.equal(restoredIntake(a,items,[]).matched,0);
 assert.equal(ndxConstituents(now),null);
 assert.match(ndxConstituents(new Date('2026-12-29T23:01:12Z')).text,/종목별/);
});

test('Alternative.me conflicting shared responses retain dates and URLs without observations',async()=>{
 const {parseIntakeAuditPreview}=await import('../src/market/phase15-intake-audit-preview.mjs');
 const {trackerDefinitions}=await import('../src/phase25/tracker-model.mjs');
 const completedAt='2026-12-30T01:00:00.000Z',blank={stored:false,formalOutcome:null};
 const items=trackerDefinitions.map(({id})=>({...blank,id,checks:[]}));
 const checks=items.find(r=>r.id==='fear_greed').checks;
 for(const suffix of ['','?limit=1'])checks.push({feed:'crypto-fng',role:'source-status',scope:'shared-feed',stored:false,
  status:'shared-response-conflict',reason:'same-date-conflict',kind:'보고',sourceThrough:'2026-12-30',
  sourceUrl:'https://api.alternative.me/fng/'+suffix,retrievedAt:completedAt,httpStatus:null,observation:null,publishedOn:null});
 const read=()=>parseIntakeAuditPreview({...blank,items,completedAt,format:'P15_TRACKER_INTAKE_AUDIT_1'},Date.parse(completedAt));
 const parsed=read();
 assert.equal(parsed.items.size,47);
 assert.deepEqual(parsed.items.get('fear_greed').map(r=>[r.sourceUrl,r.sourceThrough,r.observation]),
  checks.map(r=>[r.sourceUrl,r.sourceThrough,null]));
 checks[0].observation='2026-12-30';
 assert.throws(read);
 checks[0].observation=null;
 checks[0].status='shared-response-checked-withheld';
 assert.throws(read);
 checks[0].reason='paired-source-review';
 assert.equal(read().items.get('fear_greed')[0].observation,null);
 checks[0].sourceThrough=null;
 assert.throws(read);
 checks[0].sourceThrough='2026-12-30';
 checks[0].sourceUrl='https://fred.stlouisfed.org/series/VIXCLS';
 assert.throws(read);
});

test('legacy failed requests are not GPU observations or verified HBM reports',async()=>{
 const {parseIntakeAuditPreview}=await import('../src/market/phase15-intake-audit-preview.mjs');
 const {trackerDefinitions}=await import('../src/phase25/tracker-model.mjs');
 const completedAt='2026-12-30T01:00:00.000Z',blank={stored:false,formalOutcome:null};
 const items=trackerDefinitions.map(({id})=>({...blank,id,checks:[]}));
 const read=()=>parseIntakeAuditPreview({...blank,items,completedAt,format:'P15_TRACKER_INTAKE_AUDIT_1'},Date.parse(completedAt));
 for(const feed of ['gpu','hbm']){
  const row={feed,status:'retry',scope:'indicator',kind:'보고',stored:false,retrievedAt:completedAt,
   httpStatus:null,observation:null,reportDay:null,sourceThrough:null,publishedOn:null};
  row[feed==='gpu'?'observation':'reportDay']='2026-12-29';
  items.find(r=>r.id===feed+'_price').checks.push(row);
 }
 const result=read().items;
 assert.equal(result.get('gpu_price')[0].observation,null);
 assert.equal(result.get('hbm_price')[0].reportDay,null);
 items.find(r=>r.id==='hbm_price').checks[0].status='no-new-quote';
 assert.equal(read().items.get('hbm_price')[0].reportDay,'2026-12-29');
});

test('the same dated public receipt reaches the held route and CSV without backfilling a quote',()=>{
 const now=new Date('2026-12-30T22:34:11.398Z'),asOf='2026-12-29';
 const read=at=>inputRoutes({used:[],excluded:[]},true,{},asOf,at);
 const rows=read(now),csv=routeCsv(rows,'NDX',asOf,'v3');
 const reason=id=>rows.find(r=>r.route.id===id).reason;
 assert.equal(rows.filter(r=>r.reason.includes('2026-12-31 KST 점검')).length,12);
 assert.equal(rows.filter(r=>r.reason.includes('소급 제외')).length,7);
 assert.ok(read(new Date(+now-1)).every(r=>!r.reason.includes('2026-12-31 KST 점검')));
 for(const id of ['nasdaq','sox','nasdaq100_futures']){
  assert.match(reason(id),/12-30 관측 · 보고 · 전망 기준일 이후 관측 · 소급 제외/);
  assert.ok(csv.includes(reason(id)));
 }
 assert.match(reason('btc_etf'),/coinboss.com · 2026-12-29 관측 · 보고 · 점검 기록만/);
 assert.match(reason('cdx_hy'),/12-29 관측 · 등가 스프레드 환산 추정/);
 assert.ok(rows.every(r=>!r.input));
});

test('1.5 수집 시각을 관측일이나 발표일로 대체하지 않는다',()=>{
 const at=new Date('2026-12-30T22:34:11.398Z'),asOf='2026-12-29';
 const {rows}=intakeStatus(asOf,at);
 assert.equal(rows.filter(r=>r.timing).length,12);
 const rate=rows.find(r=>r.id==='sofr');
 assert.equal(rate.date,asOf);
 assert.equal(rate.timing,'보관본 수집 2026-12-30T22:30:07.507Z · 발표일 미기록');
 assert.ok(rows.filter(r=>r.outcome!=='new-observation').every(r=>!r.timing));
 const routes=inputRoutes({used:[],excluded:[]},true,{},asOf,at);
 const row=routes.find(r=>r.route.id==='sofr');
 assert.equal(row.reference.date,'2026-12-28');
 assert.ok(row.reason.includes(rate.timing));
 assert.ok(routeCsv(routes,'NDX',asOf,'v3').includes(rate.timing));
});

test('관측일이 기준일 이내인 후속 수집 기록을 미래 관측과 중복 집계하지 않는다',()=>{
 const at=new Date('2026-12-30T22:34:11.398Z'),day='2026-12-29';
 const audit=intakeStatus(day,at);
 const ids=['sofr','btc','cdx_ig','cdx_hy','btc_etf'];
 assert.deepEqual(audit.rows.filter(r=>r.collectedLater).map(r=>r.id),ids);
 assert.equal(audit.collectedLater,ids.length);
 assert.equal(audit.later,7);
 assert.ok(audit.rows.every(r=>!r.collectedLater||(!r.later&&r.timing)));
 assert.equal(intakeStatus('2026-12-30',at).collectedLater,0);
 const restored=restoredIntake(audit,new Map(),[]);
 assert.equal(restored.rows.filter(r=>r.collectedLater).length,ids.length);
 const rows=inputRoutes({used:[],excluded:[]},true,{},day,at);
 const label='보관본은 기준일 이후 수집';
 assert.deepEqual(rows.filter(r=>r.reason.includes(label)).map(r=>r.route.id),ids);
 const extra=audit.rows.find(r=>r.id==='nasdaq').extra;
 assert.deepEqual(extra.map(r=>[r.date,r.later,r.collectedLater]),[['2026-12-28',false,true]]);
 assert.equal(routeCsv(rows,'NDX',day,'v3').split(label).length-1,ids.length+1);
 const earlier=intakeStatus('2026-12-27',at).rows.find(r=>r.id==='nasdaq').extra[0];
 assert.ok(earlier.later&&!earlier.collectedLater);
 assert.ok(!intakeStatus('2026-12-30',at).rows.find(r=>r.id==='nasdaq').extra[0].collectedLater);
});

test('정기 점검과 추가 대조 원문은 CSV에서 같은 주소를 재사용하고 수치 입력과 분리한다',()=>{
 const day='2026-12-29',at=new Date('2026-12-30T22:34:11.398Z');
 const rows=inputRoutes({used:[],excluded:[]},true,{},day,at);
 const linked=rows.filter(r=>r.reviewLinks.some(l=>l.scope==='current'));
 assert.equal(linked.length,12);
 assert.equal(linked.flatMap(r=>r.reviewLinks).filter(l=>l.scope!=='archive').length,13);
 const csv=routeCsv(rows,'SPX',day,'v3');
 const lines=csv.split('\r\n').slice(1);
 for(const row of linked){
  const cells=lines[rows.indexOf(row)].slice(1,-1).split('","');
  const urls=cells[14].split(' ');
  assert.equal(cells[18],'');
  for(const {url,label,timing} of row.reviewLinks){
   assert.equal(urls.filter(u=>u===url).length,1);
   assert.ok(cells[17].includes(label+' · '+timing+' · 참고 링크 '+(urls.indexOf(url)+1)+'번'));
  }
 }
 const nasdaq=linked.find(r=>r.route.id==='nasdaq');
 assert.match(nasdaq.reviewLinks[1].label,/추가 대조 · 2026-12-28/);
 assert.ok(!csv.includes('phase15_rec_'));
});

test('뉴욕 장 마감 뒤 수집한 같은 날짜의 보관본은 최초 발표나 다음 날 수집으로 집계하지 않는다',()=>{
 const now=new Date('2026-12-30T22:34:11.398Z'),day='2026-12-30';
 const audit=intakeStatus(day,now);
 const after=audit.rows.filter(r=>r.afterClose);
 assert.equal(after.length,12);
 assert.ok(after.every(r=>!r.later&&!r.collectedLater));
 assert.ok(audit.rows.find(r=>r.id==='nasdaq').extra[0].afterClose);
 assert.equal(restoredIntake(audit,new Map(),[]).rows.filter(r=>r.afterClose).length,after.length);
 const csv=routeCsv(inputRoutes({used:[],excluded:[]},true,{},day,now),'NDX',day,'v3');
 assert.ok(csv.includes('뉴욕 정규장 마감 후 수집'));
 assert.ok(!intakeStatus('2026-12-29',now).rows.some(r=>r.afterClose));
});

test('January readback preserves December observation dates and does not backfill the v3 cutoff',()=>{
 const at=new Date('2026-12-31T22:33:11.955Z');
 const audit=intakeStatus('2026-12-29',at);
 assert.equal(audit.checkedOn,'2027-01-01');
 assert.equal(audit.rows.length,47);
 assert.equal(audit.fresh,15);
 assert.equal(audit.later,15);
 const fresh=audit.rows.filter(r=>r.outcome==='new-observation');
 assert.ok(fresh.every(r=>r.timing&&r.later&&!('value' in r)));
 for(const id of ['cdx_ig','cdx_hy','fed_assets','fed_treasuries','bank_reserves','tga']){
  assert.equal(fresh.find(r=>r.id===id).date,'2026-12-30');
 }
 assert.notEqual(intakeStatus(audit.asOf,new Date(+at-1)).checkedOn,audit.checkedOn);
});

test('점검 실패와 이전 보관 기록을 분리하고 같은 수집 건은 한 번만 센다',()=>{
 const asOf='2026-12-29',at=new Date('2026-12-31T22:33:11.955Z');
 const byId=new Map(intakeStatus(asOf,at).rows.map(r=>[r.id,r]));
 const nq=byId.get('nasdaq100_futures');
 assert.equal(nq.outcome,'failed');
 assert.equal(nq.date,null);
 assert.equal(nq.trail.latest.date,'2026-12-30');
 assert.equal(nq.trail.byClose.date,'2026-12-24');
 assert.equal(byId.get('dow').trail.editions,1);
 assert.equal(byId.get('on_rrp').trail.editions,5);
 assert.equal(byId.get('cpi_core').trail.latest.date,'2026-11');
 assert.match(byId.get('hy_spread').trail.latest.kind,/추정/);
 assert.match(byId.get('vix').trail.latest.kind,/보고/);
 assert.equal(byId.get('wti').trail.latest,undefined);
 for(const {trail} of byId.values()){
  assert.doesNotMatch(JSON.stringify(trail),/phase15_|"value"|rowsSha|receiptKey/);
  if(trail.byClose)assert.ok(!trail.byClose.afterClose&&!trail.byClose.collectedLater&&!trail.byClose.later);
 }
 const old=intakeStatus(asOf,new Date('2026-12-29T22:36:05.415Z'));
 assert.ok(old.rows.every(r=>!r.trail.latest||r.trail.latest.date<=asOf));
});

test('전망 기준일과 사후값을 분리하고 서로 다른 보고값은 채택하지 않는다',()=>{
 const day='2026-12-29';
 const rows=inputRoutes({used:[],excluded:[]},true,{},day,new Date('2027-01-02T00:00:00Z'));
 const read=id=>observationSplit(rows.find(row=>row.route.id===id),day);
 assert.equal(read('vix').value,'15.55점');
 assert.equal(read('fear_greed').value,'12점');
 assert.equal(read('cnn_fear_greed').value,'');
 assert.equal(read('cnn_fear_greed').conflict,'54점 / 52점');
 for(const id of ['btc_etf','nasdaq100_futures'])assert.equal(read(id).value,'');
 const row=rows.find(r=>r.route.id==='vix');
 assert.equal(observationSplit(row,'2026-12-28').value,undefined);
 assert.equal(observationSplit({...row,input:{private:true}},day).value,undefined);
});

test('SOFR 수집 시각과 재확인 보도일은 최초 발표 시각으로 간주하지 않는다',()=>{
 const day='2026-12-29';
 const rows=inputRoutes({used:[],excluded:[]},true,{},day,new Date('2027-01-02T00:00:00Z'));
 const read=id=>observationSplit(rows.find(row=>row.route.id===id),day);
 assert.equal(read('sofr').receipt.late,true);
 assert.equal(read('sofr').event,null);
 assert.match(read('sofr').note,/종가 후 수집/);
 assert.match(read('nand_price').event.timing,/재확인/);
 assert.equal(read('fed_assets').event.published,'2026-12-28');
 const gpu=observationSplit(rows.find(r=>r.route.id==='gpu_price'),'2026-12-28');
 assert.equal(gpu.event.published,'2026-12-27');
 assert.equal(gpu.date,'2026-12-25');
 assert.match(gpu.url,/dec27$/);
 assert.match(gpu.value,/47,811/);
 assert.equal(gpu.kind,'호가 추정');
 assert.equal(gpu.laterEvent.published,day);
});

test('기준일 이전의 관측 쌍만 사용하며 사후 변화량과 비교 불가 수치는 제외한다',()=>{
 const day='2026-12-29';
 const rows=inputRoutes({used:[],excluded:[]},true,{},day,new Date('2027-01-02T00:00:00Z'));
 const read=row=>observationComparison(row,observationSplit(row,day),day);
 const find=id=>rows.find(row=>row.route.id===id);
 const vix=find('vix');
 assert.match(read(vix).change,/\+0\.12점/);
 assert.match(read(find('fear_greed')).change,/-1점/);
 assert.equal(read(find('cnn_fear_greed')).change,undefined);
 const cutoff={...vix.reference.cutoff,delta:1.27};
 assert.equal(read({...vix,reference:{...vix.reference,cutoff}}).change,undefined);
});

test('원문이 다른 비교와 CTA 보도일, 정책 상·하한을 일반 차트 날짜와 분리한다',()=>{
 const day='2026-12-29';
 const rows=inputRoutes({used:[],excluded:[]},true,{},day,new Date('2027-01-02T00:00:00Z'));
 const read=row=>observationComparison(row,observationSplit(row,day),day);
 const find=id=>rows.find(row=>row.route.id===id);
 const cta=find('algo_buying');
 assert.equal(read(cta).end,'2026-12-22');
 assert.equal(read(cta).start,'2026-12-01');
 assert.match(read(cta).url,/tickmill/);
 const bad={...cta.reference.priorEvidence,end:cta.reference.date};
 assert.ok(read({...cta,reference:{...cta.reference,priorEvidence:bad}}).hold);
 assert.match(read(find('hy_spread')).url,/alfred/);
 assert.match(read(find('sox')).url,/NASDAQSOX/);
 const target=read(find('fed_target_range'));
 assert.match(target.prior,/3.75~4.00%/);
 assert.notEqual(target.url,target.upperUrl);
 assert.equal(read(find('dram_price')).prior,undefined);
});

test('CNN 동일 관측일 대조는 사후 확인과 최초 보도를 분리하고 변화량으로 사용하지 않는다',()=>{
 const day='2026-12-29';
 const row=inputRoutes({used:[],excluded:[]},true,{},day,new Date('2027-01-02T00:00:00Z'))
  .find(row=>row.route.id==='cnn_fear_greed');
 const read=r=>observationComparison(r,observationSplit(r,day),day);
 const {separate,hold,change}=read(row);
 assert.ok(hold);
 assert.equal(change,undefined);
 assert.equal(separate.change,undefined);
 assert.match(separate.timing,/2026-12-28 보도 · 2026-12-31 대조 확인.*기준일 이후/);
 assert.deepEqual(separate.points.map(p=>[p.date,p.value]),[['2026-12-24',54],['2026-12-24',52]]);
 const cutoff={...row.reference.cutoff,published:'2026-12-30'};
 assert.equal(read({...row,reference:{...row.reference,cutoff}}).separate,undefined);
});

test('수치가 없는 과거 사례에 현재 보고값을 소급 적용하지 않는다',async()=>{
 const {historicalLimit}=await import('../src/phase25/input-routes.mjs');
 const stats={total:30,pairs:0,singles:0,held:30,documentHolds:0,unmatched:30,supportedHolds:0};
 for(const id of ['vix','btc_etf','hy_spread','sp500_growth_margin']){
  const [date,source,reason,url]=historicalLimit(id,stats,'2026-12-29');
  assert.ok(source&&reason&&url.startsWith('https://')&&date<='2026-12-29');
  assert.equal(historicalLimit(id,stats,'2026-11-30'),undefined);
  assert.equal(historicalLimit(id,{...stats,pairs:1,held:29},'2026-12-29'),undefined);
 }
});

test('12월 28일 보관본은 사후 표제와 공개 그래프의 관측 시점을 분리한다',()=>{
 const day='2026-12-28';
 const rows=inputRoutes({used:[],excluded:[]},true,{},day,new Date('2027-01-02T00:00:00Z'));
 const read=id=>{
  const row=rows.find(r=>r.route.id===id);
  const r=observationSplit(row,day);
  assert.ok(r.later);
  return {...r,comparison:observationComparison(row,r,day)};
 };
 const sofr=read('sofr');
 assert.equal(sofr.date,'2026-12-24');
 assert.equal(sofr.event.published,day);
 assert.equal(sofr.receipt.collectedAt,'2026-12-28T22:31:30.640Z');
 assert.equal(sofr.later.date,day);
 assert.match(laterCaption(sofr),/다음 영업일 공표/);
 assert.equal(sofr.laterEvent,null);
 assert.match(sofr.comparison.change,/2026-12-23 대비 \+3 bp/);
 assert.equal(read('fed_assets').event.published,'2026-12-17');
 assert.equal(read('fed_assets').date,'2026-12-16');
 assert.equal(read('dow').date,'2026-12-24');
 assert.equal(read('nasdaq').date,'2026-12-24');
 assert.equal(read('btc').date,'2026-12-27');
 for(const id of ['dow','nasdaq','btc']){
  const r=read(id);
  assert.equal(r.comparison.end,r.date);
  assert.match(r.note,/장 마감 후.*당일 값 제외/);
  if(id==='btc'){
   assert.match(r.note,/2026-12-28 UTC 일말/);
   assert.equal(r.excluded.url,r.url);
  }else{
   assert.match(r.note,/AP 장 마감 후 보도 2026-12-28T21:42:51Z/);
   assert.match(r.excluded.url,/^https:\/\/apnews\.com\//);
   assert.notEqual(r.excluded.url,r.url);
   assert.notEqual(r.excluded.url,r.later.url);
   assert.equal(r.event,null);
   const row=rows.find(x=>x.route.id===id);
   assert.equal(observationSplit(row,'2026-12-27').excluded,undefined);
  }
 }
 assert.equal(read('srf').value,'0 USD 백만');
 assert.equal(read('srf').receipt.late,true);
 assert.match(read('us2y').comparison.change,/0 bp/);
 assert.match(read('cdx_hy').comparison.change,/-0.02 가격 포인트/);
 assert.match(read('sox').comparison.hold,/비교 보류/);
 const nq=read('nasdaq100_futures');
 assert.equal(nq.value,'');
 assert.equal(nq.comparison.change,undefined);
 assert.deepEqual(nq.comparison.separate.points.map(p=>p.value),[28186.75,28247.25]);
 const gpu=read('gpu_price');
 assert.match(laterCaption(gpu),/동일 관측 재보도.*2026-12-29/);
 assert.match(laterCaption(read('fed_assets')), /2026-12-23 기준.*2026-12-28.*장 마감 후/);
 assert.ok(observationHeld(nq));
 assert.ok(!observationHeld(read('srf')));
 assert.ok(!observationHeld(gpu));
 assert.equal(gpu.comparison.change,undefined);
 assert.match(gpu.comparison.hold,/후속 보도/);
 const offer=rows.find(r=>r.route.id==='gpu_price');
 assert.equal(observationSplit(offer,'2026-12-27').value,undefined);
 assert.equal(observationSplit({...offer,reference:{...offer.reference,display:'다른 호가'}},day).value,undefined);
 for(const id of ['institutional_buying','btc_etf']){
  const r=read(id);
  assert.equal(r.date,undefined);
  assert.equal(r.event,undefined);
  assert.equal(r.value,undefined);
  assert.ok(observationHeld(r));
  assert.ok(r.review.checked<day);
  assert.equal(observationSplit(rows.find(x=>x.route.id===id),r.review.checked).review,undefined);
 }
 assert.match(read('institutional_buying').review.source,/CFTC/);
 assert.match(read('btc_etf').review.note,/최초 게시일 미확인/);
});

test('관측 비교는 표시값과 그래프 양쪽 끝이 일치할 때만 원문과 산정 기준을 연결한다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const rows=day=>inputRoutes({used:[],excluded:[]},true,{},day);
 const day='2026-12-29',current=rows(day);
 for(const id of ['m2','bank_reserves','sofr','cdx_hy','gpu_price','nand_price','institutional_buying']){
  const row=current.find(x=>x.route.id===id),chart=referencePlot(id,day);
  const point=observationSplit(row,day);
  const compare=()=>observationComparison(row,point,day,()=>chart);
  assert.equal(compare().basis,chart.basis,id);
  assert.equal(compare().url,chart.samples.at(-2).url,id);
  const line=Object.values(chart.lines)[0];
  line[line.length-2]+=1;
  assert.equal(compare().url,undefined,id);
  assert.match(compare().basis,/그래프 대조 보류/);
  line[line.length-2]=chart.samples.at(-2).value;
  point.value+=' 단위 오류';
  row.reference.display=point.value;
  assert.equal(compare().url,undefined,id);
 }
 const prior='2026-12-28',earlier=rows(prior);
 const basis=id=>observationSplit(earlier.find(x=>x.route.id===id),prior).archivedComparison.basis;
 assert.match(basis('bank_reserves'),/수요일 지급준비금 잔액/);
 assert.match(basis('cdx_hy'),/가격 중앙값.*전일 대비 아님/);
});

test('January 2 holiday review keeps six later receipts separate from December 29 inputs',()=>{
 const at=new Date('2027-01-01T22:32:57.449Z');
 const audit=intakeStatus('2026-12-29',at);
 assert.equal(audit.checkedOn,'2027-01-02');
 assert.equal(new Set(audit.rows.map(r=>r.id)).size,47);
 const fresh=audit.rows.filter(r=>r.outcome==='new-observation');
 assert.deepEqual(fresh.map(r=>r.id).sort(),['btc','btc_etf','cdx_hy','cdx_ig','fear_greed','nasdaq100_futures']);
 for(const row of fresh){
  const latest=row.trail.latest;
  assert.ok(row.later&&latest.later&&latest.url&&latest.timing);
  assert.equal(latest.date,row.id==='fear_greed'?'2027-01-01':'2026-12-31');
  assert.match(latest.kind,row.id==='cdx_hy'?/추정/:/보고/);
  assert.ok(!('value' in row));
 }
 assert.notEqual(intakeStatus(audit.asOf,new Date(+at-1)).checkedOn,audit.checkedOn);
});

test('휴일과 점검 실패에도 출처 이력은 남고 직접 입력과 중복 집계되지 않는다',()=>{
 const at=new Date('2027-01-01T22:32:57.449Z'),day='2026-12-29';
 const rows=inputRoutes({used:[],excluded:[]},true,{},day,at);
 const get=id=>rows.find(r=>r.route.id===id).reviewLinks;
 const csv=routeCsv(rows,'NDX',day,'v3').split('\r\n').slice(1);
 assert.equal(rows.filter(r=>get(r.route.id).length).length,39);
 assert.equal(rows.filter(r=>r.reviewLinks.some(l=>l.scope==='current')).length,6);
 assert.match(get('gpu_price')[0].timing,/2027-01-02 KST 점검 실패/);
 assert.match(get('nasdaq100_futures')[0].timing,/공식 정산가 미확인/);
 assert.match(get('btc_etf')[0].timing,/CoinBoss 보고/);
 const sofr=get('sofr');
 assert.equal(sofr.length,2);
 assert.match(sofr[0].timing,/소급 제외/);
 assert.match(sofr[1].label,/기준 종가까지 수집한 기록 · 2026-12-24/);
 for(const [i,{reviewLinks}] of rows.entries()){
  const cells=csv[i].slice(1,-1).split('","'),urls=cells[14].split(' ');
  assert.equal(cells[18],'');
  for(const link of reviewLinks){
   assert.equal(urls.filter(u=>u===link.url).length,1);
   assert.ok(cells[17].includes(link.label+' · '+link.timing+' · 참고 링크 '+(urls.indexOf(link.url)+1)+'번'));
   assert.doesNotMatch(JSON.stringify(link),/phase15_|receiptKey|rowsSha|"value"/);
  }
 }
});

test('Nasdaq Trader 보조 기록은 원래 점검 이후에만 보이며 실패한 날에도 대표값으로 승격하지 않는다',()=>{
 const day='2026-12-29';
 const read=at=>intakeStatus(day,new Date(at)).rows.find(r=>r.id==='nasdaq');
 const before=read('2026-12-29T22:36:05.414Z');
 assert.deepEqual(before.trail.archived,[]);
 assert.deepEqual(before.trail.sameDay,[]);
 const first=read('2026-12-29T22:36:05.415Z');
 assert.equal(first.extra.length,2);
 assert.deepEqual(first.trail.sameDay.map(r=>r.date),['2026-12-24']);
 const at='2027-01-01T22:32:57.449Z',row=read(at);
 assert.equal(row.outcome,'failed');
 assert.deepEqual(row.extra,[]);
 const {archived,sameDay,editions,byClose}=row.trail;
 assert.equal(editions,4);
 assert.equal(byClose.date,'2026-12-24');
 assert.deepEqual(archived.map(r=>[r.date,r.collectedLater,r.afterClose]),[
  ['2026-12-29',true,false],['2026-12-28',true,false],
  ['2026-12-24',false,true],['2026-12-23',false,true]
 ]);
 assert.deepEqual(sameDay.map(r=>[r.date,new URL(r.url).hostname]),[
  ['2026-12-29','indexes.nasdaqomx.com'],['2026-12-24','cbci.co.kr']
 ]);
 const links=inputRoutes({used:[],excluded:[]},true,{},day,new Date(at)).find(r=>r.route.id==='nasdaq').reviewLinks;
 assert.equal(links.filter(l=>l.url.includes('nasdaqtrader.com')).length,4);
 assert.equal(links.filter(l=>l.timing.includes('종가 일치 미검증')).length,4);
 assert.equal(new Set(links.map(l=>l.url+l.timing+l.label)).size,links.length);
 assert.ok(links.every(l=>l.scope==='archive'&&l.timing.includes('수치 입력 제외')));
});
