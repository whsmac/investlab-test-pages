import {validDay} from '../market/phase15-model.mjs';
import {observationTiming,caseDifference,pairTiming,caseTiming} from './case-reports.mjs';
import {evidenceValue,evidencePeriod} from './case-supplements.mjs';

// A repeated citation adds a use, never a second observation. Different
// measures, editions and sources must remain distinct even at equal values.
export function indexObservations(unique,symbol,asOf,end,d,w,extra=[],points=[]){
 function add(pair,side,role,p){
  const date=pair[side],v=pair[side+'Value'];
  if(v==null)return;
  const value=evidenceValue(v);
  const {unit,kind,source}=p??w;
  const upper=p?undefined:w.upperUrl;
  // Preserve independent maturities, customers and forecast horizons.
  const metric=p&&extra.includes(p)?p.metric:undefined;
  const origin=w.file&&w.ticker?w.file+' · '+w.ticker:pair[side+'Url'];
  const edition=pair[side+'Edition'],vintage=pair[side+'Vintage'],first=pair[side+'First'];
  const published=validDay(edition)||validDay(edition+'-01')?edition:undefined;
  if(!date||!origin||!unit||!kind||!source)throw Error(d.id+' 관측 근거 누락 '+end);
  const key=JSON.stringify([d.id,date,source,origin,upper,published,vintage,metric]);
  if(!unique.has(key))unique.set(key,{value,fields:[d.id,d.label,date,value,unit,kind,source,
   origin,upper,published,vintage,first],uses:new Set(),cases:new Map(),related:new Set(),metrics:new Set(),symbols:new Set()});
  const item=unique.get(key);
  if(item.value!==value||item.fields[4]!==unit||item.fields[5]!==kind)throw Error(d.id+' 같은 원문·판본 관측값 충돌 '+date);
  const ref=symbol+' '+asOf+' / '+end;
  if(!item.cases.has(ref))item.cases.set(ref,{symbol,asOf,end,roles:new Set(),timings:new Set()});
  const usage=item.cases.get(ref);
  if(p)usage.support=true;else usage.primary=true;
  usage.roles.add(p?'별도 근거 · '+p.metric:role);
  const observed=p?null:observationTiming(d.id,pair,end,side);
  const timing=p?p.timing:observed?.label;
  // Resolve publication per use, not globally. An undated duplicate cannot
  // override a dated record, and conflicting reports never count as early.
  const period=p?evidencePeriod(p,end):observed?.key;
  if(p?.conflict||p?.disputed||observed?.invalid)usage.period='conflict';
  else if(period&&period!=='unknown'&&usage.period!==period){
   usage.period=usage.period?'conflict':period;
  }
  if(timing)usage.timings.add(timing);
  if(p?.conflict)usage.timings.add('후속 보도 불일치');
  item.symbols.add(symbol);
  if(p){
   item.related.add([ref,p.timing,p.scope].filter(Boolean).join(' · '));
   item.metrics.add(p.metric);
   return;
  }
  item.uses.add(symbol+' '+asOf+' / '+end+' '+role);
 }
 for(const p of w.samples??[])add({to:p.date,toValue:p.value,toUrl:p.url},'to','구간 표본 · 공개일 미확인 · 모델 제외');
 for(const side of ['from','to']){
  if(w.singleDay===side&&!w.alternateSession&&!w.samples?.some(p=>p.date===w[side]))
   add(w,side,'하루만 확인 · 사후 참고 · 증감 및 모델 제외');
  if(w.partial===side)add(w,side,'한 달만 확인 · 사후 참고 · 증감 및 모델 제외');
  if(!w.reason)add(w,side,w.status??w.role??'참고 대조');
  if(w.alternateSession)add(w.alternateSession,side,w.alternateSession.note);
  if(w.earlier?.from)add(w.earlier,side,'선행 참고');
 }
 for(const p of points){
  add({to:p.date,toValue:p.value,toUrl:p.url,toEdition:p.published,toVintage:p.vintage},'to',null,p);
 }
}

export function observationRows(unique){
 return [['지표 ID','지표','관측일 또는 월','값','단위','보고·추정','출처','원문 또는 게시 파일·코드',
  '상한 원문','발표·보도일','물가 인용판','확인된 최초 발표일','기존 관측표 용도별 참조 횟수','지수·전망 기준일 / 사례 종료일·활용','참조 사례 수(중복 제외)','관측표 구분','별도 근거 항목','별도 근거 참조 수','사례별 별도 근거 공개 시점·범위(모델 제외)','발간 월(일자 미확인)','사례별 관측값 활용'],
  ...Array.from(unique.values(),({fields,uses,cases,related,metrics})=>{
   const columns=fields.slice();
   const month=columns[9]?.length===7?columns[9]:'';
   if(month)columns[9]='';
   return [...columns,uses.size,[...uses].join(' · '),cases.size,
   !uses.size?'별도 근거만':related.size?'관측·별도 근거 공통':'관측만',[...metrics].join(' / '),related.size,[...related].join(' | '),month,
   [...cases.values()].map(c=>c.symbol+' '+c.asOf+' / '+c.end+' · '+[...c.roles].join(' + ')+' · '+([...c.timings].join(' / ')||'공개 시점 미확인')).join(' | ')];
  })];
}

