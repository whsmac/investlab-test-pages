import {bridgeStudy} from '../analysis/input-bridge.mjs';
import {splitNine} from '../analysis/split-nine.mjs';
import {pairedDepth} from '../analysis/paired-depth.mjs';
import {sparseStudy} from '../analysis/sparse-audit.mjs';
import {annualDepth} from '../analysis/annual-depth.mjs';
import {offsetStudy} from '../analysis/width-offsets.mjs';
import {widthStudy} from '../analysis/history-width.mjs';
import {caseStudy} from '../analysis/case-reuse.mjs';
import {balancedRanks,matchedLeaders} from './matched-leaders.mjs';
import {cpiEditions} from '../analysis/cpi-editions.mjs';
import {ppiEditions} from '../analysis/ppi-editions.mjs';
import {shiftedStudy} from '../analysis/shifted-calendar.mjs';
import {archiveRequirement} from './model-roles.mjs';
import {consecutiveStudy} from '../analysis/consecutive-calendar.mjs';
import {commonStudy} from '../analysis/common-calendar.mjs';
import {showOutlook} from './archive-outlook.mjs';
import {fixedStudy} from '../analysis/fixed-study.mjs';
import {historyFloor} from './input-depth.mjs';
import {weightStudy} from '../analysis/weight-study.mjs';
import {blockReview,nextBlockTopThree} from './block-rank.mjs';
import {startStudy} from '../analysis/start-study.mjs';
import {collateral} from '../analysis/srf-collateral.mjs';
import {priorArchive} from '../analysis/prior-archive.mjs';
import {rrpReview} from '../analysis/rrp-review.mjs';
import {splitLabel,directionSplit,pooledStudy,holdMargins,bothBetter,marginText,rankWindow,windowRank,windowText} from './rank-window.mjs';
import {shiftedArchive} from '../analysis/shifted-archive.mjs';
import {balanceLabel} from './direction-balance.mjs';
import {factorArchive} from '../analysis/factor-archive.mjs';
import {directionText} from './pair-direction.mjs';
import {dailyInputs} from '../analysis/daily-inputs.mjs';
import {dipLabel,dipLimit} from './leader-dip.mjs';
import {archiveLeaders} from '../analysis/archive-leaders.mjs';
import {leaderReplay} from '../analysis/leader-replay.mjs';
import {study} from '../analysis/forecast-study.mjs';
import {trackerDefinitions,minimumComparisons} from './tracker-model.mjs';
import {GPU_OFFER_RECEIPT,GPU_OFFER_URL} from '../market/phase15-gpu-offer-local-history.mjs';
import {leaderPreview,saveLeaders} from './period-leaders.mjs';
import {models} from '../analysis/phase25-market-forecast.mjs';
import {periodLabel} from '../analysis/forecast-periods.mjs';
import {scalarReferences} from './scalar-reference.mjs';
import {el,fold,fmt} from './ui.mjs';

function showRestored(panel,s){
 el(panel,'small','만기 도달 '+s.matured+'건 · 대기 '+s.pending+'건 · 겹치는 기간 제외 후 '+s.n+'건');
 if(!s.n)return;
 el(panel,'p','방향 적중 '+s.hits+'/'+s.n+'건 · 단순 상승 예상 '+s.up+'/'+s.n+'건 · 종가 유지보다 오차가 작은 경우 '+s.better+'건');
 el(panel,'small','평균 절대 오차율 '+s.error+'% · 종가 유지 '+s.hold+'%');
 if(s.n<5||s.up===s.n)el(panel,'small','표본이 적거나 상승에 편중돼 우열 판단 보류');
 for(const v of s.windows)el(panel,'small',v.date+' → '+v.through+' · 오차 '+v.error+'% / 종가 유지 '+v.hold+'%');
}

function showMatureInputs(host,m,h){
 const {settlement:s,sources,reference}=m;
 const used=new Set(sources.map(v=>v.id));
 const panel=fold(host,'최근 240거래일 만기 기준 · 직접 입력 '+used.size+'/47개 · 비중복 '+s.n+'건');
 el(panel,'small','기준일 '+m.from+' ~ '+m.through+' · 만기 '+m.firstMaturity+' ~ '+m.lastMaturity);
 el(panel,'small','1.5 보고 종가와 장기 보관 이력으로 '+h+'거래일 전 시점까지 재현한 v3 모의 추정 · 실제 발행과 순위에서 제외');
 el(panel,'small','만기일 240일 중 산출 보류 '+(240-s.matured)+'일 · 가장 이른 산출일부터 겹치지 않는 구간만 평가');
 showRestored(panel,s);
 const roles=fold(panel,'47개 입력 근거 · 만기 도래 '+s.matured+'건 전체');
 roles.ontoggle=()=>{
  if(!roles.open||roles.querySelector('p'))return;
  el(roles,'small','기간 중복 포함 · 기준 지수 포함 · 참고는 비교 이력 부족, 보류는 관측 쌍 부재');
  for(const d of trackerDefinitions){
   const evidence=sources.filter(v=>v.id===d.id);
   const n=evidence.reduce((sum,v)=>sum+v.n,0),ref=reference[d.id]??0;
   el(roles,'p',d.label+' · 직접 입력 '+n+'건 · 참고 '+ref+'건 · 보류 '+(s.matured-n-ref)+'건');
   for(const v of evidence)el(roles,'small',v.source+' · '+(v.estimated?'추정':'보고')+' '+v.n+'건 · 마지막 관측 '+v.date+' · 사용 기준일 '+v.asOf);
  }
 };
}

function showAnnual(panel,annual){
 const eligible=annual.filter(v=>!v.points[0].below);
 const dips=eligible.filter(v=>v.firstBelow);
 const declines=eligible.filter(v=>v.declined);
 const detail=fold(panel,'1년 상승·보합 전망 후 실제 하락 '+declines.length+'/'+eligible.length+'건 · 이후 전망 대조');
 el(detail,'strong','만기 전 기준가 하회 '+dips.length+'건 · 만기 종가가 기준 이상으로 회복한 경우 '+dips.filter(v=>!v.declined).length+'건');
 el(detail,'small','1년 발행 기준 종가를 고정해 같은 만기의 후속 전망을 비교합니다. 후속 발행일 종가가 이미 기준 아래라면 하락을 미리 알린 것으로 세지 않습니다.');
 for(const h of [120,60,20]){
  const compared=eligible.map(v=>({...v.points.find(p=>p.h===h),declined:v.declined}));
  const flags=compared.filter(v=>v.below);
  const early=flags.filter(v=>!v.alreadyBelow);
  const hits=compared.filter(v=>v.below===v.declined).length;
  const hold=compared.filter(v=>v.alreadyBelow===v.declined).length;
  el(detail,'p',periodLabel(h)+' · 기준 미만 전망 '+flags.length+'건 · 실제 연간 하락 '+flags.filter(v=>v.declined).length+'건 · 그중 발행 종가가 기준 이상인 전망 '+early.length+'건');
  el(detail,'small','연간 하락 여부 적중 '+hits+'/'+compared.length+'건 · 후속 발행 종가 유지 시 '+hold+'건 · 기준 미만 전망 중 연간 하락이 없었던 경우 '+flags.filter(v=>!v.declined).length+'건');
 }
 const labels=new Map(trackerDefinitions.map(d=>[d.id,d.label]));
 for(const v of eligible.filter(v=>v.firstBelow||v.declined||v.points.some(p=>p.below||p.alreadyBelow))){
  const item=fold(detail,v.date+' 만기 · '+(v.declined?'실제 연간 하락':'연간 하락 아님'));
  if(v.firstBelow)el(item,'small','만기 전 첫 기준가 하회 종가 · '+v.firstBelow);
  for(const [i,p] of v.points.entries()){
   el(item,'p',p.from+' · '+periodLabel(p.h)+' · 1년 기준가 대비 전망 '+p.relative.toFixed(2)+'%'+(p.below?(p.alreadyBelow?' · 이미 기준 미만':' · 기준 하회 예상'):p.alreadyBelow?' · 기준 미만에서 회복 예상':''));
   const roles=fold(item,'직접 입력 '+p.direct.length+' · 참고 '+p.reference.length+' · 보류 '+(labels.size-p.direct.length-p.reference.length));
   const names=ids=>ids.map(k=>labels.get(k)).join(' · ')||'없음';
   el(roles,'small','직접 입력 · '+names(p.direct));
   el(roles,'small','비교 이력 부족 · '+names(p.reference));
   el(roles,'small','관측 쌍 없음 · '+names([...labels.keys()].filter(k=>!p.direct.includes(k)&&!p.reference.includes(k))));
   if(i){
    const prior=v.points[i-1].direct;
    el(roles,'small','직전 전망 대비 추가 · '+names(p.direct.filter(k=>!prior.includes(k))));
    el(roles,'small','직전 전망 대비 제외 · '+names(prior.filter(k=>!p.direct.includes(k))));
   }
  }
 }
}

function showShifted(panel,study){
 const box=fold(panel,'만기를 옮겨도 같은 지표를 썼나 · 12개 일정');
 el(box,'small','마지막 만기를 20거래일씩 앞당겨 각 일정에서 240거래일 간격으로 최대 23번 대조 · 네 기간 모두 산출한 만기만 사용 · 일정 간 중복으로 합산하지 않음');
 for(const {h,runs,usage} of study){
  const used=Object.values(usage).filter(v=>v.active);
  const better=runs.filter(v=>v.n&&v.hits>v.up&&v.error<v.hold);
  const term=fold(box,periodLabel(h)+' · 직접 입력 누적 '+used.length+'/47 · 두 기준 동시 우위 '+better.length+'/'+runs.length);
  el(term,'small','방향은 항상 상승보다 많이 적중하고 평균 절대 오차율은 종가 유지보다 낮은 경우 · 모의 추정');
  for(const r of runs)el(term,'p',r.asOf+' 일정 · '+(r.n?'방향 '+r.hits+'/'+r.n+' (항상 상승 '+r.up+') · 오차 '+r.error.toFixed(2)+'% / 유지 '+r.hold.toFixed(2)+'%':'표본 없음'));
  const details=fold(term,'47개 지표별 사용 일정과 최근 근거');
  details.ontoggle=()=>{
   if(!details.open||details.childElementCount>1)return;
   const ref=Object.values(usage).filter(v=>!v.active&&v.reference).length;
   el(details,'strong','직접 '+used.length+' · 참고만 '+ref+' · 전부 보류 '+(trackerDefinitions.length-used.length-ref));
   el(details,'small','참고는 비교 사례 부족 · 보류는 사용 가능한 관측 쌍 없음 · 한 일정 안에서도 발행일마다 역할이 달라질 수 있음');
   for(const {id,label} of trackerDefinitions){
    const {min,max,active,reference,latest:v}=usage[id];
    el(details,'p',label+' · '+(active?'직접 '+active+'개 일정 (일정당 '+min+'~'+max+'회)':'직접 없음')+(reference?' · 참고 '+reference+'개 일정':active?'':' · 전부 보류'));
    if(v)el(details,'small',v.asOf+' 기준 · '+v.source+' · '+v.date+' 관측'+(v.published?' · '+v.published+' 사용 가능':'')+' · '+(v.estimated?'추정':'보고'));
   }
  };
 }
}

