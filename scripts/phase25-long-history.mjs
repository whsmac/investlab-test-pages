import {worstMiss} from '../src/phase25/direction-balance.mjs';
// Offline diagnostic. Extend only the pre-snapshot history, never the issued path.
import {readFileSync} from 'node:fs';
import {publishedSnapshot} from './phase25-tracker-audit.mjs';
import {forecast,candidates} from '../src/analysis/phase25-market-forecast.mjs';
import {commonSample} from './phase25-common-sample.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
import {historicalReaders,replayConsensus} from './phase25-extended-consensus.mjs';
const {indices,items}=await publishedSnapshot(process.argv[2],new Date(),new Map());
function read(name){
 const rows=new Map();
 let last='';
 for(const line of readFileSync(process.argv[3]+'/'+name+'.csv','utf8').trim().split(/\r?\n/)){
  const [d,v,...extra]=line.split(',');
  if(!validDay(d)||d<=last||extra.length||!Number.isFinite(+v)||+v<=0)throw Error('일별 지수 자료 확인 '+d);
  rows.set(d,+v); last=d;
 }
 return rows;
}
const earlier={NDX:read('ndx-full-before'),SPX:read('spx-before')};
const check=read('ndx-before');
const dates=[...read('vix-daily-reported').keys()].filter(d=>d>='2010-01-04'&&d<='2021-12-31');
if(dates.length!==3021||Object.values(earlier).some(m=>m.size!==dates.length||dates.some(d=>!m.has(d))))throw Error('지수 거래일 불일치');
// NASDAQ100 public archive corroborates the missing date and three disputed closes.
const exceptions=read('ndx-crosscheck');
for(const [day,close] of earlier.NDX){
 const other=exceptions.get(day)??check.get(day);
 if(!other||Math.abs(close-other)>.006)throw Error('NDX 대조 필요 '+day);
}
const study={};
const extended={};
for(const symbol of ['NDX','SPX']){
 const before=read(symbol.toLowerCase()+'-early');
 if(before.size!==2516||before.get('2010-01-04')!==earlier[symbol].get('2010-01-04'))throw Error('장기 시계열 연결 확인');
 const initial=read(symbol.toLowerCase()+'-1990');
 if(initial.size!==2529||initial.get('2000-01-03')!==before.get('2000-01-03'))throw Error('1990년대 연결 확인');
 extended[symbol]=new Map([...initial,...before,...earlier[symbol]]);
}
if([...extended.NDX].some(([day])=>!extended.SPX.has(day)))throw Error('과거 지수 거래일 확인');
const readers=historicalReaders(process.argv[3],items,extended);
if(!candidates.every(id=>['risk','path','trend','wave'].includes(id)))throw Error('지수 외 입력은 별도 시점 검증 필요');
for(const [symbol,recent] of indices){
 const past=earlier[symbol];
 if(recent[0].date!=='2021-12-30'||recent.slice(0,2).some(r=>Math.abs(past.get(r.date)-r.close)>.006)||
    recent.some(r=>r.breakBefore))throw Error('1.5 연결 확인 필요');
 const rows=[...past].filter(([date])=>date<recent[0].date).map(([date,close])=>({date,close})).concat(recent);
 const prefix=[...extended[symbol]].filter(([date])=>date<rows[0].date).map(([date,close])=>({date,close}));
 const start=rows.length-1-2880;
 study[symbol]={from:rows[start].date,asOf:rows.at(-1).date,periods:{}};
 for(const h of [20,60,120,240]){
  const participation=new Map();
  const v3={id:'consensus',horizon:h,samples:[]};
  const recentInputs=new Map();
  const recentV3={id:'consensus',horizon:h,samples:[]};
  const comparison=candidates.map(id=>({id,horizon:h,samples:[]}));
  const series=candidates.map(id=>({id,horizon:h,samples:[]}));
  const full=prefix.concat(rows);
  // Keep the latest maturity fixed and reserve at least ten 20+240 session windows plus the query.
  const first=full.length-1-(h===240?Math.floor((full.length-1-2620)/h)*h:5280);
  for(let i=first;i+h<full.length;i+=h){
   const longRows=full.slice(0,i+1);
   const history=longRows.slice(prefix.length);
   if(i>=prefix.length+start){
    const {predicted,inputs}=replayConsensus(history,h,readers);
    if(predicted!==null)recentInputs.set(full[i].date,new Set(inputs.map(r=>r.id)));
    if(predicted!==null)recentV3.samples.push({asOf:full[i].date,date:full[i+h].date,base:full[i].close,actual:full[i+h].close,predicted});
   }
   const {predicted,inputs}=replayConsensus(longRows,h,readers);
   if(predicted!==null)participation.set(full[i].date,new Set(inputs.map(r=>r.id)));
   if(predicted!==null)v3.samples.push({asOf:full[i].date,date:full[i+h].date,base:full[i].close,actual:full[i+h].close,predicted});
   for(const [set,dates] of [[series,history],[comparison,longRows]])for(const {id,samples} of set){
    if(set===series&&i<prefix.length+start)continue;
    const f=forecast(dates,id,new Map(),true,h);
    if(f.estimates.length!==h)continue;
    if(f.cases.some(c=>c.outcomeEnd>=f.actual[0].date))throw Error('비교기간 중복');
    samples.push({asOf:full[i].date,date:full[i+h].date,base:full[i].close,actual:full[i+h].close,predicted:f.estimates.at(-1).close});
   }
  }
  const common=commonSample(series,candidates,h);
  const up=series[0].samples.filter(s=>s.actual>s.base&&series.every(r=>r.samples.some(p=>p.asOf===s.asOf))).length;
  const {predicted,...current}=replayConsensus(full,h,readers,true);
  const {inputs,held,cases,minimum,predicted:estimate}=replayConsensus(rows,h,readers,true);
  const recentCheck=commonSample([...series,recentV3],[...candidates,'consensus'],h);
  const recentMatched=recentV3.samples.filter(s=>series.every(r=>r.samples.some(p=>p.asOf===s.asOf)));
  if(recentMatched.length!==recentCheck.n)throw Error('2010년 이후 공통 표본 불일치');
  const recentStudy={cases,minimum,ready:estimate!==null,inputs,held,validation:recentCheck,
   counts:Object.fromEntries([...readers.keys()].map(id=>[id,recentMatched.filter(s=>recentInputs.get(s.asOf).has(id)).length])),
   up:recentMatched.filter(s=>s.actual>s.base).length};
  const validation=commonSample([...comparison,v3],[...candidates,'consensus'],h);
  const matched=v3.samples.filter(s=>comparison.every(r=>r.samples.some(p=>p.asOf===s.asOf)));
  if(matched.length!==validation.n)throw Error('장기 공통 표본 불일치');
  const counts=Object.fromEntries([...readers.keys()].map(id=>[id,matched.filter(s=>participation.get(s.asOf).has(id)).length]));
  const consensus={from:full[first].date,slots:(full.length-1-first)/h,counts,current:{...current,ready:predicted!==null},validation,
   up:matched.filter(s=>s.actual>s.base).length};
  // Each shifted cohort is internally disjoint but overlaps other cohorts.
  // Keep the original four-model comparison untouched.
  // Select declines after all forecasts have been produced, never in matching.
  const allModels=[...comparison,v3];
  const declines=allModels.map(row=>({...row,samples:row.samples.filter(s=>s.actual<s.base)}));
  consensus.declines=commonSample(declines,[...candidates,'consensus'],h);
  const sharedDates=new Set(matched.map(s=>s.asOf));
  for(const score of validation.scores){
   const issued=allModels.find(r=>r.id===score.id).samples.filter(s=>sharedDates.has(s.asOf));
   score.worst=issued.reduce((worst,s)=>worstMiss(worst,s.asOf,s.date,s.base,s.predicted,s.actual),null);
   score.better=issued.filter(s=>Math.abs(s.predicted-s.actual)<Math.abs(s.base-s.actual)).length;
   score.tied=issued.filter(s=>Math.abs(s.predicted-s.actual)===Math.abs(s.base-s.actual)).length;
   score.upHits=issued.filter(s=>s.actual>s.base&&s.predicted>s.base).length;
   score.predictedDown=issued.filter(s=>s.predicted<s.base).length;
  }
  if(h===240){
   consensus.indexOnly={...commonSample(comparison,candidates,h),
    up:comparison[0].samples.filter(s=>s.actual>s.base&&comparison.every(r=>r.samples.some(p=>p.asOf===s.asOf))).length};
  }
  if(h===120||h===240){
   consensus.shifted=[];
   for(const shift of h===120?[30,60,90]:[60,120,180]){
    const models=[...candidates,'consensus'];
    const cohorts=models.map(id=>({id,horizon:h,samples:[]}));
    for(let i=first+shift;i+h<full.length;i+=h){
     const history=full.slice(0,i+1);
     const {predicted}=replayConsensus(history,h,readers);
     if(predicted===null)continue;
     const point={asOf:full[i].date,date:full[i+h].date,base:full[i].close,actual:full[i+h].close};
     const predictions=[...candidates.map(id=>{
      const f=forecast(history,id,new Map(),true,h);
      if(f.cases.some(c=>c.outcomeEnd>=f.actual[0].date))throw Error('이동 표본 비교기간 중복');
      return f.estimates.length===h?f.estimates.at(-1).close:null;
     }),predicted];
     if(predictions.includes(null))continue;
     cohorts.forEach((row,j)=>row.samples.push({...point,predicted:predictions[j]}));
    }
    const check=commonSample(cohorts,models,h);
    const samples=cohorts[0].samples;
    consensus.shifted.push({from:full[first+shift].date,shift,...check,
     up:samples.filter(v=>v.actual>v.base).length});
   }
  }
  study[symbol].periods[h]={...common,up,slots:2880/h,recentStudy,consensus};
 }
}
console.log('// Independent long-window diagnostic, excluded from ranking.\nexport const longHistory='+JSON.stringify(study,null,1)+';');
