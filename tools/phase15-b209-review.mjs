import {dailyReviewWorklist} from '../src/market/phase15-daily-review.mjs';
// Offline replay. No server, database, credentials, tracker export or HTTP clients.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {collect,parseFeed} from '../scripts/phase15-account-collect.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';
import {loadPhase15,phaseOneEvidence} from '../src/market/phase15-model.mjs';
import {automaticHistory} from '../src/market/phase15-automatic-history.mjs';
import {compareLocalHistory,LOCAL_HISTORY_SPECS} from '../src/market/phase15-local-history-compare.mjs';
import {isoDay} from '../src/market/phase15-account-daily.mjs';
import {hySettlement,hyAnnex,hyOriginal,hyRedUrl,supplierReports} from '../src/market/phase15-source-brief.mjs';
import {groupedChecks,stamp} from './phase15-b208-review.mjs';
const read=(dir,k)=>readFileSync(join(dir,k),'utf8');
const json=(dir,k)=>JSON.parse(read(dir,k));
const ny='America/New_York',ldn='Europe/London';
export function cdxCheck(a,b){
 const issues=[];
 for(const k of ['family','series','version','red','maturity','tenor','valuation','source','field','unit','side','zone','instant']){
  if(!a?.[k]||!b?.[k])issues.push(k+'-missing');
  else if(a[k]!==b[k])issues.push(k+'-different');
 }
 for(const r of [a,b]){
  if(r?.family!=='CDX.NA.HY'||r?.field!=='index-close'||r?.tenor!=='5Y'||r?.series!==47||r?.maturity!==hySettlement.maturity||
    ![1,2].includes(r?.version)||!Number.isFinite(r?.value))issues.push('definition');
  const ref=r?.version===1?hyOriginal:hyAnnex;
  if(r?.red!==ref.red||r?.valuation<ref.annex)issues.push('annex');
  if(r?.indexFactor!=null&&r.indexFactor!==ref.indexFactor)issues.push('factor');
  if(r?.currency!=null&&r.currency!=='USD')issues.push('currency');
  if(r?.version===1&&r?.valuation>=hyAnnex.annex)issues.push('legacy-version-review');
  if(!['price','bp'].includes(r?.unit)||!['mid','bid','ask'].includes(r?.side))issues.push('quote-review');
  if(!isoDay(r?.valuation)||![ny,ldn].includes(r?.zone)||r.instant!==stamp(r.valuation,r.zone))issues.push('time-review');
 }
 // A true field match is only a comparison candidate, never an acceptance event.
 return {issues:[...new Set(issues)],equal:issues.length?null:a.value===b.value,formalResult:null};
}
export function auditLedger(){
 const {cells}=json('docs','phase15-b192-live-acceptance-20261229.json');
 const key=c=>c.itemId+'/'+c.criterion;
 assert.equal(cells.length,354);assert.equal(new Set(cells.map(key)).size,354);
 const groups=groupedChecks();
 const fails=cells.filter(c=>c.decision==='fail');
 const planned=groups.flatMap(g=>Object.keys(g.checks).map(criterion=>key({...g,criterion})));
 assert.deepEqual(planned.sort(),fails.map(key).sort());assert.equal(planned.length,26);
 const decisions={};
 for(const c of cells)decisions[c.decision]=(decisions[c.decision]||0)+1;
 const work=groups.map(({itemId,requiresFreshTracker,checks})=>({
  itemId,criteria:Object.keys(checks),next:requiresFreshTracker?'tracker-row-and-display':'same-edition-display-or-recheck-both',
  compare:Object.values(checks)
 }));
 return {decisions,work};
}
function changes(left,right,scale){
 const a=new Map(left.map(r=>[r.date,r.value])),b=new Map(right.map(r=>[r.date,r.value]));
 const dates=[...a.keys()].filter(d=>b.has(d)).sort();
 const out={from:dates[0],to:dates.at(-1),common:dates.length,identicalLevels:0,sameDirection:0,opposite:[],flatOnOneSide:[]};
 let prev;
 for(const d of dates){
  const v=[a.get(d),b.get(d)].map(x=>Math.round(x*scale));
  if(v[0]===v[1])out.identicalLevels++;
  if(prev){
   const [x,y]=v.map((p,i)=>Math.sign(p-prev[i]));
   if(x===y)out.sameDirection++;else (x*y<0?out.opposite:out.flatOnOneSide).push(d);
  }
  prev=v;
 }
 assert.ok(dates.length>1);
 return out;
}
function component(rows,{dates,values},fred=null){
 assert.equal(dates.length,values.length);
 const map=new Map(),conflicts=new Set();
 for(const [i,date] of dates.entries()){
  if(!Number.isFinite(values[i]))continue;
  const value=Math.round(values[i]*100);
  if(map.has(date)&&map.get(date)!==value)conflicts.add(date);
  map.set(date,value);
 }
 const overlap=rows.filter(r=>map.has(r.date)&&!conflicts.has(r.date));
 assert.ok(overlap.length>0);
 const differences=overlap.filter(r=>Math.round(r.value*100)!==map.get(r.date));
 return {first:overlap[0].date,last:overlap.at(-1).date,common:overlap.length,different: differences.length,
  lastDifference:differences.at(-1)?.date||null,
  differentDates:differences.map(r=>({date:r.date,...(fred?{componentMinusCboe:(map.get(r.date)-Math.round(r.value*100))/100,fredMatchesCboe:fred.has(r.date)?fred.get(r.date)===r.value:null}:{})})),excludedConflicts:rows.filter(r=>conflicts.has(r.date)).map(r=>r.date)};
}
async function replayDaily(cache,prior,now){
 const feeds=['vix','comp','sox','djia','trader','hy','nq','sentiment'];
 const load=async k=>{
  const dir=['comp','sox','djia'].includes(k)?prior:cache;
  return {...json(dir,k+'.meta'),body:readFileSync(join(dir,k))};
 };
 const opts={now,feeds,load,loadStatus:null};
 const {documents,audit}=await collect(opts);
 assert.equal((await collect({...opts,seen:documents})).documents.length,0);
 const client={auth:{getUser:async()=>({data:{user:{id:'fixture'}}})},from(){return {
  select(){return this},eq(){return this},order(){return this},like(_,p){this.p=p;return this},
  range(){const data=this.p==='p15obs%'?documents.map(d=>({...d,user_id:'fixture',module:'research_reference',revision:1})):[];
   return {count:data.length,data};}
 }}};
 const rows=await readReleases(client,()=>true,{now:+now,onInvalid:()=>assert.fail('invalid document')});
 assert.equal(rows.length,documents.length);
 return {rows,audit:audit.map(({feed,status,latest,candidates})=>({feed,status,latest,candidates})).sort((a,b)=>a.feed.localeCompare(b.feed))};
}
export async function review(pub,prior,cache,archive){
 const now=new Date('2026-12-29T06:20:00Z');
 const state=await loadPhase15({origin:'http://127.0.0.1:8765/market-trends.html',today:now,fetcher:async url=>{
  const f=basename(new URL(url).pathname);
  return new Response(readFileSync(join(f.startsWith('fomc-')?'docs/phase2':pub,f)),{headers:{'content-type':'application/json'}});
 }});
 const source=id=>phaseOneEvidence(state).find(g=>g.id===id).rows;
 const {rows,audit}=await replayDaily(cache,prior,now);
 const generated=automaticHistory(state,rows,LOCAL_HISTORY_SPECS,'2026-12-29');
 const {groups}=compareLocalHistory([],[],generated);
 assert.ok(groups.every(g=>g.numericEligible&&!g.numericCompared));
 assert.equal(groups.filter(g=>g.revisions).length,2);
 const coverage=groups.map(({key,sourceRows,first,last,sourceHeld})=>({key,sourceRows,first,last,sourceHeld}));
 const csv=k=>read(cache,k).trim().split(/\r?\n/).slice(1).map(s=>s.split(',')).filter(([,x])=>x&&Number.isFinite(+x)).map(([date,x])=>({date,value:+x}));
 const fx=source('usdkrw').filter(r=>r.source==='Yahoo Finance KRW=X');
 const fred=new Map(csv('vixfred').map(r=>[r.date,r.value]));
 const {indicators}=json(cache,'fgj');
 const vix=await parseFeed('vix',readFileSync(join(cache,'vix')),'2026-12-28');
 const m=json(archive,'FilingsReport_NDX_member_quarterly_20261223.json');
 const rates=Object.entries(json(cache,'rates')).map(([day,r])=>[day,r.idx?.['CDX.NA.HY']?.['5y']]).filter(([,r])=>r?.exp==='2031-12-20');
 const red=rates.filter(([,r])=>r.red).length;
 const identified=rates.filter(([day,r])=>{
  const candidate={...r,valuation:day,maturity:r.exp,tenor:'5Y',family:'CDX.NA.HY'};
  return cdxCheck(candidate,candidate).equal===true;
 }).length;
 const valuations=rates.filter(([day])=>day>=hyAnnex.annex).map(([day,r])=>({day,model:r.model,
  ny:stamp(day,'America/New_York'),london:stamp(day,'Europe/London')}));
 const indicatorsList=dailyReviewWorklist();assert.equal(indicatorsList.length,47);assert.ok(indicatorsList.every(i=>state.items.has(i.id)));
 return {batch:'B209',date:'2026-12-29',offline:true,liveReads:0,writes:0,formalResult:null,indicators:indicatorsList.length,
  ...auditLedger(),replay:{audit,documents:rows.length,duplicateCandidates:0,coverage},
  dec2026:{TNX_DGS10_bp:changes(source('us10y'),csv('DGS10'),100),KRWX_DEXKOUS_001KRW:changes(fx,csv('DEXKOUS'),100)},
  fearGreedFlowAtTwoDecimals:{sp500:component(source('sp500'),indicators.market_momentum_sp500),vix:component(vix.rows,indicators.market_volatility_vix,fred)},
  nasdaq100:{source:m.source,status:m.status,asOf:m.membershipAsOf,basis:m.basis,forecast:m.forecast,universe:m.totalCompanies,marginCompanies:m.latestMarginCompanies,missing:m.totalCompanies-m.latestMarginCompanies},
  cdx:{codes:hyRedUrl,hyOriginal,hyAnnex,matchingMaturity:rates.length,withRed:red,identified,postAnnexClockCandidates:valuations,verifiedClose:null},
  inventory:{dec23:supplierReports.filter(r=>JSON.stringify(r).includes('2026-12-23')),verifiedStocks:null}};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)console.log(JSON.stringify(await review(...process.argv.slice(2)),null,2));
