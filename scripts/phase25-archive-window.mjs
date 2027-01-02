import {inputBridge,weeklyFx} from './phase25-input-bridge.mjs';
import {sparseAudit} from './phase25-sparse-audit.mjs';
import {caseReuse} from './phase25-case-reuse.mjs';
import {commonCalendar,shiftedCalendars} from './phase25-common-calendar.mjs';
import {archiveOutlook,priorInterval} from './phase25-outlook.mjs';
import {fixedHistory,originCheck} from './phase25-fixed-history.mjs';
import {weightAudit} from './phase25-weight-audit.mjs';
import {startMonths} from './phase25-start-months.mjs';
import {extendIndices} from './phase25-early-index.mjs';
import {factorStudy,factorArchiveInputs} from './phase25-factor-archive.mjs';
import {dailyInputs,restoredMaturities,matureInputs} from './phase25-daily-inputs.mjs';
import {archiveLeaders} from './phase25-archive-leaders.mjs';
import {PUBLIC_SCALAR_HISTORY} from '../src/market/phase15-public-scalar-history.mjs';
import {srfHistory} from './phase25-srf-history.mjs';
import {holdLoss} from '../src/phase25/hold-loss.mjs';
import {creditArchive} from './phase25-cdx-history.mjs';
import {interimLow,recoveredSummary} from '../src/phase25/interim-loss.mjs';
import {chipPairs,waferHistory,dramMonths} from './phase25-chip-pairs.mjs';
import {downside} from '../src/phase25/downside.mjs';
import {forwardPairs,monthlyNdx,monthlySpx,replayWithMonthly} from './phase25-forward-pe.mjs';
import {historyFloor} from '../src/phase25/input-depth.mjs';
import {archivedCnn,earlyCnn} from './phase25-cnn-directions.mjs';
import {reboundStats} from '../src/phase25/issue-trend.mjs';
import {breadthSummary} from '../src/phase25/input-breadth.mjs';
import {readFileSync} from 'node:fs';
// Compare input availability on fixed 1.5 origins. No issues, quotes or weights exported.
import {loadArchive} from './phase25-archive.mjs';
import {monthlyPairs,historicalReaders,replayConsensus,releaseMoney,agreedAssets} from './phase25-extended-consensus.mjs';
import {esPairs,nqPairs} from './phase25-tff-pairs.mjs';
import {forecast,horizons} from '../src/analysis/phase25-market-forecast.mjs';
import {modelRoles} from '../src/phase25/model-roles.mjs';
import {nextIndexSession} from '../src/phase25/index-sessions.mjs';
import {commonSample} from './phase25-common-sample.mjs';
import {study} from '../src/analysis/forecast-study.mjs';

