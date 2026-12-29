import {splitValuation} from './sox-sensitivity.mjs';
import {dramAvailableAt,confirmDram} from './dram-confirmation.mjs';
import {valuationSignal,valuationAvailableAt} from './valuation-signal.mjs';
import {FINRA_REFERENCE} from '../market/phase15-finra-reference.mjs';
import {sourceGap,reviewedAt} from './source-gaps.mjs';
import {aspAvailableAt,mixSignal} from './hbm.mjs';
import {creditAvailableAt,creditSignals} from './credit.mjs';
import {annual,earningsSignal} from './earnings.mjs';
import reviewedSpot from './reviewed-spot.mjs';
import {spotSignal,quarterlySignal,flashSignal} from './spot.mjs';
import margin from './reviewed-margin.mjs';
import {scenarioGroups,retailScenario,marginSignal,marginContinuity,marginHistoryAt} from './scenario.mjs';
import scenario from './reviewed-scenario.mjs';
import cryptoMood from './reviewed-crypto.mjs';
import sentiment from './reviewed-sentiment.mjs';
import {FEARGREEDFLOW_SOURCE} from '../market/phase15-nq-sentiment-local-history.mjs';
import edition from './reviewed-edition.mjs';
import {yahooBase,yahooHistory} from '../market/phase15-yahoo-vix.mjs';
import {byId} from '../market/phase15-registry.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Attach a reviewed edition to this exact published read. Never broadcast a
// recent snapshot to past pattern dates, private readers or copied replay maps.
const editions=new WeakMap();
const publications=new WeakMap();
// A later close may use its own historical inputs only. Never silently turn
// an unavailable or partially reviewed edition into a same-day forecast.
export function rollingMode(items,rows){
 const publication=publications.get(items);
 if(!publication?.anchors.includes(rows))return null;
 const {day:published,date,clock}=publication;
 if(clock().toISOString().slice(0,10)!==published||rows.at(-1)?.date!==date)return null;
 if(date===edition.date&&published===edition.reviewed)return 'reviewed';
 return date>edition.date&&published>edition.reviewed?'history':null;
}
const fred={dow:'DJIA',nasdaq:'NASDAQCOM',sox:'NASDAQSOX'};
const day=86400000;
export function publishedSectors(items,rows){
 const publication=publications.get(items);
 return rollingMode(items,rows)&&publication?.quotes?.generatedOn===publication.day?
  publication.quotes:null;
}
export function bindCurrentSignals(items,indices,generatedOn,today,clock=()=>today,quotes=null){
 editions.delete(items);
 publications.delete(items);
 const pair=['NDX','SPX'].map(id=>indices.get(id));
 const end=pair[0]?.at(-1)?.date;
 if(validDay(end)&&validDay(generatedOn)&&end<generatedOn&&Date.parse(generatedOn)-Date.parse(end)<=4*day&&
    generatedOn===today.toISOString().slice(0,10)&&pair[1]?.at(-1)?.date===end)
  publications.set(items,{anchors:pair,day:generatedOn,date:end,clock,quotes});
 const {date,start,moves,weekly,reviewed}=edition;
 const now=today.toISOString().slice(0,10);
 if(!(Date.parse(edition.availableAt)<=today.getTime())||generatedOn!==reviewed||now!==reviewed||date>=reviewed||start>=date||
    ![date,start,weekly.date,weekly.published,reviewed].every(validDay)||
    weekly.date>weekly.published||weekly.published>reviewed||
    Date.parse(date)-Date.parse(weekly.date)>7*day||weekly.date>date)return;
 const [a,b]=yahooBase.slice(-2);
 if(!a||!b||b[0]!==date||a[0]>=date||Date.parse(date)-Date.parse(a[0])>4*day||
    ![a[1],b[1]].every(v=>Number.isFinite(v)&&v>0))return;
 const anchors=[];
 for(const [id,symbol] of [['sp500','SPX'],['nasdaq100','NDX']]){
  const anchor=moves.find(m=>m.id===id),rows=indices.get(symbol);
  if(anchor?.symbol!==symbol||rows?.at(-1)?.date!==date||rows.at(-2)?.date!==a[0])return;
  const first=rows.find(r=>r.date===start),last=rows.at(-1);
  if(!first||Number(((last.close/first.close-1)*100).toFixed(4))!==anchor.change)return;
  anchors.push(rows);
 }
 const signals=[];
 function add(id,previousDate,end,value,unit,source,url,description,invert=false){
  const {label,group}=byId.get(id);
  signals.push({id,label,group,previousDate,date:end,fields:[value],unit,source,url,description,
   estimated:false,currentOnly:true,sign:Math.sign(value)*(invert?-1:1)});
 }
 for(const [id,series] of Object.entries(fred)){
  const m=moves.find(r=>r.id===id);
  if(!m?.url||new URL(m.url).searchParams.get('id')!==series||!(Date.parse(m.retrievedAt)<=today.getTime()))return;
  add(id,start,date,m.change,'%','FRED '+series,m.url,'1개월 수익률');
 }
 for(const id of ['bank_reserves','tga']){
  const metric=weekly.averages.find(r=>r.id===id);
  if(!metric)return;
  add(id,new Date(Date.parse(weekly.date)-7*day).toISOString().slice(0,10),weekly.date,
   metric.change,'USD 백만','연준 H.4.1 · '+weekly.published+' 발표',weekly.url,'주간 일평균 증감',id==='tga');
 }
 add('vix',a[0],date,b[1]-a[1],'포인트','Yahoo Finance ^VIX',yahooHistory,'종가 증감',true);
 if(signals.some(s=>!Number.isFinite(s.sign)))return;
 const mood=directionConsensus(sentiment,a[0],date,reviewed,today);
 editions.set(items,{anchors,signals,date,reviewed,mood,clock});
}

