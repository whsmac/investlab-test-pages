import {prepareResearchView} from './pattern-research-view.mjs';
import {patternSearchFrom} from './phase2-pattern-window.mjs';
import {buildTechnicalFeatures,RESEARCH_MA_PERIODS,REQUESTED_MA_PERIODS,MA_PERIODS,fixedPatternDistances} from './technical-patterns.mjs';
import {PATTERN_CHECKPOINT_LIMIT,freezePatternSnapshot,appendPatternCheckpoint,appendFixedPatternObservation,
 comparePatternSnapshots,makePatternArchive,validatePatternArchive} from './phase2-pattern-tracking.mjs';

// Verify reproducibility before extending a private archive. No replacement of past snapshots.
const canonical=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)
 ?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
export async function replayPatternDates(data,archive,current,progress=()=>{},{gapsOnly=false}={}){
 const {baseline,checkpoints,fixedHistory,episodeHistory,replayHistory=[]}=validatePatternArchive(archive);
 const c=baseline.config,s=data?.series?.[c.ticker];
 if(!s||s.status!=='ok'||s.priceBasis!==c.priceBasis||data.source!==c.source)throw Error('최초 기록과 같은 자료가 필요합니다.');
 if(!baseline.cases.length)throw Error('추적할 최초 사례가 없습니다.');
 const last=checkpoints.at(-1)??baseline;
 const rows=s.rows,saved=[baseline,...checkpoints];
 const positions=new Map(saved.map((x,i)=>[x.queryEnd,i]));
 const indices=saved.map(x=>rows.findIndex(r=>r.date===x.queryEnd));
 if(indices.includes(-1))throw Error('저장한 기준일 시세가 없습니다.');
 let plan;
 if(gapsOnly){
  if(current.queryEnd<last.queryEnd)throw Error('마지막 기록일 이후까지 분석하세요.');
  if(current.queryEnd===last.queryEnd){
   if(canonical(current)!==canonical(last))throw Error('마지막 기록과 분석 결과가 다릅니다.');
  }else comparePatternSnapshots(last,current);
  const {missing,remaining,start,end}=patternGapPlan(rows,saved);
  if(!missing.length)throw Error('저장한 기록 사이에 빠진 관측일이 없습니다.');
  if(missing.length>remaining)throw Error('빠진 관측일 '+missing.length+'건 · 남은 '+remaining+'건 · 일부만 추가하지 않고 기존 기록을 유지합니다.');
  plan=Array.from({length:end-start+1},(_,i)=>start+i);
 }else{
  if(current.queryEnd<=last.queryEnd)throw Error('마지막 기록보다 늦은 분석일을 선택하세요.');
  comparePatternSnapshots(last,current);
  const {start,remaining,requested,lastAllowed}=patternReplayCapacity(rows,last.queryEnd,current.queryEnd,checkpoints.length);
  if(!remaining)throw Error('비교 이력 30건을 모두 사용했습니다. 기존 기록을 유지합니다. 전체 기록을 파일로 저장할 수 있습니다.');
  if(requested>remaining)throw Error('이력 한도를 초과합니다. 남은 '+remaining+'건 · 요청 '+requested+'건 · 분석 종료일을 '+lastAllowed+' 이내로 조정하세요. 최대 30건입니다.');
  plan=indices.concat(Array.from({length:requested},(_,i)=>start+i+1));
 }
 let next=[],fixed=[];
 for(const [i,index] of plan.entries()){
  const asOf=rows[index].date,original=positions.get(asOf);
  await progress(i,plan.length,asOf);
  const features=buildTechnicalFeatures(rows.slice(0,index+1),{includeVolume:c.priceBasis!=='index_close',maPeriods:RESEARCH_MA_PERIODS});
  const result=prepareResearchView(data,c.ticker,{asOf,queryEnd:asOf,features,window:c.window,horizon:c.horizon,
   method:c.method,searchFrom:patternSearchFrom(asOf,c.lookback),displayCount:c.caseCount,crashThresholdPct:c.threshold,
   maPeriods:c.maProfile==='requested'?REQUESTED_MA_PERIODS:MA_PERIODS});
  const snap=freezePatternSnapshot(result,c);
  const expected=saved[original]??(asOf===current.queryEnd?current:null);
  if(expected&&canonical(snap)!==canonical(expected))throw Error(asOf+' 분석 결과가 달라 기존 기록을 유지합니다.');
  if(!i)continue;
  next=appendPatternCheckpoint(baseline,next,saved[original]??snap);
  fixed=appendFixedPatternObservation(baseline,next,fixed,fixedPatternDistances(features,result,baseline.cases));
  if(original!==undefined&&canonical(fixed.at(-1))!==canonical(fixedHistory[original-1]))
   throw Error(asOf+' 고정 사례 거리가 달라 기존 기록을 유지합니다.');
 }
 const modes=new Map(replayHistory.map(x=>[x.queryEnd,x.mode]));
 for(const {queryEnd} of next)if(!positions.has(queryEnd))modes.set(queryEnd,gapsOnly?'gap':'batch');
 const replay=next.filter(x=>modes.has(x.queryEnd)).map(({queryEnd})=>({queryEnd,mode:modes.get(queryEnd)}));
 return makePatternArchive(baseline,next,fixed,episodeHistory,replay);
}

