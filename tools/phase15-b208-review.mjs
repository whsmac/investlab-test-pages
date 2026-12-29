// Offline evidence audit. Only preexisting files are read. No access to the tracker, account or server.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {boundaries} from './phase15-b207-review.mjs';
import {parseFeed} from '../scripts/phase15-account-collect.mjs';
import {sentimentStatus} from '../scripts/phase15-source-timing.mjs';
import {yahooBase,yahooHistory} from '../src/market/phase15-yahoo-vix.mjs';
import {hySettlement,hyAnnex,supplierReports} from '../src/market/phase15-source-brief.mjs';
import {quantitySeries} from '../src/market/phase15-inventory-quantity.mjs';
import {isoDay} from '../src/market/phase15-account-daily.mjs';
const read=(dir,k)=>readFileSync(join(dir,k),'utf8');
const json=(dir,k)=>JSON.parse(read(dir,k));
export function groupedChecks(){
 const groups=new Map();
 for(const {itemId,criterion,check,requiresFreshTracker} of boundaries()){
  if(!groups.has(itemId))groups.set(itemId,{itemId,requiresFreshTracker,checks:{}});
  const g=groups.get(itemId);
  assert.equal(g.requiresFreshTracker,requiresFreshTracker);
  assert.ok(!Object.hasOwn(g.checks,criterion));
  g.checks[criterion]=check;
 }
 return [...groups.values()];
}
const ny='America/New_York',ldn='Europe/London';
// Compare the UTC instants of the two local clock conventions. Never assume one fixed offset.
export function stamp(day,zone){
 assert.ok(isoDay(day)&&[ny,ldn].includes(zone));
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,hour:'2-digit',minute:'2-digit'});
 const instant=[16,17,21,22].map(h=>Date.parse(day)+h*3600000).find(t=>fmt.format(t)==='17:00');
 return new Date(instant).toISOString();
}
export function cdxCheck(a,b){
 const issues=[];
 for(const k of ['family','series','version','red','maturity','tenor','valuation','source','field','unit','side','zone','instant']){
  if(!a?.[k]||!b?.[k])issues.push(k+'-missing');
  else if(a[k]!==b[k])issues.push(k+'-different');
 }
 for(const r of [a,b]){
  if(r?.family!=='CDX.NA.HY'||r?.field!=='index-close'||r?.tenor!=='5Y'||r?.series!==47||r?.maturity!==hySettlement.maturity||
    ![1,2].includes(r?.version)||!Number.isFinite(r?.value))issues.push('definition');
  if(r?.version===1)issues.push('v1-red-unverified');
  if(r?.version===2&&(r.red!==hyAnnex.red||r.valuation<hyAnnex.annex)||r?.version===1&&r.red===hyAnnex.red)issues.push('annex');
  if(!isoDay(r?.valuation)||![ny,ldn].includes(r?.zone)||r.instant!==stamp(r.valuation,r.zone))issues.push('time-review');
 }
 // A true field match is only a comparison candidate, never an acceptance event.
 return {issues:[...new Set(issues)],equal:issues.length?null:a.value===b.value,formalResult:null};
}
export async function replay(pub,cache,personal){
 // A different source can publish on the same day. Pin the five B208
 // editions, including the July NAND bulletin rather than the DRAM one.
 const editions=['05133558022300.shtml','202609071558267595','nttId=11067100','RP261204YG','RP260729KA'];
 const reports=editions.map(id=>{
  const found=supplierReports.filter(r=>r.url.endsWith(id));
  assert.equal(found.length,1);
  return found[0];
 });
 const previous=json('docs','phase15-b207-review-20261229.json');
 const groups=groupedChecks();
 const fresh=groups.filter(g=>g.requiresFreshTracker);
 const cells=rows=>rows.reduce((s,r)=>s+Object.keys(r.checks).length,0);
 assert.equal(cells(groups),26);assert.equal(cells(fresh),24);
 const day='2026-12-28',before='2026-12-24';
 const csv=key=>read(cache,key).trim().split(/\r?\n/).slice(1).map(s=>s.split(','));
 const data=async key=>(await parseFeed(key,readFileSync(join(cache,key)),day)).rows;
 const indexes=json(pub,'market-index-benchmarks.json').observations;
 const trends=json(pub,'market-trends-public-review.json');
 const index=(id,date)=>Number(indexes.find(r=>r.ticker===id&&r.date===date).close);
 const cents=n=>Math.round(n*100);
 const table=csv('trader'),trader=await data('trader');
 const deviations=trader.flatMap(({date},i)=>{
  const [,close,,,,,hi,lo]=table[i],v=index('NDX',date),diff=cents(v)-cents(+close);
  return diff?[{date,hundredths:diff,withinTraderRange:v>=+lo&&v<=+hi}]:[];
 });
 assert.equal(deviations.length,previous.checks.ndx.differences);
 const first=read(personal,'Yahoo_NQ_daily_20261224.csv').trim().split(/\r?\n/);
 const columns=first.shift().split(',');
 const newer=new Map(csv('nq').map(r=>[r[0],r]));
 const changed=first.flatMap(line=>{
  const r=line.split(','),other=newer.get(r[0]);
  if(!other)return [];
  const fields=columns.filter((name,j)=>j&&+r[j]!==+other[j]);
  return fields.length?[{date:r[0],fields}]:[];
 });
 const n=newer.get(before),old=first.find(s=>s.startsWith(before)).split(',');
 const cme=json(cache,'cme').nq;
 assert.ok(cme[0].includes('24 Dec 2026')&&cme[1].includes('Est. Volume'));
 const contract=cme[2].split('|').map(s=>s.trim().replaceAll(',',''));
 assert.equal(contract[0],'MAR 27');
 const fieldMatch={oldMatchesEstimatedVolume:+old[5]===+contract[7],oldMatchesLast:+old[2]===+contract[4],
  newMatchesSettlement:+n[2]===+contract[6],newMatchesEstimatedVolume:+n[5]===+contract[7],
  newMatchesYahooHistory:+n[2]===28272.5&&+n[5]===427268};
 const fgj=json(cache,'fgj'),sent=sentimentStatus(JSON.stringify(fgj),await data('sentiment'),readMeta('sentiment'));
 function readMeta(k){return json(cache,k+'.meta').retrievedAt}
 function evidence(key,date){
  const {dates,values}=fgj.indicators[key];
  const valuesOnDate=values.filter((_,i)=>dates[i]===date);
  assert.ok(valuesOnDate.length&&new Set(valuesOnDate).size===1);
  return valuesOnDate[0];
 }
 const cboe=await data('vix'),fred=await data('vixfred');
 const cross=yahooBase.map(([date,value])=>({date,yahoo:value,cboe:cboe.find(r=>r.date===date).value===value,
  fred:fred.some(r=>r.date===date)?fred.find(r=>r.date===date).value===value:null,
  fearVix:evidence('market_volatility_vix',date)===value,sp500:cents(evidence('market_momentum_sp500',date))===cents(index('SPX',date))}));
 const rates=json(cache,'rates'),slices=Object.entries(rates).filter(([d,v])=>isoDay(d)&&d>='2026-12-01'&&v.idx?.['CDX.NA.HY']?.['5y'])
  .map(([date,v])=>({date,...v.idx['CDX.NA.HY']['5y']}));
 const clocks=Object.fromEntries([ny,ldn].map(zone=>[zone,stamp(before,zone)]));
 const cdx={rows:slices.length,through:slices.at(-1).date,afterAnnex:slices.filter(r=>r.date>=hyAnnex.annex).length,
  commonMaturity:slices.filter(r=>r.exp===hySettlement.maturity).length,
  withVersionAndTime:slices.filter(r=>r.version&&r.red&&r.instant&&r.zone).length,clocks,
  lchVsAnnex:cdxCheck({...hySettlement,field:'clearing',value:hySettlement.rawPrice},{series:47,version:2,red:hyAnnex.red})};
 const outlier=deviations.find(d=>d.date==='2026-10-06');
 assert.ok(outlier&&outlier.hundredths===-22);
 const sec={date:outlier.date,reported:31224.69,traderMatch:+table[trader.findIndex(r=>r.date===outlier.date)][1]===31224.69,
  phaseOneMatch:cents(index('NDX',outlier.date))===3122469,source:'https://www.sec.gov/Archives/edgar/data/72971/000183988226050207/r10572wfc_424b2-33932.htm'};
 const counts={...previous.summary,distinct:groups.length,trackerItems:fresh.length,screenOnly:groups.filter(g=>!g.requiresFreshTracker).map(g=>g.itemId)};
 return {formalResult:null,trackerCompared:false,counts,ndx:{sec,deviations,overOneCent:deviations.filter(r=>Math.abs(r.hundredths)>1).length},
  nq:{changed,fieldMatch,volumeDelta:+n[5]-Number(old[5]),volumeEqualsPriorDay:n[5]===newer.get('2026-12-23')[5],contractConfirmed:false},
  yahoo:{url:yahooHistory,phaseOneRows:trends.observations.filter(r=>r.source_symbol==='^VIX').length,cross},
  sentiment:{asOf:sent.asOf,components:sent.components,finalCloseConfirmed:false},cdx,
  industry:{reports:reports.length,quantitySeries:quantitySeries(reports).length},groups};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(await replay(...process.argv.slice(2)),null,2));