const {histories,items,extended}=await loadArchive(process.argv[2],process.argv[3]);
const readers=historicalReaders(process.argv[3],items,extended);
const pe=forwardPairs(readFileSync(process.argv[3]+'/pe264/sp500_forward_eps_full.csv','utf8'),histories.get('SPX').rows);
if(!pe.pairs.size)throw Error('선행 배수 연결 확인');
const monthly=monthlySpx(readFileSync(process.argv[3]+'/pe264/valuation_sp500_forward_pe_trendonify_monthly.csv','utf8'));
// Choose once at the forecast origin. Every comparison uses the same edition.
function atOrigin(readers,date){
 const chosen=new Map(readers);
 if(!readers.get('dram_price')(date))chosen.set('dram_price',dram.read);
 chosen.set('sp500_forward_pe',pe.pairs.has(date)?day=>pe.pairs.get(day):monthly);
 return chosen;
}
readers.set('nasdaq100_forward_pe',monthlyNdx(readFileSync(process.argv[3]+'/pe266/trend.csv','utf8')));
const cnn=archivedCnn(process.argv[3]);
readers.set('cnn_fear_greed',day=>cnn.pairs.get(day));
readers.set('m2',releaseMoney(readFileSync(process.argv[3]+'/macro-244/M2SL-dates.csv','utf8')));
const directions=JSON.parse(readFileSync(process.argv[3]+'/walcl-directions-257.json','utf8'));
if(!directions.length)throw Error('WALCL 대조 자료 누락');
readers.set('fed_assets',agreedAssets(readers.get('fed_assets'),directions));
const chips=JSON.parse(readFileSync(process.argv[3]+'/chip265/matched.json','utf8'));
const chipStats={};
const memory=JSON.parse(readFileSync(process.argv[3]+'/cdx268/prices.json','utf8'));
const dram=dramMonths(memory,chips.dram,JSON.parse(readFileSync(process.argv[3]+'/memory269/semiprice.json','utf8')),study.asOf,readFileSync(process.argv[3]+'/chip265/dram.csv','utf8'));
if(!dram.stats.confirmed||!dram.stats.overlap)throw Error('DDR5 중복 대조 자료 없음');
const wafer=waferHistory(chips.nand,memory,study.asOf);
if(!wafer.overlap)throw Error('NAND 중복 대조 자료 없음');
chips.nand=wafer.rows;
for(const key of ['dram','nand']){
 const id=key+'_price',pairs=chipPairs(chips[key],id);
 if(!pairs.size||chips.asOf!==study.asOf)throw Error('현물 자료 확인');
 readers.set(id,date=>pairs.get(date));
 chipStats[id]={n:chips[key].length,from:chips[key][0][0],through:chips[key].at(-1)[0],pairs:new Set([...pairs.values()].map(p=>p.date)).size};
}
chipStats.dram_price.monthly=dram.stats;
Object.assign(chipStats.nand_price,{overlap:wafer.overlap,conflicts:wafer.conflicts});
const credit=creditArchive(process.argv[3]+'/cdx268',[...extended.SPX.keys()]);
const creditStats={};
for(const [id,pairs] of Object.entries(credit)){
 const series=[...pairs.values()];
 if(!series.length)throw Error('CDX 거래일 확인');
 creditStats[id]={from:series[0].previousDate,through:series.at(-1).date,n:pairs.size};
 readers.set(id,date=>pairs.get(date));
}
// Prefer the verified evening series. Retry only when the daily signal
// fails the comparison count, without inspecting predicted or actual returns.
function replay(history,h,chosen){
 const daily=replayConsensus(history,h,chosen,true);
 const date=history.at(-1).date;
 if(chosen.get('dram_price')===dram.read||!dram.read(date)||
    !daily.held.some(v=>v.id==='dram_price'&&v.comparable<daily.minimum))return daily;
 const monthly=new Map(chosen);
 monthly.set('dram_price',dram.read);
 const alternative=replayConsensus(history,h,monthly,true);
 return alternative.inputs.some(v=>v.id==='dram_price')?alternative:daily;
}
const ny=name=>JSON.parse(readFileSync(process.argv[3]+'/ny270/'+name+'.json','utf8'));
const srf=srfHistory(ny('srf'),ny('srf_ops'),histories.get('SPX').recent.map(r=>r.date),study.asOf,ny('rounds'),
 JSON.parse(readFileSync(process.argv[3]+'/ny271/90.json','utf8')),PUBLIC_SCALAR_HISTORY.srf);
