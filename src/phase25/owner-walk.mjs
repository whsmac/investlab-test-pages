import {treasuryCompatible,treasurySource} from './treasury-editions.mjs';
import {pendingReason,publicationDay,closeReleaseDatesMatch} from './observation-status.mjs';
import {pairReceipt} from './walk-receipts.mjs';
import {lagComparison,lagPanel} from './walk-lag.mjs';
import {observationPanel} from './walk-observations.mjs';
import {productPanel} from './walk-products.mjs';
import {dailyCases,dailyPanel} from './walk-direction.mjs';
import {editionPanel} from './walk-editions.mjs';
import {extensionReader,extensionErrors,extensionPanel,extensionSources} from './walk-extension.mjs';
import {forecast} from '../analysis/phase25-market-forecast.mjs';
import {BTC_NOTICE} from '../market/phase15-coinmetrics-policy.mjs';
import {IRATES_CDX_ARCHIVE_NOTICE,IRATES_CDX_PROVIDER} from '../market/phase15-irates-cdx-policy.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {closingIntervals} from './held-alignment.mjs';
import {series as creditSeries} from './weekly-credit.mjs';
import {heldScenario} from './held-scenario.mjs';
import {trackerDefinitions,trackerAges} from './tracker-model.mjs';
import {el,fold} from './ui.mjs';

const ny='Federal Reserve Bank of New York';
const daily=[
 ['on_rrp',ny,'USD 백만'],['srf',ny,'USD 백만'],['sofr',ny,'%'],
 ['us2y',treasurySource,'%'],['btc','Coin Metrics','USD/BTC']
];
const publicIds=['us10y','usdkrw','wti','sp500','nasdaq100'];
const pending=trackerDefinitions.filter(r=>!publicIds.includes(r.id)).map(({id})=>({id,usage:'공개 수치 미사용'}));
const symbols=['NDX','SPX'];

function history(item,source,unit){
 if(!item?.private||item.modelEligible!==false||item.estimated!==false||item.unit!==unit||
    item.archiveCoverage?.complete===false||!item.rows?.length)return null;
 const map=new Map();
 for(const r of item.rows){
  if(!validDay(r.date)||map.has(r.date)||r.source!==source)return null;
  map.set(r.date,r);
 }
 return map;
}

function pairIssue(map,start,end,origin,credit){
 if(!map)return '사용 가능한 1.5 보관판 없음';
 const a=map?.get(start),b=map?.get(end);
 if(credit&&(a===null||b===null))return [a===null&&start,b===null&&end].filter(Boolean).join(' · ')+' irates.today 보관판 · 연속 비교용 CDX 계약·호가 정보 검증 미충족';
 if(!a||!b)return [!a&&start,!b&&end].filter(Boolean).join(' · ')+' 관측값 미확인';
 if(![start,end,origin].every(validDay)||b.breakBefore||!(start<end&&end<origin)||
    Date.parse(end)-Date.parse(start)>trackerAges['일간']*86400000)return '연속 관측 구간 미확인';
 if(a.source===treasurySource&&(!treasuryCompatible(a)||!treasuryCompatible(b)))return '미 재무부 2년물 보관판 확인 필요';
 if(a.source!==b.source||a.unit!==b.unit||a.basis!==b.basis||a.quoteModel!==b.quoteModel)
  return '출처·단위·산출 기준 불일치';
 const cutoff=new Date(Date.parse(origin)-86400000).toISOString().slice(0,10);
 for(const [r,date] of [[a,start],[b,end]]){
  if(r.date!=null&&r.date!==date)return '관측일 불일치';
  if(!Number.isFinite(r.value)||pendingReason(r)||r.historicalPointInTimeEligible===false||
     (!credit&&r.estimated))return '확정 관측값 또는 당시 사용 가능 판본 미확인';
  // Undated archive pairs remain descriptive. An explicit later release
  // or availability date cannot be bypassed through the receipt fallback.
  const available=r.availableOn??cutoff;
  if(!validDay(available)||available<date||available>cutoff||!closeReleaseDatesMatch(r,date,available))
   return '시작일 이전 발표 조건 미충족';
 }
 if(credit&&a.expiration!==b.expiration)return 'CDX 계약 만기 전환';
 return null;
}

