// Local observations only. Never reconstruct an observation from earlier bars.
import {validDay} from '../market/phase15-model.mjs';
import {horizons} from '../analysis/forecast-periods.mjs';
const key='investlab.25.floorObservations.v1';
const positive=v=>Number.isFinite(v)&&v>0;
function valid(v){
 return v&&['NDX','SPX'].includes(v.symbol)&&horizons.includes(v.horizon)&&[1,2].includes(v.days)&&
  validDay(v.date)&&validDay(v.day)&&v.date<v.day&&positive(v.close)&&positive(v.floor)&&positive(v.threshold)&&
  typeof v.created==='string'&&typeof v.checked==='string'&&Number.isFinite(Date.parse(v.created))&&
  Number.isFinite(Date.parse(v.checked))&&v.checked>=v.created&&v.checked.slice(0,10)>=v.day&&
  100*(v.floor-v.close)/v.floor>=v.threshold;
}
export function observations(store){
 const rows=JSON.parse(store.getItem(key)??'[]');
 if(!Array.isArray(rows)||!rows.every(valid))throw Error('경로 알림 보관 기록 확인 필요');
 return rows;
}
export function observeFloor(store,result,now=new Date()){
 if(!result.hit||!result.observation)return;
 const v={...result.observation,checked:now.toISOString()};
 if(!valid(v))throw Error('경로 알림 판정 근거 확인 필요');
 const rows=observations(store);
 const first=rows.find(r=>['symbol','date','created','day','horizon','threshold','days'].every(k=>r[k]===v[k]));
 if(first)return first;
 store.setItem(key,JSON.stringify([...rows,v]));
 return v;
}
