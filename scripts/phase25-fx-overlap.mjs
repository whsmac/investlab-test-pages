import {reportedFxQuote} from '../src/phase25/public-inputs.mjs';
// Offline only. Compare reported closes without joining the two series.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {publishedSnapshot} from './phase25-tracker-audit.mjs';
import {encodeCsv} from './phase25-reference-coverage.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

const h10='Federal Reserve H.10 DEXKOUS',yahoo='Yahoo Finance KRW=X';
export function fxOverlap(fx,asOf){
 if(!validDay(asOf)||!fx||fx.private||fx.scope==='private-descriptive-only'||fx.primaryFailed||fx.unconfirmed||fx.fallbackFailed)
  throw Error('원·달러 환율 두 출처 확인 필요');
 function index(rows,source,field){
  const result=new Map();
  for(const r of rows){
   if(validDay(r?.date)&&r.date>asOf)continue;
   if(!reportedFxQuote(r,source)||result.has(r.date)||!Number.isFinite(r[field])||r[field]<=0)
    throw Error('환율 날짜·중복·출처 확인 필요');
   if(r.date<=asOf)result.set(r.date,{value:r[field],gap:r.breakBefore});
  }
  return result;
 }
 const a=index(fx.rows.filter(r=>r.source===h10),h10,'close');
 const b=index(fx.yahooEvidence,yahoo,'value');
 if(!a.size||!b.size)throw Error('환율 대조 기간 확인 필요');
 const start=[...b.keys()].sort()[0];
 const dates=[...new Set([...a.keys(),...b.keys()])].filter(day=>day>=start).sort();
 const result=[['전망 기준일','관측일','이전 비교일','연준 H.10 보고값 (KRW/USD)','Yahoo KRW=X 보고값 (KRW/USD)',
  'H.10 방향','Yahoo 방향','반올림 전 방향 대조 · 관측 시각 별도','기본 자료','보조 자료 · 모델 제외']];
 let prior;
 for(const date of dates){
  const x=a.get(date),y=b.get(date);
  const reason=!x?'연준 관측 없음':!y?'Yahoo 관측 없음':!prior?'직전 공통 관측 없음':
   x.gap||y.gap?'이력 단절':Date.parse(date)-Date.parse(prior)>7*86400000?'관측 간격 초과':'';
  const direction=(map,current)=>reason?'':['하락','보합','상승'][1+Math.sign(current.value-map.get(prior).value)];
  const left=direction(a,x),right=direction(b,y);
  result.push([asOf,date,reason?'':prior,x?.value,y?.value,left,right,reason||(left===right?'일치':'불일치'),
   'portfolio-public-history.json · '+h10,'recent-usdkrw-history.json · '+yahoo]);
  prior=x&&y?date:null;
 }
 return result;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const {indices,fx}=await publishedSnapshot(process.argv[2]);
 const days=new Set([...indices.values()].map(rows=>rows.at(-1).date));
 if(days.size!==1)throw Error('지수 기준일 불일치');
 process.stdout.write(encodeCsv(fxOverlap(fx,[...days][0])));
}