export function laggedPair(map,start,end,origin,credit=false,issues,id){
 const reason=pairIssue(map,start,end,origin,credit);
 if(reason){issues?.set(id,reason);return null;}
 return Math.sign(map.get(end).value-map.get(start).value);
}

// Keep only signs, never send private observations into public matching.
// Fixed ten-session steps include rejected windows in the stride.
export function walkWindows(indices,items,chunks,references=[],context){
 const market=closingIntervals(indices);
 if(!market||!items)return null;
 const maps=daily.map(([id,source,unit])=>[id,history(items.get(id),source,unit)]);
 if(!context&&maps.some(([,m])=>!m))return null;
 const credit=['cdx_ig','cdx_hy'].map(id=>[id,creditSeries(items,id)]);
 const reader=extensionReader(chunks,items,references,context,market.asOf);
 const dates=[...market.prices.keys()],windows=[];
 const skipped={gap:0,daily:0,credit:0};
 const feeds=[...maps,...credit];
 const readExtension=(start,end,origin,rolling=false)=>{
  const x=reader?.read({start,end,origin,rolling});
  if(x)for(const [id,map] of feeds){
   const pair=[map?.get(start),map?.get(end)];
   x.received[id]=pairReceipt(...pair);
   const dates=pair.map(publicationDay);
   if(dates.every(validDay))x.published[id]=dates.sort().at(-1);
  }
  return x;
 };
 const votesAt=(start,end,origin,issues)=>{
  const votes=[];
  for(const [id,map] of feeds){
   const sign=laggedPair(map,start,end,origin,id.startsWith('cdx_'),issues,id);
   if(sign===null){if(issues)continue;break;}
   votes.push([id,id==='btc'?sign:-sign]);
  }
  return votes;
 };
 for(let i=dates.length-11;i>=3&&windows.length+skipped.gap+skipped.daily+skipped.credit<24;i-=10){
  const start=dates[i-3],end=dates[i-2],origin=dates[i],last=dates[i+10];
  if(market.prices.get(start).block!==market.prices.get(last).block){skipped.gap++;continue;}
  const votes=votesAt(start,end,origin);
  if(votes.length<5){skipped.daily++;continue;}
  if(votes.length<7){skipped.credit++;continue;}
  const older=i>=6&&market.prices.get(dates[i-6]).block===market.prices.get(last).block?
   votesAt(dates[i-6],dates[i-5],origin):[];
  windows.push({start,end,origin,last,votes,extension:readExtension(start,end,origin),older,olderStart:dates[i-6],olderEnd:dates[i-5]});
 }
 const recent=[];
 if(context&&reader)for(const days of [1,5]){
  const i=dates.length-days-1;
  if(i<3)continue;
  const start=dates[i-3],end=dates[i-2],origin=dates[i],last=dates.at(-1);
  if(market.prices.get(start).block!==market.prices.get(last).block)continue;
  const votes=votesAt(start,end,origin);
  if(votes.length===7)recent.push({days,start,end,origin,last,votes,older:[],extension:readExtension(start,end,origin)});
 }
 const dailyWindows=[];
 if(context&&reader)for(let i=Math.max(20,dates.length-61);i<dates.length;i++){
  const start=dates[i-3],end=dates[i-2],origin=dates[i],last=dates[i+1];
  if(market.prices.get(dates[i-20]).block!==market.prices.get(last??origin).block)continue;
  const issues=new Map(),votes=votesAt(start,end,origin,issues);
  const historical=i<dates.length-21;
  // Shift the whole lagged block, never individual missing observations.
  const earlierIssues=new Map(),previous=dates[i-4];
  const earlier={issues:earlierIssues,rolling:true,start:previous,end:start,origin,last,
   votes:votesAt(previous,start,origin,earlierIssues),extension:readExtension(previous,start,origin,true)};
  dailyWindows.push({issues,historical,earlier,rolling:true,days:1,start,end,origin,last,votes,older:[],extension:readExtension(start,end,origin,true)});
 }
 return {dailyWindows,dailyTotal:Math.min(20,Math.max(0,dates.length-21)),windows:windows.reverse(),recent,sources:reader?.sources,skipped,through:market.asOf};
}