function showCpi(panel){
 const box=fold(panel,'미국 소비자물가 · 전체·근원 CPI 발표판과 저장값 대조');
 el(box,'small','BLS 비계절조정 전년 대비 보고값 · 2022년 1월~2026년 12월 발표 · 1.5 및 보관 지수로 계산한 전년비와 비교. 방향은 반올림 전 저장값을 사용합니다.');
 for(const [i,label] of ['전체','근원'].entries()){
  const available=cpiEditions.filter(v=>v.checks[i]);
  const pairs=available.filter(v=>v.checks[i].savedDirection!=null);
  const changed=pairs.filter(v=>v.checks[i].publishedDirection!==v.checks[i].savedDirection);
  el(box,'p',label+' · 소수 첫째 자리 일치 '+available.length+'개월 · 반올림 시 방향 변화 '+changed.length+'/'+pairs.length+'쌍');
  el(box,'small',changed.map(v=>v.period).join(' · '));
 }
 el(box,'small','2025년 10월 지수 누락으로 2026년 10월 전년비와 11월 방향은 보류합니다. 공백 전후를 연결하지 않습니다.');
 const history=fold(box,'관측월별 수치와 출처');
 history.ontoggle=()=>{
  if(!history.open||history.childElementCount>1)return;
  for(const v of [...cpiEditions].reverse()){
   const row=el(history,'p',v.period+' 관측 · '+v.day+' 발표');
   for(const [i,x] of v.checks.entries()){
    const label=i?'근원':'전체';
    el(row,'small',label+(x?' 보고 '+x.reported.toFixed(1)+'% · 지수로 계산 '+x.saved.toFixed(6)+'%'+
     (x.savedDirection==null?' · 방향 보류':x.publishedDirection!==x.savedDirection?' · 반올림 시 방향 변화':''):' · 전년비 미발표'));
   }
   for(const [title,url] of [['재게시 출처 ↗ ',v.source],['BLS ↗',v.url]])if(url){
    const link=el(row,'a',title);
    link.href=url;link.target='_blank';link.rel='noopener noreferrer';
   }
  }
 };
}

function showPpi(panel){
 const comparable=ppiEditions.filter(x=>x.saved!==null);
 const diff=comparable.filter(x=>x.saved!==x.reported);
 const box=fold(panel,'미국 생산자물가 · 발표판 대조 '+comparable.length+'개월 중 '+diff.length+'개월 차이');
 el(box,'small','BLS 최종수요 전체 전년 대비 · 2022년 1월~2026년 12월 발표 · correlation-forecast 및 2026년 하반기 공개 재게시 보고값과 기존 저장 계열 비교. 2024년까지 macro-dashboard의 발표 날짜와 전월 대비 수치를 대조했습니다. 이후에는 proj-price-discovery 공개 달력 또는 저장 발표일과 대조했습니다. 전년 대비 최초 공표값은 독립 검증 전으로 참고만 합니다.');
 el(box,'small','기존 저장 계열은 수정치가 포함될 수 있어 발표 당시 값으로 간주하지 않습니다. 근원 지표는 제외합니다.');
 const pairs=ppiEditions.filter(v=>v.direction);
 const disputed=pairs.filter(v=>v.direction.reported!==v.direction.saved);
 el(box,'small','연속 두 달의 전년 대비 상승률 변화 방향 · '+pairs.length+'쌍 중 '+disputed.length+'쌍 불일치 · '+disputed.map(v=>v.period).join(' / '));
 box.ontoggle=()=>{
  if(!box.open||box.querySelector('a'))return;
  for(const v of ppiEditions){
   const row=el(box,'p',v.period+' · 발표판 '+v.reported+'% · '+(v.saved===null?'기존 비교 보류':('저장 '+v.saved+'%'+(v.saved===v.reported?' · 일치':' · 차이')))+' · ');
   if(v.direction){
    const label=x=>['하락','보합','상승'][x+1];
    el(row,'small','전월 대비 상승률 변화 · 발표판 '+label(v.direction.reported)+' / 저장 '+label(v.direction.saved));
   }
   if(v.calendarMatch!==undefined)el(row,'small',v.calendarMatch?'공개 달력·저장 발표일 일치':'저장 발표일만 일치 · 별도 달력 미확인');
   if(v.source){
    const ref=el(row,'a','재게시 출처 ↗ ');
    ref.href=v.source;ref.target='_blank';ref.rel='noopener noreferrer';
   }
   const link=el(row,'a','BLS '+v.day+(v.report?' '+v.report:''));
   link.href=v.url;link.target='_blank';link.rel='noopener noreferrer';
  }
 };
}

function showConsecutive(panel,symbol,asOf){
 const series=consecutiveStudy[symbol];
 if(!series?.every(p=>p.asOf===asOf))return;
 const detail=fold(panel,'기간별 연속 만기 · 겹치지 않는 구간 모의평가');
 el(detail,'small',asOf+'부터 각 기간만큼 거슬러 평가 · 연 1회 표본 포함 · 기간 간 합산 및 실제 성과 반영 제외');
 const combined=Object.values(consecutiveStudy).flat();
 const ids=trackerDefinitions.map(d=>d.id);
 const direct=ids.filter(id=>combined.some(p=>p.direct[id]));
 const reference=ids.filter(id=>!direct.includes(id)&&combined.some(p=>p.reference[id]));
 el(detail,'strong','두 지수·전 기간 누적 · 직접 '+direct.length+'종 · 참고 전용 '+reference.length+'종 · 보류 '+(ids.length-direct.length-reference.length)+'종');
 el(detail,'small','2014년 1월부터 미국 최종수요 PPI와 식품·에너지 제외 대안의 전년동월비를 비교합니다. BLS 발표 목록 재게시와 FRED 빈티지 날짜를 대조했습니다. 수정된 보고 지수로 계산한 사후 추정이며 실제 발행과 구분합니다.');
 showPpi(detail);
 showCpi(detail);
 for(const p of series){
  const term=fold(detail,periodLabel(p.h)+' · 방향 적중 '+p.hits+'/'+p.n+'건 · 오차 '+p.error+'%');
  el(term,'p','항상 상승 '+p.up+'건 · 유지 오차 '+p.hold+'% · 하락 적중 '+p.fallHits+'/'+p.falls+'건');
  el(term,'small',p.first+' ~ '+p.last+' · 산출 보류 '+(p.scheduled-p.n)+'건 · 1.5 및 보관 지수 보고 종가');
  for(const [id,label] of [['ppi_headline','전체 PPI'],['ppi_core','근원 PPI 대안']]){
   const d=p.direct[id]??0,r=p.reference[id]??0;
   const last=p.latest[id];
   el(term,'small',label+' · 직접 '+d+'건 · 참고 '+r+'건 · 보류 '+(p.n-d-r)+'건'+
    (last?' · 최근 직접 '+last.asOf+' 기준 · '+last.source+' '+last.date+' 관측 · '+last.published+' 발표':' · 최소 비교 건수 미달'));
  }
  const usage=caseStudy[symbol]?.find(v=>v.h===p.h&&v.asOf===asOf&&v.n===p.n);
  if(usage){
   const trace=fold(term,'v3 과거 사례 사용 · 중복 제외 '+usage.distinct+'건');
   el(trace,'p','전망 '+p.n+'건에서 과거 사례를 총 '+usage.total+'회 사용 · 해당 전망의 방향 입력 전부 비교 '+usage.all+'회');
   el(trace,'small','앞선 전망과 같은 사례를 다시 쓴 전망 '+usage.repeatOrigins+'건 · 한 사례 최대 '+usage.max+'회 사용');
   el(trace,'small','같은 기간에서 패턴 시작·종료와 이후 만기가 모두 같은 경우만 중복으로 셉니다. 일부만 겹친 사례는 별개이며 성과 표본에 더하지 않습니다.');
  }
  const c=p.comparison;
  for(const comparison of [p.nine,c]){
   if(comparison?.n)showRanking(term,comparison,p.n);
  }
  function showRanking(term,c,total){
   const rank=fold(term,c.scores.length+'개 후보 공통 만기 '+c.n+'건 · 오차 순위');
   el(rank,'small',c.first+' ~ '+c.last+' · v3 산출 '+total+'건 중 전 후보가 산출된 경우만 비교 · 표본 간 합산 제외');
   el(rank,'small','평균 절대 오차율이 낮은 순 · 동률은 방향 적중 수 우선 · 공통 만기 종가 유지 '+c.hold+'% · 기본 모델 자동 변경 없음');
   el(rank,'small','같은 만기에서 항상 상승 적중 '+c.up+'건 · 하락 '+c.falls+'건');
   const matched=matchedLeaders(c);
   if(matched){
    const names=rows=>rows.map(v=>models[v.id]).join(' · ');
    el(rank,'strong','같은 '+c.n+'건에서 기존 5개 중 선두 '+names(matched.prior)+' → 9개 중 선두 '+names(matched.best));
    el(rank,'small','후보 확대 후 선두 오차 감소 '+matched.errorGain+'%p · 적중 수 변화 '+(matched.hitChange>0?'+':'')+matched.hitChange+'건 · 사후 비교');
    el(rank,'small','항상 상승 적중 수와 종가 유지 오차를 동시에 앞선 후보 · '+(names(matched.superior)||'없음'));
   }
   const balanced=balancedRanks(c);
   if(balanced)el(rank,'small','균형 적중률은 상승·하락 각각의 적중률을 절반씩 반영합니다. 항상 상승 기준 50% · 하락 표본이 적으면 순위 변동이 큽니다.');
   for(const v of c.scores){
    const place=c.scores.findIndex(x=>x.error===v.error&&x.hits===v.hits)+1;
    el(rank,'p',place+'위 '+models[v.id]+' · 오차 '+v.error+'% · 방향 적중 '+v.hits+'/'+c.n+'건 · 하락 적중 '+v.fallHits+'/'+c.falls+'건');
    const b=balanced?.get(v.id);
    if(b)el(rank,'small','균형 적중률 '+b.percent+'% · '+b.place+'위 · 상승 적중 '+b.riseHits+'/'+c.up+'건');
    if(v.available!=null){
     const labels=v.inputs?.map(id=>id==='gold'?'금 선물(47종 외 보조 입력)':trackerDefinitions.find(d=>d.id===id).label).join(' · ');
     el(rank,'small','v3 산출일 중 '+v.available+'건 산출 · '+(labels?'직접 입력 '+labels:'직접 입력은 아래 지표별 사용 횟수 참고'));
    }
   }
   const a=c.prior;
   if(a?.n){
    const review=fold(rank,'당시 오차 1위의 다음 전망 · '+a.hits+'/'+a.n+'건 적중');
    el(review,'small',a.first+' ~ '+a.last+' · 앞선 공통 만기 5건부터 누적 오차율 평균으로 선정 · 동률은 적중 수 우선 · 공동 1위 '+a.tied+'건 제외');
    el(review,'p','오차 '+a.error+'% / 종가 유지 '+a.hold+'% · 항상 상승 적중 '+a.up+'건 · 하락 적중 '+a.fallHits+'/'+a.falls+'건');
    el(review,'small',a.selected.map(v=>models[v.id]+' '+v.n+'회').join(' · '));
   }
  }
  const roles=fold(term,'지표별 사용 횟수 · 누적 직접 '+Object.keys(p.direct).length+'종');
  roles.ontoggle=()=>{
   if(!roles.open||roles.childElementCount>1)return;
   for(const {id,label} of trackerDefinitions){
    const d=p.direct[id]??0,r=p.reference[id]??0;
    el(roles,'p',label+' · 직접 '+d+' · 참고 '+r+' · 보류 '+(p.n-d-r));
    for(const group of [p.nine,c]){
     if(!group?.n)continue;
     const used=group.direct[id]??0,ref=group.reference[id]??0;
     el(roles,'small',group.scores.length+'개 후보 공통 만기 중 v3 · 직접 '+used+' · 참고 '+ref+' · 보류 '+(group.n-used-ref));
    }
    const x=p.latest[id],y=p.nearest[id];
    const describe=v=>v.asOf+' 기준 · '+v.source+' · '+v.date+' 관측'+(v.published?' · '+v.published+' 사용 기준':'')+' · '+(v.estimated?'추정':'보고');
    if(x)el(roles,'small','최근 직접 · '+describe(x));
    else if(d)el(roles,'small','지수 기준가 · '+p.asOf+'까지 보관 종가 사용');
    if(y)el(roles,'small','참고 · 비교 '+y.comparable+'건 / 필요 '+y.minimum+'건 · '+describe(y));
    if(d+r<p.n)el(roles,'small','보류 · 당시 비교 가능한 관측 쌍 없음'+(!d&&!r?' · '+archiveRequirement(id):''));
   }
  };
 }
}

