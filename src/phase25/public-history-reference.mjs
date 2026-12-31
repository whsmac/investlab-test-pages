// The saved 1.5 edition is evidence, not a point-in-time model input.
// Do not equate effective dates, UTC end-of-day prices and release times.
import {hostedIndexReference,publicIndexReference,PUBLIC_BTC_ROWS,PUBLIC_TGA_ROWS,PUBLIC_RATE_ROWS,PUBLIC_BTC_NOTICE} from '../market/phase15-index-public-history.mjs';
import {PUBLIC_SCALAR_HISTORY} from '../market/phase15-public-scalar-history.mjs';
import {PERIODS} from '../market/phase15-registry.mjs';
import {validDay} from '../market/phase15-model.mjs';

export const historySeries=new Map([
 ['btc',PUBLIC_BTC_ROWS],['tga',PUBLIC_TGA_ROWS],['fed_target_range',PUBLIC_RATE_ROWS]
]);
export const historyReviewDay='2026-12-31';
// An announced change must agree with BOTH independently stored bounds.
// Do not manufacture a previous range by subtracting the announcement.
export function policyMove(ref,asOf,rows=PUBLIC_RATE_ROWS){
 if(!validDay(ref?.asOf)||!validDay(asOf)||ref.asOf>asOf)return null;
 const i=rows.findIndex(p=>p.date===ref.asOf);
 if(i<1||rows[i+1]?.date===ref.asOf)return null;
 const a=rows[i-1],b=rows[i];
 if(!validDay(a.date)||Date.parse(b.date)-Date.parse(a.date)!==86400000||
    rows[i-2]?.date===a.date||!a.sourceUrl||!a.upperUrl||
    a.sourceUrl!==b.sourceUrl||a.upperUrl!==b.upperUrl||
    [a,b].some(p=>p.estimated!==false||!Number.isFinite(p.value?.lower)||
     !Number.isFinite(p.value.upper)||p.value.lower>p.value.upper))return null;
 const amount=Number(ref.note?.match(/([+-]\d+)bp/)?.[1]);
 const range=p=>p.value.lower.toFixed(2)+'~'+p.value.upper.toFixed(2);
 if(ref.display!==range(b)+'%'||!Number.isFinite(amount)||
    !['lower','upper'].every(key=>Math.abs((b.value[key]-a.value[key])*100-amount)<1e-8))return null;
 return {a,b,amount,before:range(a),after:range(b)};
}

export function historyReferences(id,asOf){
 const rows=historySeries.get(id);
 if(!rows||!validDay(asOf))return [];
 const end=rows.findLastIndex(p=>p.date<=asOf);
 const result=[];
 const rate=id==='fed_target_range',btc=id==='btc';
 const display=v=>rate?v.lower.toFixed(2)+'~'+v.upper.toFixed(2)+'%':
  btc?v.toFixed(2)+' USD/BTC':v.toLocaleString('en-US')+' USD 백만';
 const label=rate?'일별 효력 범위 · 발표일과 별도':btc?'UTC 일말 기준가격 · '+PUBLIC_BTC_NOTICE:'수요일 잔액 · 주간 평균 제외';
 const append=(p,late)=>{
  const previous=!late&&end>0?rows[end-1]:null;
  const pair=previous?previous.date+' '+display(previous.value)+' → ':'';
  const timing=(late?' · 전망 기준일 이후 관측':'')+' · '+historyReviewDay+' KST 대조'+
   (historyReviewDay>asOf?' · 전망 기준일 이후 확인':'')+' · 모델 입력 제외';
  const detail=pair+p.date+' '+display(p.value)+' · '+(p.kind??'보고')+' · '+label+timing;
  result.push({source:p.source,url:p.sourceUrl,detail});
  if(rate&&!late)result.push({source:p.source+' · 상한',url:p.upperUrl,
   detail:p.date+' 상한 '+p.value.upper.toFixed(2)+'% 보고 · 같은 효력 범위 · 중복 집계 제외'+timing});
 };
 if(end>=0)append(rows[end],false);
 if(end<rows.length-1)append(rows.at(-1),true);
 return result;
}


export function indexComparison(id,period){
 const hosted=hostedIndexReference(id,period),saved=publicIndexReference(id,period);
 const first=hosted.points[0],last=hosted.points.at(-1);
 const prior=saved.points[0],end=saved.points.at(-1);
 const status=last.date!==end.date||last.value!==end.value?'종료 종가 불일치':
  first.date!==prior.date?'시작일 다름':first.value!==prior.value?'시작 종가 불일치':'일치';
 const change=(last.value/first.value-1)*100;
 return {hosted,first,last,prior,end,status,change};
}

