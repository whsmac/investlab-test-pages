import {INDICATORS, PERIODS, byId} from './phase15-registry.mjs';
import {loadPublishedMarketTrends} from './load-published-market-trends.mjs';
import {loadPublishedMarketIndices} from './load-published-market-indices.mjs';
const DAY=86400000;
export const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const dateMs=d=>Date.parse(d+'T00:00:00Z');
const dateStr=n=>new Date(n).toISOString().slice(0,10);
const fmtPeriod=new Map(PERIODS.map(p=>[p.id,p.label]));
export const supportsPeriod=(def,p)=>fmtPeriod.has(p)&&(
 def.cadence==='일간'||(def.cadence==='주간'&&p!=='1d')||
 (def.cadence==='월간'&&!['1d','1w'].includes(p))||
 (def.cadence==='분기'&&['6m','1y','3y'].includes(p))||
 (def.cadence==='비정기'&&!['1d','1w'].includes(p))
);
export function calendarStart(end,p){
 if(!validDay(end)||!fmtPeriod.has(p))throw Error('기간 기준일 오류');
 const d=new Date(dateMs(end));
 if(p==='1d'||p==='1w')return dateStr(d.getTime()-(p==='1d'?1:7)*DAY);
 const day=d.getUTCDate(),months={ '1m':1,'6m':6,'1y':12,'3y':36 }[p];
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-months);
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
 d.setUTCDate(Math.min(day,last));return dateStr(d.getTime());
}
export function changeBetween(kind,first,last){
 if(!Number.isFinite(first)||!Number.isFinite(last))return null;
 const delta=last-first;
 if(kind==='price')return first>0?{value:delta/first*100,unit:'%'}:null;
 if(kind==='rate'||kind==='inflation')return {value:delta*100,unit:'bp'};
 if(kind==='spread_bp')return {value:delta,unit:'bp'};
 if(kind==='points')return {value:delta,unit:'pt'};
 if(kind==='multiple')return {value:delta,unit:'배'};
 if(kind==='balance')return {value:delta,unit:'금액',percent:first>0?delta/first*100:null};
 return null; // flow / ranges / composite require their own definitions, not price returns.
}
export function periodView(def,rows,p){
 const latest=rows.at(-1)||null;
 if(!supportsPeriod(def,p))return {latest,points:[],change:null,status:'주기상 선택 불가'};
 if(!latest)return {latest:null,points:[],change:null,status:'자료 없음'};
 if(!validDay(latest.date))throw Error('관측일 오류');
 if(rows.length<2)return {latest,points:[latest],change:null,status:'관측점 부족'};
 const start=calendarStart(latest.date,p);
 // 일간은 직전 관측(거래일), 그 외는 달력 경계 이전의 가장 가까운 관측.
 const tolerance={'일간':7,'주간':10,'월간':40,'분기':110,'비정기':0}[def.cadence];
 const first=p==='1d'?rows.at(-2):rows.findLast(r=>r.date<=start);
 const beyond=first&&(p==='1d'?dateMs(latest.date)-dateMs(first.date):dateMs(start)-dateMs(first.date))>tolerance*DAY;
 const actual=rows.filter(r=>r.date>=start);
 if(!first||beyond||first.date===latest.date)return {latest,points:actual,change:null,status:'기간 시작 관측값 부족'};
 const points=rows.filter(r=>r.date>=first.date);
 return {latest,points,baseline:first.date,change:changeBetween(def.kind,first.value,latest.value),status:'조회 가능'};
}
export function priceIndex(points){
 const first=points[0]?.value;
 return Number.isFinite(first)&&first>0?points.map(r=>({...r,value:r.value/first*100})):[];
}
// No extra API, collection, write, or validation of source artifacts.
// Existing readers perform their original normal input handling. Adapt only the returned series.
export function adaptPhase1({trends=null,indices=null,today=new Date(),errors={}}={}){
 const out=new Map(),date=today.toISOString().slice(0,10);
 for(const def of INDICATORS){
  const {route,symbol,reason}=def.binding;
  const known=route==='market-trends'||route==='market-indices';
  const source=route==='market-trends'?trends?.series:route==='market-indices'?indices:null;
  const rows=known?(source?.get(symbol)||[]).map(r=>({date:r.date,value:r.close})):[]; 
  const latest=rows.at(-1);
  const stale=!!latest&&(dateMs(date)-dateMs(latest.date)>7*DAY||trends?.stale?.has(symbol)===true);
  let status='보류',detail=reason||'기존 FX 저장본 공통 경로 연결 대기';
  if(known){status=errors[route]?'읽기 실패':!latest?'자료 없음':stale?'지연':'정상';
   detail=errors[route]?'기존 게시 파일 읽기 실패':stale?'마지막 관측일이 7일 초과':'기존 게시 이력 (신규 수집 없음)';}
  out.set(def.id,{...def,rows,status,detail,lastAsOf:latest?.date??null,
   sourcePublishedOn:route==='market-trends'?trends?.generatedOn||null:null,
   collectedAt:null,lastSuccessAt:null,version:null,estimated:known?false:def.estimate??null});
 }
 return out;
}
export async function loadPhase15({origin,today=new Date(),fetcher,loadTrends=loadPublishedMarketTrends,loadIndices=loadPublishedMarketIndices}={}){
 const opts={origin,today,...(fetcher?{fetcher}:{})};
 const [a,b]=await Promise.allSettled([loadTrends(opts),loadIndices(opts)]);
 const trends=a.status==='fulfilled'?a.value:null, indices=b.status==='fulfilled'?b.value:null;
 const errors={};if(!trends)errors['market-trends']=true;if(!indices)errors['market-indices']=true;
 return {trends,items:adaptPhase1({trends,indices,today,errors}),errors};
}
export function viewItem(items,id,p){
 const item=items.get(id)||byId.get(id);
 return item?periodView(item,item.rows||[],p):null;
}