// Three revisions of one source constitute one vote, never three votes.
export function directionConsensus(r,previousDate,date,reviewed,today){
 if(r?.reviewed!==reviewed||r.previousDate!==previousDate||r.asOf!==date||
    !(Date.parse(r.availableAt)<=today.getTime())||r.includedProvisional!==false||
    r.editions!==3||r.distinctRounded!==1||r.distinctRating!==1||
    !Array.isArray(r.moves)||r.moves.length!==3||
    !r.moves.every(v=>Number.isFinite(v)&&v!==0&&Math.sign(v)===Math.sign(r.moves[0])))return null;
 const id='cnn_fear_greed', {label,group}=byId.get(id);
 return {id,label,group,previousDate,date,fields:[Math.sign(r.moves[0])],unit:'방향',
  description:'세 판본 증감 '+r.moves.join(' / ')+'점 · 원점수 미확정 · 방향만 반영',
  source:'FearGreedFlow · CNN 지수 2차 자료',url:FEARGREEDFLOW_SOURCE.url,
  estimated:true,currentOnly:true,sign:Math.sign(r.moves[0])};
}

// B250 is a UTC observation, not a US close or the unknown publication time.
export function cryptoDirection(r,anchor,reviewed,now){
 if(r?.id!=='fear_greed'||r.source!=='Alternative.me'||r.url!=='https://api.alternative.me/fng/'||
    r.kind!=='보고'||r.checkedOn!==reviewed||r.asOf!==reviewed||r.priorCommittedThrough!==anchor||
    Date.parse(reviewed)-Date.parse(anchor)!==day||r.observedAt!==reviewed+'T00:00:00.000Z'||
    r.availableAt!==cryptoMood.availableAt||!(Date.parse(r.availableAt)<=+now)||
    now.toISOString().slice(0,10)!==reviewed||r.sourcePublishedOn!==null||
    ![r.value,r.priorProviderReported].every(v=>Number.isInteger(v)&&v>=0&&v<=100))return null;
 const {label,group}=byId.get(r.id);
 return {id:r.id,label,group,date:r.asOf,previousDate:anchor,source:r.source,url:r.url,
  fields:[r.priorProviderReported,r.value],unit:'점',currentOnly:true,estimated:false,
  sign:Math.sign(r.value-r.priorProviderReported),
  description:'Alternative.me 가상자산 심리 '+r.priorProviderReported+' → '+r.value+'점 ('+r.classification+') · UTC 0시 기준 · 발표 시각 미확인 · 트래커 제공처 일치 미확인'};
}

