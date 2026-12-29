import {INDICATORS} from '../market/phase15-registry.mjs';
import {validDay} from '../market/phase15-model.mjs';

export const trackerDefinitions=INDICATORS.filter(d=>d.tracker);
const components={range:['lower','upper'],multi:['growth','margin']};
const ages={'일간':5,'주간':14,'월간':62,'분기':150,'비정기':100};
const day=86400000;

// Compare the direction of change within each series; never pool raw units.
// Only verified observation dates can stand in for a public closing quote.
// Other editions must have a known availability date, without backdating revisions.
function signal(def,item){
 const publicClose=['market-indices','market-trends','portfolio-fx'].includes(item?.binding?.route);
 if(!item||!item.rows?.length)return '이력 없음';
 if(item.modelEligible===false||item.historicalPointInTimeEligible===false||
    item.alternativeDefinition||item.private||(!publicClose&&item.modelEligible!==true))return '모델 사용 또는 정의 미확인';
 if(item.status!=='정상')return '부분·지연 자료';
 const rows=item.rows;
 const maxAge=ages[item.cadence]??item.maxAgeDays;
 if(!Number.isFinite(maxAge)||maxAge<=0)return '관측 주기 미확인';
 const values=[];
 for(const r of rows){
  const known=r.availableOn??r.verifiedAvailableAt?.slice(0,10)??(publicClose?r.date:null);
  const fields=components[def.kind]?.map(k=>r.value?.[k])??[r.value];
  const source=r.source||item.binding?.source;
  const estimated=r.estimated??item.estimated;
  if(!validDay(known)||!validDay(r.date)||known<r.date||!fields.every(Number.isFinite)||
    !source||typeof estimated!=='boolean'||r.modelEligible===false||r.alternativeDefinition||
    (values.length&&(r.date<=values.at(-1).date||known<values.at(-1).known)))return '시점·출처·수치 검증 대기';
  values.push({known,date:r.date,fields,source,estimated,gap:r.breakBefore});
 }
 return date=>{
  let lo=0,hi=values.length;
  while(lo<hi){
   const mid=(lo+hi)>>1;
   if(values[mid].known<=date)lo=mid+1;else hi=mid;
  }
  const a=values[lo-2],b=values[lo-1];
  if(!a||b.gap||b.source!==a.source||a.estimated!==b.estimated||
     Date.parse(date)-Date.parse(b.date)>day*maxAge||
     Date.parse(b.date)-Date.parse(a.date)>day*maxAge)return null;
  return {...b,signs:b.fields.map((v,i)=>Math.sign(v-a.fields[i]))};
 };
}
export function weigh(items,matches,date){
 const used=[],excluded=[],scores=matches.map(()=>[]);
 for(const def of trackerDefinitions){
  const read=signal(def,items.get(def.id));
  if(typeof read==='string'){excluded.push({id:def.id,reason:read});continue;}
  const current=read(date),past=matches.map(m=>read(m.end));
  if(!current||past.filter(Boolean).length<Math.max(10,Math.ceil(matches.length/2))){
   excluded.push({id:def.id,reason:'비교 이력 부족'});continue;
  }
  used.push({id:def.id,label:def.label,unit:items.get(def.id).unit,...current});
  past.forEach((p,i)=>{
   if(!p)return;
   const alignment=current.signs.map((s,j)=>s*p.signs[j]);
   scores[i].push(alignment.reduce((v,x)=>v+x,0)/alignment.length);
  });
 }
 // Missing comparisons contribute no tilt. Each matched window retains positive weight.
 const weights=scores.map(row=>1+.5*row.reduce((a,b)=>a+b,0)/Math.max(1,used.length));
 return {used,excluded,weights};
}
export function weightedMedian(values,weights){
 const sorted=values.map((value,i)=>({value,w:weights[i]})).sort((a,b)=>a.value-b.value);
 let half=weights.reduce((a,b)=>a+b,0)/2;
 for(const [i,r] of sorted.entries()){
  half-=r.w;
  if(Math.abs(half)<1e-10)return (r.value+sorted[i+1].value)/2;
  if(half<0)return r.value;
 }
}