if(!srf.stats.pairs||!srf.stats.verified||!srf.stats.exercise)throw Error('SRF 대조 누락');
readers.set('srf',srf.read);
const shifted=process.argv[4]==='--shifted';
const prior=process.argv[4]==='--prior-nine';
const blocks=process.argv[4]==='--blocks';
const replays=blocks||prior||shifted||process.argv[4]==='--nine'?new Map():null;
// Keep the earlier diagnostic editions reproducible. Only the common nine
// comparison uses the independently reconciled index extension.
const offsets=process.argv[4]==='--start-months';
const fixed=process.argv[4]==='--fixed';
const outlook=process.argv[4]==='--outlook';
const rotate=process.argv[4]==='--shifted-calendars';
const consecutive=process.argv[4]==="--consecutive";
const split=process.argv[4]==='--split-nine';
const factorData=(consecutive||split)?factorArchiveInputs({items,extended},process.argv[3],true).data:null;
const reuse=process.argv[4]==="--case-reuse";
const shift=Number(process.argv[5]??0);
const annual=process.argv[4]==='--annual-depth';
const sparse=process.argv[4]==='--sparse-audit';
const paired=process.argv[4]==='--paired-depth';
const bridge=process.argv[4]==='--input-bridge';
const scaled=bridge||split||sparse||paired||annual||process.argv[4]==='--history-width';
const pastCnn=scaled?earlyCnn(process.argv[3],[...extended.SPX.keys()]):null;
if(pastCnn)readers.set('cnn_fear_greed',day=>pastCnn.pairs.get(day)??cnn.pairs.get(day));
if(scaled||consecutive||reuse)for(const [id,label] of [['ppi_headline','BLS WPUFD4'],['ppi_core','BLS WPUFD49104 대안']]){
 const inputs=readFileSync(process.argv[3]+'/ppi315/'+id+'.csv','utf8').trim().split(/\r?\n/).map(line=>line.split(','));
 readers.set(id,monthlyPairs(inputs,label));
}
const calendar=reuse||consecutive||rotate||process.argv[4]==='--common-calendar';
const early=scaled||calendar||replays||offsets||fixed||outlook?extendIndices(process.argv[3],[...extended.SPX.keys()],readers):null;
const dailyOnly=process.argv[4]==='--daily-inputs';
const leaders=process.argv[4]==='--leaders';
const report=leaders||dailyOnly?{}:{asOf:study.asOf,from:study.from,chipStats,creditStats,srfStats:srf.stats};
for(const [symbol,{recent,rows,prefix}] of histories){
 const full=prefix.concat(rows);
 const scoped=new Map(readers);
 if(symbol==='SPX'){
  const data=JSON.parse(readFileSync(process.argv[3]+'/tff252/updates261.json','utf8'));
  scoped.set('institutional_buying',esPairs(data.rows));
 }else if(symbol==='NDX'){
  scoped.set('institutional_buying',nqPairs(JSON.parse(readFileSync(process.argv[3]+'/tff252/nq262.json','utf8'))));
 }
 if(recent.at(-1).date!==study.asOf||recent.at(-721).date!==study.from||
   recent.slice(-720).some((r,i)=>nextIndexSession(recent.at(i-721).date)!==r.date))throw Error('1.5 평가일 확인');
 if(process.argv[4]==="--weights"){
  report[symbol]=horizons.map(h=>({h,public:weightAudit(recent,symbol,h,items),archive:weightAudit(full,symbol,h,items,(rows,term)=>replay(rows,term,atOrigin(scoped,rows.at(-1).date)))}));
  continue;
 }
 if(outlook){
  const run=(history,h)=>replay(history,h,atOrigin(scoped,history.at(-1).date));
  report[symbol]=horizons.map(h=>{
   const trail=[];
   for(let end=full.length-720+h;end<=full.length;end+=h){
    trail.push(priorInterval(symbol,full.slice(0,end),h,run));
   }
   return {...archiveOutlook(symbol,full.at(-1),h,run(full,h)),prior:trail.pop(),trail};
  });
  continue;
 }
 if(scaled){
  const run=(history,h)=>replayWithMonthly(history,h,atOrigin(scoped,history.at(-1).date),monthly,replay);
  if(bridge){
   scoped.set('usdkrw',weeklyFx(scoped.get('usdkrw'),full));
   report[symbol]=horizons.map(h=>inputBridge(symbol,recent,full,items,h,run));
   continue;
  }
  if(split){
   report[symbol]=horizons.map(h=>{
    const periods=[2400,0].map(offset=>{
     const history=full.slice(0,full.length-offset);
     const {from,asOf,scheduled,nine}=commonCalendar(history,symbol,run,2400,h,factorData);
     const {prior,...sample}=nine;
     return {from,asOf,scheduled,...sample};
    });
    if(periods[0].asOf!==periods[1].from)throw Error('분리 기간 확인');
    return {h,periods};
   });
   continue;
  }
  if(sparse){
   report[symbol]=sparseAudit(full,recent.length,run,scoped);
   continue;
  }
  if(paired){
   const offset=180;
   const history=full.slice(0,-offset);
   report[symbol]=horizons.map(h=>{
    const width=recent.length*Math.ceil(historyFloor(h,recent.length).floor/recent.length)+(h===240?260:0);
    const v=fixedHistory(history,symbol,h,width,run,4800,true);
    const stats=({n,hits,up,error,hold})=>({n,hits,up,error,hold});
    return {h,width,from:v.from,through:v.through,scheduled:v.scheduled,gaps:v.gaps,
     fixed:stats(v.common),all:stats(v.extended),restored:stats(v.restored)};
   });
   continue;
  }
  if(annual){
   // Give one additional non-overlapping comparison room (20 + 240).
   // Use equal calendar spans for both lengths, including the oldest start.
   const h=240,width=recent.length*Math.ceil(historyFloor(h,recent.length).floor/recent.length);
   report[symbol]=[0,60,120,180].map(offset=>{
    const history=full.slice(0,full.length-offset);
    const sample=n=>{
     const {from,through,fixed:g,gaps}=fixedHistory(history,symbol,h,n,run,4800,true);
     return {from,through,width:n,n:g.n,hits:g.hits,up:g.up,error:g.error,hold:g.hold,held:gaps.map(x=>x.date)};
    };
    return {offset,base:sample(width),extra:sample(width+h+20)};
   });
   continue;
  }
  report[symbol]=horizons.map(h=>{
   // Choose the first whole multiple that can contain the required cases.
   // Do not select history length using realised outcomes.
   const width=recent.length*Math.ceil(historyFloor(h,recent.length).floor/recent.length);
   if(![0,1,2,3].includes(shift))throw Error('기간 이동 확인');
   const v=fixedHistory(full.slice(0,full.length-shift*h/4),symbol,h,width,run,5280,process.argv[5]!==undefined);
   if(process.argv[5]!==undefined)v.offset=shift*h/4;
   for(const g of [v.fixed,v.common,v.extended,v.restored])delete g.credit;
   return v;
  });
  continue;
 }
 if(fixed){
  const run=(rows,term)=>replay(rows,term,atOrigin(scoped,rows.at(-1).date));
  const chosen=atOrigin(scoped,study.asOf);
  report[symbol]=horizons.map(h=>({
   ...fixedHistory(full,symbol,h,recent.length,run),
   latest:originCheck(forecast(recent,'consensus',items,true,h),run(recent,h),chosen,recent)
  }));
  continue;
 }
 if(calendar){
  const run=(history,h)=>replayWithMonthly(history,h,atOrigin(scoped,history.at(-1).date),monthly,replay);
  if(reuse){
   report[symbol]=horizons.map(h=>caseReuse(full,h,run));
   continue;
  }
  report[symbol]=consecutive?horizons.map(h=>commonCalendar(full,symbol,run,Math.floor((full.length-1)/h)*h,h,factorData)):rotate?shiftedCalendars(full,symbol,run):commonCalendar(full,symbol,run,Math.floor((full.length-1)/240)*240);
  continue;
 }
 if(offsets){
  report[symbol]=Object.fromEntries(horizons.map(h=>[h,startMonths(full,symbol,h,(history,term)=>replay(history,term,atOrigin(scoped,history.at(-1).date)))]));
  continue;
 }
 if(replays){
  replays.set(symbol,(history,h)=>{
   const chosen=atOrigin(scoped,history.at(-1).date);
   return replayWithMonthly(history,h,chosen,monthly,replay);
  });
  continue;
 }
 if(dailyOnly){
  const run=(history,h)=>replayWithMonthly(history,h,atOrigin(scoped,history.at(-1).date),monthly,replay);
  const audit=(rows,h,observe)=>dailyInputs(rows,symbol,h,run,observe);
  report[symbol]=horizons.map(h=>{
   const missing=new Set();
   const primary=audit(recent,h,(date,r)=>{if(r.predicted==null)missing.add(date)});
   // Use the same origins and rules for the independent long-history check.
   const restored={days:0,usage:{}},forecasts=new Map();
   primary.extended=audit(full,h,(date,r)=>{
    // Diagnostic only. No outcome or subsequent close enters this choice.
    if(!missing.has(date)||r.predicted==null)return;
    forecasts.set(date,r.predicted);
    restored.days++;
    const ids=new Set([symbol==='NDX'?'nasdaq100':'sp500',...r.inputs.map(v=>v.id)]);
    for(const id of ids)restored.usage[id]=(restored.usage[id]??0)+1;
   });
   if(restored.days)primary.restored={...restored,settlement:restoredMaturities(recent,h,forecasts)};
   // Preceding origins fill the full three-year maturity calendar. Count
   // each slot once, including when the recent series was insufficient.
   const matched=new Map(),usage={},reference={};
   let held=0;
   for(let i=recent.length-721;i+h<recent.length;i+=h){
    const date=recent[i].date;
    if(run(recent.slice(0,i+1),h).predicted!=null)continue;
    held++;
    const history=full.slice(0,full.length-recent.length+i+1);
    if(history.at(-1).date!==date)throw Error('장기 지수 연결일 확인');
    const r=run(history,h);
    if(r.predicted==null)continue;
    matched.set(date,r.predicted);
    const direct=new Set([symbol==='NDX'?'nasdaq100':'sp500',...r.inputs.map(v=>v.id)]);
    for(const id of direct)usage[id]=(usage[id]??0)+1;
    for(const v of r.held)if(v.date&&!direct.has(v.id))reference[v.id]=(reference[v.id]??0)+1;
   }
   primary.heldStudy={held,usage,reference,...restoredMaturities(recent,h,matched)};
   primary.mature=matureInputs(full,symbol,h,run);
   return primary;
  });
  continue;
 }
 if(leaders){
  report[symbol]=archiveLeaders(full,symbol,(history,h)=>replay(history,h,atOrigin(scoped,history.at(-1).date)));
  continue;
 }
 report[symbol]={};
 for(const h of horizons){
  const coverage={dram_price:0,nand_price:0,srf:0};
  let nearest=null,srfNearest=null,monthlyUses=0;
  const groups=['snapshot','archive','extended'].map(id=>({id,horizon:h,samples:[]}));
  for(let offset=720;offset>=h;offset-=h){
   const short=recent.slice(0,-offset),base=short.at(-1),end=recent.at(h-offset-1);
   const data=new Map([...items].map(([key,v])=>[key,{...v,rows:(v.rows??[]).filter(r=>r.date<=base.date)}]));

   const f=forecast(short,'consensus',data,true,h);
   const chosen=atOrigin(scoped,base.date);
   for(const id of Object.keys(coverage))if(chosen.get(id)(base.date))coverage[id]++;
   const same=replay(short,h,chosen),long=replay(full.slice(0,-offset),h,chosen);
   if(same.predicted!=null&&same.inputs.some(v=>v.id==='dram_price'&&v.date===dram.read(base.date)?.date))monthlyUses++;
   const repo=same.held.find(v=>v.id==='srf'&&v.date);
   if(repo&&(!srfNearest||same.minimum-repo.comparable<=srfNearest.minimum-srfNearest.comparable))
    srfNearest={asOf:base.date,comparable:repo.comparable,minimum:same.minimum};
   const missing=same.held.find(v=>v.id==='dram_price'&&v.date);
   if(missing&&(!nearest||same.minimum-missing.comparable<=nearest.minimum-nearest.comparable))
    nearest={asOf:base.date,comparable:missing.comparable,minimum:same.minimum};
   if(same.cases!==f.cases.length||full.at(-offset-1).date!==base.date)throw Error('비교 구간 불일치');
   function add(group,predicted,ids,downWeight){
    if(predicted==null)return;
    if(!Number.isFinite(predicted)||predicted<=0||!ids.length||new Set(ids).size!==ids.length)throw Error('전망 및 입력 확인');
    group.samples.push({asOf:base.date,date:end.date,base:base.close,actual:end.close,predicted,downWeight,ids});
   }
   add(groups[0],f.estimates.at(h-1)?.close,modelRoles(symbol,'consensus',f).filter(v=>v.role==='직접 입력').map(v=>v.id));
   for(const [group,r] of [[groups[1],same],[groups[2],long]]){
    if(r.inputs.some(v=>v.date>base.date||v.published>base.date||v.previousDate>=v.date))throw Error('기준일 이후 입력 '+base.date);
    add(group,r.predicted,r.inputs.map(v=>v.id),r.downWeight);
   }
  }
  const expected=study.ranking.find(r=>r.id==='consensus').stats[symbol].find(v=>v.h===h);
  if(groups[0].samples.length!==expected.n)throw Error('기존 순위 표본 불일치');
  const periods=groups.map(({id,samples})=>{
   const frequency={};
   for(const sample of samples)for(const key of sample.ids)frequency[key]=(frequency[key]??0)+1;
   return {id,n:samples.length,frequency,breadth:breadthSummary(samples)};
  });
  const compare=ids=>{
   const result=commonSample(groups,ids,h);
   const matched=groups.find(g=>g.id===ids[0]).samples.filter(s=>ids.every(id=>
    groups.find(g=>g.id===id).samples.some(v=>v.asOf===s.asOf)));
   if(matched.length!==result.n)throw Error('공통 구간 수 확인');
   const down=matched.filter(s=>s.actual<s.base);
   const declines=commonSample(groups.map(g=>({...g,samples:g.samples.filter(s=>s.actual<s.base)})),ids,h);
   if(declines.n!==down.length)throw Error('하락 표본 수 확인');
   return {...result,up:matched.filter(s=>s.actual>s.base).length,declines};
  };
  // Older intervals end at the first origin of the recent window.
  const pooled={id:'extended',horizon:h,samples:[...groups[2].samples]};
  function historical(start,stop){
   const earlier={id:'extended',horizon:h,samples:[]};
   for(let offset=start;offset>stop;offset-=h){
    const history=full.slice(0,-offset),base=history.at(-1),end=full.at(h-offset-1);
    const r=replay(history,h,atOrigin(readers,base.date));
    if(r.predicted===null)continue;
    if(r.inputs.some(v=>v.date>base.date||v.published>base.date)||end.date>full.at(-stop-1).date)throw Error('과거 평가 시점 확인');
    earlier.samples.push({asOf:base.date,date:end.date,base:base.close,actual:end.close,predicted:r.predicted,downWeight:r.downWeight,ids:r.inputs.map(v=>v.id)});
   }
   pooled.samples.push(...earlier.samples);
   return {regime:regime(earlier),breadth:breadthSummary(earlier.samples),from:full.at(-start-1).date,through:full.at(-stop-1).date,slots:(start-stop)/h,
    ...commonSample([earlier],['extended'],h),
    declines:commonSample([{...earlier,samples:earlier.samples.filter(v=>v.actual<v.base)}],['extended'],h)};
  }
  // Stratify by the known 20-session index return, before evaluating outcomes.
  const priorClose=new Map(full.slice(20).map((r,i)=>[r.date,full[i].close]));
  const falling=sample=>sample.base<priorClose.get(sample.asOf);
  const regime=group=>{
   const samples=group.samples.filter(falling);
   return {...commonSample([{...group,samples}],['extended'],h),
    rebound:reboundStats(samples),
    down:samples.filter(s=>s.actual<s.base).length,
    captured:samples.filter(s=>s.actual<s.base&&s.predicted<s.base).length};
  };
  const previous=historical(2880,720),older=historical(5040,2880),early=historical(7200,5040);
  pooled.samples.sort((a,b)=>a.asOf.localeCompare(b.asOf));
  if(pooled.samples.some((v,i)=>i&&v.asOf<pooled.samples[i-1].date))throw Error('만기 구간 중복');
  const falls=pooled.samples.filter(s=>s.actual<s.base);
  if(pooled.samples.some(s=>!Number.isFinite(s.downWeight)||s.downWeight<0||s.downWeight>1))throw Error('하락 가중치 확인');
  const byDate=new Map(full.map((r,i)=>[r.date,i]));
  const recovered=recoveredSummary(pooled.samples.map(v=>{
   const i=byDate.get(v.asOf);
   if(full[i+h]?.date!==v.date)throw Error('만기 불일치');
   return {...v,low:interimLow(v.base,full.slice(i+1,i+h))};
  }));
  const creditUsage=Object.fromEntries(Object.entries(credit).map(([id,pairs])=>[id,{
   available:pooled.samples.filter(v=>pairs.has(v.asOf)).length,
   used:pooled.samples.filter(v=>v.ids.includes(id)).length
  }]));
  const evidence={loss:holdLoss(pooled.samples),creditUsage,recovered,spxMonthly:pooled.samples.filter(s=>s.ids.includes('sp500_forward_pe')&&!pe.pairs.has(s.asOf)).length,
   spxWeekly:pooled.samples.filter(s=>s.ids.includes('sp500_forward_pe')&&pe.pairs.has(s.asOf)).length,ndxPE:pooled.samples.filter(s=>s.ids.includes('nasdaq100_forward_pe')).length,
   none:falls.filter(s=>s.downWeight===0).length,minority:falls.filter(s=>s.downWeight>0&&s.downWeight<.5).length,
   max:falls.length?Math.max(...falls.map(s=>s.downWeight)):null};
  const pooledStats={evidence,risk:downside(pooled.samples),...commonSample([pooled],['extended'],h),slots:7200/h,
   up:pooled.samples.filter(s=>s.actual>s.base).length,
   declines:commonSample([{...pooled,samples:pooled.samples.filter(s=>s.actual<s.base)}],['extended'],h)};
  report[symbol][h]={nearest,srfNearest,monthlyUses,coverage,pooledStats,early,older,previous,periods,same:compare(['snapshot','archive']),depth:compare(['archive','extended']),long:{...compare(['extended']),regime:regime(groups[2])}};
 }
}
if(outlook){
 // Repeated term evidence is identical for many observations across both indices.
 const sources=new Map();
 for(const s of ['NDX','SPX'])for(const p of report[s])for(const t of [...p.trail,p.prior]){
  if(!t)continue;
  for(const e of t.evidence){
   if(!sources.has(e[1]))sources.set(e[1],sources.size);
   e[1]=sources.get(e[1]);
  }
 }
 const out={asOf:study.asOf,sources:[...sources.keys()],NDX:report.NDX,SPX:report.SPX};
 // Keep the current 47 roles readable and write one compact row per simulated term.
 const terms=[];
 for(const symbol of ['NDX','SPX'])for(const p of out[symbol]){
  terms.push('['+[...p.trail,p.prior].map(t=>JSON.stringify(t)).join(',\n')+']');
  delete p.trail;
  delete p.prior;
 }
 console.log('export const outlookStudy='+JSON.stringify(out,null,1)+';');
 console.log('const terms=[\n'+terms.join(',\n')+'\n];');
 console.log(`for(const [i,p] of [...outlookStudy.NDX,...outlookStudy.SPX].entries()){
 p.prior=terms[i].at(-1);
 p.trail=terms[i].slice(0,-1);
}`);
}
else if(bridge)console.log('export const bridgeStudy='+JSON.stringify({NDX:report.NDX,SPX:report.SPX},null,1)+';');
else if(split)console.log('export const splitNine='+JSON.stringify({NDX:report.NDX,SPX:report.SPX},null,1)+';');
else if(sparse||paired)console.log('export const '+(sparse?'sparseStudy':'pairedDepth')+'='+JSON.stringify({NDX:report.NDX,SPX:report.SPX},null,1)+';');
else if(annual)console.log('export const annualDepth='+JSON.stringify({NDX:report.NDX,SPX:report.SPX},null,1)+';');
else if(scaled)console.log('export const widthStudy='+JSON.stringify({cnn:{matched:pastCnn.matched,conflicts:pastCnn.conflicts,pairs:pastCnn.pairs.size},NDX:report.NDX,SPX:report.SPX},null,1)+';');
else if(fixed)console.log('export const fixedStudy='+JSON.stringify({NDX:report.NDX,SPX:report.SPX},null,1)+';');
else if(process.argv[4]==='--weights')console.log('export const weightStudy='+JSON.stringify({asOf:study.asOf,from:study.from,NDX:report.NDX,SPX:report.SPX},null,1)+';');
else if(offsets)console.log('export const startStudy='+JSON.stringify({asOf:study.asOf,NDX:report.NDX,SPX:report.SPX},null,1)+';');
else if(rotate)console.log('export const shiftedStudy='+JSON.stringify({NDX:report.NDX,SPX:report.SPX},null,1)+';');
else if(reuse)console.log('export const caseStudy='+JSON.stringify({NDX:report.NDX,SPX:report.SPX},null,1)+';');
else if(consecutive)console.log('export const consecutiveStudy='+JSON.stringify({NDX:report.NDX,SPX:report.SPX},null,1)+';');
else if(calendar)console.log('export const commonStudy='+JSON.stringify({NDX:report.NDX,SPX:report.SPX},null,1)+';');
else if(replays){
 const data=factorStudy({items,histories,extended},process.argv[3],replays,shifted,prior,blocks);
 if(!blocks)data.early=early;
 console.log((blocks?'export const blocksStudy=':prior?'export const priorArchive=':shifted?'export const shiftedArchive=':'export const factorArchive=')+JSON.stringify(data,null,2)+';');
}
else console.log((dailyOnly?'export const dailyInputs=':leaders?'export const archiveLeaders=':'export const archiveWindow=')+JSON.stringify(report,null,1)+';');
