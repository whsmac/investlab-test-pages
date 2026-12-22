// Research-only, close-based directional-change waves. No trading signals.
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const validDate = d => typeof d === 'string' && DAY.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10) === d;
const req = (ok,msg) => { if (!ok) throw new Error(msg); };
export const WAVE_POLICY = Object.freeze({version:'directional-change-v1', thresholdsPct:Object.freeze([3,5,10]), priceBasis:'close', calendarVerified:false, modelEligible:false, alertsEnabled:false});
function segmentWaves(rows,thresholdPct) {
  const t=thresholdPct/100, pivots=[];
  let high=rows[0],low=rows[0],mode='undetermined',extreme=null;
  const confirm=(p,kind,at)=>pivots.push(Object.freeze({kind,date:p.date,close:p.close,sessionIndex:p.index,confirmedDate:at.date,confirmedIndex:at.index,confirmationLagSessions:at.index-p.index}));
  // Initial range is not a confirmed pivot until the directional move crosses the threshold.
  for(const p of rows.slice(1)){
    if(mode==='undetermined'){
      if(p.close>high.close)high=p;
      if(p.close<low.close)low=p;
      if(p.close/low.close-1>=t-1e-12){confirm(low,'LOW',p);mode='up';extreme=p;}
      else if(1-p.close/high.close>=t-1e-12){confirm(high,'HIGH',p);mode='down';extreme=p;}
    }else if(mode==='up'){
      if(p.close>extreme.close)extreme=p;
      else if(1-p.close/extreme.close>=t-1e-12){confirm(extreme,'HIGH',p);mode='down';extreme=p;}
    }else{
      if(p.close<extreme.close)extreme=p;
      else if(p.close/extreme.close-1>=t-1e-12){confirm(extreme,'LOW',p);mode='up';extreme=p;}
    }
  }
  const legs=pivots.slice(1).map((to,i)=>{
    const from=pivots[i],durationSessions=to.sessionIndex-from.sessionIndex;
    const returnPct=100*(to.close/from.close-1);
    return Object.freeze({direction:to.kind==='HIGH'?'UP':'DOWN',startDate:from.date,endDate:to.date,confirmedDate:to.confirmedDate,durationSessions,returnPct,speedPctPerSession:returnPct/durationSessions});
  });
  const compare=direction=>{
    const matching=legs.filter(l=>l.direction===direction);
    if(matching.length<2)return null;
    const [previous,latest]=matching.slice(-2);
    return {previous,latest,amplitudeRatio:Math.abs(latest.returnPct/previous.returnPct),speedRatio:Math.abs(latest.speedPctPerSession/previous.speedPctPerSession),availableDate:latest.confirmedDate};
  };
  return {startDate:rows[0].date,endDate:rows.at(-1).date,pivots,legs,direction:mode,provisional:extreme?{kind:mode==='up'?'HIGH':'LOW',date:extreme.date,close:extreme.close,confirmedDate:null}:null,comparisons:{up:compare('UP'),down:compare('DOWN')}};
}
/**
 * Explicit cutoff and expected session sequence. One row per expected session through
 * cutoff, null close for known missing price. No future rows accepted. Gaps reset state.
 * Caller must ensure asOf is a completed close and calendar/source rights externally.
 */
export function validateWaveInput({ticker,calendarSessions,rows,asOf,thresholdPct=5}={}){
  req(['NDX','SPX'].includes(ticker),'wave ticker');
  req(WAVE_POLICY.thresholdsPct.includes(thresholdPct),'wave threshold');
  req(Array.isArray(calendarSessions)&&calendarSessions.length>0&&calendarSessions.length<=12000&&calendarSessions.every((d,i)=>validDate(d)&&(!i||d>calendarSessions[i-1])),'wave calendar');
  const end=calendarSessions.indexOf(asOf);
  req(end>=0&&Array.isArray(rows)&&rows.length===end+1,'wave cutoff coverage');
  for(const [i,r] of rows.entries()){
    req(r&&Object.keys(r).sort().join('|')==='close|date'&&r.date===calendarSessions[i]&&(r.close===null||Number.isFinite(r.close)&&r.close>0&&r.close<=1e12),'wave row');
  }
  return end;
}
export function analyzeWaves(input={}){
  const {ticker,calendarSessions,rows,asOf,thresholdPct=5}=input;
  validateWaveInput(input);
  const segments=[];let current=[],missingCount=0;
  const flush=()=>{if(current.length)segments.push(segmentWaves(current,thresholdPct));current=[];};
  for(const [i,r] of rows.entries()){
    if(r.close===null){flush();missingCount++;continue;}
    current.push({date:r.date,close:r.close,index:i});
  }
  flush();
  const active=rows.at(-1).close===null?null:segments.at(-1);
  return {format:'INVESTLAB_WAVE_RESEARCH_V1',ticker,asOf,thresholdPct,policyVersion:WAVE_POLICY.version,expectedSessions:rows.length,missingCount,segments,active,calendarVerified:false,firstAvailableVerified:false,modelEligible:false,alertsEnabled:false};
}
export function analyzeWaveScales(input){
  return WAVE_POLICY.thresholdsPct.map(thresholdPct=>analyzeWaves({...input,thresholdPct}));
}

// Supplied close windows only, without inferring an official session calendar.
// Alternating pivots are fully described by first kind and count.
export function confirmedWindowWave(rows){
 req(Array.isArray(rows)&&rows.length>=3&&rows.length<=240,'파동 비교 구간 오류');
 const input=rows.map(({date,close},index)=>{
  req(validDate(date)&&date>='2000-01-01'&&Number.isFinite(close)&&close>0&&
   (!index||(date>rows[index-1].date&&Date.parse(date)-Date.parse(rows[index-1].date)<=7*86400000)),'파동 비교 관측 오류');
  return {date,close,index};
 });
 const thresholdPct=WAVE_POLICY.thresholdsPct[0];
 const {pivots}=segmentWaves(input,thresholdPct);
 if(!pivots.length)return null;
 return {key:pivots[0].kind+'-'+pivots.length,first:pivots[0].kind,count:pivots.length,
  last:pivots.at(-1).kind,confirmedDate:pivots.at(-1).confirmedDate,thresholdPct};
}