function showIndependent(panel,study){
 const detail=fold(panel,'기간별 독립 평가 · 다른 기간의 누락과 무관하게 집계');
 el(detail,'small','240거래일 간격의 같은 만기 일정에서 해당 기간 전망만 있으면 평가합니다. 공통 표본을 포함하므로 두 결과를 합산하지 않습니다.');
 for(const p of study.independent){
  const term=fold(detail,periodLabel(p.h)+' · 방향 적중 '+p.hits+'/'+p.n+'건 · 오차 '+p.error+'%');
  el(term,'p','항상 상승 '+p.up+'건 · 종가 유지 오차 '+p.hold+'% · 하락 적중 '+p.fallHits+'/'+p.falls+'건');
  el(term,'small','공통 평가에서 빠진 만기 '+p.extra.length+'건 · 해당 기간 산출 보류 '+(study.scheduled-p.n)+'건');
  const dips=p.paths.filter(v=>v.firstBelow);
  const recovered=dips.filter(v=>v.firstRecovery);
  const relapsed=recovered.filter(v=>v.firstRelapse);
  const path=fold(term,'만기 전 기준가 하회 '+dips.length+'건 · 회복 '+recovered.length+'건 · 재하회 '+relapsed.length+'건');
  el(path,'small','발행 기준가로 비교 · 만기일 제외 · 재하회 후 만기에도 기준 미만 '+relapsed.filter(v=>v.declined).length+'건');
  path.ontoggle=()=>{
   if(!path.open||path.querySelector('p'))return;
   for(const v of [...p.paths].reverse()){
    el(path,'p',v.from+' → '+v.date+' · 기준 미만 '+v.belowDays+'거래일 · 만기 '+(v.declined?'기준 미만':'기준 이상'));
    if(v.firstBelow)el(path,'small','첫 하회 '+v.firstBelow+(v.firstRecovery?' · 첫 회복 '+v.firstRecovery:' · 만기 전 회복 없음')+(v.firstRelapse?' · 첫 재하회 '+v.firstRelapse:''));
   }
  };
  for(const v of p.extra){
   const row=fold(term,v.from+' → '+v.date+' · '+(v.hit?'적중':'미적중')+' · 오차 '+v.error+'% / 유지 '+v.hold+'%');
   row.ontoggle=()=>{
    if(!row.open||row.childElementCount>1)return;
    const direct=new Map(v.inputs.map(r=>[r.id,r]));
    el(row,'strong','직접 '+direct.size+' · 참고 '+v.reference.length+' · 보류 '+(trackerDefinitions.length-direct.size-v.reference.length));
    for(const {id,label} of trackerDefinitions){
     const x=direct.get(id);
     if(x)el(row,'p',label+' · 직접 · '+x.source+' · '+x.date+' 관측'+(x.published?' · '+x.published+' 사용 기준':'')+' · '+(x.estimated?'추정':'보고'));
     else{
      const s=v.short.find(x=>x.id===id);
      if(s){
       el(row,'p',label+' · 참고 · 비교 '+s.comparable+'건 / 필요 '+s.minimum+'건');
       el(row,'small',s.source+' · '+s.date+' 관측'+(s.published?' · '+s.published+' 사용 기준':'')+' · '+(s.estimated?'추정':'보고'));
      }else el(row,'small',label+' · 보류 · 당시 비교 가능한 관측 쌍 없음 · '+archiveRequirement(id));
     }
    }
   };
  }
  const roles=fold(term,'직접 사용 이력 '+Object.keys(p.direct).length+'/47개 · 기간별 입력 횟수');
  roles.ontoggle=()=>{
   if(!roles.open||roles.childElementCount>1)return;
   el(roles,'small','참고는 같은 자료의 비교 수 부족 · 보류는 당시 사용 가능한 관측 쌍 없음');
   for(const {id,label} of trackerDefinitions){
    const used=p.direct[id]??0,ref=p.reference[id]??0;
    el(roles,'p',label+' · 직접 '+used+' · 참고 '+ref+' · 보류 '+(p.n-used-ref));
    if(!used&&!ref)el(roles,'small',archiveRequirement(id));
   }
  };
 }
}

function showCalendar(host,study,symbol){
 const panel=fold(host,'트래커 방향 합의 v3 · 네 기간 공통 만기 '+study.periods[0].n+'건 · 장기 모의');
 el(panel,'small',study.from+' ~ '+study.asOf+' · 240거래일마다 만기 고정 · 각 기간 시작일까지의 보관 자료와 1.5 보고 종가로 재현한 추정');
 el(panel,'small','같은 만기를 네 번 합산하지 않음 · 기간별 기준 종가가 다름 · 실제 발행과 순위에 미반영');
 el(panel,'small','S&P 500 선행 P/E는 주간 비교 사례가 부족하면 한 달을 건너뛴 월별 추정으로 다시 비교합니다. 한 전망에 서로 다른 출처나 주기를 섞지 않습니다.');
 showIndependent(panel,study);
 showConsecutive(panel,symbol,study.asOf);
 showAnnual(panel,study.annual);
 if(shiftedStudy[symbol]?.every(p=>p.runs[0].asOf===study.asOf))showShifted(panel,shiftedStudy[symbol]);
 const skipped=fold(panel,'네 기간 공통 평가 제외 '+study.skipped.length+'건 · 기간별 사유');
 for(const v of study.skipped)for(const r of v.missing)
  el(skipped,'small',v.date+' 공통 평가 제외 · '+r.date+' 기준 '+periodLabel(r.h)+' · '+(r.cases<r.minimum?'유사사례 '+r.cases+'건 / 필요 '+r.minimum+'건':'직접 입력 '+r.inputs+'개 · 지표군 '+r.groups+'개'));
 for(const p of study.periods){
  if(!p.n)continue;
  const item=fold(panel,periodLabel(p.h)+' · 방향 적중 '+p.hits+'/'+p.n+'건 · 오차 '+p.error+'%');
  el(item,'small','상승 예상 적중 '+p.up+'건 · 종가 유지 오차 '+p.hold+'% · '+(p.falls?'하락 적중 '+p.fallHits+'/'+p.falls+'건':'하락 표본 없음'));
  const roles=fold(item,'직접 입력 '+Object.keys(p.direct).length+'/47개 · 기간별 역할');
  roles.ontoggle=()=>{
   if(!roles.open||roles.querySelector('p'))return;
   el(roles,'small','기준 지수 포함 · 참고는 비교 이력 부족 · 보류는 관측 쌍 부재');
   for(const d of trackerDefinitions){
    const n=p.direct[d.id]??0,ref=p.reference[d.id]??0;
    el(roles,'p',d.label+' · 직접 입력 '+n+'건 · 참고 '+ref+'건 · 보류 '+(p.n-n-ref)+'건');
    const a=p.latest[d.id],b=p.nearest[d.id];
    if(!n&&!ref)el(roles,'small',archiveRequirement(d.id));
    if(n&&!a)el(roles,'small','기준 지수 · 1.5 및 보관 종가 보고 · 최근 기준일 '+p.cases.at(-1).from);
    for(const v of [a,b])if(v){
     const label=v===a?'최근 직접 입력':'참고 중 최소 기준에 가장 근접 · 비교 '+v.comparable+'건 / 필요 '+v.minimum+'건';
     el(roles,'small',label+' · '+v.asOf+' 기준 · '+v.source+' · '+v.date+' 관측'+(v.published?' · '+v.published+' 사용 가능일':'')+' · '+(v.estimated?'추정':'보고'));
    }
   }
  };
  const trail=fold(item,'기준일별 만기 대조');
  for(const v of [...p.cases].reverse())el(trail,'small',v.from+' → '+v.date+' · '+(v.hit?'적중':'미적중')+' · 절대 오차율 '+v.error+'% / 종가 유지 '+v.hold+'%');
 }
}

