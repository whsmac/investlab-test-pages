import {validDay} from '../src/market/phase15-model.mjs';
import {spotSamples} from '../src/phase25/chip-references.mjs';

export function chipPairs(rows,id){
 const weekly=id==='nand_price',day=86400000;
 const saved=new Map(spotSamples(id).map(p=>[p.date,p]));
 const pairs=new Map();
 let previous;
 for(const [date,value] of rows){
  if(!validDay(date)||date>'2026-12-29'||previous?.date>=date||!Number.isFinite(value)||value<=0)
   throw Error('메모리 현물 관측일·가격 확인');
  const weekday=new Date(date).getUTCDay();
  const known=saved.get(date);
  if((weekly&&(weekday!==1||['2026-11-16','2026-11-23'].includes(date)))||
     (known&&known.value!==value)){previous=null;continue;}
  // Weekly observations lag until Thursday and expire before the next Wednesday bulletin.
  // Never bridge missing calendar days or weeks; no same-day information.
  const t=Date.parse(date);
  if(previous&&t-Date.parse(previous.date)===(weekly?7:1)*day){
   for(let lag=weekly?3:1;lag<=(weekly?8:1);lag++){
    const key=new Date(t+lag*day).toISOString().slice(0,10);
    if(key>'2026-12-29'||known?.published>=key||saved.get(previous.date)?.published>=key)continue;
    pairs.set(key,{date,previousDate:previous.date,published:key,estimated:true,
     source:weekly?'TrendForce 512Gb TLC · 주간 방향 추정':'DDR5 16Gb 4800/5600 · 18:10 방향 추정',
     signs:[Math.sign(value-previous.value)]});
   }
  }
  previous={date,value};
 }
 return pairs;
}

// Only the same wafer and session average. Never interpolate skipped weeks.
export function waferHistory(existing,edition,asOf){
 const v=edition.items?.wafer_spot_512gb_tlc;
 if(!validDay(asOf)||v?.name!=='512Gb TLC'||v.sec!=='wafer_spot'||v.kind!=='spot'||
    v.backfill!=='web.archive.org (DRAMeXchange)'||!Array.isArray(v.t)||!v.t.length||
    [v.lo,v.avg,v.hi].some(a=>!Array.isArray(a)||a.length!==v.t.length))
  throw Error('NAND 웨이퍼 규격·출처·열 확인');
 const rows=new Map(existing),blocked=new Set(['2026-11-16','2026-11-23']);
 const original=new Map(spotSamples('nand_price').map(r=>[r.date,r.value]));
 let overlap=0,conflicts=0;
 for(const [i,d] of v.t.entries()){
  if(!validDay(d)||i&&d<=v.t[i-1])throw Error('NAND 날짜 확인');
  if(d>asOf||new Date(d).getUTCDay()!==1||blocked.has(d))continue;
  const p=v.avg[i];
  if(![v.lo[i],p,v.hi[i]].every(x=>Number.isFinite(x)&&x>0)||v.lo[i]>p||p>v.hi[i])throw Error('NAND 평균 호가 확인 '+d);
  if([original,rows].some(m=>m.has(d)&&m.get(d)!==p)){
   rows.delete(d);conflicts++;continue;
  }
  if(rows.has(d))overlap++;
  rows.set(d,p);
 }
 for(const d of blocked)rows.delete(d);
 return {rows:[...rows].sort(([a],[b])=>a.localeCompare(b)),overlap,conflicts};
}
