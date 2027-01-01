// Local aggregate only. The Treasury par yield is a different series from
// Yahoo ^TNX. Never return archive rows, account keys or candidate inputs.
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ARCHIVE_KEYS} from '../src/market/phase15-private-archive-keys.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
import {validateMarketBenchmarkReport} from '../src/market/market-index-validation.mjs';
import {treasuryEdition,treasurySource} from '../src/phase25/treasury-editions.mjs';
import {markIndexGaps,previousSessions} from '../src/phase25/index-sessions.mjs';
import {reportedMarketClose} from '../src/phase25/public-inputs.mjs';
import {publicBreaks} from '../src/phase25/public-breaks.mjs';

const nominal=['observationDate','1 Mo','1.5 Month','2 Mo','3 Mo','4 Mo','6 Mo','1 Yr','2 Yr','3 Yr','5 Yr','7 Yr','10 Yr','20 Yr','30 Yr'];
const historical=nominal.filter(f=>f!=='1.5 Month');
const check=ok=>{if(!ok)throw Error('미 재무부 보관판·관측일·지수 대조 범위 확인 필요');};
function retainedDays(docs,dates){
 const days=new Map();
 for(const key of ARCHIVE_KEYS.filter(k=>k.id==='us2y'&&dates.some(d=>d>=k.first&&d<=k.last))){
  const matches=docs.filter(d=>d.document_key===key.key);
  if(!matches.length)continue;
  const [{payload:p,revision}]=matches;
  check(matches.length===1&&revision===key.revision&&p?.sourceSha256===key.sha&&
   p.format==='INVESTLAB_PRIVATE_SOURCE_SNAPSHOT_V1'&&p.scope==='private-descriptive-only'&&
   p.modelEligible===false&&p.historicalPointInTimeEligible===false&&p.seriesId===key.series&&
   p.unit==='percent'&&p.frequency==='daily'&&p.sourceProvider===treasurySource&&
   treasuryEdition({date:key.first,source:p.sourceProvider,sourceUrl:p.sourceUrl,version:key.key})?.format==='TextView');
  const fields=p.rowFields;
  const schema=key.first<'2024'?historical:nominal;
  if(schema===historical)check(p.partitionFirst===key.first&&p.partitionLast===key.last&&p.missingPolicy==='original-empty-string-to-null');
  check(Array.isArray(fields)&&schema.length===fields.length&&schema.every((v,i)=>fields[i]===v)&&
   Array.isArray(p.rows)&&p.rows.length===key.count&&
   p.rows[0][0]===key.first&&p.rows.at(-1)[0]===key.last);
  const col=fields.indexOf('10 Yr');
  let last='';
  for(const r of p.rows){
   check(Array.isArray(r)&&r.length===fields.length&&validDay(r[0])&&r[0]>last);
   last=r[0];
   const v=r[col];
   check(v===null||typeof v==='string'&&/^-?\d+(?:\.\d+)?$/.test(v)&&Math.abs(Number(v))<100);
   check(!days.has(last));
   days.set(last,v!==null);
  }
 }
 return days;
}

export function savedYieldCoverage(gaps,docs,benchmarks){
 check(validDay(benchmarks.generated_on)&&benchmarks.generated_on<=new Date().toISOString().slice(0,10)&&reportedMarketClose(benchmarks));
 const indices=validateMarketBenchmarkReport(benchmarks,{today:benchmarks.generated_on});
 const breaks=publicBreaks(),accept=breaks.accept(reportedMarketClose);
 check(accept(benchmarks)&&benchmarks.observations.every(accept));
 markIndexGaps(indices);
 const prior=new Map();
 for(const [symbol,rows] of indices){
  breaks.apply(symbol,rows);
  prior.set(symbol,previousSessions(rows));
 }
 const pairs=new Map();
 for(const r of gaps.rows){
  if(r.id!=='us10y'||!r.hold)continue;
  check(r.ticker==='^TNX'&&r.unit==='%'&&validDay(r.end)&&!r.pair&&r.windows.length);
  for(const {symbol,asOf} of r.windows){
   check(prior.has(symbol)&&validDay(asOf)&&asOf>=r.end&&asOf<=benchmarks.generated_on);
   const from=prior.get(symbol).get(r.end);
   pairs.set([from,r.end].join('/'),{from,end:r.end});
  }
 }
 const dates=[...pairs.values()].flatMap(p=>[p.from,p.end]).filter(Boolean).sort();
 const days=retainedDays(docs,dates);
 const counts={matched:0,noPriorSession:0,noEnd:0,noStart:0};
 for(const {from,end} of pairs.values()){
  if(!from)counts.noPriorSession++;
  else if(!days.get(end))counts.noEnd++;
  else if(!days.get(from))counts.noStart++;
  else counts.matched++;
 }
 return {id:'us10y',scope:'본인 보관본 · 지수 거래일 두 날짜 대조 전용 · ^TNX 대체 금지',
  source:treasurySource,series:'Treasury nominal par yield · 10 Yr',kind:'보고',unit:'%',
  benchmarkEdition:benchmarks.generated_on,first:dates[0]??null,last:dates.at(-1)??null,
  modelEligible:false,availability:'최초 공개 시각 미확인',requested:pairs.size,...counts};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const paths=process.argv.slice(2);
 if(paths.length!==3)throw Error('보관본 대조 JSON, 로컬 references.json, market-index-benchmarks.json 필요');
 const [report,docs,indices]=await Promise.all(paths.map(async p=>JSON.parse(await readFile(p,'utf8'))));
 console.log(JSON.stringify(savedYieldCoverage(report.savedTrends??report,docs,indices),null,2));
}
