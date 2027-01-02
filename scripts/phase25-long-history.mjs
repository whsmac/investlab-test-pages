import {confirmationCost,firstCrossing,crossingStats} from '../src/phase25/floor-study.mjs';
import {worstMiss} from '../src/phase25/direction-balance.mjs';
// Offline diagnostic. Extend only the pre-snapshot history, never the issued path.
import {forecast,candidates} from '../src/analysis/phase25-market-forecast.mjs';
import {commonSample} from './phase25-common-sample.mjs';
import {historicalReaders,replayConsensus} from './phase25-extended-consensus.mjs';
import {loadArchive} from './phase25-archive.mjs';
const {histories,items,extended}=await loadArchive(process.argv[2],process.argv[3]);
const study={};
const readers=historicalReaders(process.argv[3],items,extended);
if(!candidates.every(id=>['risk','path','trend','wave'].includes(id)))throw Error('지수 외 입력은 별도 시점 검증 필요');
for(const [symbol,{recent,rows,prefix}] of histories){
 const start=rows.length-1-2880;
 study[symbol]={from:rows[start].date,asOf:rows.at(-1).date,periods:{}};
 for(const h of [20,60,120,240]){
  const paths=new Map();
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
    if(set===comparison){
     const day=full[i].date;
     if(!paths.has(day))paths.set(day,{predictions:[],closes:full.slice(i,i+h+1).map(r=>r.close)});
     paths.get(day).predictions.push([full[i].close,...f.estimates.map(v=>v.close)]);
    }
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
  // Evaluate the three original endpoints as a range on the same dates as v3.
  const range=consensus.range={below:0,inside:0,above:0,down:0,downBelow:0};
  for(const s of matched){
   const endpoints=comparison.map(m=>m.samples.find(v=>v.asOf===s.asOf));
   if(endpoints.length!==3||endpoints.some(p=>p.date!==s.date||p.base!==s.base||p.actual!==s.actual))
    throw Error('세 후보의 모의 만기 기준 확인');
   const values=endpoints.map(v=>v.predicted);
   const below=s.actual<Math.min(...values);
   range[below?'below':s.actual>Math.max(...values)?'above':'inside']++;
   if(s.actual<s.base){
    range.down++;
    if(below)range.downBelow++;
   }
  }
  const threshold=3;
  const pairs=matched.map(s=>{
   const {predictions,closes}=paths.get(s.asOf);
   return [1,2].map(days=>firstCrossing(predictions,closes,threshold,days));
  });
  consensus.warning={threshold,...crossingStats(pairs.map(p=>p[0]))};
  consensus.confirmedWarning={threshold,...crossingStats(pairs.map(p=>p[1])),cost:confirmationCost(pairs)};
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