// Half the move stays with v3. The other half is discounted by the mean
// opposing fraction across index breadth, liquidity and volatility.
export function currentAdjustment(items,rows,coverage,path,version=4,confirmMargin=false,precise=false,valuation=false,memory=false){
 const withMood=version>=5,withScenario=version>=6,withEarnings=version>=7;
 const data=editions.get(items);
 if(!data?.anchors.includes(rows)||rows.at(-1)?.date!==data.date||!path.length||
    !['sp500','nasdaq100'].every(id=>coverage.used.some(s=>s.id===id&&s.date===data.date))||
    data.signals.some(s=>coverage.used.some(u=>u.id===s.id)))return null;
 const now=data.clock();
 let availableAt=withMood&&sentiment.availableAt>edition.availableAt?sentiment.availableAt:edition.availableAt;
 if(now.toISOString().slice(0,10)!==data.reviewed||now.getTime()<Date.parse(availableAt))return null;
 const groups=['indices','liquidity','risk'].map(g=>data.signals.filter(s=>s.group===g));
 if([27,29,31,32].includes(version)){
  // A Wednesday balance minus the prior weekly average is not a
  // Wednesday-to-Wednesday change. It can only reduce an existing vote.
  groups[1]=groups[1].map(signal=>{
   const metric=edition.weekly.averages.find(m=>m.id===signal.id);
   if(!metric||!Number.isFinite(metric.deviation)||signal.date!==edition.weekly.date||
      metric.change!==signal.fields[0])return null;
   const {change,deviation}=metric;
   const strength=change?Math.min(1,Math.max(0,(change+deviation)/change)):0;
   return {...signal,strength,sign:strength?signal.sign:0,fields:[change,deviation,change+deviation],
    fieldLabels:['주평균 전주 대비','수요일 잔액과 해당 주 평균 차이','수요일 잔액과 전주 평균 차이'],
    description:signal.description+' · 수요일 잔액은 전주 일평균 대비 '+(change+deviation)+'백만 달러 · 신호 반영 '+(100*strength).toFixed(1)+'%'};
  });
  if(groups[1].length!==2||groups[1].some(s=>!s))return null;
 }
 if(version===15||version===17||[26,27,29,31,32].includes(version)){
  const credit=creditSignals(data.date,data.reviewed,now,precise);
  if(!credit||credit.some(s=>[...coverage.used,...data.signals].some(u=>u.id===s.id)))return null;
  groups[2].push(...credit);
  availableAt=creditAvailableAt;
 }
 if(withMood){
  if(!data.mood||coverage.used.some(s=>s.id===data.mood.id))return null;
  const moods=[data.mood];
  if(version>=12){
   const crypto=cryptoDirection(cryptoMood,data.date,data.reviewed,now);
   if(!crypto||coverage.used.some(s=>s.id===crypto.id))return null;
   moods.push(crypto);
   if(cryptoMood.availableAt>availableAt)availableAt=cryptoMood.availableAt;
  }
  groups.push(moods);
 }
 if(withEarnings){
  const earnings=earningsSignal(annual,data.reviewed);
  if(!withScenario||!earnings||coverage.used.some(v=>v.id===earnings.id))return null;
  const profits=[earnings];
  if(version>=11){
   const quarterly=quarterlySignal(reviewedSpot.eps,data.reviewed);
   if(!quarterly||coverage.used.some(v=>v.id===quarterly.id))return null;
   profits.push(quarterly);
  }
  if(valuation){
   const proxy=valuationSignal(data.date,data.reviewed,now);
   if(!proxy||coverage.used.some(s=>s.id===proxy.id)||!coverage.excluded.some(s=>s.id===proxy.id))return null;
   profits.push(proxy);
   if(valuationAvailableAt>availableAt)availableAt=valuationAvailableAt;
  }
  groups.push(profits);
 }
 if(withScenario){
  const extra=scenarioGroups(scenario,data.reviewed,now);
  if(!withMood||!extra||extra.flat().some(s=>coverage.used.some(u=>u.id===s.id)))return null;
  if(version>=8){
   const retail=retailScenario(scenario,data.reviewed,now);
   if(!retail||coverage.used.some(u=>u.id===retail.id))return null;
   // Keep annual participation separate from the overlapping year-end
   // rebalancing projections, which stay last and apply only to day one.
   const participation=[retail];
   if(version>=9){
    let credit=marginSignal(margin,data.reviewed,now);
    if(confirmMargin){
     credit=marginContinuity(FINRA_REFERENCE,margin,credit,now);
     if(marginHistoryAt>availableAt)availableAt=marginHistoryAt;
    }
    if(!credit||coverage.used.some(u=>u.id===credit.id))return null;
    participation.push(credit);
    if(margin.availableAt>availableAt)availableAt=margin.availableAt;
   }
   groups.push(participation);
  }
  if(version>=10){
   const spot=spotSignal(reviewedSpot.spot,data.reviewed);
   if(!spot||!(Date.parse(reviewedSpot.availableAt)<=now.getTime()))return null;
   const pos=extra[0].findIndex(v=>v.id===spot.id);
   if(pos<0)return null;
   extra[0][pos]=spot;
   if(reviewedSpot.availableAt>availableAt)availableAt=reviewedSpot.availableAt;
  }
  if([26,27,29,31,32].includes(version)){
   const flash=flashSignal(data.reviewed);
   const position=extra[0].findIndex(s=>s.id==='nand_price');
   if(!flash||position<0)return null;
   extra[0][position]=flash;
   for(const s of extra[0]){
    if(!['dram_price','nand_price'].includes(s.id))continue;
    const [up,down,flat]=s.fields;
    s.strength=Math.abs(up-down)/(up+down+flat);
    s.description+=' · 순방향 비중 '+Math.abs(up-down)+'/'+(up+down+flat);
   }
  }
  if(memory){
   const i=extra[0].findIndex(s=>s.id==='dram_price');
   const confirmed=i>=0&&confirmDram(extra[0][i],now);
   if(!confirmed)return null;
   extra[0][i]=confirmed;
   if(dramAvailableAt>availableAt)availableAt=dramAvailableAt;
  }
  if(version===17||[26,27,29,31,32].includes(version)){
   const mix=mixSignal(data.date,data.reviewed,now);
   if(!mix||coverage.used.some(s=>s.id===mix.id)||extra.flat().some(s=>s.id===mix.id))return null;
   extra[0].push(mix);
   if(aspAvailableAt>availableAt)availableAt=aspAvailableAt;
  }
  groups.push(...extra);
  if(scenario.availableAt>availableAt)availableAt=scenario.availableAt;
 }
 // Hold group denominators fixed. Omitting a signal removes only its vote.
 const factorsFor=(omit,soxSign=0)=>path.map((v,i)=>{
  if(v===0)return 1;
  const active=withScenario&&i>0?groups.slice(0,-1):groups;
  const vote=s=>{
   if(omit(s))return 0;
   const against=s.sign===-Math.sign(v)?(s.strength??1):0;
   return soxSign&&s.id==='nasdaq100_forward_pe'?(against+Number(soxSign===-Math.sign(v)))/2:against;
  };
  const opposition=active.reduce((sum,group)=>sum+group.reduce((n,s)=>n+vote(s),0)/group.length,0)/active.length;
  return 1-opposition*.5;
 });
 const factors=factorsFor(()=>false);
 if(valuation&&coverage.excluded.some(s=>s.id==='sox_forward_pe')){
  const study=splitValuation(groups,now,data.date);
  if(study)coverage.soxStudy={...study,arms:study.signs.map(sign=>factorsFor(()=>false,sign))};
 }
 const signals=structuredClone(groups.flat());
 if(withScenario)for(const s of signals){
  if(groups.at(-1).some(v=>v.id===s.id))s.firstOnly=true;
 }
 coverage.used.push(...signals);
 coverage.excluded=coverage.excluded.filter(r=>!signals.some(s=>s.id===r.id));
 coverage.adjustment={reviewed:data.reviewed,availableAt,factors,additional:signals.length};
 if([27,29,31,32].includes(version)){
  const compare=(key,omit)=>({key,ids:signals.filter(omit).map(s=>s.id),factors:factorsFor(omit)});
  coverage.adjustment.comparisons=[
   compare('estimates',s=>s.estimated),
   compare('proxies',s=>s.partial||s.mix||s.valuationProxy),
   ...signals.map(({id})=>compare(id,s=>s.id===id)),
   ...(version===32&&now>=new Date(reviewedAt)?[compare('sourceGaps',s=>!!sourceGap(s.id,now))]:[])
  ];
 }
 return path.map((v,i)=>v*factors[i]);
}

