import test from 'node:test';
import assert from 'node:assert/strict';
import {collectionPlan,OFFICIAL_RECURRING,assertRecurringRoute,dueGroups} from '../src/market/phase15-recurring-policy.mjs';
import {INDICATORS} from '../src/market/phase15-registry.mjs';
import {OFFICIAL_GAP_KEYS} from '../src/market/phase15-official-gap-keys.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
import {ARCHIVE_KEYS} from '../src/market/phase15-private-archive-keys.mjs';
import {historySQL,prepareRecurring} from '../scripts/prepare-phase15-recurring.mjs';
import {projectOfficialGap} from '../src/market/phase15-official-gap.mjs';
import {createHash} from 'node:crypto';
const today=new Date(),collectedAt=today.toISOString(),retrievedOn=new Date(+today+9*3600000).toISOString().slice(0,10),hash='a'.repeat(64);
const keys=(id,variant)=>[...ARCHIVE_KEYS.filter(x=>x.id===id),...OFFICIAL_GAP_KEYS.filter(x=>x.id===id&&x.variant===variant),...RECURRING_RECEIPTS.filter(x=>x.id===id&&x.variant===variant)].map(k=>[k.key,1,k.series,k.variant||null,hash]);
const input=(id,variant,rows,url,publishedOn=null)=>({id,variant,rows,sourceUrl:url,sourcePublishedOn:publishedOn,releaseId:publishedOn||rows.at(-1)[0],collectedAt,retrievedOn,sourceSha256:hash,sourceHashKind:'original-response-bytes',rightsConfirmed:true,officialReportConfirmed:true,history:{protected:true,owner_token:hash,fingerprint:hash,keys:keys(id,variant),rows:[],item_id:id,variant,window_first:rows[0][0],window_last:rows.at(-1)[0],row_count:0,rows_fingerprint:hash}});
const h41Fixture=(release='2026-12-17',obs='2026-12-16')=>{
 const table=(rows)=>({unit:'Millions of dollars',column:'Wednesday',date:obs,rows});
 return {releaseDate:release,sourceUrl:'https://www.federalreserve.gov/releases/h41/'+release.replaceAll('-','')+'/',observationDate:obs,table1:table([['U.S. Treasury securities','700'],['Reserve balances with Federal Reserve Banks','300'],['U.S. Treasury, General Account','200']]),table5:table([['Total assets','1234'],['U.S. Treasury securities','700'],['Other deposits held by depository institutions','300'],['U.S. Treasury, General Account','200']])};
};
const withH41=(p,snapshot)=>({...p,h41Snapshot:snapshot,sourceSha256:createHash('sha256').update(JSON.stringify(snapshot)).digest('hex'),sourceHashKind:'normalized-selected-rows'});