export function indexReferences(id,asOf){
 if(!validDay(asOf)||!['dow','nasdaq','sox'].includes(id))return [];
 const {hosted,last,status}=indexComparison(id,'1d');
 const timing=last.date>asOf?' · 전망 기준일 이후':'';
 const refs=[{source:hosted.source,url:hosted.url,detail:last.date+' '+last.value.toFixed(2)+
  ' pt 종가 보고 · '+(status==='일치'?'기존 종가 대조 · 중복 집계 제외':status)+timing+' · 모델 입력 제외'}];
 for(const {id:period,label} of PERIODS){

  const {first,prior,status,change}=indexComparison(id,period);
  if(status==='일치'||status==='종료 종가 불일치')continue;
  const quote=p=>p.date+' '+p.value.toFixed(2)+' pt';
  // Different trading dates are incomparable, not conflicting quotes.
  const conflict=first.date===prior.date&&first.value!==prior.value;
  refs.push({comparisonPeriod:period,...(conflict?{conflictPeriod:label,comparisonSource:hosted.source,comparisonUrl:hosted.url}:{}),
   source:'기존 자료 · '+label+(conflict?' 출처 충돌':' 출처 간 비교 보류'),url:prior.sourceUrl,
   detail:'FRED '+quote(first)+' / 기존 자료 '+quote(prior)+' · 보고 · '+status+
    (conflict?' · 출처 간 절대 차이 '+Math.abs(first.value-prior.value).toFixed(2)+' pt':'')+' · FRED 단독 '+last.date+
    ' 기준 '+(change>0?'+':'')+change.toFixed(2)+'% (보고 종가 계산)'+timing+' · 모델 입력 제외'});
 }
 return refs;
}

// Retrospective observations only. H.4.1 Wednesday balances are not
// announcement dates. Never bridge a missing week or a missing UTC close.
const balances=new Map([
 ['tga',PUBLIC_TGA_ROWS],
 ...['fed_assets','fed_treasuries','bank_reserves'].map(id=>[id,PUBLIC_SCALAR_HISTORY[id].rows])
]);
function shift(day,n){
 return new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10);
}
function observationDates(end,prior,weekly,btc){
 if(weekly){
  const to=shift(end,-((new Date(end).getUTCDay()+4)%7||7));
  return [shift(to,-7),to];
 }
 return btc?[shift(prior,-1),shift(end,-1)]:[prior,end];
}

export function sessionEvidenceFor(id,cases,previous,asOf,rows){
 const btc=id==='btc',weekly=balances.has(id);
 if(!weekly&&!btc&&id!=='fed_target_range')return null;
 if(!cases?.length||!previous||!validDay(asOf))return null;
 const archive=balances.get(id)??historySeries.get(id);
 const source=archive[0];
 const byDate=new Map();
 for(const r of rows??archive){
  if(!validDay(r.date)||r.date>asOf||((weekly||btc)&&r.date===asOf))continue;
  const valid=r.source===source.source&&r.sourceUrl===source.sourceUrl&&r.estimated===false&&
   r.kind===source.kind&&(weekly?Number.isFinite(r.value)&&r.value>=0:
    btc?Number.isFinite(r.value)&&r.value>0:
    r.upperUrl===source.upperUrl&&Number.isFinite(r.value?.lower)&&Number.isFinite(r.value?.upper)&&
    r.value.lower<=r.value.upper);
  byDate.set(r.date,valid&&!byDate.has(r.date)?r:null);
 }
 const windows=[],missing=[];
 for(const {start,end} of cases){
  const prior=previous.get(end);
  if(!validDay(start)||!validDay(end)||!validDay(prior)||prior<start||prior>=end||end>asOf)continue;
  const [from,to]=observationDates(end,prior,weekly,btc);
  const a=byDate.get(from),b=byDate.get(to);
  if(!a||!b||from<start){
   const reason=from<start?'사례 시작 전':from<source.date?'보관 시작일 이전':'관측 누락 또는 근거 불일치';
   missing.push({end,from,to,reason});
   continue;
  }
  windows.push({prior,end,from,to,fromValue:a.value,toValue:b.value});
 }
 const kind=source.kind??'보고';
 const basis=weekly?'종료일 전 두 수요일 잔액(백만 달러)':btc?'미국 직전·종료 거래일 각각의 전날 UTC 일말값':'직전·종료 거래일의 효력 상·하한 (결정일과 별도)';
 const detail=source.source+' · '+kind+' · '+basis+' 대조 '+
  windows.length+'/'+cases.length+'건 · 당시 공개 시각 미확인 · 모델 제외';
 return {source:source.source,url:source.sourceUrl,upperUrl:source.upperUrl,kind,asOf,windows,missing,
  unit:weekly?'백만 USD':btc?'USD':'%',detail};
}
