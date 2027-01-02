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

// Sparse backfill has no reliable session time. Compare monthly medians
// separately from the 18:10 series. Wait one entire calendar month.
export function dramMonths(edition,evening,check,asOf,csv=''){
 const sku='DDR5 16Gb (2Gx8) 4800/5600';
 const v=edition.items?.dram_spot_ddr5_16gb_2gx8_4800_5600;
 const other=check.dx?.g?.find(g=>g.k==='dram'&&g.kind==='spot')?.items.find(p=>p.name===sku);
 if(!validDay(asOf)||v?.name!==sku||v.kind!=='spot'||v.sec!=='dram_spot'||
    v.backfill!=='memorypricechart.com (TrendForce)'||!Array.isArray(v.t)||
    [v.lo,v.avg,v.hi].some(a=>!Array.isArray(a)||a.length!==v.t.length)||
    !other||check.dx.src[1]!=='https://www.dramexchange.com/')throw Error('DDR5 규격·출처 확인');
 const reference=new Map(evening),extra=new Map(other.h.map(([d,,,price])=>[d,price]));
 const months=new Map(),conflicts=[],pairs=new Map(),observations=new Map();
 // 2G x 8 bits = 16 Gb. Only this exact chip and speed bin, never eTT or modules.
 const stored=new Map();
 for(const line of csv.trim().split(/\r?\n/)){
  const [day,product,category,hi,lo,avg,,source]=line.split(',');
  if(![sku,'DDR5 16G (2Gx8) 4800/5600'].includes(product)||day>asOf||category!=='dram'||source!=='trendforce')continue;
  if(!validDay(day)||stored.has(day)||!(+lo>0&&+lo<=+avg&&+avg<=+hi&&Number.isFinite(+hi)))throw Error('DDR5 저장 호가 확인 '+day);
  stored.set(day,+avg);
 }
 let overlap=0,confirmed=0;
 for(const [i,d] of v.t.entries()){
  if(!validDay(d)||i&&d<=v.t[i-1])throw Error('DDR5 관측 순서 확인');
  if(d>asOf)continue;
  const price=v.avg[i];
  if(![v.lo[i],price,v.hi[i]].every(x=>Number.isFinite(x)&&x>0)||v.lo[i]>price||price>v.hi[i])
   throw Error('DDR5 평균 호가 확인 '+d);
  observations.set(d,price);
 }
 let reused=0;
 for(const [day,price] of stored)if(!observations.has(day)){observations.set(day,price);reused++;}
 for(const [d,price] of [...observations].sort(([a],[b])=>a.localeCompare(b))){
  if([reference,extra,stored].some(m=>m.has(d)&&m.get(d)!==price)){conflicts.push(d);continue;}
  if(reference.has(d))overlap++;
  if(extra.has(d))confirmed++;
  const key=d.slice(0,7);
  if(!months.has(key))months.set(key,[]);
  months.get(key).push({d,price});
 }
 const median=rows=>{
  if(!rows||Date.parse(rows.at(-1).d)-Date.parse(rows[0].d)<7*86400000)return null;
  const p=rows.map(v=>v.price).sort((a,b)=>a-b);
  return (p[Math.floor(p.length/2)]+p[Math.floor((p.length-1)/2)])/2;
 };
 for(const [month,rows] of months){
  const shift=n=>new Date(Date.UTC(+month.slice(0,4),+month.slice(5)-1+n,1)).toISOString().slice(0,10);
  const prior=months.get(shift(-1).slice(0,7)),a=median(prior),b=median(rows),published=shift(2);
  if(a===null||b===null||published>asOf)continue;
  pairs.set(published.slice(0,7),{date:rows.at(-1).d,previousDate:prior.at(-1).d,published,
   estimated:true,source:'TrendForce 재게시 · DDR5 16Gb 4800/5600 월별 관측 중앙값 방향 추정',signs:[Math.sign(b-a)]});
 }
 return {read:d=>d<=asOf?pairs.get(d.slice(0,7)):undefined,stats:{reused,overlap,confirmed,conflicts,pairs:pairs.size,
  from:v.t[0],through:v.t.filter(d=>d<=asOf).at(-1)}};
}
