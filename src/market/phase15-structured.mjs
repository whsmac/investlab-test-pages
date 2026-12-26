// Range/multi view only. No acquisition, invented targets, midpoint, or inferred source data.
const finite=Number.isFinite;
const ms=d=>Date.parse(d+'T00:00:00Z');
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&finite(ms(d))&&new Date(ms(d)).toISOString().slice(0,10)===d;
const quarter=d=>Number(d.slice(0,4))*4+Math.floor((Number(d.slice(5,7))-1)/3);
const validPair=(kind,v)=>kind==='range'?v&&finite(v.lower)&&finite(v.upper)&&v.lower<=v.upper:v&&finite(v.growth)&&finite(v.margin);
const result=(latest,status)=>({latest,points:[],forecastPoints:[],change:null,changes:null,status});
export function structuredPeriodView(def,rows,p,{calendarStart,supportsPeriod}){
 const kind=def.kind;
 if(!Array.isArray(rows)||rows.some(r=>!day(r.date)||!validPair(kind,r.value)))return result(null,'자료 형식 확인 대기');
 const actual=rows.filter(r=>r.forecast!==true),forecast=kind==='multi'?rows.filter(r=>r.forecast===true):[];
 // Actual target/date is separate from forecast issue / target. Do not treat an estimate as current actual.
 if(actual.some((r,i)=>i&&(r.date<=actual[i-1].date||kind==='multi'&&quarter(r.date)===quarter(actual[i-1].date)))||forecast.some((r,i)=>!day(r.asOf)||r.estimated!==true||i&&(r.date<=forecast[i-1].date||quarter(r.date)===quarter(forecast[i-1].date)||r.asOf!==forecast[0].asOf||r.version!==forecast[0].version)))return result(null,'판본·관측 좌표 확인 대기');
 const latest=actual.at(-1)||null;
 if(!supportsPeriod(def,p))return result(latest,'주기상 선택 불가');
 if(!latest){
  if(kind==='multi'&&forecast.length)return {...result(null,'실적 자료 없음 · 전망 별도'),forecastPoints:forecast};
  return result(null,'자료 없음');
 }
 const start=calendarStart(latest.date,p),prior=actual.findLast(r=>kind==='multi'?quarter(r.date)<=quarter(start):r.date<=start),points=actual.filter(r=>kind==='multi'?quarter(r.date)>=quarter(start):r.date>=start);
 if(kind==='range'){
  // Only an explicit coverage assertion from the approved source may establish unchanged effective policy.
  const coverage=def.effectiveCoverage,covered=coverage?.complete===true&&day(coverage.start)&&day(coverage.end)&&coverage.start<=start&&coverage.end>=latest.date&&prior&&!actual.some(r=>r.date>prior.date&&r.breakBefore===true);
  if(!covered)return {...result(latest,'정책 관측 사건만 표시 · 기간 완전성 미확인'),points:points.length?points:[latest]};
  const selected=actual.filter(r=>r.date>=prior.date);
  return {...result(latest,'조회 가능'),points:selected,baseline:prior.date,step:true,changes:{lower:{value:(latest.value.lower-prior.value.lower)*100,unit:'bp'},upper:{value:(latest.value.upper-prior.value.upper)*100,unit:'bp'}}};
 }
 const projections=forecast.filter(r=>r.date>latest.date);
 // Exact fiscal target date or adjacent quarter to start must be explicitly present; no gap fill.
 const selected=prior?actual.filter(r=>r.date>=prior.date):points;
 const nonAdjacent=selected.some((r,i)=>i&&(quarter(r.date)!==quarter(selected[i-1].date)+1||r.breakBefore===true));
 const sameBasis=selected.every(r=>r.basis===latest.basis)&&projections.every(r=>r.basis===latest.basis);
 if(!sameBasis)return {...result(latest,'성장률·이익률 측정 기준 불일치'),points:[],forecastPoints:[]};
 if(!prior||quarter(start)!==quarter(prior.date)||nonAdjacent||prior.date===latest.date)return {...result(latest,'실적 기간 시작 관측 또는 연속 분기 부족'),points:selected,forecastPoints:projections};
 return {...result(latest,'조회 가능 · 전망은 별도 판본'),points:selected,forecastPoints:projections,baseline:prior.date,changes:{growth:{value:latest.value.growth-prior.value.growth,unit:'%p'},margin:{value:latest.value.margin-prior.value.margin,unit:'%p'}}};
}
export function structuredSegments(points,{quarterly=false}={}){
 const result=[];for(const p of points){const prev=result.at(-1)?.at(-1);if(!prev||p.breakBefore||quarterly&&quarter(p.date)!==quarter(prev.date)+1)result.push([]);result.at(-1).push(p);}return result;
}
