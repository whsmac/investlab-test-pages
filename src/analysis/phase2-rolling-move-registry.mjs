// 23-46 local rolling candidate registry for the existing Phase-1 published history.
// A registration is a descriptive grouping of condition hits, never a verified
// event, a causal count, an alert or an actual point-in-time issued forecast.
import {discoverMoves,eventPeriodStart,initialIndexWindowThreshold,EVENT_WINDOWS,RESEARCH_START,splitEventRows} from './phase2-event-discovery.mjs';
export const ROLLING_MOVE_FORMAT='INVESTLAB_ROLLING_MOVE_REGISTRY_V1';
export const ROLLING_MOVE_RULE='initial-index-window-v1';
export const ROLLING_MOVE_MAX_BYTES=10_000_000;
const req=(x,m)=>{if(!x)throw Error(m)};
const tickers=['NDX','SPX'],dirs=['up','down'];
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d&&d>=RESEARCH_START;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function rollingKstDay(now=new Date()){
 const p=new Intl.DateTimeFormat('en',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const part=k=>p.find(x=>x.type===k)?.value;
 return part('year')+'-'+part('month')+'-'+part('day');
}
export const emptyRollingMoveRegistry=()=>({format:ROLLING_MOVE_FORMAT,rule:ROLLING_MOVE_RULE,lastChecked:null,records:[]});
const hitKey=(ticker,direction,h)=>[ticker,direction,h.baseDate,h.date,h.window,h.threshold].join('|');
const identity=(ticker,direction,h)=>'REG-'+hitKey(ticker,direction,h);
const asHit=h=>({baseDate:h.baseDate,date:h.date,window:h.window,threshold:h.threshold,returnPct:h.returnPct});
function validateHit(h,ticker,direction,last){
 return exact(h,['baseDate','date','window','threshold','returnPct'])&&day(h.baseDate)&&day(h.date)&&h.baseDate<h.date&&h.date<=last&&EVENT_WINDOWS.includes(h.window)&&h.threshold===initialIndexWindowThreshold(ticker,h.window)&&Number.isFinite(h.returnPct)&&h.returnPct>-100&&Math.abs(h.returnPct)+1e-9>=h.threshold&&(direction==='up'?h.returnPct>0:h.returnPct<0);
}
export function readRollingMoveRegistry(raw,today){
 req(day(today)&&exact(raw,['format','rule','lastChecked','records'])&&raw.format===ROLLING_MOVE_FORMAT&&raw.rule===ROLLING_MOVE_RULE&&Array.isArray(raw.records)&&raw.records.length<=12000&&(raw.lastChecked===null||day(raw.lastChecked)&&raw.lastChecked<=today),'이동 연구 등록본 형식·기준일 오류');
 req(raw.lastChecked!==null||raw.records.length===0,'등록 기준일 미확인');
 const seen=new Set(),ids=new Set();
 const records=raw.records.map(r=>{
  req(exact(r,['id','ticker','direction','firstRegisteredOn','firstThrough','hits'])&&tickers.includes(r.ticker)&&dirs.includes(r.direction)&&day(r.firstRegisteredOn)&&day(r.firstThrough)&&r.firstThrough<=r.firstRegisteredOn&&r.firstRegisteredOn<=raw.lastChecked&&Array.isArray(r.hits)&&r.hits.length>0&&r.hits.length<=60000,'등록 후보 형식 오류');
  const hits=r.hits.map(h=>{req(validateHit(h,r.ticker,r.direction,raw.lastChecked),'등록 조건 자료 오류');const k=hitKey(r.ticker,r.direction,h);req(!seen.has(k)&&seen.size<60000,'등록 조건 중복 또는 한도 오류');seen.add(k);return {...h};});
  req(r.id===identity(r.ticker,r.direction,hits[0])&&hits[0].date<=r.firstThrough&&!ids.has(r.id),'등록 후보 번호 오류');ids.add(r.id);
  return {...r,hits};
 });
 return {...raw,records};
}
const hitOrder=(a,b)=>a.date.localeCompare(b.date)||a.baseDate.localeCompare(b.baseDate)||a.window-b.window||a.threshold-b.threshold;
export function refreshRollingMoveRegistry(previous,sources,today){
 const state=readRollingMoveRegistry(previous,today),from=eventPeriodStart(today,36),records=state.records,byId=new Map(records.map(r=>[r.id,r])),known=new Map();
 for(const r of records)for(const h of r.hits)known.set(hitKey(r.ticker,r.direction,h),{record:r,hit:h});
 const current=[],coverage=[],seenNow=new Set();let addedRecords=0,addedHits=0,changedHits=0,linkedGroups=0;
 for(const ticker of tickers){
  const s=sources?.[ticker];if(!s){coverage.push({ticker,from,requestedThrough:today,through:null,first:null,last:null,observations:0,groups:0,hits:0});continue;}
  req(day(s.through)&&Array.isArray(s.rows),'연결 연구자료 기준일 오류');
  // Existing source rows only. Future-dated rows cannot enter the current window.
  const cutoff=s.through<today?s.through:today;
  const rows=s.rows.filter(r=>r.date<=cutoff),obs=splitEventRows(rows).flat().filter(r=>r.date>=from);
  const v=cutoff<from?{events:[],hits:[]}:discoverMoves(rows,{ticker,from,to:cutoff,asOf:cutoff,windows:[...EVENT_WINDOWS],thresholdProfile:'initial-index-window',direction:'both'});
  coverage.push({ticker,from,requestedThrough:today,through:cutoff,first:obs[0]?.date??null,last:obs.at(-1)?.date??null,observations:obs.length,groups:v.events.length,hits:v.hits.length});
  for(const e of v.events){
   const hits=e.hits.map(asHit).sort(hitOrder),links=new Set(),fresh=[];let changes=0;
   for(const h of hits){const k=hitKey(ticker,e.direction,h),p=known.get(k);seenNow.add(k);if(p){links.add(p.record.id);if(Math.abs(p.hit.returnPct-h.returnPct)>1e-9){changedHits++;changes++;}}else fresh.push(h);}
   let primary=[...links].map(id=>byId.get(id)).sort((a,b)=>a.firstRegisteredOn.localeCompare(b.firstRegisteredOn)||a.id.localeCompare(b.id))[0];
   if(!primary){
    req(fresh.length>0&&records.length<12000,'등록 후보 한도');
    primary={id:identity(ticker,e.direction,fresh[0]),ticker,direction:e.direction,firstRegisteredOn:today,firstThrough:cutoff,hits:[]};
    req(!byId.has(primary.id),'등록 후보 번호 충돌');records.push(primary);byId.set(primary.id,primary);links.add(primary.id);addedRecords++;
   }
   if(links.size>1)linkedGroups++;
   for(const h of fresh){const k=hitKey(ticker,e.direction,h);req(known.size<60000,'등록 조건 한도');primary.hits.push(h);known.set(k,{record:primary,hit:h});addedHits++;}
   current.push({ticker,direction:e.direction,candidate:e.id,date:e.date,lastDate:e.lastDate,hitCount:hits.length,newHits:fresh.length,changedHits:changes,registeredIds:[...links].sort()});
  }
 }
 const classified=records.map(r=>({id:r.id,ticker:r.ticker,direction:r.direction,firstRegisteredOn:r.firstRegisteredOn,firstThrough:r.firstThrough,firstDate:r.hits.reduce((a,h)=>h.date<a?h.date:a,r.hits[0].date),lastDate:r.hits.reduce((a,h)=>h.date>a?h.date:a,r.hits[0].date),hitCount:r.hits.length,currentHits:r.hits.filter(h=>seenNow.has(hitKey(r.ticker,r.direction,h))).length})).map(r=>({...r,status:r.currentHits?'current':r.lastDate<from?'outside':'unconfirmed'}));
 const next={...state,lastChecked:today};readRollingMoveRegistry(next,today);
 return {state:next,from,today,coverage,current,records:classified,addedRecords,addedHits,changedHits,linkedGroups,baseline:previous.lastChecked===null,operationalAlert:false,modelEligible:false,sourceCalendarVerified:false};
}
