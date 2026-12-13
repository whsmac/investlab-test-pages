import {PATTERN_CASE_COUNTS,PATTERN_COLORS} from './phase2-pattern-window.mjs';
import {isPredictionTicker} from './prediction-scope.mjs';
import {buildTechnicalFeatures,compareTechnicalPatterns} from './technical-patterns.mjs';
import {analyzeHistoricalPatterns} from './historical-patterns.mjs';
const caseColors=['#e9b66e','#61d7a8','#c5a2f5','#f38b9e','#79d8ec'];
const symbols=['NDX','SPX','TSLA','TQQQ','QLD','USD','BITU'];
const sources={NDX:'^NDX',SPX:'^GSPC',TSLA:'TSLA',TQQQ:'TQQQ',QLD:'QLD',USD:'USD',BITU:'BITU'};
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function validateResearchDataset(d,{maxRows=12000}={}){
 if(!Number.isInteger(maxRows)||maxRows<100||maxRows>12000)throw Error('시세 자료 허용 범위 오류');
 if(d?.format!=='INVESTLAB_PATTERN_RESEARCH_V1'||d.source!=='Yahoo Finance unofficial chart endpoint'||d.database_writes!==0||!day(d.asOf)||!day(d.requestedFrom)||d.requestedFrom>d.asOf||!d.series||typeof d.series!=='object'||Array.isArray(d.series))throw Error('연구용 공개 시세 파일 형식 오류');
 if(d.calendar!=='XNYS exchange_calendars 4.11.1 (US session proxy)')throw Error('거래일 달력 정보 오류');
 for(const [k,s] of Object.entries(d.series)){
  if(!symbols.includes(k)||!s||!['ok','unavailable'].includes(s.status))throw Error('지원하지 않는 시세 데이터');
  if(s.status!=='ok')continue;
  const basis=k==='NDX'||k==='SPX'?'index_close':'split_adjusted_close';
  if(s.ticker!==k||s.source_symbol!==sources[k]||s.priceBasis!==basis||!Array.isArray(s.rows)||s.rows.length<100||s.rows.length>maxRows||s.count!==s.rows.length||s.first!==s.rows[0]?.date||s.last!==s.rows.at(-1)?.date)throw Error('종목별 시세 형식 오류');
  let prev='';
  for(const r of s.rows){if(!day(r.date)||r.date<d.requestedFrom||r.date>d.asOf||r.date<=prev||!Number.isFinite(r.close)||r.close<=0)throw Error('시세 날짜 또는 종가 오류');prev=r.date;}
 }
 return d;
}
export function prepareResearchView(data,ticker,{window=40,horizon=20,crashThresholdPct=10,method='legacy',searchFrom,features,maPeriods,asOf=data.asOf,queryEnd,displayCount}={}){
 if(!isPredictionTicker(ticker))return {status:'EXCLUDED',matches:[],statistics:null};
 const s=data.series[ticker];
 if(!s||s.status!=='ok')return {status:'UNAVAILABLE',matches:[],statistics:null};
 if(displayCount!==undefined&&(!PATTERN_CASE_COUNTS.includes(displayCount)||method==='legacy'))throw Error('사례 조회 수 오류');
 const r=method==='legacy'?analyzeHistoricalPatterns(s.rows,{asOf:data.asOf,priceBasis:s.priceBasis,window,horizon,crashThresholdPct}):compareTechnicalPatterns(features??buildTechnicalFeatures(s.rows,{includeVolume:s.priceBasis!=='index_close',maPeriods}),{asOf,queryEnd,priceBasis:s.priceBasis,window,horizon,crashThresholdPct,method,searchFrom,maPeriods,...(displayCount===undefined?{}:{maxMatches:displayCount,minMatches:3})});
 const top=r.matches.slice(0,displayCount??5);
 const quantile=(a,q)=>{const x=a.slice().sort((a,b)=>a-b),i=(x.length-1)*q,k=Math.floor(i);return x[k]+(x[Math.min(k+1,x.length-1)]-x[k])*(i-k)};
 const history=(r.queryPathPct||[]).map((v,i)=>({date:i===window-1?'현재':'D-'+(window-1-i),current:v,...Object.fromEntries(top.map((m,j)=>['case'+j,m.historyPathPct[i]]))}));
 const future=r.statistics?[{date:'기준',median:0,p10:0,p90:0,...Object.fromEntries(top.map((m,j)=>['case'+j,0]))},...r.statistics.medianPathPct.map((v,i)=>({date:'D+'+(i+1),median:v,p10:quantile(r.matches.map(m=>m.futurePathPct[i]),.1),p90:quantile(r.matches.map(m=>m.futurePathPct[i]),.9),...Object.fromEntries(top.map((m,j)=>['case'+j,m.futurePathPct[i]]))}))]:[];
 return {...r,...(displayCount===undefined?{}:{displayCount,formalSampleMinimum:20,modelEligible:false,firstAvailableVerified:false}),history,future,historySeries:[{key:'current',label:'현재 관측 구간',color:'#80b6ff'},...top.map((m,j)=>({key:'case'+j,label:(j+1)+'번 '+m.end,color:(displayCount===undefined?caseColors:PATTERN_COLORS)[j],dashed:true}))],futureSeries:[{key:'median',label:'선별 사례 전체 중앙값',color:'#61d7a8'},{key:'p10',label:'하위 10%',color:'#f38b9e',dashed:true},{key:'p90',label:'상위 90%',color:'#e9b66e',dashed:true},...top.map((m,j)=>({key:'case'+j,label:(j+1)+'번 '+m.end,color:(displayCount===undefined?caseColors:PATTERN_COLORS)[j],dashed:true}))]};
}