test('all 47 tracker indicators classified once: 24 new routes, 6 reuse, 17 blocked; no VIX/FINRA/CFTC substitution',()=>{
 const ids=INDICATORS.filter(i=>i.tracker).map(i=>i.id);
 assert.equal(ids.length,47);assert.equal(ids.filter(id=>collectionPlan(id).state==='recurring').length,24);assert.equal(ids.filter(id=>collectionPlan(id).state==='reuse').length,6);assert.equal(ids.filter(id=>collectionPlan(id).state==='hold').length,17);
 for(const id of ['vix','vxn','margin_debt','hy_spread','ppi_core','institutional_buying','on_rrp'])assert.throws(()=>assertRecurringRoute(id,'h41'));
 for(const [id,s] of Object.entries(OFFICIAL_RECURRING))assert.equal(assertRecurringRoute(id,s.group).route,s.group);
});
test('due groups use ET calendar, not a claim of actual publication; no Saturday Treasury or monthly duplicate',()=>{
 assert.deepEqual(dueGroups({now:'2027-01-14T22:00:00Z',blsCpiDates:['2027-01-13'],blsPpiDates:['2027-01-14'],lastSeen:{cpi:'2027-01-13'},actualFomcNew:false}),['treasury','h41','ppi','crypto-fng']);
 assert.deepEqual(dueGroups({now:'2027-01-16T22:00:00Z',blsCpiDates:['2027-01-13'],lastSeen:{cpi:'2027-01-13',h41:'2027-01-14','crypto-fng':'2027-01-16'}}),[]);
});
test('guarded exact history, unique new row, identical duplicate, CAS and exact readback',()=>{
 const url='https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612',p=input('us2y','primary',[['2026-12-24','3.50']],url);
 const q=historySQL('us2y','primary','2026-12-24','2026-12-24');assert.match(q,/2 Yr/);assert.match(q,/has_table_privilege/);assert.match(q,/fingerprint/);
 const plan=prepareRecurring(p);assert.equal(plan.status,'new-content');assert.match(plan.insertSQL,/serializable/);assert.match(plan.insertSQL,/on conflict do nothing/);assert.match(plan.verifySQL,/exact_matches/);assert.equal(plan.receipt.count,1);assert.equal(plan.receipt.recurring,true);assert.ok(!Object.hasOwn(plan.receipt,'rows'));
 p.history.rows=[{document_key:p.history.keys.at(-1)[0],row:['2026-12-24','3.5'],collected_at:null,published_on:null}];p.history.row_count=1;assert.equal(prepareRecurring(p).status,'duplicate');
 p.rows[0][1]='3.51';assert.throws(()=>prepareRecurring(p));p.history.protected=false;assert.throws(()=>prepareRecurring(p));assert.throws(()=>historySQL('sofr','primary','2026-12','2026-12'));
});
test('official tracker intake preserves provenance and the original deduplication key without a rights attestation',()=>{
 const p=input('us2y','primary',[['2026-12-24','3.50']],'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612');
 const legacy=prepareRecurring(p);
 delete p.rightsConfirmed;
 p.intakeMode='tracker';
 assert.deepEqual(prepareRecurring(p),legacy);
 for(const patch of [{officialReportConfirmed:false},{sourceUrl:'https://other.example/'},{intakeMode:'unknown'},
  {history:{...p.history,protected:false}}])assert.throws(()=>prepareRecurring({...p,...patch}));
});
test('history scope, complete row inventory and exact CAS prevent mismatched private lookup',()=>{
 const p=input('us2y','primary',[['2026-12-24','3.50']],'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612');
 const q=historySQL('us2y','primary','2026-12-24','2026-12-24');
 assert.match(q,/'us2y' as item_id,'primary' as variant,'2026-12-24' as window_first,'2026-12-24' as window_last/);
 assert.match(q,/jsonb_array_length\(ri.rows\) as row_count/);assert.match(q,/as rows_fingerprint/);
 const plan=prepareRecurring(p);assert.match(plan.insertSQL,/h.row_count=0 and h.rows_fingerprint=/);assert.match(plan.insertSQL,/and h.keys=convert_from\(decode\(/);assert.match(plan.insertSQL,/and h.rows=convert_from\(decode\(/);
 for(const mismatch of [{item_id:'fed_assets'},{variant:'NSA'},{window_first:'2026-12-23'},{window_last:'2026-12-25'},{row_count:1},{rows_fingerprint:null}]){
  assert.throws(()=>prepareRecurring({...p,history:{...p.history,...mismatch}}));
 }
});
test('no unrecorded stored key, incomplete old history, or undefined source scope allowed',()=>{
 const p=withH41(input('fed_assets','primary',[['2026-12-16','1234']],'https://www.federalreserve.gov/releases/h41/20261217/','2026-12-17'),h41Fixture());
 assert.equal(prepareRecurring(p).status,'new-content');
 const wrong=structuredClone(p);wrong.history.keys.pop();assert.throws(()=>prepareRecurring(wrong));
 const unseen=structuredClone(p);unseen.history.keys.push(['phase15_rec_fed_assets_primary_unrecorded',1,'H41/H41/RESPPMA_N.WW','primary',hash]);assert.throws(()=>prepareRecurring(unseen));
 assert.throws(()=>prepareRecurring({...p,officialReportConfirmed:false}));assert.throws(()=>prepareRecurring({...p,sourceUrl:'https://example.invalid/'}));
});

test('BEA SA exact table, revision-safe first intake, no same-release replacement',async()=>{
 const p=input('pce_core','SA',[['2022-10','120'],['2022-11','121']],'https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx','2026-12-23');
 const plan=prepareRecurring(p);assert.equal(plan.status,'new-content');assert.equal(plan.receipt.series,'DPCCRG');assert.equal(plan.receipt.count,2);
 assert.ok(historySQL('pce_core','SA','2026-10','2026-11').includes('phase15_rec_pce_core_SA_'));
 assert.throws(()=>prepareRecurring({...p,variant:'NSA'}));
 assert.throws(()=>prepareRecurring({...p,rows:[['2026-12','123']]}));
 const payload=JSON.parse(Buffer.from(plan.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());
 const ownerId='synthetic-owner';
 const item=await projectOfficialGap('pce_core',[{user_id:ownerId,module:'research_reference',document_key:plan.receipt.key,revision:1,payload}],{ownerId,today,manifest:[plan.receipt]});
 assert.equal(item.lastAsOf,'2022-11');assert.equal(item.valueBasis,'monthly-index-level');assert.equal(item.seasonallyAdjustedRows.length,2);assert.equal(item.rows.at(-1).value,121);
 assert.match(item.analysisNotes[0],/Table 2.8.4/);
});

test('BLS source parser and runner refuse silently omitted month, future-month publication and incomplete Treasury feed',async()=>{
 const {spawnSync}=await import('node:child_process'),{mkdtempSync,writeFileSync,rmSync}=await import('node:fs'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
 const dir=mkdtempSync(join(tmpdir(),'phase15-synthetic-'));
 try{
  const path=join(dir,'response');const run=(group,data,first,last)=>{writeFileSync(path,data);return spawnSync('python',['scripts/parse-phase15-official-response.py',group,path,first,last],{encoding:'utf8'});};
  const ids=['CUUR0000SA0','CUSR0000SA0','CUUR0000SA0L1E','CUSR0000SA0L1E'];
  const data=['M09','M10','M11'].map(period=>({year:'2025',period,value:period==='M10'?'-':'100',footnotes:period==='M10'?[{code:'X',text:'Missing data'}]:[{}]}));
  const source={status:'REQUEST_SUCCEEDED',Results:{series:ids.map(seriesID=>({seriesID,data}))}};
  const good=run('cpi',JSON.stringify(source),'2025-09','2025-11');assert.equal(good.status,0);assert.equal(JSON.parse(good.stdout)[0].rows[1][1],null);
  source.Results.series[0].data=data.filter(r=>r.period!=='M10');
  assert.notEqual(run('cpi',JSON.stringify(source),'2025-09','2025-11').status,0);
  const treas='<feed xmlns="http://www.w3.org/2005/Atom"><link rel="next" href="next"/></feed>';
  assert.notEqual(run('treasury',treas,'2026-12-01','2026-12-24').status,0);
  const url='https://api.bls.gov/publicAPI/v1/timeseries/data/';
  const p=input('cpi_core','NSA',[['2026-10','100',[]],['2026-11','101',[]]],url,'2026-12-27');
  assert.equal(prepareRecurring(p).status,'new-content');
  assert.throws(()=>prepareRecurring(input('cpi_core','NSA',[['2026-09','100',[]],['2026-11','101',[]]],url,'2026-12-27')));
  assert.throws(()=>prepareRecurring(input('cpi_core','NSA',[['2026-12','101',[]]],url,'2026-12-27')));
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('D01 exact FD49104 pair and independent readback metadata; original definition not assumed',async()=>{
 const route=OFFICIAL_RECURRING.ppi_core;assert.deepEqual(route.series,{NSA:'WPUFD49104',SA:'WPSFD49104'});assert.match(route.alternative,/트래커 정의 일치 미확인/);
 const actual=RECURRING_RECEIPTS.filter(x=>x.id==='ppi_core'&&x.retrievedOn==='2026-12-27'&&x.releaseId==='2026-12-15');assert.deepEqual(actual.map(x=>[x.variant,x.count,x.missing]),[['NSA',49,0],['SA',40,0]]);
 for(const variant of ['NSA','SA']){
  const p=input('ppi_core',variant,[['2026-11','101',[]]],'https://api.bls.gov/publicAPI/v1/timeseries/data/','2026-12-15');
  const plan=prepareRecurring(p);assert.equal(plan.status,'new-content');assert.match(historySQL('ppi_core',variant,'2026-11','2026-11'),new RegExp(route.series[variant]));
  const payload=JSON.parse(Buffer.from(plan.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());assert.equal(payload.alternativeDefinition,route.alternative);
 }
});
test('D05 Alternative.me only, UTC timestamp and upstream classification, gaps not fabricated',async()=>{
 const url='https://api.alternative.me/fng/?limit=3',row=(day,v,c)=>[day,v,String(Date.parse(day+'T00:00:00Z')/1000),c];
 const p=input('fear_greed','primary',[row('2026-12-24','10','Extreme Fear'),row('2026-12-26','75','Greed')],url);
 const plan=prepareRecurring(p);assert.equal(plan.status,'new-content');
 assert.match(historySQL('fear_greed','primary','2026-12-24','2026-12-26'),/ALTERNATIVE_ME_BITCOIN_FNG/);
 const payload=JSON.parse(Buffer.from(plan.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());
 const ownerId='test-owner',doc={user_id:ownerId,module:'research_reference',document_key:plan.receipt.key,revision:1,payload};
 const item=await projectOfficialGap('fear_greed',[doc],{manifest:[plan.receipt],ownerId,today});
 assert.equal(item.rows.length,2);assert.equal(item.rows[1].breakBefore,true);assert.equal(item.missing,1);assert.equal(item.rows[1].classification,'Greed');assert.equal(item.status,'부분 자료');assert.match(item.alternativeDefinition,/공급자 동일/);assert.match(item.binding.source,/Alternative.me/);
 for(const change of [{sourceUrl:'https://example.com/'},{rows:[row('2026-12-24','101','Fear')]},{rows:[['2026-12-24','10','1234567890','Fear']]},{sourcePublishedOn:'2026-12-26'}])assert.throws(()=>prepareRecurring({...p,...change}));
});

test('NY Fed direct daily SOFR: exact percentRate, effective date, rights notice, no FRED or fabricated release date; previous edition retained',async()=>{
 const {spawnSync}=await import('node:child_process'),{mkdtempSync,writeFileSync,rmSync}=await import('node:fs'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
 const {SOFR_NOTICE,SOFR_RIGHTS}=await import('../src/market/phase15-nyfed-sofr-policy.mjs');
 const dir=mkdtempSync(join(tmpdir(),'phase15-sofr-test-'));
 const url='https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2026-12-21&endDate=2026-12-24&type=rate';
 try{
  const file=join(dir,'response.json');
  const record={type:'SOFR',effectiveDate:'2026-12-23',percentRate:3.21,revisionIndicator:''};
  const parse=x=>{writeFileSync(file,JSON.stringify({refRates:[x]}));return spawnSync('python',['scripts/parse-phase15-official-response.py','nyfed-sofr',file,'2026-12-21','2026-12-24'],{encoding:'utf8'});};
  assert.equal(parse(record).status,0);
  for(const invalid of [{...record,percent:3.21},{...record,percentRate:null},{...record,type:'SOFRAI'},{...record,effectiveDate:'2026-12-20'},{...record,revisionIndicator:'unknown'},{...record,footnoteId:2}])assert.notEqual(parse(invalid).status,0);
  const p=input('sofr','primary',[['2026-12-23','3.21','']],url);
  const plan=prepareRecurring(p);assert.equal(plan.status,'new-content');assert.equal(plan.receipt.series,'NYFED_SOFR');assert.equal(plan.receipt.publishedOn,null);
  const ownerId='synthetic-owner',payload=JSON.parse(Buffer.from(plan.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());
  assert.equal(payload.sourceNotice,SOFR_NOTICE);assert.equal(payload.rightsUrl,SOFR_RIGHTS);assert.equal(payload.estimated,false);
  const item=await projectOfficialGap('sofr',[{user_id:ownerId,module:'research_reference',document_key:plan.receipt.key,revision:1,payload}],{ownerId,today,manifest:[plan.receipt]});
  assert.equal(item.rows[0].value,3.21);assert.equal(item.lastAsOf,'2026-12-23');assert.equal(item.sourceNotice,SOFR_NOTICE);assert.equal(item.sourcePublishedOn,null);
  assert.throws(()=>prepareRecurring({...p,sourceUrl:'https://fred.stlouisfed.org/series/SOFR'}));
  assert.throws(()=>prepareRecurring({...p,sourcePublishedOn:'2026-12-24'}));
  p.history.rows=[{document_key:p.history.keys.at(-1)[0],row:['2026-12-23','3.21',''],collected_at:'2026-12-24T13:00:00Z',published_on:null}];p.history.row_count=1;
  assert.equal(prepareRecurring(p).status,'duplicate');
  assert.throws(()=>prepareRecurring({...p,rows:[['2026-12-23','3.22','']]}));
  const fix=prepareRecurring({...p,rows:[['2026-12-23','3.22','Y']]});assert.equal(fix.status,'new-content');
  const fixPayload=JSON.parse(Buffer.from(fix.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());
  assert.deepEqual(fixPayload.supersedes,[['2026-12-23',p.history.keys.at(-1)[0]]]);
  assert.ok(dueGroups({now:'2026-12-28T22:00:00Z',sofrPublicationDates:['2026-12-28']}).includes('nyfed-sofr'));
  assert.ok(!dueGroups({now:'2026-12-28T22:00:00Z',sofrPublicationDates:['2026-12-28'],lastSeen:{'nyfed-sofr':'2026-12-28'}}).includes('nyfed-sofr'));
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('NY Fed overnight result alternative: Treasury-only reverse repo, all overnight repo, include tests and zero, no stock or regular-only substitution',async()=>{
 const {spawnSync}=await import('node:child_process'),{mkdtempSync,writeFileSync,rmSync}=await import('node:fs'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
 const {REPO_SERIES,REPO_ALTERNATIVE,REPO_GROUP,repoNotice,validRepoRow}=await import('../src/market/phase15-nyfed-repo-policy.mjs');
 const dir=mkdtempSync(join(tmpdir(),'phase15-repo-test-'));
 const url='https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2026-12-24&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight';
 const base={operationDate:'2026-12-24',settlementDate:'2026-12-24',maturityDate:'2026-12-28',termCalenderDays:4,term:'Overnight',auctionStatus:'Results'};
 const op=(i,operationType,parts,note='')=>({...base,operationId:'RP 122426 '+i,operationType,note,totalAmtAccepted:parts.reduce((s,t)=>s+t[1],0),totalAmtSubmitted:parts.reduce((s,t)=>s+t[1],0),details:parts.map(t=>({securityType:t[0],amtAccepted:t[1]}))});
 const source=[op(1,'Repo',[['Treasury',2000000],['Agency',1000000],['Mortgage-Backed',0]]),op(2,'Repo',[['Treasury',3000000]],'exercise'),op(3,'Reverse Repo',[['Treasury',5000000]]),op(4,'Reverse Repo',[['Mortgage-Backed',9000000]],'exercise'),op(5,'Reverse Repo',[['Treasury',0]],'exercise')];
 try{
  const file=join(dir,'response.json');
  const parse=operations=>{writeFileSync(file,JSON.stringify({repo:{operations}}));return spawnSync('python',['scripts/parse-phase15-official-response.py',REPO_GROUP,file,'2026-12-24','2026-12-27'],{encoding:'utf8'});};
  const result=parse(source);assert.equal(result.status,0);
  const parsed=JSON.parse(result.stdout);assert.deepEqual(parsed.map(x=>x.rows),[[['2026-12-24','5','RP 122426 3;RP 122426 5']],[['2026-12-24','6','RP 122426 1;RP 122426 2']]]);
  for(const bad of [[...source,source[0]],[{...source[0],totalAmtAccepted:1},...source.slice(1)],[{...source[0],term:'Term'},...source.slice(1)],[{...source[0],auctionStatus:'Released'},...source.slice(1)],[{...source[0],settlementDate:'2026-12-29'},...source.slice(1)],[{...source[0],details:[{securityType:'Unknown',amtAccepted:3000000}]},...source.slice(1)]])assert.notEqual(parse(bad).status,0);
  assert.ok(validRepoRow(['2026-12-24','0','RP 122426 1']));assert.ok(!validRepoRow(['2026-12-24','1','RP 122426 1;RP 122426 1']));
  for(const {id,variant,rows} of parsed){
   const p=input(id,variant,rows,url);
   const plan=prepareRecurring(p);assert.equal(plan.status,'new-content');assert.equal(plan.receipt.series,REPO_SERIES[id]);assert.equal(plan.receipt.publishedOn,null);
   const ownerId='synthetic-owner',payload=JSON.parse(Buffer.from(plan.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());
   assert.equal(payload.sourceNotice,repoNotice(p.retrievedOn));assert.equal(payload.alternativeDefinition,REPO_ALTERNATIVE[id]);
   assert.equal(payload.estimated,false);assert.equal(payload.modelEligible,false);
   const item=await projectOfficialGap(id,[{user_id:ownerId,module:'research_reference',document_key:plan.receipt.key,revision:1,payload}],{ownerId,today,manifest:[plan.receipt]});
   assert.equal(item.rows[0].value,+rows[0][1]);assert.equal(item.unit,'USD 백만');assert.equal(item.alternativeDefinition,REPO_ALTERNATIVE[id]);assert.equal(item.sourceNotice,repoNotice(p.retrievedOn));
   assert.throws(()=>prepareRecurring({...p,sourceUrl:'https://fred.stlouisfed.org/series/RRPONTSYD'}));
   assert.throws(()=>prepareRecurring({...p,sourcePublishedOn:'2026-12-24'}));
   p.history.rows=[{document_key:p.history.keys.at(-1)[0],row:rows[0],collected_at:'2026-12-24T19:00:00Z',published_on:null}];p.history.row_count=1;
   assert.equal(prepareRecurring(p).status,'duplicate');
   assert.throws(()=>prepareRecurring({...p,rows:[[rows[0][0],'100',rows[0][2]]]})); // no undocumented correction
  }
  assert.ok(dueGroups({now:'2026-12-28T22:00:00Z',repoPublicationDates:['2026-12-28']}).includes(REPO_GROUP));
  assert.ok(!dueGroups({now:'2026-12-28T22:00:00Z',repoPublicationDates:['2026-12-28'],lastSeen:{[REPO_GROUP]:'2026-12-28'}}).includes(REPO_GROUP));
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('Coin Metrics Community BTC PriceUSD: exact UTC daily close, no partial day/paging/other asset or benchmark masquerade',async()=>{
 const {spawnSync}=await import('node:child_process'),{mkdtempSync,writeFileSync,rmSync}=await import('node:fs'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
 const {BTC_GROUP,BTC_SERIES,BTC_ALTERNATIVE,BTC_NOTICE,validBtcRow}=await import('../src/market/phase15-coinmetrics-policy.mjs');
 const dir=mkdtempSync(join(tmpdir(),'phase15-btc-test-'));
 const url='https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2026-12-24&end_time=2026-12-26&page_size=2000';
 const row={asset:'btc',time:'2026-12-24T00:00:00.000000000Z',PriceUSD:'100.123456789'};
 try{
  const file=join(dir,'response.json');
  const parse=x=>{writeFileSync(file,JSON.stringify(x));return spawnSync('python',['scripts/parse-phase15-official-response.py',BTC_GROUP,file,'2026-12-24','2026-12-26'],{encoding:'utf8'});};
  assert.equal(parse({data:[row]}).status,0);
  for(const invalid of [{data:[row,row]},{data:[{...row,asset:'eth'}]},{data:[{...row,PriceUSD:null}]},{data:[{...row,time:'2026-12-24T12:00:00.000000000Z'}]},{data:[row],next_page_token:'more'}])assert.notEqual(parse(invalid).status,0);
  const rows=[['2026-12-24','100.123456789',row.time]],p=input('btc','primary',rows,url);
  assert.ok(!validBtcRow(rows[0],'2026-12-24T23:59:59Z'));
  const plan=prepareRecurring(p);assert.equal(plan.receipt.series,BTC_SERIES);assert.equal(plan.receipt.publishedOn,null);
  const ownerId='synthetic-owner',payload=JSON.parse(Buffer.from(plan.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());
  assert.equal(payload.sourceNotice,BTC_NOTICE);assert.equal(payload.alternativeDefinition,BTC_ALTERNATIVE);assert.equal(payload.modelEligible,false);assert.equal(payload.estimated,false);
  const item=await projectOfficialGap('btc',[{user_id:ownerId,module:'research_reference',document_key:plan.receipt.key,revision:1,payload}],{ownerId,today,manifest:[plan.receipt]});
  assert.equal(item.rows[0].value,+rows[0][1]);assert.equal(item.unit,'USD/BTC');assert.equal(item.sourceNotice,BTC_NOTICE);assert.equal(item.alternativeDefinition,BTC_ALTERNATIVE);
  assert.throws(()=>prepareRecurring({...p,sourceUrl:url.replace('assets=btc','assets=eth')}));
  assert.throws(()=>prepareRecurring({...p,sourcePublishedOn:'2026-12-24'}));
  p.history.rows=[{document_key:p.history.keys.at(-1)[0],row:rows[0],collected_at:'2026-12-25T19:00:00Z',published_on:null}];p.history.row_count=1;
  assert.equal(prepareRecurring(p).status,'duplicate');
  assert.throws(()=>prepareRecurring({...p,rows:[['2026-12-24','999',row.time]]}));
  assert.ok(dueGroups({now:'2026-12-28T22:00:00Z',btcPublicationDates:['2026-12-27']}).includes(BTC_GROUP));
  assert.ok(!dueGroups({now:'2026-12-28T22:00:00Z',btcPublicationDates:['2026-12-28']}).includes(BTC_GROUP));
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('NDX licensed independent API only, estimated rows with no manufactured gap or 10-year history',async()=>{
 const {NDX_PE_CANONICAL,ndxPeSource}=await import('../src/market/phase15-dollarliquidity-ndx-policy.mjs');
 const rows=[['2026-12-23','20'],['2026-12-26','21']],p=input('nasdaq100_forward_pe','primary',rows,NDX_PE_CANONICAL+'?days=10');
 assert.ok(ndxPeSource(p.sourceUrl));assert.ok(!ndxPeSource('https://dollarliquidity.com/valuation'));assert.ok(!ndxPeSource(NDX_PE_CANONICAL+'?days=4000'));
 const plan=prepareRecurring(p),payload=JSON.parse(Buffer.from(plan.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());
 const item=await projectOfficialGap(p.id,[{user_id:'fixture',module:'research_reference',document_key:plan.receipt.key,revision:1,payload}],{ownerId:'fixture',today,manifest:[plan.receipt]});
 assert.equal(item.estimated,true);assert.equal(item.rows[1].breakBefore,true);assert.equal(item.archiveCoverage.complete,false);assert.equal(item.rows.length,2);
 assert.throws(()=>prepareRecurring({...p,sourceUrl:'https://dollarliquidity.com/valuation'}));assert.throws(()=>prepareRecurring({...p,rows:[['2026-12-23','0'],rows[1]]}));
 assert.ok(dueGroups({now:'2026-12-27T22:00:00Z',ndxPePublicationDates:['2026-12-27']}).includes('dollarliquidity-ndx-pe'));
});
test('curated media facts separate from unattended routes; exact allowlist, owner, dates, estimate, no fake history',async()=>{
 const {CURATED_REPORTS}=await import('../src/market/phase15-curated-report-policy.mjs');
 const {CURATED_REPORT_RECEIPTS}=await import('../src/market/phase15-curated-report-receipts.mjs');
 for(const [id,s] of Object.entries(CURATED_REPORTS)){
  const rows=[[s.observation,id==='cnn_fear_greed'?'50':'123.45']],p=input(id,'primary',rows,s.url,s.published);
  p.releaseId=s.observation;p.sourceHashKind='normalized-selected-rows';p.officialReportConfirmed=false;p.reportFactConfirmed=true;
  // Historical source-review fixtures must use their actual review date, not the
  // wall clock after KST midnight. Keep the production same-day rights gate intact.
  if(s.rightsCheckedOn){p.collectedAt=s.rightsCheckedOn+'T12:00:00Z';p.retrievedOn=s.rightsCheckedOn;}
  p.history.keys=CURATED_REPORT_RECEIPTS.filter(r=>r.id===id).map(r=>[r.key,1,r.series,r.variant,hash]);
  if(s.rightsCheckedOn){
   const nextCollection=new Date(Date.parse(s.rightsCheckedOn+'T15:00:00Z'));
   if(+nextCollection<=Date.now())assert.throws(()=>prepareRecurring({...p,collectedAt:nextCollection.toISOString(),retrievedOn:new Date(+nextCollection+9*3600000).toISOString().slice(0,10)}));
  }
  assert.equal(collectionPlan(id).state,'hold');assert.throws(()=>assertRecurringRoute(id,'curated-public-report'));
  const plan=prepareRecurring(p),payload=JSON.parse(Buffer.from(plan.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());
  assert.equal(plan.receipt.recurring,false);assert.equal(plan.receipt.curatedReport,true);
  const doc={user_id:'fixture',module:'research_reference',document_key:plan.receipt.key,revision:1,payload},opts={ownerId:'fixture',today,manifest:[plan.receipt]};
  const item=await projectOfficialGap(id,[doc],opts);assert.equal(item.estimated,true);assert.equal(item.rows.length,1);assert.equal(item.unit,s.unit);assert.equal(item.archiveCoverage.complete,false);assert.equal(item.curatedReport,true);
  if(s.alternativeDefinition){assert.equal(item.alternativeDefinition,s.alternativeDefinition);await assert.rejects(projectOfficialGap(id,[{...doc,payload:{...payload,alternativeDefinition:'다른 정의'}}],opts));}
  if(id==='cnn_fear_greed')for(const invalid of ['101','50.5','-1'])assert.throws(()=>prepareRecurring({...p,rows:[[s.observation,invalid]]}));
  if(s.flowBasis){const {periodView}=await import('../src/market/phase15-model.mjs');assert.equal(periodView(item,item.rows,'1d').flow.total,123.45);assert.equal(periodView(item,item.rows,'1w').flow,null);}
  await assert.rejects(projectOfficialGap(id,[{...doc,user_id:'other'}],opts));await assert.rejects(projectOfficialGap(id,[{...doc,payload:{...payload,estimated:false}}],opts));
  assert.throws(()=>prepareRecurring({...p,officialReportConfirmed:true}));assert.throws(()=>prepareRecurring({...p,sourceUrl:'https://example.com/'}));
 }
});
test('individually reviewed follow-up dates project append-only comparable report history and gaps',async()=>{
 const {curatedReport}=await import('../src/market/phase15-curated-report-policy.mjs');
 const {CURATED_REPORT_RECEIPTS}=await import('../src/market/phase15-curated-report-receipts.mjs');
 const {createHash}=await import('node:crypto');
 const id='dow',s=curatedReport(id),p=input(id,'primary',[[s.observation,'123.45']],s.url,s.published);
 // Both fixtures must precede the simulated 03:00 UTC read, independent of test wall time.
 p.collectedAt='2026-12-29T00:00:00Z';p.retrievedOn='2026-12-29';
 p.releaseId=s.observation;p.sourceHashKind='normalized-selected-rows';p.officialReportConfirmed=false;p.reportFactConfirmed=true;p.history.keys=CURATED_REPORT_RECEIPTS.filter(r=>r.id===id).map(r=>[r.key,1,r.series,r.variant,hash]);
 const first=prepareRecurring(p),payload=JSON.parse(Buffer.from(first.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());
 const row=[['2026-12-28','125']],sha=createHash('sha256').update(JSON.stringify(row)).digest('hex');
 const e={...s,id,observation:'2026-12-28',published:'2026-12-29',url:'https://example.com/independent-report',rightsCheckedOn:'2026-12-29',reviewMode:'single-independent-public-fact',reviewBasis:'fixture reviewed single fact'};
 const collectedAt='2026-12-29T01:00:00Z',k={...first.receipt,key:'synthetic_report_second',first:e.observation,last:e.observation,sha,rowsSha:sha,url:e.url,publishedOn:e.published,collectedAt,retrievedOn:e.rightsCheckedOn,releaseId:e.observation};
 const v={...payload,rows:row,sourceUrl:e.url,sourcePublishedOn:e.published,collectedAt,retrievedOn:e.rightsCheckedOn,releaseId:e.observation,sourceSha256:sha,normalizedRowsSha256:sha,version:sha,reportReviewMode:e.reviewMode,reportReviewBasis:e.reviewBasis,rightsCheckedOn:e.rightsCheckedOn};
 const docs=[{user_id:'fixture',module:'research_reference',document_key:first.receipt.key,revision:1,payload},{user_id:'fixture',module:'research_reference',document_key:k.key,revision:1,payload:v}];
 const opts={ownerId:'fixture',today:new Date('2026-12-29T03:00:00Z'),manifest:[first.receipt,k],curatedFollowups:[e]};
 await assert.rejects(projectOfficialGap(id,docs,{...opts,today:new Date('2026-12-29T00:30:00Z')}));
 const view=await projectOfficialGap(id,docs,opts);assert.equal(view.rows.length,2);assert.equal(view.rows[1].breakBefore,true);assert.equal(view.lastAsOf,e.observation);assert.equal(view.binding.sourceUrl,e.url);assert.equal(view.archiveCoverage.complete,false);
 await assert.rejects(projectOfficialGap(id,docs,{...opts,curatedFollowups:[]}));
 await assert.rejects(projectOfficialGap(id,[docs[0],{...docs[1],payload:{...v,reportReviewBasis:'unreviewed'}}],opts));
});

test('CDX licensed prior history uses same private CAS/receipt and retains existing rounded observation, expiry break, exact metadata',async()=>{
 const {CURATED_REPORTS}=await import('../src/market/phase15-curated-report-policy.mjs');
 const {CURATED_REPORT_RECEIPTS}=await import('../src/market/phase15-curated-report-receipts.mjs');
 const {IRATES_CDX_SOURCE}=await import('../src/market/phase15-irates-cdx-policy.mjs');
 const decode=plan=>JSON.parse(Buffer.from(plan.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());
 const at='2026-12-27T12:00:00Z',now=new Date('2026-12-27T13:00:00Z');
 for(const [id,model] of [['cdx_ig','field'],['cdx_hy','price']]){
  const base=CURATED_REPORTS[id],known=CURATED_REPORT_RECEIPTS.filter(k=>k.id===id).map(k=>[k.key,1,k.series,k.variant,hash]);
  const draft=(rows,url)=>{const p=input(id,'primary',rows,url);return {...p,collectedAt:at,retrievedOn:'2026-12-27',sourceHashKind:'normalized-selected-rows',officialReportConfirmed:false,reportFactConfirmed:true,history:{...p.history,keys:known}};};
  const a=prepareRecurring(draft([[base.observation,'50']],base.url));
  const hist=[['2026-12-21','50.5','2031-06-20',10,model],['2026-12-22','51.5','2031-12-20',12,model],['2026-12-23','52.5','2031-12-20',15,model]],p=draft(hist,IRATES_CDX_SOURCE);
  const plan=prepareRecurring(p);assert.equal(plan.receipt.cdxHistory,true);assert.equal(plan.receipt.count,3);assert.equal(plan.receipt.recurring,false);assert.match(plan.insertSQL,/isolation level serializable/);assert.match(plan.verifySQL,/exact_matches/);
  const doc=plan=>({user_id:'fixture',module:'research_reference',document_key:plan.receipt.key,revision:1,payload:decode(plan)});
  const opts={ownerId:'fixture',today:now,manifest:[a.receipt,plan.receipt]},docs=[doc(a),doc(plan)];
  const item=await projectOfficialGap(id,docs,opts);
  assert.equal(item.rows.length,4);assert.deepEqual(item.rows.map(x=>x.value),[50.5,51.5,52.5,50]);assert.deepEqual(item.rows.map(x=>x.breakBefore),[false,true,false,true]);assert.equal(item.rows.at(-1).date,base.observation);assert.equal(item.archiveCoverage.complete,false);assert.equal(item.estimated,true);assert.equal(item.modelEligible,false);assert.equal(item.unit,'bp');
  for(const patch of [{sourceUrl:base.url},{sourceHashKind:'original-response-bytes'},{rows:[...hist,[base.observation,'50','2031-12-20',15,model]]},{rows:[{date:'2026-12-23'}]}])assert.throws(()=>prepareRecurring({...p,...patch}));
  await assert.rejects(projectOfficialGap(id,[docs[1]],{...opts,manifest:[plan.receipt]}));
  await assert.rejects(projectOfficialGap(id,[docs[0],{...docs[1],payload:{...docs[1].payload,unit:'price'}}],opts));
  assert.throws(()=>historySQL(id,'primary','2026-12-21',base.observation));
 }
});

test('Board Z.1 quarterly margin liabilities are estimated official alternative; exact quarters and revisions only',async()=>{
 const {Z1_MARGIN_SOURCE,Z1_MARGIN_GROUP}=await import('../src/market/phase15-z1-margin-policy.mjs');
 const {periodView}=await import('../src/market/phase15-model.mjs');
 const rows=[['2025-12-31','100'],['2026-03-31','110'],['2026-06-30','120'],['2026-09-30','130']];
 const p=input('margin_debt','primary',rows,Z1_MARGIN_SOURCE,'2026-12-10');
 const plan=prepareRecurring(p);assert.equal(plan.receipt.count,4);
 const payload=JSON.parse(Buffer.from(plan.insertSQL.match(/convert_from\(decode\('([^']+)'/)[1],'base64').toString());
 const doc={user_id:'fixture',module:'research_reference',document_key:plan.receipt.key,revision:1,payload};
 const result=await projectOfficialGap('margin_debt',[doc],{ownerId:'fixture',today:new Date(Date.now()+1000),manifest:[plan.receipt]});
 assert.equal(result.cadence,'분기');assert.equal(result.unit,'USD 백만');assert.equal(result.estimated,true);assert.equal(result.archiveCoverage.complete,false);
 assert.equal(periodView(result,result.rows,'6m').baseline,'2026-03-31');assert.equal(periodView(result,result.rows,'1m').change,null);assert.equal(periodView(result,result.rows,'6m').change.value,20);
 assert.equal(periodView(result,result.rows.filter(r=>r.date!=='2026-06-30'),'6m').change,null);
 for(const patch of [{sourceUrl:'https://www.finra.org/'},{sourcePublishedOn:null},{sourceHashKind:'normalized-selected-rows'},{rows:[rows[0],rows[2]]},{rows:[['2026-09-29','130']]}])assert.throws(()=>prepareRecurring({...p,...patch}));
 assert.deepEqual(dueGroups({now:'2027-03-11T22:30:00Z',z1PublicationDates:['2027-03-11'],lastSeen:{treasury:'2027-03-11',h41:'2027-03-11','crypto-fng':'2027-03-11',[Z1_MARGIN_GROUP]:'2026-12-10'}}),[Z1_MARGIN_GROUP]);
 const invalid=structuredClone(doc);invalid.payload.estimated=false;await assert.rejects(projectOfficialGap('margin_debt',[invalid],{ownerId:'fixture',today:new Date(Date.now()+1000),manifest:[plan.receipt]}));
});

test('ECOS monthly price index alternative: original unit, provisional finalization, missing months and exact source',async()=>{
 const {BOK_MEMORY_SOURCE,BOK_MEMORY_GROUP}=await import('../src/market/phase15-bok-memory-policy.mjs');
 const {periodView}=await import('../src/market/phase15-model.mjs');
 for(const id of ['dram_price','nand_price']){
  const rows=[['2026-10','100','final'],['2026-11','120','provisional']],p=input(id,'primary',rows,BOK_MEMORY_SOURCE,'2026-12-22');
  const plan=prepareRecurring(p),payload=JSON.parse(Buffer.from(plan.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());
  const doc={user_id:'fixture',module:'research_reference',document_key:plan.receipt.key,revision:1,payload};
  const item=await projectOfficialGap(id,[doc],{ownerId:'fixture',today:new Date(Date.now()+1000),manifest:[plan.receipt]});
  assert.equal(item.cadence,'월간');assert.equal(item.unit,'지수 (2020=100)');assert.equal(item.estimated,false);assert.equal(item.rows.at(-1).provisional,true);assert.equal(item.lastAsOf,'2026-11');
  assert.equal(periodView(item,item.rows,'1m').change.value,20);assert.equal(periodView(item,item.rows,'1d').change,null);
  for(const patch of [{sourceUrl:'https://trendforce.com/'},{rows:[['2026-10','100','final'],['2026-11','120','final']]},{rows:[['2026-09','100','final'],rows[1]]},{rows:[['2026-10','100','provisional']]},{sourceHashKind:'normalized-selected-rows'}])assert.throws(()=>prepareRecurring({...p,...patch}));
  const prior=p.history.keys.at(-1)[0],priorRow={document_key:prior,row:['2026-10','100','provisional'],collected_at:'2026-11-20T01:00:00Z',published_on:'2026-11-20'};
  const finalized=prepareRecurring({...p,history:{...p.history,rows:[priorRow],row_count:1}});
  const revision=JSON.parse(Buffer.from(finalized.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());assert.deepEqual(revision.supersedes,[['2026-10',prior]]);assert.equal(revision.rows[0][2],'final');
  const invalid=structuredClone(doc);invalid.payload.indexBasis='USD';await assert.rejects(projectOfficialGap(id,[invalid],{ownerId:'fixture',today:new Date(Date.now()+1000),manifest:[plan.receipt]}));
 }
 assert.deepEqual(dueGroups({now:'2027-01-21T22:30:00Z',bokMemoryPublicationDates:['2027-01-22'],lastSeen:{treasury:'2027-01-21',h41:'2027-01-21','crypto-fng':'2027-01-21',[BOK_MEMORY_GROUP]:'2026-12-22'}}),[BOK_MEMORY_GROUP]);
});

test('H.4.1 official holiday calendar excludes Dec 24/25, Monday publication is due only at 16:30 ET and remains due until exact release receipt',async()=>{
 const {H41_RELEASES,H41_CALENDAR_SOURCE,H41_JAN_CALENDAR_SOURCE,h41Due,h41DueReleases,h41KnownScheduleAllows}=await import('../src/market/phase15-h41-calendar.mjs');
 assert.deepEqual(H41_RELEASES.filter(x=>x.sourceUrl===H41_CALENDAR_SOURCE).map(x=>x.date),['2026-12-03','2026-12-10','2026-12-17','2026-12-28','2026-12-31']);
 assert.deepEqual(H41_RELEASES.filter(x=>x.sourceUrl===H41_JAN_CALENDAR_SOURCE).map(x=>x.date),['2027-01-07','2027-01-14','2027-01-21','2027-01-28']);
 for(const now of ['2026-12-24T22:00:00Z','2026-12-25T22:00:00Z','2026-12-27T22:30:00Z','2026-12-28T21:29:59Z'])assert.ok(!dueGroups({now,lastSeen:{h41:'2026-12-17'}}).includes('h41'));
 for(const now of ['2026-12-28T21:30:00Z','2026-12-28T22:30:00Z','2026-12-29T22:30:00Z']){assert.ok(dueGroups({now,lastSeen:{h41:'2026-12-17'}}).includes('h41'));assert.ok(!dueGroups({now,lastSeen:{h41:'2026-12-28'}}).includes('h41'));}
 assert.equal(h41Due('2026-12-28T22:30:00Z','2026-12-17').date,'2026-12-28');
 assert.deepEqual(h41DueReleases('2027-01-01T22:30:00Z','2026-12-17').map(x=>x.date),['2026-12-28','2026-12-31']);
 assert.equal(h41Due('2027-02-04T22:30:00Z','2027-01-28'),null); // next unreviewed month requires official calendar
 assert.equal(h41KnownScheduleAllows('2026-12-24','2026-12-27T12:00:00Z'),false);
 assert.equal(h41KnownScheduleAllows('2026-12-28','2026-12-28T21:29:59Z'),false);
 assert.equal(h41KnownScheduleAllows('2026-12-28','2026-12-28T21:30:00Z'),true);
 const invalid=withH41(input('fed_assets','primary',[['2026-12-23','1234']],'https://www.federalreserve.gov/releases/h41/20261224/','2026-12-24'),h41Fixture('2026-12-24','2026-12-23'));
 assert.throws(()=>prepareRecurring(invalid)); // date URL alone cannot prove a non-publication
 const badWednesday=withH41(input('fed_assets','primary',[['2026-12-15','1234']],'https://www.federalreserve.gov/releases/h41/20261217/','2026-12-17'),h41Fixture('2026-12-17','2026-12-15'));
 assert.throws(()=>prepareRecurring(badWednesday));
});

test('H.4.1 official selected-cell contract cross-validates Table 1 and 5 Wednesday observations before any CAS plan',async()=>{
 const {h41SelectedRows}=await import('../src/market/phase15-h41-release.mjs');
 const snapshot=h41Fixture(),selected=h41SelectedRows(snapshot);
 for(const [id,rows] of Object.entries(selected)){
  const p=withH41(input(id,'primary',rows,snapshot.sourceUrl,snapshot.releaseDate),snapshot);
  assert.equal(prepareRecurring(p).status,'new-content');
  assert.throws(()=>prepareRecurring({...p,sourceSha256:hash}));
  assert.throws(()=>prepareRecurring({...p,releaseId:'2026-12-16'}));
  assert.throws(()=>prepareRecurring({...p,h41Snapshot:undefined}));
 }
 for(const mutate of [
  x=>x.table1.column='Averages of daily figures',x=>x.table5.column='Change since',
  x=>x.table5.date='2026-12-09',x=>x.table1.unit='Billions of dollars',
  x=>x.table5.rows.find(r=>r[0]==='U.S. Treasury, General Account')[1]='201',
  x=>x.table1.rows[0][0]='Securities held outright',x=>x.table1.rows.pop(),
  x=>x.table5.rows[0][1]='1,234',x=>x.table5.rows[0][1]='0',x=>x.table5.rows[0][1]='100',
  x=>x.table5.rows[2][0]='Reserve balances with Federal Reserve Banks'
 ]){const bad=structuredClone(snapshot);mutate(bad);assert.throws(()=>h41SelectedRows(bad));}
});

test('Z.1 flow alternatives preserve signed SAAR and use exact non-overlapping quarter sums only',async()=>{
 const {Z1_FLOWS,Z1_FLOW_UNIT,Z1_FLOW_DISPLAY_UNIT}=await import('../src/market/phase15-z1-flow-policy.mjs');
 const {Z1_MARGIN_SOURCE}=await import('../src/market/phase15-z1-margin-policy.mjs');
 const {periodView}=await import('../src/market/phase15-model.mjs');
 for(const [id,s] of Object.entries(Z1_FLOWS)){
  const rows=[['2025-12-31','-400'],['2026-03-31','0'],['2026-06-30','800'],['2026-09-30','-200']];
  const p=input(id,'primary',rows,Z1_MARGIN_SOURCE,'2026-12-10'),plan=prepareRecurring(p);
  const payload=JSON.parse(Buffer.from(plan.insertSQL.match(/convert_from\(decode\('([^']+)'/)[1],'base64'));
  assert.equal(payload.unit,Z1_FLOW_UNIT);assert.equal(payload.seriesId,s.series);
  const doc={user_id:'fixture',module:'research_reference',document_key:plan.receipt.key,revision:1,payload};
  const opts={ownerId:'fixture',today:new Date(Date.now()+1000),manifest:[plan.receipt]};
  const item=await projectOfficialGap(id,[doc],opts);
  assert.equal(item.unit,Z1_FLOW_DISPLAY_UNIT);assert.equal(item.cadence,'분기');
  assert.deepEqual(item.rows.map(r=>r.rawSaar),[-400,0,800,-200]);
  assert.deepEqual(item.rows.map(r=>r.value),[-100,0,200,-50]);
  assert.equal(periodView(item,item.rows,'6m').flow.total,150);assert.equal(periodView(item,item.rows,'6m').flow.start,'2026-04-01');
  assert.equal(periodView(item,item.rows,'1y').flow.total,50);assert.equal(periodView(item,item.rows,'1d').flow,null);
  assert.equal(periodView(item,item.rows.filter(r=>r.date!=='2026-06-30'),'6m').flow,null);
  assert.equal(periodView(item,item.rows,'3y').flow,null);
  for(const patch of [{unit:'USD millions'},{table:'wrong'},{estimated:false}])await assert.rejects(projectOfficialGap(id,[{...doc,payload:{...payload,...patch}}],opts));
  for(const patch of [{sourceUrl:'https://example.com/'},{rows:[['2026-09-30','1.5']]},{sourceHashKind:'normalized-selected-rows'}])assert.throws(()=>prepareRecurring({...p,...patch}));
 }
});

test('recurring writer and receipt reader agree on canonical UTC, real release and latest coordinate',async()=>{
 const {verifiedRecurringReceipts}=await import('../src/market/phase15-recurring-status.mjs');
 const cases=[
  input('cpi_core','NSA',[['2026-11','101',[]]],'https://api.bls.gov/publicAPI/v1/timeseries/data/','2026-12-27'),
  input('us2y','primary',[['2026-12-24','3.50']],'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612'),
  input('fed_target_range','primary',[['2026-12-10','3.5','3.75',-25],['2026-12-24','3.25','3.5',-25]],'https://www.federalreserve.gov/monetarypolicy/openmarket.htm')
 ];
 // Synthetic FOMC anchor and change; no actual new meeting or rate claimed.
 cases[2].history.rows=[{document_key:cases[2].history.keys.at(-1)[0],row:cases[2].rows[0],collected_at:null,published_on:null}];cases[2].history.row_count=1;
 for(const p of cases){
  const plan=prepareRecurring(p);
  assert.equal(plan.status,'new-content');
  const opts={knownAt:new Date(Date.now()+1000).toISOString()};
  const r=plan.receipt;
  assert.equal(verifiedRecurringReceipts(p.id,{...opts,receipts:[r]}).length,1);
  // A future release is relative to the synthetic receipt's actual retrieval day, not a fixed calendar date.
  const futureRelease=new Date(Date.parse(r.retrievedOn+'T00:00:00Z')+86400000).toISOString().slice(0,10);
  for(const invalid of ['fake-release',futureRelease,'2026-02-30']){
   assert.throws(()=>prepareRecurring({...p,releaseId:invalid}));
   assert.equal(verifiedRecurringReceipts(p.id,{...opts,receipts:[{...r,releaseId:invalid}]}).length,0);
  }
  assert.throws(()=>prepareRecurring({...p,collectedAt:p.collectedAt.replace('Z','+00:00')}));
  assert.throws(()=>prepareRecurring({...p,collectedAt:'2026-12-26T24:00:00Z'}));
 }
});

