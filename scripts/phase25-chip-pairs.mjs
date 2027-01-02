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
  // Never bridge missing calendar days or weeks; no same-day information.
  const t=Date.parse(date);
  if(previous&&t-Date.parse(previous.date)===(weekly?7:1)*day){
   for(let lag=weekly?3:1;lag<=(weekly?6:1);lag++){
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
