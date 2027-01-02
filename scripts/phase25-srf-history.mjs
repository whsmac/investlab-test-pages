import {validDay} from '../src/market/phase15-model.mjs';
import {EXERCISE_NOTICES} from '../src/market/phase15-nyfed-exercise-preflight.mjs';

const usd=x=>Number.isFinite(x)&&x>=0&&Number.isSafeInteger(Math.round(x*1e9))?Math.round(x*1e9):NaN;
const special=new Set(EXERCISE_NOTICES.filter(v=>v.operationType==='Repo').map(v=>v.operationDate));

// Reposted NY Fed operations. The provider's non-exercise classification
// remains an estimate. Never infer it from the aggregate amount alone.
export function srfHistory(feed,checks,sessions,asOf,rounds=[]){
 if(feed.metric_id!=='srf_accepted'||feed.unit!=='USD bn'||feed.source?.source_id!=='nyfed_markets'||!validDay(asOf))
  throw Error('SRF 출처·단위 확인');
 const totals=new Map(),values=new Map(),pairs=new Map();
 for(const op of checks){
  if(op.operationType==='Repo'&&op.term==='Term')continue;
  if(op.operationType!=='Repo'||op.term!=='Overnight'||!validDay(op.operationDate)||
     !Number.isSafeInteger(op.totalAmtAccepted)||op.totalAmtAccepted<0)throw Error('익일물 대조 자료 확인');
  const group=totals.get(op.operationDate)??{n:0,sum:0};
  group.n++;group.sum+=op.totalAmtAccepted;
  totals.set(op.operationDate,group);
 }
 const stats={accepted:0,incomplete:0,conflict:0,verified:0,exercise:0};
 let previous='';
 for(const v of feed.observations){
  const d=v.date;
  if(!validDay(d)||previous>=d)throw Error('SRF 관측일 확인');
  previous=d;
  if(d>asOf)continue;
  const total=usd(v.accepted_amount_usd_bn),net=usd(v.alert_eligible_accepted_amount_usd_bn);
  const exercise=usd(v.exercise_accepted_amount_usd_bn),check=totals.get(d);
  if(check&&(check.sum!==total||check.n!==v.operation_count)){stats.conflict++;continue;}
  const parts=['treasury','agency_debt','agency_mbs'].map(k=>v.breakdown?.[k]);
  const sum=field=>parts.reduce((s,p)=>s+usd(p?.[field]),0);
  const test=d==='2026-05-27';
  if(v.classification_complete!==true||v.technical_exercise!==false||
     (special.has(d)&&!test)||v.has_technical_exercise!==test||v.exercise_operation_count!==Number(test)||
     v.operation_count!==2+Number(test)||exercise!==(test?100000000:0)||
     total!==net+exercise||total!==sum('accepted_amount_usd_bn')||net!==sum('alert_eligible_accepted_amount_usd_bn')||
     parts.some(p=>usd(p?.alert_eligible_accepted_amount_usd_bn)>usd(p?.accepted_amount_usd_bn))||
     !v.released_at?.startsWith(d+'T')||!v.released_at.endsWith('Z')||!Number.isFinite(Date.parse(v.released_at))){
   stats.incomplete++;continue;
  }
  if(check)stats.verified++;
  if(test)stats.exercise++;
  stats.accepted++;
  stats.from??=d;stats.through=d;
  values.set(d,net);
 }
 const seen=new Set();
 stats.earlier=0;
 for(const {date,amounts} of rounds){
  if(!validDay(date)||seen.has(date))throw Error('SRF 대조 날짜 확인');
  if(date>asOf)continue;
  seen.add(date);
  const notice=EXERCISE_NOTICES.find(v=>v.operationType==='Repo'&&v.operationDate===date);
  const expected=['08:30','13:45',...(notice?[notice.closeTime]:[])];
  if(Object.keys(amounts).length!==expected.length||expected.some(k=>!Number.isSafeInteger(amounts[k])||amounts[k]<0))
   throw Error('SRF 회차·시험 공지 대조 필요 '+date);
  const net=amounts['08:30']+amounts['13:45'];
  if(date>=stats.from){
   if(values.get(date)!==net)throw Error('SRF 판본 충돌 '+date);
   stats.verified++;
   continue;
  }
  const check=totals.get(date);
  if(!check||check.n!==expected.length||check.sum!==net+(notice?amounts[notice.closeTime]:0))throw Error('SRF 원자료 대조 필요 '+date);
  values.set(date,net);
  stats.earlier++;stats.verified++;stats.accepted++;
  if(notice)stats.exercise++;
 }
 stats.from=[...values.keys()].sort()[0];
 for(let i=2;i<sessions.length;i++){
  const [previousDate,date,published]=sessions.slice(i-2,i+1);
  if(published>asOf||!values.has(date)||!values.has(previousDate))continue;
  pairs.set(published,{previousDate,date,published,estimated:true,source:'뉴욕 연준 재게시 · 시험 제외 SRF 방향 추정',
   signs:[Math.sign(values.get(date)-values.get(previousDate))]});
 }
 return {stats:{...stats,pairs:pairs.size},read:d=>pairs.get(d)};
}