export function leaderPanel(host,symbol,rows,market,archiveGaps={}){
 showOutlook(host,symbol,rows.at(-1).date,archiveGaps);
 const archive=factorArchive[symbol];
 if(archive&&rows.at(-1)?.date>=archive.asOf){
  const panel=fold(host,'금 선물 보관 이력으로 확장한 네 모델 · 사후 모의');
  el(panel,'small',archive.from+' → '+archive.asOf+' · 2,880거래일 · 공통 만기 평균 절대 오차율 순 · 실제 발행과 기본 순위에 미반영');
  el(panel,'p','금 선물은 47개 밖 보조 자료 · GC=F 재게시 보고 종가 중 교차 확인 '+factorArchive.accepted+'일 · 1.5와 출처가 다른 구간 양 끝은 비교 제외 · 과거 판본으로 재현한 추정치');
  for(const v of archive.periods){
   const detail=fold(panel,periodLabel(v.h)+' · 공통 만기 '+v.n+'건');
   if(v.n){
    el(detail,'small','종가 유지 오차 '+v.hold+'% · 동률은 방향 적중 건수 순');
    for(const [i,row] of v.scores.entries())el(detail,'p',(i+1)+'위 '+models[row.id]+' · 오차 '+row.error+'% · 방향 적중 '+row.hits+'/'+v.n+'건 · 하락 적중 '+row.fallHits+'/'+v.falls+'건');
   }
   const c=v.comparison;
   if(c?.n){
    const nine=fold(detail,'지수 모델과 v3 포함 · 아홉 후보 공통 만기 '+c.n+'건');
    el(nine,'small','평균 절대 오차율 순 · 종가 유지 '+c.hold+'% · 동률은 방향 적중 순 · 기관 목표는 고정 만기 별도 검증');
    if(c.falls&&c.scores.every(r=>r.fallHits===0))
     el(nine,'strong','주의 · 하락 '+c.falls+'건을 아홉 후보 모두 놓쳤습니다.');
    if(c.scores.every(r=>!r.audit.calls&&!r.audit.flat))
     el(nine,'small','아홉 후보 모두 전 구간에서 상승을 예상했습니다. 방향 적중 건수는 항상 상승으로 예상했을 때와 같습니다.');
    for(const [i,r] of c.scores.entries()){
     const card=el(nine,'article');
     el(card,'strong',(i+1)+'위 '+models[r.id]+' · 오차 '+r.error+'%');
     el(card,'p','방향 적중 '+r.hits+'/'+c.n+'건 · 하락 적중 '+r.fallHits+'/'+c.falls+'건');
     const a=r.audit;
     const diagnostic=fold(card,'하락 예상 '+a.calls+'건 · 빗나간 하락 예상 '+(a.calls-r.fallHits)+'건');
     el(diagnostic,'small',balanceLabel({...a,down:c.falls,downHits:r.fallHits}));
     if(c.falls){
      el(diagnostic,'p','실제로 하락한 '+c.falls+'구간 중 과거 하락 사례 없음 '+a.none+'건 · 0% 초과 절반 미만 '+a.minority+'건 · 절반 이상 '+(c.falls-a.none-a.minority)+'건');
      el(diagnostic,'small','하락 구간에서 과거 하락 사례의 최대 비중 '+(100*a.peak).toFixed(1)+'% · '+(r.id==='consensus'?'v3 지표 가중 적용':'사례 수 기준'));
     }
     el(card,'small','종가 유지보다 오차가 작은 경우 '+r.better+'/'+c.n+'건');
    }
    const prior=priorArchive[symbol].periods.find(p=>p.h===v.h);
    const past=prior?.comparison;
    if(past?.n&&prior.asOf===archive.from){
     const history=fold(nine,'이전 구간 추가 · 비중복 공통 만기 '+(c.n+past.n)+'건');
     el(history,'small',prior.from+' → '+prior.asOf+' · 이전 '+past.n+'건 + 기준 '+c.n+'건 · 앞당긴 구간은 중복으로 제외');
     el(history,'p','이전 구간 종가 유지 오차 '+past.hold+'% · 하락 '+past.falls+'건 · 기준 구간 하락 '+c.falls+'건');
     const combined=pooledStudy(symbol,v.h);
     el(history,'small','비중복 만기 수로 가중한 평균 절대 오차율 추정 순 · 종가 유지 '+combined.hold+'% · 동률은 방향 적중 순');
     const previous=past.scores.filter(r=>windowRank(past,r.id)<=3).sort((a,b)=>windowRank(past,a.id)-windowRank(past,b.id));
     el(history,'p','이전 구간 오차 상위 3위 이내 후보의 기준 구간 순위 · '+previous.map(r=>models[r.id]+' '+windowRank(c,r.id)+'위').join(' · '));
     const balanced=combined.scores.map(r=>({...r,n:combined.n,falls:combined.falls}))
      .map(r=>({...r,split:directionSplit(r)})).filter(r=>r.split)
      .sort((a,b)=>b.split.rate-a.split.rate||a.error-b.error);
     if(balanced.length){
      const directions=fold(history,'하락과 상승·보합을 같은 비중으로 비교');
      el(directions,'small','각 구간 적중률을 절반씩 반영한 사후 모의 순위 · 동률은 오차가 작은 순 · 발행 순위와 별도');
      for(const [i,r] of balanced.entries()){
       el(directions,'strong',(i+1)+'위 '+models[r.id]+' · 전체 적중률 '+(100*r.hits/r.n).toFixed(1)+'%');
       el(directions,'p',splitLabel(r));
      }
     }
     const weaker=combined.scores.filter(r=>Number.isFinite(combined.fallHold)&&r.error<combined.hold&&r.fallError>combined.fallHold);
     if(weaker.length)el(history,'p','종가 유지보다 전체 오차는 작지만 하락 시 오차가 큰 후보 '+weaker.length+'개 · '+weaker.map(r=>models[r.id]).join(' · '));
     for(const score of combined.scores){
      const r=past.scores.find(s=>s.id===score.id);
      const now=c.scores.find(s=>s.id===r.id);
      el(history,'strong',windowRank(combined,r.id)+'위 '+models[r.id]+' · 합산 오차 '+score.error+'% · 이전 '+windowRank(past,r.id)+'위 → 기준 '+windowRank(c,r.id)+'위');
      el(history,'small','이전 오차 '+r.error+'% · 방향 적중 '+r.hits+'/'+past.n+'건 · 하락 적중 '+r.fallHits+'/'+past.falls+'건');
      el(history,'p','두 구간 합계 · 방향 적중 '+(r.hits+now.hits)+'/'+(past.n+c.n)+'건 · 하락 적중 '+(r.fallHits+now.fallHits)+'/'+(past.falls+c.falls)+'건');
      if(Number.isFinite(score.fallError))el(history,'small','하락 '+combined.falls+'건 평균 절대 오차율 '+score.fallError+'% / 종가 유지 '+combined.fallHold+'%');
     }
     const audit=fold(history,'이전 구간 v3 지표별 사용 횟수');
     for(const [id,name] of [['dow','다우'],['nasdaq','나스닥 종합']]){
      const a=priorArchive.early[id];
      el(audit,'small',name+' · '+a.from+' ~ '+a.through+' 공개 재게시 보고 종가 · 판본 대조 일치 '+a.used+'일 · 연속 '+a.pairs+'쌍 · 소수 둘째 자리 불일치 제외');
     }
     const oil=priorArchive.early.wti;
     if(oil)el(audit,'small','WTI 선물 CL=F · '+oil.from+' ~ '+oil.through+' · Yahoo Finance 재게시 보고 종가 '+oil.used+'일 · 연속 '+oil.pairs+'쌍 · 두 종가 판본과 수정종가 대조 · 방향은 사후 추정');
     const yieldHistory=priorArchive.early.us10y;
     if(yieldHistory)el(audit,'small','미국 10년물 TNX · '+yieldHistory.from+' ~ '+yieldHistory.through+' · 공개 재게시 보고 금리 · 세 판본 대조 '+yieldHistory.used+'일 · 연속 '+yieldHistory.pairs+'쌍 · 소수 셋째 자리 기준 · 방향은 사후 추정');
     el(audit,'small','참고는 비교 이력 부족 · 보류는 관측 쌍 또는 보관 자료 부족');
     for(const {id,label} of trackerDefinitions){
      const used=past.usage[id]??0,ref=past.short[id]??0;
      el(audit,'p',label+' · 직접 '+used+' / 참고 '+ref+' / 보류 '+(past.n-used-ref));
     }
    }
    const alt=shiftedArchive[symbol].periods.find(p=>p.h===v.h);
    const other=alt?.comparison;
    if(other?.n){
     const check=fold(nine,'평가 시작일을 '+v.h/2+'거래일 앞당긴 순위 · '+other.n+'건');
     el(check,'small',alt.from+' → '+alt.asOf+' · 각 만기까지 같은 길이로 이동 · 기존 평가와 겹쳐 합산 제외 · 종가 유지 오차 '+other.hold+'%');
     const compare=other.scores.map(s=>({id:s.id,margins:holdMargins(c,other,s.id)}));
     const stable=compare.filter(bothBetter);
     el(check,'strong','두 구간 모두 종가 유지보다 평균 오차가 작은 후보 '+stable.length+'/'+compare.length+'개');
     el(check,'small',stable.map(v=>models[v.id]).join(' · '));
     for(const s of other.scores){
      const a=windowRank(c,s.id),b=windowRank(other,s.id);
      el(check,'strong',models[s.id]+' · 기준 '+a+'위 / 앞당긴 구간 '+b+'위');
      el(check,'small',marginText(compare.find(v=>v.id===s.id)));
      el(check,'p','오차 '+s.error+'% · 방향 적중 '+s.hits+'/'+other.n+'건 · 하락 적중 '+s.fallHits+'/'+other.falls+'건');
     }
     const inputs=fold(check,'두 평가 구간에서 v3가 사용한 47개 지표 대조');
     const counts=(sample,id)=>{
      const used=sample.usage[id]??0,ref=sample.short[id]??0;
      return '직접 '+used+' · 참고 '+ref+' · 보류 '+(sample.n-used-ref);
     };
     el(inputs,'small','참고는 비교 이력 부족 · 보류는 사용 가능한 관측 쌍이나 보관 자료 없음 · 기준 지수 포함');
     for(const {id,label} of trackerDefinitions){
      el(inputs,'strong',label);
      el(inputs,'small','기준 '+counts(c,id));
      el(inputs,'small','앞당긴 구간 '+counts(other,id));
     }
    }
    const direct=fold(nine,'공통 표본의 v3 직접 입력 '+Object.keys(c.usage).length+'/47개');
    el(direct,'small','기준 지수 포함 · 각 전망 기준일에 직접 사용된 횟수 · 전체 기간 누적');
    for(const {id,label} of trackerDefinitions){
     const used=c.usage[id]??0,reference=c.short[id]??0;
     el(direct,'p',label+' · 직접 '+used+' / 참고 '+reference+' / 보류 '+(c.n-used-reference));
    }
    el(direct,'small','참고는 관측 쌍이 있으나 비교 이력 부족 · 보류는 해당 시점에 쓸 수 있는 관측 쌍이나 보관 자료 없음');
   }
   const coverage=fold(detail,'최근 720거래일 · 1.5 단독과 보관 이력 추가 비교');
   for(const row of v.usage){
    const labels=trackerDefinitions.filter(d=>row.inputs.includes(d.id)).map(d=>d.label);
    el(coverage,'strong',models[row.id]+' · 산출 '+row.primary+' → '+row.extended+'건 / '+720/v.h+'건');
    el(coverage,'small','전체 구간 '+row.total+'건 · '+(row.total?'직접 입력 '+labels.join(', ')+' · 보조 금 선물':'비교 사례 부족'));
   }
  }
 }
 if(leaderReplay.asOf===study.asOf&&rows.at(-1).date>=study.asOf){
  const history=fold(host,'각 예측일에 다시 고른 기간별 1위 · 사후 모의');
  el(history,'small',leaderReplay.from+' ~ '+leaderReplay.asOf+' · 1.5 Yahoo Finance 보고 종가 기반 추정 · 발표 당시 판본은 미확인 · 실제 발행 및 순위 배점 제외');
  el(history,'small','직전 720거래일 중 만기가 끝난 표본만으로 순위를 계산하고 다음 구간에서 검증했습니다. 공동 1위와 산출 불가 구간은 제외합니다.');
  for(const v of leaderReplay[symbol]){
   const row=el(history,'article');
   el(row,'strong',periodLabel(v.h)+' · 비중복 방향 적중 '+v.hits+'/'+v.n+'건 · 항상 상승 예상 시 '+v.up+'건');
   if(v.n)el(row,'p','평균 절대 오차율 '+v.error+'% / 종가 유지 '+v.hold+'% · 종가 유지보다 큰 오차 '+v.losses+'건');
   el(row,'small','후보 없음 '+v.held+'건 · 공동 1위 '+v.ties+'건'+(v.n<5?' · 표본 부족으로 우열 판단 보류':''));
   const detail=fold(row,'선택 모델과 직접 입력 '+Object.keys(v.usage).length+'/47개');
   el(detail,'p',Object.entries(v.wins).map(([id,n])=>models[id]+' '+n+'건').join(' · '));
   for(const d of trackerDefinitions)if(v.usage[d.id])el(detail,'small',d.label+' · '+v.usage[d.id]+'/'+v.n+'건 직접 입력');
   const shifted=leaderReplay.rolling[symbol].find(r=>r.h===v.h);
   if(shifted?.n)el(row,'small','20거래일 간격 별도 모의 · 기간 중복으로 합산 제외 · 방향 '+shifted.hits+'/'+shifted.n+'건 · 항상 상승 예상 시 '+shifted.up+'건 · 오차 '+shifted.error+'% / 종가 유지 '+shifted.hold+'%');
  }
 }
 const calendar=commonStudy[symbol];
 if(calendar&&calendar.asOf===study.asOf&&rows.at(-1).date>=calendar.asOf)showCalendar(host,calendar,symbol);
 for(const primary of dailyInputs[symbol]??[]){
  if(primary.through!==study.asOf||rows.at(-1).date<primary.through)continue;
  showBlocks(host,symbol,primary.h);
  showWeights(host,symbol,primary.h);
  showHistoryDepth(host,symbol,primary.h,rows.length);
  const inputs=fold(host,'트래커 방향 합의 v3 · '+periodLabel(primary.h)+' · 최근 240거래일 입력');
  el(inputs,'small',primary.from+' ~ '+primary.through+' · 1.5 저장 종가와 보관 지표로 매일 재현한 추정 · 기간이 겹쳐 성과와 순위 집계에서 제외');
  if(primary.mature?.lastMaturity===primary.through)showMatureInputs(inputs,primary.mature,primary.h);
  const extra=primary.extended;
  if(extra&&extra.from===primary.from&&extra.through===primary.through){
   const pe=extra.usage.sp500_forward_pe;
   if(pe?.editions?.length)el(inputs,'small','장기 이력으로 매일 산출한 S&P 500 선행 P/E 직접 입력 '+pe.n+'일 · 발행 기준일 수이며 만기 평가 건수와 별도 · 월별 자료는 다음 한 달 제외');
   const runs=startStudy[symbol]?.[primary.h];
   if(runs&&startStudy.asOf===primary.through){
    const starts=fold(inputs,'v3 장기 검증 · 시작점 '+runs.length+'개 · 하락 시 오차 비교');
    el(starts,'small',runs[0].from+' ~ '+startStudy.asOf+' · 장기 보관 지수와 1.5 보고 종가로 재현한 사후 추정 · 20거래일씩 이동 · 각 시작점 안에서 만기 비중복 · 시작점끼리는 기간이 겹쳐 합산 제외');
    el(starts,'strong','종가 유지보다 평균 오차가 큰 경우 · 전체 '+runs.filter(r=>r.n&&r.error>r.hold).length+'개 · 하락 시 '+runs.filter(r=>r.falls&&r.fallError>r.fallHold).length+'개');
    el(starts,'p','하락을 한 번도 맞히지 못한 시작점 '+runs.filter(r=>r.falls&&!r.fallHits).length+'개 · 발행 순위에 미반영');
    for(const v of runs){
     const item=fold(starts,v.from+' 시작 · 하락 적중 '+v.fallHits+'/'+v.falls+'건');
     el(item,'small',v.through+'까지 · 산출 '+v.n+'/'+v.scheduled+'건 · 방향 적중 '+v.hits+'건 / 단순 상승 예상 적중 '+v.up+'건');
     if(v.n)el(item,'p','평균 절대 오차율 '+v.error+'% / 종가 유지 '+v.hold+'%');
     if(v.falls)el(item,'p','하락 시 오차 '+v.fallError+'% / 종가 유지 '+v.fallHold+'%');
     for(const x of v.declines)el(item,'small',x.date+' → '+x.through+' · 하락 '+(x.hit?'적중':'미적중'));
     const roles=fold(item,'직접 입력 '+Object.keys(v.direct).length+'/47개 · 역할별 횟수');
     roles.ontoggle=()=>{
      if(!roles.open||roles.querySelector('p'))return;
      el(roles,'small','기준 지수 포함 · 참고는 비교 이력 부족 · 보류는 관측 쌍 부재');
      for(const d of trackerDefinitions){
       const direct=v.direct[d.id]??0,ref=v.ref[d.id]??0;
       el(roles,'p',d.label+' · 직접 입력 '+direct+'건 · 참고 '+ref+'건 · 보류 '+(v.n-direct-ref)+'건');
      }
     };
    }
   }
   const studyPanel=fold(inputs,'720거래일 고정 간격 · 1.5 보류 '+primary.heldStudy.held+'건 중 장기 이력 대조');
   el(studyPanel,'small',study.from+' ~ '+study.asOf+' · '+primary.h+'거래일 간격 · 1.5 Yahoo Finance 보고 종가와 v3 사후 추정 · 아래 매일 재현한 결과와 별도 집계');
   const sample=primary.heldStudy;
   showRestored(studyPanel,sample);
   const roles=fold(studyPanel,'추가 산출분의 지표 역할 · 직접 입력 '+Object.keys(sample.usage).length+'/47개');
   el(roles,'small','기준 지수 포함 · 참고는 비교 이력 부족 · 보류는 해당 기준일에 사용 가능한 관측 쌍 없음');
   roles.ontoggle=()=>{
    if(!roles.open||roles.querySelector('p'))return;
    for(const d of trackerDefinitions){
     const used=sample.usage[d.id]??0,ref=sample.reference[d.id]??0;
     el(roles,'p',d.label+' · 직접 입력 '+used+'건 · 참고 '+ref+'건 · 보류 '+(sample.n-used-ref)+'건');
    }
   };
   if(primary.restored){
    const added=primary.restored;
    const gap=fold(inputs,'1.5 보류일 중 장기 이력으로 산출 가능 '+added.days+'일');
    el(gap,'small','기존 산출일 제외 · 보류일에 추가로 쓴 직접 입력만 집계한 사후 모의 · 발행과 성과 집계 제외');
    const maturity=fold(gap,'추가 산출일의 만기 대조 · 사후 모의');
    el(maturity,'small','가장 이른 기준일부터 만기까지 한 건씩 선택 · 실제 성과와 발행 순위 제외');
    showRestored(maturity,added.settlement);
    for(const d of trackerDefinitions){
     const n=added.usage[d.id];
     if(n)el(gap,'p',d.label+' · 추가 '+n+'일 · 기존 '+primary.usage[d.id].n+'일');
    }
   }
   const gained=trackerDefinitions.filter(d=>extra.usage[d.id].n&&!primary.usage[d.id].n);
   const lost=trackerDefinitions.filter(d=>primary.usage[d.id].n&&!extra.usage[d.id].n);
   const comparison=fold(inputs,'지수 이력 길이에 따른 입력 차이 · 산출 '+primary.ready+' → '+extra.ready+'일');
   el(comparison,'small','같은 240거래일 중 한 번 이상 직접 사용한 지표 기준 · 두 모의 결과를 합산하지 않음');
   for(const [label,group] of [['장기 이력에서만',gained],['1.5 이력에서만',lost]])
    el(comparison,'p',label+' 직접 입력 '+group.length+'개'+(group.length?' · '+group.map(d=>d.label).join(' · '):''));
  }
  for(const daily of [primary,primary.extended].filter(Boolean)){
   const count=Object.values(daily.usage).filter(r=>r.n).length;
   el(inputs,'strong',(daily===primary?'1.5 지수 이력':'장기 보관 지수 추가 · 별도 모의')+' · 산출 '+daily.ready+'/240일');
   el(inputs,'small','산출 보류 · 유사사례 부족 '+daily.caseShort+'일 · 비교 가능한 지표 또는 지표군 부족 '+daily.inputShort+'일');
   if(!daily.ready)continue;
   const latest=trackerDefinitions.filter(d=>daily.usage[d.id].last===daily.through);
   const current=fold(inputs,daily.through+' 당일 모의 직접 입력 '+latest.length+'/47개');
   el(current,'small',latest.length?latest.map(d=>d.label).join(' · '):'해당 기준일 전망 산출 보류');
   const detail=fold(inputs,'240거래일 누적 모의 직접 입력 '+count+'/47개');
   el(detail,'small','산출일만 집계 · 기준 지수 포함 · 같은 출처와 보고 구분의 비교 이력 부족은 참고, 사용 가능한 관측 쌍 부재는 보류');
   detail.ontoggle=()=>{
    if(!detail.open||detail.querySelector('article'))return;
    for(const d of trackerDefinitions){
     const v=daily.usage[d.id];
     const row=el(detail,'article');
     el(row,'strong',d.label+' · 직접 입력 '+v.n+'일');
     if(v.n)el(row,'small','첫 입력 '+v.first+' · 마지막 입력 '+v.last);
     for(const e of v.editions??[]){
      el(row,'small',e.source+' · '+(e.estimated?'추정':'보고')+' · 직접 '+e.n+'일');
      el(row,'small','최근 입력 '+e.asOf+' · 관측 '+e.date+' · 공개 또는 사용 기준 '+e.published+' · 비교 '+e.comparable+'건 / 필요 '+e.minimum+'건');
     }
     if(v.nearest){
      const t=v.nearest;
      el(row,'small','참고일 중 최소 기준에 가장 가까운 날 '+t.date+' · 비교 '+t.comparable+'/'+t.minimum+'건 · '+(t.minimum-t.comparable)+'건 부족');
     }
     if(!v.n&&archiveGaps[d.id])el(row,'small',archiveGaps[d.id]);
     el(row,'small','참고 '+v.short+'일 · 보류 '+(daily.ready-v.n-v.short)+'일');
    }
   };
  }
 }
 const long=archiveLeaders[symbol];
 if(long?.asOf===study.asOf&&rows.at(-1).date>=long.asOf){
  const history=fold(host,'장기 보관 자료 · 5개 후보의 하락 구간 검증');
  el(history,'small',long.from+' ~ '+long.asOf+' · 1990년 이후 지수 이력과 1.5 저장 종가 · 사후 추정 · 실제 발행 및 순위 배점 제외');
  el(history,'small','변동성·낙폭, 지수 경로 유사사례, 지수 추세, 파동 분석, 보관 지표를 사용한 v3 중 직전 720거래일의 만기 성과로 단독 1위를 골랐습니다. 하락 여부는 예측 후 판정합니다.');
  for(const v of long.periods){
   const row=el(history,'article');
   el(row,'strong',periodLabel(v.h)+' · 하락 적중 '+v.hit+'/'+v.falls+'건');
   el(row,'p','하락 구간 평균 절대 오차율 '+v.fallError+'% / 종가 유지 '+v.fallHold+'%');
   el(row,'small','전체 방향 '+v.hits+'/'+v.n+'건 · 항상 상승 '+v.up+'건 · 오차 '+v.error+'% / 종가 유지 '+v.hold+'% · 공동 선두·보류 제외 '+(v.held+v.ties)+'건');
   const pair=v.pair;
   const comparison=fold(row,'각 기준일의 단독 1·2위 · 방향과 직접 입력 대조');
   el(comparison,'small','직전 720거래일의 만기 결과로 매번 선정 · 동점 또는 후보 부족 제외 '+pair.skipped+'건');
   for(const text of directionText(pair.directions))el(comparison,'p',text);
   const usage=fold(comparison,'지표별 사용 횟수 · 기준 지수 포함');
   for(const {id,label} of trackerDefinitions){
    const both=pair.shared[id]??0,a=pair.firstOnly[id]??0,b=pair.secondOnly[id]??0;
    if(both+a+b)el(usage,'small',label+' · 공통 '+both+'건 / 1위만 '+a+'건 / 2위만 '+b+'건');
   }
   const c5=v.common;
   const compare=fold(row,'다섯 후보 공통 만기 '+c5.n+'건 · 평균 절대 오차율 순');
   el(compare,'small','같은 기준일·만기일·종가만 대조 · 종가 유지 '+c5.hold+'% · 항상 상승 '+c5.up+'/'+c5.n+'건 · 사후 모의로 종합 순위와 별도');
   for(const [i,s] of c5.scores.entries()){
    el(compare,'strong',(i+1)+'위 · '+models[s.id]+' · '+s.error+'%');
    el(compare,'small','방향 적중 '+s.hits+'/'+c5.n+'건 · 하락 적중 '+s.fallHits+'/'+c5.falls+'건');
   }
   const direct=fold(compare,'공통 구간 v3 누적 직접 입력 '+Object.keys(c5.usage).length+'/47개');
   for(const d of trackerDefinitions)if(c5.usage[d.id])el(direct,'small',d.label+' · '+c5.usage[d.id]+'/'+c5.n+'건');
   el(row,'small',dipLabel(v.dips));
   const rec=v.recovery;
   el(row,'small',dipLimit+'% 하락 후 만기 전에 기준가 회복 '+rec.n+'/'+v.dips.breach+'건'+
    (rec.n?' · 첫 회복까지 중앙값 '+rec.median+'거래일 · 이 중 만기에 다시 기준가 미만 '+rec.relapse+'건':''));

   const used=fold(row,'하락 구간의 단독 1위 직접 입력 · '+Object.keys(v.fallUsage).length+'/47개');
   const labels=ids=>trackerDefinitions.filter(d=>ids.includes(d.id)).map(d=>d.label).join(' · ');
   for(const d of trackerDefinitions)if(v.fallUsage[d.id])el(used,'small',d.label+' · '+v.fallUsage[d.id]+'/'+v.falls+'건');
   for(const c of v.fallCases){
    el(used,'strong',c.asOf+' → '+c.date+' · '+models[c.id]+' · 실제 '+c.change+'%');
    el(used,'small','만기 전 최저 '+c.lowDate+' · 기준 대비 하락폭 '+c.loss+'% · 1위 입력 '+labels(c.inputs));
    el(used,'small','같은 날 v3 직접 입력 · '+(labels(c.v3Inputs)||'산출 보류'));
   }
   if(v.worst)el(row,'small','놓친 최대 하락 '+v.worst.asOf+' → '+v.worst.date+' · 전망 +'+fmt(v.worst.forecast)+'% / 실제 −'+fmt(v.worst.drop)+'%');
   const detail=fold(row,'선택 횟수와 v3의 직접 입력 '+Object.keys(v.consensus.usage).length+'/47개');
   el(detail,'p',Object.entries(v.wins).map(([id,n])=>models[id]+' '+n+'건').join(' · '));
   const c=v.consensus;
   el(detail,'small','v3 산출 전체 '+c.n+'건 중 하락 적중 '+c.hit+'/'+c.falls+'건 · 선두 선정 여부와 별도 · 누적 입력 횟수');
   for(const d of trackerDefinitions)if(c.usage[d.id])el(detail,'small',d.label+' · '+c.usage[d.id]+'/'+c.n+'건');
  }
 }
 const box=fold(host,'기간별 모의 1위 · 네 기간 전망과 47개 지표');
 const pairs=ppiEditions.filter(v=>v.direction);
 const disputed=pairs.filter(v=>v.direction.reported!==v.direction.saved);
 el(box,'small','연속 두 달의 전년 대비 상승률 변화 방향 · '+pairs.length+'쌍 중 '+disputed.length+'쌍 불일치 · '+disputed.map(v=>v.period).join(' / '));
 box.ontoggle=()=>{
  if(!box.open||box.querySelector('article'))return;
  const preview=leaderPreview(symbol,rows,market.items);
  el(box,'small',rows.at(-1).date+' 기준 · 전체 후보 중 기간별 1위 · 공동 1위 포함 · Yahoo Finance 보고 종가 기반 추정 · 자동 발행 없음');
  for(const v of preview){
   const row=el(box,'article');
   el(row,'strong',periodLabel(v.h)+' · '+models[v.id]+' · '+(v.ready?fmt(v.result.estimates.at(-1).close):'보류'));
   el(row,'small','모의 방향 적중 '+v.hits+'/'+v.n+'건'+(v.n<5?' · 표본 부족으로 우열 판단 보류':''));
   const w=rankWindow(symbol,v.h,v.id,v.day);
   if(w){el(row,'small',windowText(w));el(row,'small',marginText(w));}
   if(!v.ready)el(row,'p',v.result.coverage?.hold??'현재 전망 또는 입력 근거 부족');
   const audit=fold(row,['직접 입력','참고','보류'].map(role=>role+' '+v.roles.filter(r=>r.role===role).length+'개').join(' · '));
   audit.ontoggle=()=>{
    if(!audit.open||audit.querySelector('p'))return;
    for(const role of ['직접 입력','참고','보류'])for(const r of v.roles.filter(r=>r.role===role)){
     el(audit,'p',r.label+' · '+role+' · '+r.reason);
     if(r.id==='sox_forward_pe'&&role!=='직접 입력'&&v.day>='2026-12-06'){
      const note=fold(audit,'SOX 선행 P/E · 공개 재인용 참고');
      el(note,'small','2026-12-03 기준 · 12월 6일 자료의 History of Market 재인용 추정 · 원문 수치 미대조 · 동일 산식의 연속 관측 쌍 부족으로 직접 입력 제외');
      const a=el(note,'a','12월 6일 재인용 자료 ↗');
      a.href='https://github.com/Tingyu3266/tw-stock-research/blob/main/reports/2026-12-06-00830.md';
      a.target='_blank';a.rel='noopener noreferrer';
     }
     if(r.id==='srf'&&role!=='직접 입력'){
      const x=collateral;
      const note=fold(audit,'SRF 담보 범위 대조 · 사후 참고');
      el(note,'small',x.from+' ~ '+x.through+' · 뉴욕 연준 익일물 보고값 · 1.5 전체 담보와 국채 담보 재게시 자료');
      el(note,'p','금액 일치 '+x.equal+'/'+x.n+'건 · 최대 차이 '+x.max+'백만 달러 · 회차별 시험 거래 구분 불가로 정규 사용액 추정 제외');
      el(note,'small','시험 공지일을 제외하고 전체 낙찰 보고액이 0인 날 '+x.zeros+'일 · 연속 지수 거래일 '+x.zeroPairs+'쌍 · 0인 날만 고르면 변동이 누락돼 방향 가중에서 제외');
      const a=el(note,'a','FRED RPONTSYD ↗');a.href='https://fred.stlouisfed.org/series/RPONTSYD';a.target='_blank';a.rel='noopener noreferrer';
     }
     if(r.id==='on_rrp'&&role!=='직접 입력'){
      const x=rrpReview;
      const note=fold(audit,'수요일 역레포 잔액과 낙찰액 대조 · 사후 참고');
      el(note,'small',x.from+' ~ '+x.through+' · 연준 H.4.1 기타 역레포 수요일 잔액 '+x.n+'건과 1.5 국채 담보 낙찰액 · 보고값 · USD 백만');
      el(note,'p','같은 날 금액 일치 '+x.equal+'/'+x.matched+'건 · 연속 주간 방향 일치 '+x.same+'/'+x.pairs+'건');
      for(const d of x.differences)el(note,'small',d.date+' 잔액 − 낙찰액 '+d.delta+'백만 달러 · 차이 원인 미확인');
      el(note,'small','주간 기타 역레포와 일간 ON RRP의 범위·주기가 달라 직접 입력 제외');
      for(const id of ['WLRRAOL','RRPONTSYD']){
       const a=el(note,'a','FRED '+id+' ↗ ');a.href='https://fred.stlouisfed.org/series/'+id;a.target='_blank';a.rel='noopener noreferrer';
      }
     }
     if(r.id==='gpu_price'&&role!=='직접 입력'&&v.day>=GPU_OFFER_RECEIPT.retrievedAt.slice(0,10)){
      const note=fold(audit,'1.5 사후 참고 · GPUDojo H100 PCIe 80GB');
      const {first,last,dates,ebay,newegg}=GPU_OFFER_RECEIPT;
      el(note,'small',first+' ~ '+last+' · '+dates+'일 · eBay '+ebay+'건, Newegg '+newegg+'건 · 보고 호가 · 체결가 미확인 · 판매처별 이력 부족');
      el(note,'small','2026-11-01 기준 재게시 자료는 기존 관측과 겹칠 수 있어 추가 집계하지 않습니다.');
      el(note,'small','별도 참고 · 2026-10-03 PicClick·eBay 중고 단품 8건의 보고 호가 중앙값 43,000달러 · 동일 판매처 연속 자료가 없어 직접 입력 제외');
      if(v.day>='2026-11-10'){
       el(note,'small','2026-11-10 자료 · CDW 단종 상품의 마지막 보고 호가 32,412달러 재인용 · 호가 기준일 미확인으로 시계열 제외');
       const link=el(note,'a','CDW 호가 재인용 ↗ ');
       link.href='https://api.github.com/repos/danielrosehill/GPU-Research-Notebook/git/blobs/3d4d89de5524b500d96a9bc851c9cc0b99b2a6cd';
       link.target='_blank';link.rel='noopener noreferrer';
      }
      for(const [label,url] of [['중고 호가 집계','https://api.github.com/repos/phantomic12/inference-research/git/blobs/e74ed1c40849baaa2336ad263e26a1315ea25ebc'],['원출처',GPU_OFFER_URL],['재게시 자료','https://api.github.com/repos/33sakib33/AI_FIN/git/blobs/2da3f8c7275c2f4d39bc5e3ae0562b619bc177d3']]){
       const a=el(note,'a',label+' ↗ ');a.href=url;a.target='_blank';a.rel='noopener noreferrer';
      }
     }
     if(role==='직접 입력')el(audit,'small',v.evidence.get(r.id)??'근거 확인 필요');
     else for(const ref of scalarReferences(r.id,v.day)){
      const note=fold(audit,'1.5 사후 참고 · '+ref.source);
      el(note,'small',ref.detail);
      const a=el(note,'a','원출처 ↗');a.href=ref.url;a.target='_blank';a.rel='noopener noreferrer';
     }
    }
   };
  }
  const second=leaderPreview(symbol,rows,market.items,2);
  const partners=second.filter(v=>v.ready&&second.filter(b=>b.h===v.h).length===1&&
   preview.filter(a=>a.h===v.h).length===1&&preview.some(a=>a.h===v.h&&a.ready));
  const option=fold(box,'비교용 2위 전망 · 동시 저장 선택');
  el(option,'small','단독 1·2위가 모두 산출되는 기간만 추가합니다. 기존 기록은 덮어쓰지 않으며 저장 시각이 다르면 동시 비교에서 제외합니다.');
  for(const v of partners){
   el(option,'p',periodLabel(v.h)+' · '+models[v.id]+' · 만기 추정 '+fmt(v.result.estimates.at(-1).close));
   el(option,'small','직접 입력 '+v.direct.length+'/47개 · '+v.direct.map(d=>d.label).join(' · '));
  }
  const label=el(option,'label');
  const include=el(label,'input');include.type='checkbox';include.disabled=!partners.length;
  label.append('비교용 2위도 함께 저장 ('+partners.length+'개 기간)');
  const save=el(box,'button','산출 가능한 기간별 1위 전망을 이 기기에 저장');
  const original=save.textContent;
  include.onchange=()=>{save.textContent=include.checked?'기간별 1위와 비교용 2위 전망을 이 기기에 저장':original;};
  save.disabled=!preview.some(v=>v.ready);
  el(box,'small','기존 발행은 그대로 유지합니다. 다음 거래일 발행 기한이 지난 전망은 새로 저장하지 않습니다.');
  const status=el(box,'p');status.setAttribute('role','status');
  save.onclick=()=>{
   try{
    const results=saveLeaders(symbol,rows,market.items,market.inputIssues,include.checked?[...preview,...partners]:preview,new Date(),include.checked);
    const saved=results.filter(v=>v==='saved').length;
    status.textContent='신규 저장 '+saved+'건 · 기한 경과 '+results.filter(v=>v==='expired').length+'건 · 기존 발행 유지 또는 보류 '+results.filter(v=>v!=='saved'&&v!=='expired').length+'건';
    if(include.checked)status.textContent+=' · 동시 저장된 비교용 2위 '+results.slice(preview.filter(v=>v.ready).length).filter(v=>v==='saved').length+'건';
    save.disabled=include.disabled=true;
    if(saved)el(box,'button','저장 기록 다시 보기').onclick=()=>location.reload();
   }catch{status.textContent='저장하지 못했습니다. 기기 저장 공간과 발행 기록을 확인하세요.';}
  };
 };
}
function showBlocks(host,symbol,h){
 const {blocks,checks}=blockReview(symbol,h);
 const latest=blocks.at(-1);
 if(!latest?.n||latest.through!==study.asOf)return;
 const panel=fold(host,periodLabel(h)+' · 공통 표본 1위의 다음 구간 성과');
 el(panel,'strong','다음 구간 3위 이내 '+checks.filter(v=>v.row.rank<=3).length+'/'+checks.length+'회 · 종가 유지보다 평균 절대 오차율이 작은 경우 '+checks.filter(v=>v.row.error<v.next.hold).length+'회');
 el(panel,'small','1.5 저장 종가와 보관 자료로 재현한 모의 추정 · 720거래일씩 만기 비중복 · 아홉 후보의 기준일과 만기 종가가 같은 사례만 기존 기간별 점수로 비교 · 기관은 고정 만기 부족으로 제외 · 실제 성과와 주 화면 순위에 미반영');
 const total=key=>checks.reduce((sum,v)=>sum+v.next[key],0);
 if(checks.length)el(panel,"p","직전 1위의 다음 구간 방향 적중 "+checks.reduce((sum,v)=>sum+v.row.hits,0)+"/"+total("n")+"건 · 항상 상승 예상 "+total("up")+"건");
 el(panel,'small','직전 구간 단독 1위를 다음 구간에서 평가 · 하락 여부는 만기 후 판정 · 소표본 주의');
 const top=nextBlockTopThree(blocks);
 if(top){
  const comparison=fold(panel,'직전 1·2·3위의 다음 구간 비교 · 순위별 '+top.n+'건');
  el(comparison,'small','각 구간 시작 전에 순위를 고정한 모의 추정 · 동순위로 셋을 정할 수 없는 구간 제외 · 항상 상승 적중 '+top.up+'건 · 종가 유지 오차 '+top.hold.toFixed(3)+'%');
  const compareFall=(error,base)=>{
   const diff=+(error-base).toFixed(3);
   return '하락 시 오차 '+error.toFixed(3)+'% · 종가 유지 '+base.toFixed(3)+'% 대비 '+(diff===0?'동일':Math.abs(diff).toFixed(3)+'%p '+(diff>0?'큼':'작음'));
  };
  el(comparison,'small',top.falls?'만기 하락 '+top.falls+'건에 한해 구간별 평균 오차를 하락 건수로 가중한 추정치':'만기 하락 표본 없음');
  for(const s of top.slots){
   if(top.falls)el(comparison,'small','직전 '+s.rank+'위 · '+compareFall(s.fallError,top.fallHold));
   el(comparison,'strong','직전 '+s.rank+'위 · 방향 적중 '+s.hits+'/'+top.n+'건 · 평균 절대 오차율 '+s.error.toFixed(3)+'%');
   el(comparison,'small','다음 구간 3위 이내 '+s.retained+'/'+top.windows.length+'회'+(top.falls?' · 하락 적중 '+s.fallHits+'/'+top.falls+'건':''));
  }
  for(const w of [...top.windows].reverse()){
   const detail=fold(comparison,w.from+' ~ '+w.through+' · 공통 만기 '+w.n+'건');
   el(detail,'small','만기 하락 '+w.falls+'건');
   w.results.forEach((r,i)=>{
    el(detail,'p','직전 '+(i+1)+'위 '+models[r.id]+' → '+r.rank+'위 · 적중 '+r.hits+'건 · 오차 '+r.error+'%');
    if(w.falls)el(detail,'small',compareFall(r.fallError,w.fallHold));
   });
  }
 }
 for(const b of blocks.slice().reverse()){
  const detail=fold(panel,b.from+' ~ '+b.through+' · '+b.n+'건'+(b.n?' · '+models[b.scores[0].id]+' 1위':''));
  if(!b.n)continue;
  const prior=checks.find(v=>v.next===b)?.row;
  if(prior)el(detail,'strong','직전 1위 '+models[prior.id]+' → '+prior.rank+'위 · 오차 '+prior.error+'%');
  el(detail,'small','종가 유지 오차 '+b.hold+'%'+(b.falls?' · 하락 '+b.falls+'건에서 '+b.fallHold+'%':' · 하락 사례 없음'));
  for(const s of b.scores)el(detail,'p',s.rank+'위 '+models[s.id]+' · '+s.points+'점 · 방향 '+s.hits+'/'+b.n+'건 · 오차 '+s.error+'%'+(b.falls?' · 하락 적중 '+s.fallHits+'/'+b.falls+'건 · 하락 시 오차 '+s.fallError+'%':''));
  const roles=fold(detail,'v3 · 47개 중 직접 입력 이력이 있는 지표 '+Object.keys(b.usage).length+'개');
  roles.ontoggle=()=>{
   if(!roles.open||roles.querySelector('p'))return;
   el(roles,'small','기준 지수 포함 · 참고는 비교 이력 부족 · 보류는 관측 쌍 부재 · 현재 입력과 구분');
   for(const {id,label} of trackerDefinitions){
    const n=b.usage[id]??0,ref=b.reference[id]??0;
    el(roles,'p',label+' · 직접 입력 '+n+'건 · 참고 '+ref+'건 · 보류 '+(b.n-n-ref)+'건');
   }
  };
 }
}

