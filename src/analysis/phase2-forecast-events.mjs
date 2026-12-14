// Reuse the existing event anchor exchange. Retrospective timing only.
import {validateAnchors} from './event-claim-context.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const DAY=86400000;
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const kstDay=t=>new Date(t+9*3600000).toISOString().slice(0,10);
export function forecastEventContext(packets,view,{ticker,from,to,asOf,kind='all',windowDays=3}={}){
 const t=parseResearchInstant(asOf);
 req(t!==null&&['NDX','SPX'].includes(ticker)&&day(from)&&day(to)&&from<=to&&['all','decline','surge','weekly','none'].includes(kind)&&[1,3,7].includes(windowDays),'이벤트 조회 조건 오류');
 req(Array.isArray(packets)&&packets.length<=6,'이벤트 파일 최대 6개');
 const today=kstDay(t),yesterday=new Date(Date.parse(today)-DAY).toISOString().slice(0,10);
 const through=to<yesterday?to:yesterday,seen=new Set(),events=[],coverage=[];
 for(const p of packets){
  validateAnchors(p);
  const key=p.ticker+'|'+p.mode;req(!seen.has(key),'동일 지수·이벤트 유형 중복 파일');seen.add(key);
  req(p.data_as_of<=today,'미래 기준 이벤트 자료');
  if(p.ticker!==ticker||kind==='none'||(kind!=='all'&&p.mode!==kind))continue;
  coverage.push({mode:p.mode,from:p.first_observation,to:p.last_observation,source:p.source,calendar:p.calendar});
  for(const e of p.events){
   if(e.observation_date<from||e.observation_date>through||e.context_cutoff_date>yesterday)continue;
   const observed=view.observed.find(o=>o.date===e.observation_date);
   events.push({key:p.ticker+'|'+e.id,id:e.id,date:e.observation_date,confirmationDate:e.context_cutoff_date,kind:e.kind,source:p.source,calendar:p.calendar,observed:observed?.value??null});
  }
 }
 events.sort((a,b)=>a.date.localeCompare(b.date)||a.key.localeCompare(b.key));
 const numbered=events.map((e,i)=>({...e,number:i+1}));
 const errors=[];
 for(const s of view.series){
  let prior=null;
  for(const p of s.visiblePoints){
   if(!Number.isFinite(p.errorReturnPctPoints)||p.date>yesterday)continue;
   const abs=Math.abs(p.errorReturnPctPoints);
   if(prior&&abs>prior.abs+1e-9){
    const delta=abs-prior.abs;
    const related=numbered.filter(e=>e.date<=p.date&&Date.parse(p.date)-Date.parse(e.date)<=windowDays*DAY).map(e=>({key:e.key,number:e.number,confirmationAfterError:e.confirmationDate>p.date}));
    errors.push({seriesId:s.seriesId,modelId:s.modelId,version:s.version,date:p.date,previousDate:prior.date,previousAbsPctPoints:prior.abs,absPctPoints:abs,increasePctPoints:delta,related});
   }
   prior={date:p.date,abs};
  }
 }
 errors.sort((a,b)=>b.increasePctPoints-a.increasePctPoints||a.date.localeCompare(b.date)||a.seriesId.localeCompare(b.seriesId));
 return {events:numbered,coverage,errors,through,windowDays,firstAvailableVerified:false,causalityVerified:false,modelEligible:false};
}