// Only the two benchmark arrays bound to this particular publication.
export function companion(items,rows){
 const pair=publications.get(items)?.anchors;
 const index=pair?.indexOf(rows);
 return index===0||index===1?{symbol:index===0?'SPX':'NDX',rows:pair[1-index]}:null;
}

// Explain only publication prerequisites. Actual model eligibility remains
// with rollingMode and the sector / timing / sample checks in forecast.
export function publicationNotes(indices,publication,today){
 const closes=['NDX','SPX'].map(id=>indices?.get(id)?.at(-1)?.date);
 const {indexDay,marketDay}=publication??{};
 const notes=['Yahoo Finance 보고 종가 · 나스닥100 '+(closes[0]??'미확인')+' · S&P 500 '+(closes[1]??'미확인'),
  '1.5 지수 게시일 '+(indexDay??'미확인')+' · 시장 자료 게시일 '+(marketDay??'미확인')];
 if(!closes.every(validDay)||closes[0]!==closes[1])notes.push('두 지수의 공통 종가 기준일 확인 필요');
 else if(closes[0]<=edition.date)notes.push(edition.date+' 이후의 공통 종가 대기');
 else if(!validDay(indexDay)||closes[0]>=indexDay||Date.parse(indexDay)-Date.parse(closes[0])>4*day)
  notes.push('종가 다음 날부터 4일 이내에 게시된 자료 필요');
 if(!validDay(indexDay)||indexDay!==today.toISOString().slice(0,10))notes.push('조회일(UTC)과 지수 게시일 일치 필요');
 if(!validDay(marketDay)||indexDay!==marketDay)notes.push('같은 게시일의 업종·시장 자료 필요');
 if(notes.length===2)notes.push('게시 날짜 조건 충족 · 표본과 입력 충족 여부는 각 모델에서 따로 판정합니다.');
 return notes;
}