function showWeights(host,symbol,h){
 const p=weightStudy[symbol]?.find(v=>v.h===h);
 if(!p||weightStudy.asOf!==study.asOf)return;
 const panel=fold(host,periodLabel(h)+' · v3 상승 전망에서 하락 사례의 비중이 커졌을 때');
 el(panel,'small',weightStudy.from+' ~ '+weightStudy.asOf+' · 1.5 저장 종가로 만기 대조 · 비중복 모의 추정 · 유사사례 하락 비중을 방향 가중 전후 소수 둘째 자리까지 비교 · 미래 하락 확률과 구분');
 el(panel,'small','같은 기간이라도 보관 자료의 지수 이력과 비교 사례가 달라 두 결과를 합산하지 않음');
 for(const [name,v] of [['발행용 공개 입력',p.public],['보관 지표와 장기 지수',p.archive]]){
  const ids=trackerDefinitions.filter(d=>v.usage[d.id]);
  el(panel,'strong',name+' · 산출 '+v.n+'건');
  if(!v.n){el(panel,'small','유사사례 또는 직접 입력 부족으로 산출 보류');continue}
  el(panel,'p','상승 전망 중 실제 하락 '+v.riseFalls+'/'+v.rises+'건');
  if(v.alerts){
   el(panel,'p','하락 비중 증가 시 실제 하락 '+v.falls+'/'+v.alerts+'건 · 방향 적중 '+v.hits+'건 (항상 상승 예상과 동일)');
   el(panel,'small','평균 절대 오차율 '+v.error+'% / 종가 유지 '+v.hold+'% · 종가 유지보다 오차가 큰 경우 '+v.losses+'건');
  }else el(panel,'small','하락 비중이 증가한 상승 전망 없음');
  const detail=fold(panel,'전체 산출 중 누적 직접 입력 '+ids.length+'/47개');
  detail.ontoggle=()=>{
   if(!detail.open||detail.querySelector('p'))return;
   el(detail,'small','기준 지수 포함 · 증가 시 입력은 하락 비중이 커진 상승 전망에서 사용한 횟수');
   el(detail,'small',v===p.public?'참고는 산식 외 대조 · 보류는 발행 시점 자료 또는 비교 이력 부족':'참고는 비교 이력 부족 · 보류는 사용 가능한 관측 쌍 없음');
   for(const {id,label} of trackerDefinitions){
    const direct=v.usage[id]??0,ref=v.reference[id]??0;
    el(detail,'p',label+' · 직접 입력 '+direct+'건 · 참고 '+ref+'건 · 보류 '+(v.n-direct-ref)+'건'+(v.alerts?' · 증가 시 입력 '+(v.alertUsage[id]??0)+'/'+v.alerts+'건':''));
   }
  };
 }
}

