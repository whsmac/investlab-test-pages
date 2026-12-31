import {sides} from '../src/phase25/comparison-evidence.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

export function heldContext({id,reference:ref},asOf){
 if(!ref||!validDay(asOf))return;
 const pair=sides(id,ref,asOf);
 if(!pair)return;
 const [basis,unit,...points]=pair;
 const links=new Set([ref.url,...ref.comparisons.map(c=>c.url)]);
 const text=[ref.display,ref.note,...ref.comparisons.map(c=>c.detail)].join(' ').replace(/(\d),(?=\d{3}\b)/g,'$1');
 const numbers=new Set((text.match(/\d+(?:\.\d+)?/g)??[]).map(Number));
 const [a,b]=points.map(({label,date,value,url,published})=>{
  if(!numbers.has(value)||!links.has(url)||!validDay(date)||date>asOf||!Number.isFinite(value)||
     (published&&!validDay(published)))throw Error(id+' 별도 대조 출처·기준일·수치 확인 필요');
  return {label,date,value,url,published,unit};
 });
 return {basis,a,b,afterCutoff:[a,b].some(p=>p.published>asOf)};
}