function compare(market,w){
 const items=new Map(publicIds.map(id=>{
  const item=market.items.get(id);
  return [id,{...item,rows:item?.rows?.filter(r=>r.date<=w.origin)??[]}];
 }));
 const results=[];
 for(const symbol of symbols){
  const rows=market.indices.get(symbol),index=rows.findIndex(r=>r.date===w.origin);
  if(index<0||rows[index+(w.days??10)]?.date!==w.last)return null;
  if(w.rolling&&!w.last&&rows.at(-1).date!==w.origin)return null;
  const f=forecast(rows.slice(0,index+1),'consensus',items);
  if(f.estimates.length!==10||!publicIds.every(id=>f.coverage.used.some(s=>s.id===id)))return null;
  const base=rows[index].close,adjusted=f.estimates.map(r=>r.close);
  if(w.rolling){
   const closes=rows.slice(index-20,index+1).map(r=>r.close);
   const calculate=window=>dailyCases(closes,adjusted[0],rows[index+1]?.close,window,f.coverage.used);
   const daily=calculate(w);
   if(!daily)return null;
   if(w.earlier)daily.lag=lagComparison(w,daily,calculate(w.earlier));
   results.push({symbol,daily});continue;
  }
  const apply=votes=>heldScenario(pending,new Map(votes.filter(([,v])=>v)),{base,adjusted}).path;
  const extension=extensionErrors(w,apply,rows.slice(index+1,index+1+(w.days??10)).map(r=>r.close),f.coverage.used,base);
  if(w.days){results.push({symbol,extension});continue;}
  const variants=[adjusted,apply(w.votes.slice(0,5)),apply(w.votes)];
  if(w.older.length===7)variants.push(apply(w.older));
  const errors=variants.map(path=>path.map((p,i)=>100*Math.abs(p/rows[index+i+1].close-1)));
  const flat=adjusted.map((_,i)=>100*Math.abs(base/rows[index+i+1].close-1));
  results.push({symbol,errors,flat,extension});
 }
 return results;
}

export function errorSummary(pairs){
 if(!pairs.length)return null;
 let better=0,worse=0;
 for(const [base,test] of pairs){
  if(test<base-1e-9)better++;
  if(test>base+1e-9)worse++;
 }
 const mean=i=>pairs.reduce((sum,p)=>sum+p[i],0)/pairs.length;
 return {base:mean(0),test:mean(1),better,worse,tied:pairs.length-better-worse};
}

// Decide before scoring each next window. Ties retain the public baseline.
// Compare only two fixed alternatives, never search subsets on the test set.
export function forwardCheck(rows){
 const baseline=[],always=[],flat=[];
 let advantage=0,expanded=0;
 for(const [i,r] of rows.entries()){
  if(i>=6){
   const include=advantage>1e-9;
   const selected=include?r.extra:r.base;
   if(include)expanded++;
   baseline.push([r.base,selected]);
   always.push([r.extra,selected]);
   flat.push([r.flat,selected]);
  }
  advantage+=r.base-r.extra;
 }
 if(!baseline.length)return null;
 return {count:baseline.length,expanded,baseline:errorSummary(baseline),always:errorSummary(always),flat:errorSummary(flat)};
}

