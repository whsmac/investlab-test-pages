// Local descriptive import. Original source/rights declaration is not verification.
import {RESEARCH_START,splitEventRows} from './phase2-event-discovery.mjs';
// Raw optional volume stays in module-private memory, not the transferable history object.
const volumeBySeries=new WeakMap();
const label=v=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=200;
export function parseManualEventCsv(raw,{ticker,source,volumeDefinition,volumeUnit,consent=false,through=new Date().toISOString().slice(0,10)}={}){
 if(consent!==true||!['NDX','SPX'].includes(ticker)||typeof source!=='string'||!source.trim()||source.length>500||typeof raw!=='string'||raw.length>4000000)throw Error('지수·출처·이용조건 확인 필요');
 const lines=raw.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/),header=lines.shift()?.trim().toLowerCase();
 const hasVolume=['date,close,volume','observation_date,close,volume','날짜,종가,거래량'].includes(header);
 if(!hasVolume&&!['date,close','observation_date,close','날짜,종가'].includes(header)||lines.length<2||lines.length>12000)throw Error('CSV 열은 Date,Close 또는 Date,Close,Volume (오름차순)');
 if(hasVolume&&(!label(volumeDefinition)||!label(volumeUnit)))throw Error('거래량 정의·단위 명시 필요');
 const volumes=new Map();
 const rows=lines.map(l=>{
  const v=l.split(',');if(v.length!==(hasVolume?3:2))throw Error('CSV 열수 오류');
  const [date,value,vol]=v.map(s=>s.trim());
  if(!['','.'].includes(value)&&!/^\d+(?:\.\d+)?$/.test(value))throw Error('종가 숫자 형식 오류');
  if(hasVolume){
   if(!['','.'].includes(vol)&&(!/^\d+(?:\.\d+)?$/.test(vol)||!Number.isFinite(Number(vol))||Number(vol)>1e15))throw Error('거래량 숫자 형식 또는 범위 오류');
   volumes.set(date,['','.'].includes(vol)?null:Number(vol));
  }
  return {date,close:['','.'].includes(value)?null:Number(value)};
 });
 if(rows.at(-1).date>through)throw Error('미래 날짜는 관측자료로 등록할 수 없습니다.');
 if(rows[0].date<'1990-01-01')throw Error('1990년 이후 자료만 등록');
 const segments=splitEventRows(rows),observed=segments.flat();
 if(observed.length<2)throw Error('관측 종가 부족');
 const series={status:'ok',ticker,source:source.trim(),first:observed[0].date,last:observed.at(-1).date,count:observed.length,missing:rows.filter(r=>r.date>=RESEARCH_START&&r.close===null).length,segments};
 if(hasVolume){
  const scoped=rows.filter(r=>r.date>=RESEARCH_START),coverage={suppliedRows:scoped.length,paired:0,priceOnly:0,volumeOnly:0,bothMissing:0,zeroVolumePaired:0};
  for(const r of scoped){const price=r.close!==null,volume=volumes.get(r.date)!==null;
   if(price&&volume){coverage.paired++;if(volumes.get(r.date)===0)coverage.zeroVolumePaired++;}
   else if(price)coverage.priceOnly++;else if(volume)coverage.volumeOnly++;else coverage.bothMissing++;
  }
  volumeBySeries.set(series,{definition:volumeDefinition.trim(),unit:volumeUnit.trim(),source:source.trim(),volumes:new Map([...volumes].filter(([date])=>date>=RESEARCH_START)),coverage});
 }
 return {local:true,manual:true,source:source.trim(),calendar:'사용자 자료 · 거래일 달력 미검증',asOf:observed.at(-1).date,series:{[ticker]:series},modelEligible:false};
}

// Coverage counts only, local supplied rows (not expected exchange sessions).
export function describeManualVolumeCoverage(series){const b=volumeBySeries.get(series);return b?{...b.coverage,calendarVerified:false,sourceVerified:false,modelEligible:false}:null;}

// Existing event observations only; 20 prior supplied price-observation points in the same
// segment. No interpolation, no future observations, no claim of exchange-session continuity.
export function describeManualVolume(series,dates){
 const binding=volumeBySeries.get(series);if(!binding)return null;
 if(!Array.isArray(dates)||dates.length>21||new Set(dates).size!==dates.length)throw Error('거래량 연구 관측일 범위 오류');
 const rows=dates.map(date=>{
  const g=series.segments.find(s=>s.some(r=>r.date===date)),i=g?.findIndex(r=>r.date===date)??-1;
  const volume=i<0?null:binding.volumes.get(date)??null;
  const result={date,volume,baselineCount:0,baselineMean:null,ratio:null,changePct:null};
  if(i<0)return {...result,status:'missing-price-date'};
  const prior=g.slice(Math.max(0,i-20),i).map(r=>binding.volumes.get(r.date)??null);
  result.baselineCount=prior.filter(v=>v!==null).length;
  if(volume===null)return {...result,status:'missing-event-volume'};
  if(i<20)return {...result,status:'insufficient-history'};
  if(result.baselineCount!==20)return {...result,status:'missing-baseline'};
  const mean=prior.reduce((a,b)=>a+b/20,0);result.baselineMean=mean;
  if(mean===0)return {...result,status:'zero-baseline'};
  const ratio=volume/mean,changePct=(ratio-1)*100;
  if(!Number.isFinite(ratio)||!Number.isFinite(changePct))return {...result,status:'unusable-ratio'};
  return {...result,status:'available',ratio,changePct};
 });
 return {source:binding.source,definition:binding.definition,unit:binding.unit,baselineWindow:20,rows,sourceVerified:false,calendarVerified:false,modelEligible:false};
}
