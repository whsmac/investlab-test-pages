// A known late publication on one side must not mask a missing date on
// the other. Review primary reference observations, including singletons.
import {validDay} from '../market/phase15-model.mjs';
import {observationTiming} from './case-reports.mjs';

export function pendingTiming(id,r,end){
 if(r.direct)return [];
 const pending=[];
 for(const side of ['from','to']){
  const timing=observationTiming(id,r,end,side);
  if(timing?.key==='unknown'||timing?.key==='same'){
   const position=side==='from'?'A':'B';
   const role=r.reason?(r.partial?'한 달만 확인':'하루만 확인')+' '+position+' · 증감 제외':
    r.status==='참고 단일값'?'단일값':position;
   pending.push({side,timing,role});
  }
 }
 return pending;
}

const balance='H.4.1 수요일 잔액만 확인 · 해당 주 발표판과 수치 대조 필요';
const limits={
 bank_reserves:balance,fed_assets:balance,fed_treasuries:balance,tga:balance,
 btc:'UTC 일말 가격 · 미국 장 마감 시점의 게시 이력 미확인',
 cpi_headline:'BLS 갱신형 월별 역사표 · 당시 발표판 미확인',
 dram_price:'현물 평균 호가 관측일만 확인 · 최초 게시일 미확인',
 fear_greed:'Alternative.me 일별 대안 지수 · 최초 게시 시각 미확인',
 fed_target_range:'목표 범위 효력일 · 해당 결정 발표일과 별도',
 m2:'H.6 사후 관측값 · 해당 월 최초 발표판과 수치 대조 필요',
 margin_debt:'FINRA 집계월만 확인 · 월별 최초 게시일 미확인',
 on_rrp:'뉴욕 연준 거래일 · 결과 공개 시각 미확인',
 sofr:'유효일 다음 영업일 공표 · 해당 회차 게시 시각 미확인',
 srf:'뉴욕 연준 레포 운용일 · 결과 공개 시각 미확인',
 us2y:'H.15 수익률 관측일 · 해당 일자 게시 시각 미확인'
};

export function timingReason(id,timing){
 if(timing.invalid)return timing.label;
 if(timing.key==='same')return '종료일 당일 발표·보도 · 미국 장 마감 전 공개 여부 미확인';
 if(timing.label.includes('일자 미확인'))return '인용판의 월만 확인 · 정확한 공개일 미확인';
 return limits[id]??timing.label;
}

// Monthly editions can carry a descriptive label instead of a date.
// Never export that label as a release, or infer a day from a month.
export function publicationFields(r,side){
 const raw=r[side+'Edition'],v=r[side+'Vintage'],f=r[side+'First'];
 const published=validDay(raw)?raw:undefined;
 const vintage=validDay(v)||validDay(v+'-01')?v:undefined;
 const first=validDay(f)?f:undefined;
 return {published,vintage,first,note:published?undefined:raw};
}

export function addTimingReview(index,symbol,asOf,end,{id,label},r){
 for(const {side,timing,role} of pendingTiming(id,r,end)){
  const v=r[side+'Value'],date=r[side],url=r[side+'Url'];
  const {published,vintage,first,note}=publicationFields(r,side);
  const fields=[asOf,id,label,date,typeof v==='number'?v:v.lower+'~'+v.upper,
   r.unit,r.kind,r.source,url,r.upperUrl,published,vintage,first,note];
  const key=JSON.stringify(fields);
  if(!index.has(key))index.set(key,{fields,id,label,uses:new Map(),point:{
   date,value:v,unit:r.unit,kind:r.kind,source:r.source,url,upperUrl:r.upperUrl,published,vintage,first,note
  }});
  const text=symbol+' '+end+' '+role+' · '+timing.label+(r.reason?' · 비교 보류 사유 '+r.reason:'');
  index.get(key).uses.set(text,{end,hold:r.reason,timing:role+' · '+timing.label,scope:timingReason(id,timing)});
 }
}

export function timingReviewRows(index){
 return [['전망 기준일','지표 ID','지표','관측 기준','값','단위','보고·추정','출처','원문','상한 원문',
  '발표·보도일','인용판','확인된 최초 발표일','판본 설명','확인 필요 사유','참조 횟수','지수·사례 종료일·관측 위치·공개 시점(모델 제외)'],
  ...[...index.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,r])=>[
   ...r.fields,[...new Set([...r.uses.values()].map(u=>u.scope))].sort().join(' / '),
   r.uses.size,[...r.uses.keys()].sort().join(' | ')])];
}
