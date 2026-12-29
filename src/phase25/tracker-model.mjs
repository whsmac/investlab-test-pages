import {INDICATORS} from '../market/phase15-registry.mjs';
import {validDay} from '../market/phase15-model.mjs';

export const trackerDefinitions=INDICATORS.filter(d=>d.tracker);
const components={range:['lower','upper'],multi:['growth','margin']};
const ages={'일간':5,'주간':14,'월간':62,'분기':150,'비정기':100};
const day=86400000;

// Compare the direction of change within each series; never pool raw units.
// Only verified observation dates can stand in for a public closing quote.
// Other editions must have a known availability date, without backdating revisions.
function signal(def,item,balanced){
 const publicClose=['market-indices','market-trends','portfolio-fx'].includes(def.binding.route)&&
  item?.binding?.route===def.binding.route&&item.binding.symbol===def.binding.symbol;
 if(!item||!item.rows?.length)return '이력 없음';
 if(item.id!==def.id)return '지표 불일치';
 if(item.scope==='private-descriptive-only'||item.modelEligible===false||item.historicalPointInTimeEligible===false||
    item.alternativeDefinition||item.private||(!publicClose&&item.modelEligible!==true))return '모델 사용 또는 정의 미확인';
 if(item.status!=='정상')return '부분·지연 자료';
 // Only the primary H.10 series has the multi-year history. The later
 // KRW=X quote remains available separately for portfolio valuation.
 const primaryFx=balanced&&def.id==='usdkrw'&&item.binding?.route==='portfolio-fx';
 const rows=primaryFx?item.rows.filter(r=>r.source==='Federal Reserve H.10 DEXKOUS'):item.rows;
 if(primaryFx&&!rows.length)return 'H.10 원천 이력 없음';
 const maxAge=ages[item.cadence]??item.maxAgeDays;
 if(!Number.isFinite(maxAge)||maxAge<=0)return '관측 주기 미확인';
 const values=[];
 for(const r of rows){
  if(!r||r.scope==='private-descriptive-only'||r.private)return '조회 전용 관측';
  if(r.historicalPointInTimeEligible===false||r.forecast||r.provisional||r.state==='revision')return '전망·잠정·정정 확인 대기';
  const verified=r.verifiedAvailableAt;
  // The matching engine compares UTC days. A timestamp carrying an
  // offset may already belong to the next UTC day.
  let verifiedDay;
  if(verified!=null){
   if(typeof verified!=='string'||!validDay(verified.slice(0,10))||
      !/^.{10}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(verified)||
      !Number.isFinite(Date.parse(verified)))return '검증 시각 미확인';
   verifiedDay=new Date(verified).toISOString().slice(0,10);
  }
  const known=r.availableOn??verifiedDay??(publicClose?r.date:null);
  if(verifiedDay&&known<verifiedDay)return '검증 전 사용 불가';
  const fields=components[def.kind]?.map(k=>r.value?.[k])??[r.value];
  const source=r.source||item.binding?.source;
  const estimated=r.estimated??item.estimated;
  if(!validDay(known)||!validDay(r.date)||known<r.date||!fields.every(Number.isFinite)||
    typeof source!=='string'||!source.trim()||(def.kind==='range'&&fields[0]>fields[1])||
    typeof estimated!=='boolean'||r.modelEligible===false||r.alternativeDefinition||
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
  return {...b,previousDate:a.date,signs:b.fields.map((v,i)=>Math.sign(v-a.fields[i]))};
 };
}
// Reuse all eligibility and availability checks from historical matching.
// Never forward-fill a bond market holiday with the last quoted yield.
export function yieldPairReader(items){
 const read=signal(trackerDefinitions.find(d=>d.id==='us10y'),items.get('us10y'),true);
 return (previous,date)=>{
  if(typeof read!=='function')return null;
  const a=read(previous),b=read(date);
  if(!a||!b||a.date!==previous||b.date!==date||b.previousDate!==previous||
     a.estimated||b.estimated||a.source!==b.source)return null;
  return {source:b.source,bp:Number(((b.fields[0]-a.fields[0])*100).toFixed(3))};
 };
}
export function weigh(items,matches,date,balanced=false){
 return scoreDirections(items,matches,date,balanced,new Map());
}

// Separate retrospective comparison only. The production weigh() entry point
// never accepts personal readers or changes the eligibility of archived items.
export function scoreDirections(items,matches,date,balanced,comparisons){
 const used=[],excluded=[],scores=matches.map(()=>[]);
 for(const def of trackerDefinitions){
  const item=items.get(def.id);
  const comparison=comparisons.get(def.id);
  const read=comparison??signal(def,item,balanced);
  if(typeof read==='string'){excluded.push({id:def.id,reason:read});continue;}
  const current=read(date);
  if(!current){excluded.push({id:def.id,reason:'최근 동일 출처 관측 쌍 부족'});continue;}
  const past=matches.map(m=>read(m.end));
  if(past.filter(Boolean).length<Math.max(10,Math.ceil(matches.length/2))){
   excluded.push({id:def.id,reason:'비교 이력 부족'});continue;
  }
  used.push({id:def.id,label:def.label,unit:comparison?def.unit:item.unit,group:def.group,
    comparable:past.filter(Boolean).length,...current});
  past.forEach((p,i)=>{
   if(!p)return;
   const alignment=current.signs.map((s,j)=>s*p.signs[j]);
   scores[i].push({group:def.group,value:alignment.reduce((v,x)=>v+x,0)/alignment.length});
  });
 }
 // Missing comparisons contribute no tilt. Each matched window retains positive weight.
 const sizes=new Map();
 for(const {group} of used)sizes.set(group,(sizes.get(group)||0)+1);
 // One vote per group in v2. Missing historical observations stay neutral;
 // they never increase the weight of the remaining signals.
 const weights=scores.map(row=>1+.5*row.reduce((sum,{value,group})=>
  sum+value/(balanced?sizes.get(group):1),0)/Math.max(1,balanced?sizes.size:used.length));
 return {used,excluded,weights,groups:sizes.size,balanced};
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