export async function walkStudy(market,sample,current=()=>true){
 const runs=[],recent=[];
 for(const w of [...sample.windows,...(sample.recent??[])]){
  if(!current())return null;
  const results=compare(market,w);
  if(results)(w.days?recent:runs).push({days:w.days,start:w.start,end:w.end,origin:w.origin,last:w.last,results,
   edition:w.extension?.edition,release:w.extension?.m2?.date,week:w.extension?.weekly?[w.extension.weekly.start,w.extension.weekly.end]:null,
   lag:w.older.length===7?[w.olderStart,w.olderEnd]:null});
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 if(!current())return null;
 const summaries=symbols.map((symbol,i)=>{
  const errors=runs.map(r=>r.results[i].errors);
  const horizons=[1,5,10,null].map(day=>{
   const value=path=>day?path[day-1]:path.reduce((a,b)=>a+b,0)/10;
   const pair=(a,b)=>errorSummary(errors.map(paths=>[value(paths[a]),value(paths[b])]));
   return {day,daily:pair(0,1),all:pair(0,2),credit:pair(1,2)};
  });
  const avg=path=>path.reduce((sum,x)=>sum+x,0)/path.length;
  const lagged=errors.filter(paths=>paths.length===4);
  const lag=errorSummary(lagged.map(paths=>[avg(paths[2]),avg(paths[3])]));
  const forward=forwardCheck(runs.map(({results})=>({
   base:avg(results[i].errors[0]),extra:avg(results[i].errors[2]),flat:avg(results[i].flat)
  })));
  const studies={};
  for(const key of ['market','weekly','combined']){
   const pairs=runs.flatMap(({results})=>{
    const x=results[i].extension?.[key];
    return x==null?[]:[[avg(results[i].errors[2]),x]];
   });
   studies[key]=errorSummary(pairs);
  }
  for(const [before,after] of [['combined','split'],['split','mood'],['mood','money']]){
   studies[after]=errorSummary(runs.flatMap(({results})=>{
    const x=results[i].extension;
    return x?.[before]==null||x?.[after]==null?[]:[[x[before],x[after]]];
   }));
  }
  return {symbol,horizons,lag,matched:lagged.length,forward,studies};
 });
 return {runs,summaries,recent};
}

export async function directionStudy(market,sample,current=()=>true){
 const daily=[],history=[];
 let pending=null;
 for(const w of sample.dailyWindows??[]){
  if(!current())return null;
  const results=compare(market,w);
  if(results?.every(x=>x.daily)&&JSON.stringify(results[0].daily.rows)===JSON.stringify(results[1].daily.rows)){
   if(w.last)(w.historical?history:daily).push({origin:w.origin,last:w.last,results});
   else pending={origin:w.origin,results};
  }
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 return current()?{daily,pending,history}:null;
}

export function walkPanel(parent,sample,market,current){
 const box=fold(parent,'제안 v251 · 과거 10거래일 구간별 보관 지표 비교');
 el(box,'small',sample.through+' Yahoo Finance 보고 종가까지 · 최근 최대 24개 비중첩 구간. 각 시작일에 공개 5개로 v3를 다시 계산하고 3거래일 전과 2거래일 전의 보관 방향을 비교합니다. 발표일이 확인되면 시작일 이전만 허용합니다. 당시 입수 시각·정정 전 판본은 보장되지 않는 사후 추정입니다.');
 el(box,'small','1.5 보고 자료 · 뉴욕연준 역레포·레포 낙찰액(시험 포함)과 SOFR, 미국 재무부 2년물은 하락, BTC는 상승을 우호적으로 가정합니다. '+BTC_NOTICE);
 el(box,'small',IRATES_CDX_PROVIDER+' · '+IRATES_CDX_ARCHIVE_NOTICE+' · 두 스프레드 축소를 우호적으로 봅니다. 나머지 35개는 미지정입니다.');
 const out=el(box,'div');
 if(sample.dailyTotal){
  const section=fold(box,'제안 v279 · 다음 거래일 방향과 평균 오차');
  const target=el(section,'div');
  let busy=false,ready=false;
  section.ontoggle=async()=>{
   if(!section.open||busy||ready||!current())return;
   busy=true;
   target.textContent='공통 거래일 비교 중…';
   try{
    const data=await directionStudy(market,sample,()=>section.open&&section.isConnected&&current());
    if(!data)return;
    target.replaceChildren();
    dailyPanel(target,data.daily,sample.dailyTotal,data.pending,data.history);
    lagPanel(target,data.daily,data.pending,data.history);
    if(sample.memory)productPanel(target,sample.memory);
    observationPanel(target,sample);
    ready=true;
   }catch{target.textContent='거래일과 입력 자료를 확인해 주세요.';}
   finally{busy=false;}
  };
 }
 let done=false,running=false;
 box.ontoggle=async()=>{
  if(!box.open||done||running||!current())return;
  running=true;
  out.textContent='공통 구간 계산 중…';
  try{
   const result=await walkStudy(market,sample,()=>box.open&&current()&&box.isConnected);
   if(!result)return;
   const {runs,summaries}=result;
   out.replaceChildren();
   const s=sample.skipped;
   el(out,'p','비교 '+runs.length+'구간 · 제외(첫 사유) 달력 '+s.gap+' / 일별 자료 '+s.daily+' / CDX '+s.credit+' / 공개 입력 '+(sample.windows.length-runs.length));
   if(!runs.length){done=true;return;}
   el(out,'small','제안 v252 · 평균 절대백분율오차가 작을수록 종가에 가깝습니다. 괄호는 오차 감소/동일/증가 구간 수입니다. 전체 평균은 구간 내 10일 오차를 먼저 평균합니다.');
   const grid=el(out,'div');grid.className='risk-grid';
   for(const {symbol,horizons,lag,matched,forward,studies} of summaries){
    const card=el(grid,'article');el(card,'p',symbol);
    for(const h of horizons){
     const detail=fold(card,h.day?'+'+h.day+'거래일':'10일 전체 평균');
     for(const [name,x] of [['공개 → 일별 5개 추가',h.daily],['공개 → 7개 추가',h.all],['일별 5개 → CDX 추가',h.credit]]){
      el(detail,'small',name+' · '+x.base.toFixed(4)+'% → '+x.test.toFixed(4)+'% ('+[x.better,x.tied,x.worse].join('/')+')');
     }
    }
    if(lag){
     const delay=fold(card,'제안 v255 · 관측을 5거래일 전으로 제한');
     el(delay,'small',matched+'개 공통 구간 · 2거래일 전 → 5거래일 전 · 10일 평균 오차 '+lag.base.toFixed(4)+'% → '+lag.test.toFixed(4)+'% · 감소/동일/증가 '+[lag.better,lag.tied,lag.worse].join('/'));
    }
    if(forward){
     const gate=fold(card,'제안 v256 · 이전 구간만 사용한 순차 선택');
     el(gate,'small','처음 6개 구간은 판단에만 사용합니다. 이전 구간들의 평균 오차가 공개보다 작을 때만 7개를 추가합니다. 평가 '+forward.count+'구간 중 추가 '+forward.expanded+'회 · 동률은 공개 유지.');
     for(const [label,x] of [['공개 유지',forward.baseline],['항상 7개 추가',forward.always],['기준 종가 유지',forward.flat]]){
      el(gate,'small',label+' → 순차 선택 · '+x.base.toFixed(4)+'% → '+x.test.toFixed(4)+'% · 감소/동일/증가 '+[x.better,x.tied,x.worse].join('/'));
     }
     el(gate,'small','같은 과거 표본에서 규칙을 검토한 결과입니다. 새 거래일에 대한 독립 검증과 구분합니다.');
    }
    if(sample.sources)extensionPanel(card,studies);
   }
   const dates=fold(out,'제안 v253 · 실제 사용 구간과 관측 기준일');
   for(const r of runs)el(dates,'small','관측 '+r.start+' → '+r.end+' · 추정 기준 '+r.origin+' · 종가 대조 종료 '+r.last+(r.lag?' · 5일 전 비교 '+r.lag.join(' → '):' · 5일 전 비교 제외'));
   if(sample.sources)extensionSources(out,sample.sources,runs);
   editionPanel(out,runs);
   editionPanel(out,result.recent,true);
   done=true;
  }catch{out.textContent='공개 자료와 보관 이력의 비교 기준을 확인해 주세요.';}
  finally{running=false;}
 };
}