// Inspect the original pair only. Supplementary values, even two dated
// reports, cannot establish that the requested comparison was available.
export const pairLabels={before:'두 값 종료일 전',direct:'v3 직접 비교',after:'사후 공개 포함',unknown:'시점 미확인',held:'비교 제외'};
export function pairReview(id,w,end){
 const delta=caseDifference(id,w);
 if(!delta||w.status==='참고 단일값'||w.to>end||w.conflicts?.length)
  return {pairLabel:pairLabels.held,pairDetail:w.reason||w.role||'비교 보류'};
 const key=w.direct?'direct':pairTiming(id,w,end)??'unknown';
 const signed=n=>(n>0?'+':'')+n;
 const change=signed(delta.value)+(delta.upper===undefined?'':' ~ '+signed(delta.upper))+' '+delta.unit;
 const basis=w.direct?w.timing:caseTiming(id,w,end);
 const scope=id==='institutional_buying'?'미국 주식형 펀드 순유입 · 기관 실거래와 구분':
  id==='algo_buying'?'미국 주식 횡보 가정 · CTA 매수 전망 추정':w.kind;
 return {pairLabel:pairLabels[key],pairDetail:[w.from+' → '+w.to,change,scope,basis].filter(Boolean).join(' · ')};
}

// Count once per indicator and case. One observation can be primary in one
// window and supplementary in another, even when its source and date match.
export function caseUseGrid(unique,symbol,asOf,sessions,readers){
 const grid=new Map(readers.map(reader=>[reader.id,new Map([...sessions].map(([end,s])=>
  [end,{reader,session:s,primary:0,support:0,common:0,evidence:[]}]))]));
 for(const row of unique.values())for(const use of row.cases.values()){
  if(use.symbol!==symbol||use.asOf!==asOf)continue;
  const cell=grid.get(row.fields[0])?.get(use.end);
  if(!cell)continue;
  cell.evidence.push({fields:row.fields,use});
  if(use.primary)cell.primary++;
  if(use.support)cell.support++;
  if(use.primary&&use.support)cell.common++;
 }
 return [...grid.values()].map(cells=>[...cells.values()].map(c=>{
  const status=c.primary?'관측표':c.support?'별도 근거만':'수치 미확인';
  const record=c.reader.read(c.session);
  return {...c,...pairReview(c.reader.id,record,c.session.end),status,count:c.primary+c.support-c.common,lead:record.lead,role:record.role,reason:record.reason};
 }));
}

export const usePeriods={before:'종료일 전',same:'당일 마감 전 미확인',after:'종료일 이후',unknown:'공개 시점 미확인',conflict:'보도·시점 불일치'};

function useCitation({fields,use}){
 const [,,date,amount,unit,kind,source,origin,upper,published,vintage,first]=fields;
 return [date+' 기준',amount+' '+unit,kind,source,origin,upper,
  published&&(published.length===7?'발간 월 ':'발표·보도일 ')+published,vintage,first&&'최초 발표 '+first,
  ...use.roles,...use.timings,usePeriods[use.period??'unknown']].filter(Boolean).join(' · ');
}

export function caseUseRows(grid,symbol,asOf){
 return [['지수','전망 기준일','지표 ID','지표','시작일','종료일','수치 확인 경로','사례 내 중복 제외 수치','관측표 수치','별도 근거 수치','공통 수치','활용','보류 사유','관측별 기준일·값·보고/추정·출처·공개 시점',...Object.values(usePeriods),'선행 구간 증감·공표 근거(모델 제외)','선행 근거 URL','비교 구간 구분','비교 구간·증감·근거'],
  ...grid.flat().map(c=>[symbol,asOf,c.reader.id,c.reader.label,c.session.start,c.session.end,
   c.status,c.count,c.primary,c.support,c.common,c.role,c.reason,c.evidence.map(useCitation).join(' | '),
   ...Object.keys(usePeriods).map(k=>c.evidence.filter(e=>(e.use.period??'unknown')===k).length),c.lead?.text,c.lead?.url,c.pairLabel,c.pairDetail])];
}