function showBridge(host,symbol,h){
 const p=bridgeStudy[symbol]?.find(v=>v.h===h&&v.origin===study.asOf);
 if(!p)return;
 const [local,extra]=p.latest;
 const box=fold(host,'v3 발행용 입력 '+local.direct.length+'종 · 보관 자료로 재현한 입력 대조');
 el(box,'small',p.origin+' 저장본 기준 · 720거래일 사후 모의 · 실제 발행·기본 순위 제외 · 종가 유지와 항상 상승 기준');
 const labels=['1.5 발행용 자료','같은 지수 구간에 보관 자료 적용','지수 이력도 1990년부터 사용'];
 for(const [i,v] of p.latest.entries()){
  const g=p.totals[i],c=p.common[i];
  const line=fold(box,labels[i]+' · '+(v.direct.length?'직접 '+v.direct.length+'종':'산출 보류')+' · 사례 '+v.cases+'건');
  el(line,'p','과거 산출 '+g.n+'/'+p.scheduled+'건 · 누적 직접 '+g.direct.length+'종');
  if(g.n)el(line,'small','방향 적중 '+g.hits+' 대 '+g.up+'건 · 평균 절대 오차율 '+g.error+'% 대 '+g.hold+'%');
  if(c.n)el(line,'p','세 조건의 공통 만기 '+c.n+'건 · 적중 '+c.hits+' 대 '+c.up+'건 · 오차율 '+c.error+'% 대 '+c.hold+'%');
  else el(line,'small','공통 만기 없음 · 조건 간 성과 비교 보류');
 }
 const {past,combined,start,end,scheduled,rolesById}=p.extension;
 const long=fold(box,'4,800거래일 장기 모의 · '+combined.n+'건 산출 · 최근 720거래일 포함');
 el(long,'small','보관 지표와 장기 지수로 재현 · 기간별 만기 비중복 · 당시 발표판 일부 미확인 · 실제 성과 제외');
 for(const [label,v,total] of [[start+' ~ '+end,past,scheduled],['최근 720거래일',p.totals[2],p.scheduled],['전체',combined,scheduled+p.scheduled]]){
  el(long,'p',label+' · 산출 '+v.n+'/'+total+'건 · 누적 직접 '+v.direct.length+'종');
  if(v.n)el(long,'small','방향 적중 '+v.hits+'건 / 항상 상승 '+v.up+'건 · 평균 절대 오차율 '+v.error+'% / 종가 유지 '+v.hold+'%');
 }
 const fx=extra.evidence.usdkrw;
 if(fx)el(box,'small','원·달러 · '+fx+' · 개별 공표일 미검증. 발행용은 공표 예정일 이후로 제한하고 관측값의 기존 유효기간을 유지합니다.');
 const delta=extra.direct.filter(id=>!local.direct.includes(id));
 const lost=trackerDefinitions.filter(x=>local.direct.includes(x.id)&&!extra.direct.includes(x.id));
 if(local.cases<minimumComparisons(local.cases))el(box,'small','지표별 비교 최소 '+minimumComparisons(local.cases)+'건 미달 · 지수 이력 확대 전 산출 보류');
 else el(box,'small','동일 사례에서 추가 사용 '+delta.length+'종 · 제외 '+lost.length+'종 '+lost.map(x=>x.label).join(', ')+' · 비교 이력과 발표 시점 검증 전에는 발행 자료에 자동 반영하지 않습니다.');
 const roles=fold(box,'47개 지표별 근거 · 발행용 / 지표 보강 / 장기 이력');
 for(const {id,label} of trackerDefinitions){
  const row=fold(roles,label+' · '+p.latest.map(v=>v.direct.includes(id)?'직접':!v.direct.length?'보류':v===local?v.evidence[id].role:v.evidence[id]?'참고':'보류').join(' / '));
  const [d,r]=rolesById[id];
  el(row,'small',start+' ~ '+end+' 추가 구간 · 직접 '+d+'건 · 참고 '+r+'건 · 보류 '+(scheduled-d-r)+'건');
  for(const [i,v] of p.latest.entries()){
   const reason=i?v.evidence[id]??(id==='usdkrw'?'연준 H.10 DEXKOUS 동일 출처 관측 쌍 부족 · 다른 출처 환율 미연결':archiveRequirement(id)):v.evidence[id].text;
   el(row,'small',labels[i]+' · '+reason);
  }
 }
}