// Compare the two provided editions, without treating either as the original publication.
export function comparePatternInputs(before,after,ticker,through){
 const a=before?.series?.[ticker],b=after?.series?.[ticker];
 if(a?.status!=='ok'||b?.status!=='ok'||a.priceBasis!==b.priceBasis||before.source!==after.source||
    before.calendar!==after.calendar||before.asOf>after.asOf)throw Error('이전 파일의 출처·대상·기준일을 확인하세요.');
 const index=s=>new Map(s.rows.filter(r=>r.date<=through).map(r=>[r.date,r]));
 const old=index(a),next=index(b);
 if(!old.has(through)||!next.has(through))throw Error('두 파일에 마지막 기록일 시세가 모두 필요합니다.');
 const fields=['open','high','low','close','volume'];
 const differences=[];
 for(const date of [...new Set([...old.keys(),...next.keys()])].sort()){
  const x=old.get(date),y=next.get(date);
  const changed=!x?['added']:!y?['removed']:fields.filter(k=>x[k]!==y[k]);
  if(changed.length)differences.push({date,changed});
 }
 return {through,previous:old.size,current:next.size,differences,firstAvailableVerified:false};
}

// Observation dates in the current input, without extrapolating exchange sessions.
export function patternReplayCapacity(rows,after,through,used){
 if(!Number.isInteger(used)||used<0||used>PATTERN_CHECKPOINT_LIMIT)throw Error('비교 이력 건수 오류');
 const start=rows.findIndex(r=>r.date===after),end=rows.findIndex(r=>r.date===through);
 if(start<0||end<=start)throw Error('비교 기준일 시세가 없습니다.');
 const remaining=PATTERN_CHECKPOINT_LIMIT-used;
 return {start,end,remaining,requested:end-start,lastAllowed:remaining?rows[Math.min(start+remaining,rows.length-1)].date:null};
}

// Only dates present in the supplied series between existing checkpoints.
export function patternGapPlan(rows,saved){
 const dates=new Set(saved.map(x=>x.queryEnd));
 const start=rows.findIndex(x=>x.date===saved[0]?.queryEnd);
 const end=rows.findIndex(x=>x.date===saved.at(-1)?.queryEnd);
 if(start<0||end<start)throw Error('저장한 기준일 시세가 없습니다.');
 const missing=[];
 let cursor=0;
 for(let i=start;i<=end;i++){
  const date=rows[i].date;
  if(i>start&&date<=rows[i-1].date)throw Error('관측일 순서 오류');
  if(!dates.has(date))missing.push(date);
  else if(saved[cursor++]?.queryEnd!==date)throw Error('저장한 기준일 시세가 없습니다.');
 }
 if(cursor!==saved.length)throw Error('저장한 기준일 시세가 없습니다.');
 return {start,end,missing,remaining:PATTERN_CHECKPOINT_LIMIT-(saved.length-1)};
}
