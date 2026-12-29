// Compare an existing read-only quarterly export with the pinned Phase 1 SEC review.
// No credentials, remote lookups, DB writes, filling gaps or index estimates.
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadSecStaticSnapshot} from '../src/market/load-sec-static-snapshot.mjs';
import {fields} from '../src/market/sec-local-chart-review.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

export async function quarterlyAudit(stored){
 const sec=await loadSecStaticSnapshot({fetcher:async path=>new Response(
  await readFile(new URL('../'+path,import.meta.url)))});
 const key=r=>r.ticker+'|'+r.period_end;
 const known=new Map(sec.map(r=>[key(r),r]));
 const seen=new Set(),counts={};
 const results=[];
 for(const row of stored){
  if(!/^[A-Z]{1,8}$/.test(row.ticker)||!validDay(row.period_end)||seen.has(key(row)))throw Error('종목·분기 중복 또는 형식 오류');
  const url=new URL(row.source_url);
  if(url.protocol!=='https:'||url.username||url.password||
     !['api.quotelinks.com','query1.finance.yahoo.com'].includes(url.hostname))throw Error('원천 확인 필요');
  seen.add(key(row));
  const reference=known.get(key(row));
  const calendar=row.period_end.slice(0,4)+'-Q'+Number(row.period_end.slice(5,7))/3;
  const calendarLabel=reference&&row.fiscal_period!==reference.fiscal_period&&row.fiscal_period===calendar;
  const status={};
  for(const field of fields){
   const value=row[field];
   if(value!==null&&!((typeof value==='number'||typeof value==='string'&&/^-?\d+(\.\d+)?$/.test(value))&&Number.isFinite(Number(value))))throw Error('수치 확인 필요');
   const state=!reference?'SEC 검토본 없음':!calendarLabel&&row.fiscal_period!==reference.fiscal_period?'회계분기 불일치':
    value===null||reference[field]===null?'결측':
    reference.metric_status[field]==='definition_review'?'정의 대조 필요':
    Math.abs(Number(value)-reference[field])<=0.0005+1e-10?'표시 정밀도 일치':'차이';
   status[field]=state;
   counts[state]=(counts[state]??0)+1;
  }
  results.push({ticker:row.ticker,date:row.period_end,secPeriod:reference?.fiscal_period,calendarLabel:!!calendarLabel,status});
 }
 return {stored:stored.length,sec:sec.length,common:sec.filter(r=>seen.has(key(r))).length,counts,results};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const rows=JSON.parse(await readFile(process.argv[2],'utf8'));
 console.log(JSON.stringify(await quarterlyAudit(rows)));
}