function showSplitNine(host,symbol,h){
 const {periods}=splitNine[symbol].find(x=>x.h===h);
 const [before,after]=periods;
 if(after.asOf!==study.asOf)return;
 const panel=fold(host,'9개 후보 · 앞뒤 2,400거래일 순위 대조');
 el(panel,'small','기간마다 9개 후보가 모두 산출된 만기로 비교 · 평균 절대 오차율이 낮은 순, 같으면 방향 적중 수 순 · 사후 모의이며 실제 발행 및 기본 순위와 분리');
 const place=(c,v)=>1+c.scores.findIndex(x=>x.error===v.error&&x.hits===v.hits);
 if(before.n&&after.n){
  const leaders=before.scores.filter(v=>place(before,v)===1);
  for(const v of leaders){
   const next=after.scores.find(x=>x.id===v.id);
   el(panel,'strong',models[v.id]+' · 전반 1위 → 후반 '+place(after,next)+'위');
  }
 }
 for(const c of periods){
  const box=fold(panel,c.from+' ~ '+c.asOf+' · 공통 만기 '+c.n+'/'+c.scheduled+'건');
  if(!c.n){el(box,'small','공통 만기 부족으로 순위 보류');continue}
  el(box,'p','항상 상승 '+c.up+'건 적중 · 종가 유지 오차 '+c.hold+'% · 하락 '+c.falls+'건');
  const better=matchedLeaders(c).superior.map(v=>models[v.id]);
  el(box,'small','두 기준 동시 개선 · '+(better.join(' · ')||'없음'));
  for(const x of c.scores){
   const line=fold(box,place(c,x)+'위 '+models[x.id]+' · 오차 '+x.error+'% · 적중 '+x.hits+'/'+c.n+'건');
   el(line,'small','하락 적중 '+x.fallHits+'/'+c.falls+'건 · 두 기준 동시 개선 '+(x.hits>c.up&&x.error<c.hold?'충족':'미충족'));
   if(x.id!=='consensus'){
    el(line,'small','직접 입력 · '+x.inputs.map(id=>trackerDefinitions.find(v=>v.id===id)?.label??(id==='gold'?'금 선물(보조)':id)).join(' · '));
    continue;
   }
   el(line,'small','v3 · 기준 지수 포함 · 참고는 동일 출처 비교 부족, 보류는 해당 시점 관측 쌍 부족');
   for(const {id,label} of trackerDefinitions){
    const n=c.direct[id]??0,r=c.reference[id]??0;
    el(line,'p',label+' · 직접 '+n+'건 · 참고 '+r+'건 · 보류 '+(c.n-n-r)+'건'+
     (!n&&!r?' · '+archiveRequirement(id):id==='cnn_fear_greed'?' · CNN 재게시 방향 추정':''));
   }
  }
 }
}

