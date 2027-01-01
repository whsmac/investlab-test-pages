import {validDay} from '../market/phase15-model.mjs';
import {observationTiming} from './case-reports.mjs';
import {evidenceValue} from './case-supplements.mjs';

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
  usage.roles.add(p?'별도 근거 · '+p.metric:role);
  const timing=p?p.timing:observationTiming(d.id,pair,end,side)?.label;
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