function showPairedDepth(box,symbol,h){
 const p=pairedDepth[symbol].find(v=>v.h===h);
 const panel=fold(box,'같은 만기 '+p.fixed.n+'건 · 저장 이력 길이별 대조');
 el(panel,'small',p.from+' ~ '+p.through+' · 180거래일 앞당긴 일정 · 사후 모의 · 추가 산출은 공통 만기에서 제외');
 for(const [name,g] of [[p.width+'거래일',p.fixed],['당시 전체 이력',p.all],['전체 이력에서 추가 산출',p.restored]]){
  if(g.n)el(panel,'p',name+' '+g.n+'건 · 적중 '+g.hits+' 대 항상 상승 '+g.up+'건 · 평균 절대 오차율 '+g.error+'% 대 종가 유지 '+g.hold+'%');
 }
 for(const g of p.gaps)el(panel,'small',g.date+' → '+g.end+' 만기 · 유사사례 '+g.limited.cases+' → '+g.all.cases+'건 · 비교 지표 '+g.all.inputs+'종 · '+(g.restored?'추가 산출':'계속 보류'));
 if(h!==20)return;
 const audit=fold(panel,'참고 지표 · 관측 쌍이 있는 모든 기준일 확인');
 el(audit,'small','별도 1개월 점검 · 1,254거래일 이력과 2026-12-29까지 만기 종가가 있는 날 · 겹치는 구간은 성과 집계 제외');
 for(const row of sparseStudy[symbol]){
  el(audit,'p',row.source+' · 방향 추정 · 직접 입력 '+row.direct+'/'+row.eligible+'일');
  const x=row.closest;
  if(x)el(audit,'small','기준에 가장 가까운 미사용일 '+x.origin+' · '+x.previous+' → '+x.observed+' · 비교 '+x.comparable+'건 / 최소 '+x.minimum+'건');
 }
}

function showOffsetStudy(box,symbol,h){
 const block=offsetStudy[symbol].find(v=>v.h===h);
 const {runs,gaps,nearest}=block;
 const wins=runs.filter(r=>r.hits>r.up&&r.error<r.hold).length;
 const panel=fold(box,'평가일을 바꾼 모의 · 두 기준 동시 개선 '+wins+'/4');
 el(panel,'small','만기를 전망 기간의 ¼씩 앞당겨 각각 재산출 · 구간이 겹쳐 합산 제외 · 적중은 항상 상승, 평균 절대 오차율은 종가 유지와 대조');
 const names=new Map(trackerDefinitions.map(v=>[v.id,v.label]));
 for(const r of runs){
  const line=fold(panel,(r.offset?r.offset+'거래일 전':'기준')+' · '+r.through+' 만기까지 · 직접 '+r.direct.length+'종');
  el(line,'p',r.from+' 시작 · 산출 '+r.n+'/'+block.scheduled+'건 · 적중 '+r.hits+' 대 '+r.up+'건 · 오차율 '+r.error+'% 대 '+r.hold+'%');
  el(line,'small',r.direct.map(id=>names.get(id)).join(' · '));
  for(const p of r.policy)el(line,'p','연준 목표범위 · '+p.origin+' 기준 · '+p.previousDate+' → '+p.date+' · 비교 '+p.comparable+'건 / 최소 '+p.minimum+'건 · '+p.source+' 보고');
 }
 for(const [id,x] of Object.entries(nearest)){
  if(runs.some(r=>r.direct.includes(id)))continue;
  el(panel,'p',names.get(id)+' · 최소 기준에 가장 가까운 날 '+x.date+' · 비교 '+(x.minimum-x.missing)+'/'+x.minimum+'건 · '+x.observed+' 관측 · '+x.source+(x.estimated?' 추정':' 보고'));
 }
 if(h===240){
  const extraPanel=fold(panel,'1년 전망 · 260거래일 추가 대조');
  el(extraPanel,'small','과거 패턴 20일과 이후 240일을 더 담아 최근 20개 만기를 재산출 · 산출 건수가 다르면 오차율 간 직접 비교 제외');
  for(const {base,extra} of annualDepth[symbol]){
   el(extraPanel,'p',extra.from+' ~ '+extra.through+' · 산출 '+base.n+' → '+extra.n+'건');
   for(const r of [base,extra]){
    el(extraPanel,'small',r.width+'거래일 · 적중 '+r.hits+' 대 항상 상승 '+r.up+'건 · 평균 절대 오차율 '+r.error+'% 대 종가 유지 '+r.hold+'%');
    if(r.held.length)el(extraPanel,'p','보류 기준일 · '+r.held.join(' · '));
   }
  }
 }
 if(gaps.length){
  const log=fold(panel,'기준 평가일의 산출 보류 '+gaps.length+'건');
  el(log,'small','고정 길이 → 당시까지 전체 이력 · 유사사례 / 비교 지표 / 지표군 순서');
  const counts=x=>[x.cases,x.inputs,x.groups].join(' / ');
  for(const x of gaps)el(log,'p',x.date+' ~ '+x.end+' · '+counts(x.limited)+' → '+counts(x.all)+(x.restored?' · 산출 가능':' · 계속 보류'));
 }
}

function showWidth(panel,symbol,h,baseWidth){
 const w=widthStudy[symbol]?.find(v=>v.h===h&&v.through===study.asOf);
 if(!w)return;
 const g=w.fixed,cnn=widthStudy.cnn;
 const box=fold(panel,'보관 이력 '+w.width+'거래일 · v3 산출 '+g.n+'/'+w.scheduled+'건');
 el(box,'small',w.from+' ~ '+w.through+' · 1.5 저장본 '+baseWidth+'거래일의 '+(w.width/baseWidth)+'배 · 최소 사례 수를 담을 수 있는 첫 정수 배수로 고정 · 사후 모의');
 el(box,'p','방향 적중 '+g.hits+'/'+g.n+'건 · 항상 상승 '+g.up+'건 · 평균 절대 오차율 '+g.error+'% · 종가 유지 '+g.hold+'%');
 el(box,'small','사례 수 부족 '+w.caseShort+'건 · 비교 지표 또는 독립 지표군 부족 '+w.inputShort+'건 · 전체 이력으로 추가 산출 '+w.restored.n+'건 · 남은 보류 '+w.unresolved+'건');
 if(w.common.n)el(box,'p','같은 만기 '+w.common.n+'건의 오차율 · 고정 길이 '+w.common.error+'% / 전체 이력 '+w.extended.error+'%');
 showOffsetStudy(box,symbol,h);
 showBridge(box,symbol,h);
 showSplitNine(box,symbol,h);
 showPairedDepth(box,symbol,h);
 const roles=fold(box,'고정 길이에서 누적 직접 입력 '+Object.keys(g.direct).length+'/47종');
 el(roles,'small','각 전망의 기준 지수 포함 · 참고는 비교 이력 부족 · 보류는 해당 시점 관측 쌍 부족 · 다른 모의 및 실제 발행과 합산 제외');
 if(g.earlyCnn){
  const c=g.earlyCnn;
  el(roles,'small','CNN 주식 심리 과거 정수판 · 재게시 일치 '+cnn.matched+'일 · 충돌 제외 '+cnn.conflicts+'일 · 전 거래일 방향 추정 '+cnn.pairs+'쌍');
  el(roles,'small','과거판 직접 사용 '+c.n+'건 · 최근 '+c.date+' 기준 · '+c.previous+' → '+c.observed+' · 비교 '+c.comparable+'건 / 최소 '+c.minimum+'건 · 2021년 이후 판본과 분리');
 }
 for(const {id,label} of trackerDefinitions){
  const direct=g.direct[id]??0,ref=g.ref[id]??0;
  el(roles,'p',label+' · 직접 입력 '+direct+'건 · 참고 '+ref+'건 · 보류 '+(g.n-direct-ref)+'건');
 }
}

function showHistoryDepth(host,symbol,h,count){
 const p=fixedStudy[symbol]?.find(v=>v.h===h);
 if(!p||p.through!==study.asOf)return;
 const {floor,capacity,short,required}=historyFloor(h,count);
 const panel=fold(host,periodLabel(h)+' · v3 비교 이력과 장기 복원');
 showWidth(panel,symbol,h,p.width);
 el(panel,'strong','현재 종가 '+count+'거래일 · 이론상 최소 '+floor+'거래일'+(short?' · '+short+'거래일 부족':''));
 el(panel,'small','최근 비교 구간과 과거 각 사례의 이후 경로까지 겹치지 않게 배치하면 최대 '+capacity+'건 · 최소 '+required+'건 필요 · 유사도와 출처 일치 여부에 따라 추가 이력 필요');
 el(panel,'small',p.from+' ~ '+p.through+' · 1.5 저장 종가 및 보관 자료의 사후 모의 추정 · 각 기준일에 최근 '+p.width+'거래일만 사용한 결과와 장기 이력을 대조 · 실제 발행과 분리');
 el(panel,'p','총 '+p.scheduled+'건 중 사례 수 부족 '+p.caseShort+'건 · 입력 기준 미달 '+p.inputShort+'건 · 장기 이력으로 추가 산출 '+p.restored.n+'건 · 남은 보류 '+p.unresolved+'건');
 for(const x of p.latest){
  const label=x.id==='us10y'?'미국 10년물 TNX':'WTI CL=F';
  el(panel,'p',p.through+' 기준 '+label+' · 공개 이력 시작 '+x.first+' · 비교 '+x.public+'/'+x.n+'건 · 부족 '+x.short+'건 중 같은 거래일 쌍을 보관 보고 종가로 확인 '+x.matched+'건'+(x.archive!=null?' · 사후 모의 입력 '+x.archive+'/'+x.n+'건':' · 사후 산출 보류'));
 }
 const added=trackerDefinitions.filter(d=>p.common.direct[d.id]&&!p.extended.direct[d.id]);
 if(added.length)el(panel,'small','같은 만기의 고정 길이에서만 직접 입력된 지표 · '+added.map(d=>d.label).join(' · '));
 if(p.fixed.credit.length){
  const credit=fold(panel,'CDX IG 5년물 · 고정 길이 모의 입력 '+p.fixed.credit.length+'건');
  el(credit,'small','DROP 재게시 보고 호가 · 적용 계약과 방향은 추정 · 동일 계약의 연속 거래일만 비교 · 현재 발행 제외');
  el(credit,'a','DROP 계약별 자료 ↗').href='https://github.com/lakshmiDRIP/DROP/tree/master/Daemons/Transforms/CreditCDXMarks';
  for(const x of p.fixed.credit)el(credit,'p',x.origin+' 모의 · 관측 '+x.previousDate+' → '+x.date+' · 비교 '+x.comparable+'건 / 최소 '+x.minimum+'건');
 }
 for(const [title,g] of [['같은 만기 · 고정 길이',p.common],['같은 만기 · 장기 이력',p.extended],['고정 길이에서 보류된 만기 · 장기 이력',p.restored]]){
  if(!g.n)continue;
  el(panel,'strong',title+' '+g.n+'건');
  el(panel,'p','방향 적중 '+g.hits+'건 / 항상 상승 '+g.up+'건 · 평균 절대 오차율 '+g.error+'% / 종가 유지 '+g.hold+'%');
  el(panel,'small','일부 사례에만 입력된 지표가 있는 전망 '+g.partial+'건 · 그중 종가 유지보다 오차가 큰 경우 '+g.partialLoss+'건');
  el(panel,'small','전체 지표군 동시 비교가 지표별 최소 건수 미만인 전망 '+g.joint.short+'/'+g.n+'건 · 2개 군 미만인 사례가 포함된 전망 '+g.joint.thin+'건');
  const detail=fold(panel,'누적 직접 입력 '+Object.keys(g.direct).length+'/47개');
  el(detail,'small','전망마다 선택한 사례 합계 '+g.joint.cases+'건 중 모든 지표군을 비교한 사례 '+g.joint.complete+'건 · 방향 입력 전부 비교 '+g.joint.all+'건 · 같은 사례가 다른 전망에서 다시 선택될 수 있습니다.');
  detail.ontoggle=()=>{
   if(!detail.open||detail.querySelector('p'))return;
   el(detail,'small','기준 지수 포함 · 참고는 비교 이력 부족 · 보류는 사용 가능한 관측 쌍 없음');
   for(const {id,label} of trackerDefinitions){
    const direct=g.direct[id]??0,ref=g.ref[id]??0;
    el(detail,'p',label+' · 직접 입력 '+direct+'건 · 참고 '+ref+'건 · 보류 '+(g.n-direct-ref)+'건');
   }
  };
 }
}
