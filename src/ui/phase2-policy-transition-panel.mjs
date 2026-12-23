import {mountTransitionEvidence} from './phase2-policy-transition-evidence-panel.mjs';
import {findEarlierPolicyCases} from '../analysis/phase2-evidence-crosschecks.mjs';
import {setPolicyContrastReview} from './phase2-policy-contrast-panel.mjs';
import {readTransitionPacket,reviewPolicyTransitions,transitionCohorts,compareTransitionSigns} from '../analysis/phase2-policy-transition.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const kinds={'hike-slowdown':'인상 둔화','hike-stop':'인상 중단','hold':'동결','cut':'인하','dovish-remarks':'완화적 발언','qt-change':'QT 변화'};
const status={'observed':'60 관측일 확보','incomplete':'후속 관측 부족','missing-anchor':'기준일 미연결','future-publication':'공개시점 미도래'};
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
const pathLabel={'unassessed':'기간 미확보','not-confirmed':'후보 미충족','anchor-broken':'확인 후 기준가 하회','confirmed-at-end':'종료일 최초 확인','held-at-end':'기준가 하회 없이 종료 +2% 이상','mixed':'혼합 (종료 +2% 미만)'};
const yn=x=>x===null||x===undefined?'미확인':x?'예':'아니오';
const transitionEvidence=mountTransitionEvidence($('ptEvidence'));
let data=null,packet=null,epoch=0;
function clear(){cohortRoot.replaceChildren();transitionEvidence.select(null);transitionEvidence.reset();setPolicyContrastReview(null);++epoch;packet=null;$('ptFile').value='';$('ptRows').replaceChildren();$('ptDetail').replaceChildren();$('ptStatus').textContent='정책 전환 자료 미연결';}
export function setTransitionData(d){data=d;clear();$('ptConsent').checked=false;$('ptFile').disabled=true;}
function detail(c,review){transitionEvidence.select(c,review.cases);const p=$('ptDetail');p.replaceChildren();add(p,'h3',c.id+' · '+kinds[c.kind]);add(p,'p','최초 공개 '+c.publishedAt+' · 실제 결정 '+(c.decisionAt??'미확인/미도래')+' · 기준 종가 '+c.preCloseDate+' · 최초 영향 관측일 '+c.firstAffectedDate);const a=add(p,'a','입력 원문 주소 (미검증)');a.href=c.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';
 add(p,'p','발표 전 저점 갱신 중단 후보: '+yn(c.pre?.lowNotRenewed)+' · 20일선 위: '+yn(c.pre?.aboveMA20)+' · 중첩: '+yn(c.overlap));
 renderPriorSigns(p,c.pre);
 add(p,'p','고정 탐색 기준: 기준 종가 대비 +2% 이상 3회 연속 확인. 각 완결 관측창에서 확인 이후 기준가 하회, 종료일 확인, 종료 +2% 이상 및 혼합 경로를 구분합니다. 미완결 기간은 판정하지 않으며 지속 회복/예측 성능이 검증된 기준이 아닙니다.');
 const w=add(p,'div');w.className='wave-scroll';const t=add(w,'table'),h=add(add(t,'thead'),'tr');for(const x of ['관측일','수익률 %','MDD %','이전 20일 종가 저점 이탈','종료일','반등 경로 (관측)','후보 확인 간격','확인 후 최초 기준가 하회'])add(h,'th',x);const body=add(t,'tbody');for(const v of c.windows){const tr=add(body,'tr');for(const x of [v.observations,fmt(v.returnPct),fmt(v.maxDrawdownPct),yn(v.renewedLow),v.endDate??'—',pathLabel[v.recoveryPath]??'미확인',v.confirmationOffset??'—',v.firstAnchorBreakDate??'—'])add(tr,'td',String(x));}
 renderTransitionOrder(p,c);
 const past=findEarlierPolicyCases(review,c.id);add(p,'h4','관련 과거 통화정책 전환 연구 자동 호출');add(p,'p','같은 선언 유형의 이전 사례 최대 10건. 선택 발표일 이전 종료된 관측 결과만 표시. 유사도·인과 검증 없음.');if(!past.length)add(p,'p','연결 가능한 이전 사례 미확보');
 else renderPriorCohorts(p,past);
 for(const x of past){const d=add(p,'details');add(d,'summary',x.id+' · '+x.publishedAt);add(d,'p',x.windows.length?x.windows.map(w=>w.observations+' 관측일 '+fmt(w.returnPct)+'% / MDD '+fmt(w.maxDrawdownPct)+'% · '+w.endDate).join(' · '):'당시 종료된 후속 구간 미확보');const a=add(d,'a','선언 원문');a.href=x.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';}
}
function render(){cohortRoot.replaceChildren();transitionEvidence.select(null);setPolicyContrastReview(null); $('ptRows').replaceChildren();$('ptDetail').replaceChildren();if(!packet||!data||!$('ptConsent').checked){$('ptStatus').textContent='가격 또는 정책 자료 미연결';return;}
 try{const ticker=$('ptTicker').value,series=data.series?.[ticker],segments=series?.segments??(series?.rows?[series.rows]:[]),rows=[];for(const s of segments){if(rows.length&&s.length){const gap=new Date(Date.parse(rows.at(-1).date)+86400000).toISOString().slice(0,10);if(gap<s[0].date)rows.push({date:gap,close:null});else throw Error('자료 구간 경계 확인 필요');}rows.push(...s);}
 const r=reviewPolicyTransitions(packet,{consent:true,ticker,rows,asOf:new Date().toISOString()});$('ptStatus').textContent='입력 '+r.cases.length+'건 · 원문/공식 거래일/현재 기준점/실증 미검증';
 renderCohorts(r);setPolicyContrastReview(r,rows);for(const c of r.cases){const tr=add($('ptRows'),'tr'),td=add(tr,'td'),b=add(td,'button',c.id);b.type='button';b.onclick=()=>detail(c,r);const rec=c.recovery,lag=rec?.status==='candidate-observed'?rec.confirmationOffset+' 관측일':rec?.status==='not-met'?'60일 내 미충족':rec?.status==='censored'?'관측 부족':'미확인';for(const x of [kinds[c.kind],c.publishedAt,status[c.status],lag,c.overlap?'중첩':'—'])add(tr,'td',x);}
 }catch(e){$('ptStatus').textContent='연구 보류: '+e.message;}}
$('ptConsent').onchange=()=>{clear();$('ptFile').disabled=!$('ptConsent').checked;};$('ptClear').onclick=()=>{clear();$('ptConsent').checked=false;$('ptFile').disabled=true;};
$('ptTicker').onchange=render;
$('ptFile').onchange=async()=>{const f=$('ptFile').files[0];clear();const token=epoch;try{if(!f||f.size>1000000||!$('ptConsent').checked)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(token!==epoch||!$('ptConsent').checked)return;readTransitionPacket(p,{consent:true});packet=p;render();}catch(e){if(token===epoch)$('ptStatus').textContent='등록 보류: '+e.message;}};

function renderPriorSigns(root,pre){
 const box=add(root,'section');box.id='ptPriorSigns';
 add(box,'h4','발표 전 종가로 본 회복 징후');
 if(!pre){add(box,'p','연속 종가 20개 미확보 · 비교 보류');return;}
 const {maRun:m,volatility:v}=pre;
 add(box,'p','직전 10개와 최근 10개 종가 비교 · 고점 변화 '+fmt(pre.highChange)+'% · 저점 변화 '+fmt(pre.lowChange)+'%');
 add(box,'p',m.count?'20일선 위 연속 '+m.count+'회'+(m.lowerBound?' 이상 · 최초 돌파일 미확인':' · 재진입 '+m.from):'기준 종가가 20일선 이하');
 add(box,'p',v?'각 10회 수익률의 표준편차 '+fmt(v.prior)+'% → '+fmt(v.current)+'% · '+(v.current<v.prior?'축소':v.current>v.prior?'확대':'동일'):'연속 종가 21개 미확보 · 변동성 비교 보류');
 for(const x of pre.marketSigns??[]){
  const label=x.metric==='advancing-share-pct'?'상승 종목 비율(%)':'신용스프레드(bp)';
  add(box,'p',label+' · '+x.from+' '+fmt(x.before)+' → '+x.to+' '+fmt(x.after)+' · 가용 '+x.availableAt+' · '+x.sourceRef);
 }
 add(box,'p','직전 종가와 10회 전의 상승 종목 비율·신용스프레드는 발표 전 가용성이 확인된 별도 입력만 사용합니다. 장중 고저점과 실제 회복 여부는 미확인입니다.');
}

function renderTransitionOrder(root,c){
 if(!c.windows.length)return;
 const box=add(root,'section');box.id='ptOrder';
 add(box,'h4','반등 확인 전후의 이전 저점 이탈');
 add(box,'p','발표 전 20개 종가의 최저값을 기준으로 합니다. 기준 종가를 밑돌아도 이전 저점보다 낮지 않으면 저점 이탈로 세지 않습니다.');
 for(const w of c.windows){
  const x=w.sequence,row=add(box,'p');row.dataset.orderWindow=w.observations;
  const prefix=w.observations+'회 · ';
  if(!x){row.textContent=prefix+'후속기간 미확보';continue;}
  if(!x.priorLowKnown){row.textContent=prefix+'이전 저점 미확인';continue;}
  if(!x.confirmation){row.textContent=prefix+'반등 미확인 · '+(x.firstLow?'최초 저점 이탈 '+x.firstLow:'저점 이탈 없음');continue;}
  row.textContent=prefix+(x.beforeLow?'확인 전 최초 이탈 '+x.beforeLow:'확인 전 이탈 없음')+
   ' · 반등 확인 '+x.confirmation+' · '+(!x.followCount?'이후 관측 없음':
    x.afterLow?'확인 후 최초 이탈 '+x.afterLow:'이후 '+x.followCount+'회 저점 이탈 없음');
 }
}

const cohortRoot=document.createElement('section');
cohortRoot.id='ptCohorts';
$('ptStatus').after(cohortRoot);
function showPaths(root,label,s){
 add(root,'h5',label+' · '+s.ids.length+'건');
 if(!s.ids.length){add(root,'p','관측 사례 없음');return;}
 add(root,'p','변화율 중앙값 '+fmt(s.median)+'% · 가장 큰 낙폭 '+fmt(s.worst)+'%');
 add(root,'p',Object.entries(s.paths).map(([key,count])=>pathLabel[key]+' '+count+'건').join(' · '));
 add(root,'p',s.lowKnown?'이전 저점 이탈 '+s.renewed+'건 / 비교 가능 '+s.lowKnown+'건':'이전 저점 비교 불가');
 const ids=add(root,'details');add(ids,'summary','포함 사례');add(ids,'p',s.ids.join(', '));
}
function renderCohorts(review){
 const groups=transitionCohorts(review);
 if(!groups.length)return;
 add(cohortRoot,'h3','정책 유형별 반등 경로');
 add(cohortRoot,'p','같은 유형에서 기준 종가부터 마지막 종가까지 겹치면 앞선 구간만 셉니다. 유형 간에는 중복될 수 있습니다. 60회 공통 표본은 사후 비교용입니다.');
 for(const group of groups){
  const box=add(cohortRoot,'details');box.dataset.kind=group.kind;
  add(box,'summary',kinds[group.kind]+' · 공개 '+group.total+'건');
  renderSigns(box,review,group.kind);
  const follow=add(box,'details');
  add(follow,'summary','초기 반등 이후 기준가와 이전 저점 이탈');
  add(follow,'p','긴 구간까지 관측한 동일 사례를 비교합니다. 이전 20회 저점은 짧은 구간까지 이탈하지 않은 경우만 집계합니다.');
  for(const f of group.followThrough){
   const section=add(follow,'section'),n=f.counts;
   section.dataset.followThrough=f.to;
   add(section,'h4',f.from+'회 → '+f.to+'회 · 공통 '+f.rows.length+'건 · 중첩 제외 '+f.excluded+'건 · 미확보 '+f.incomplete+'건');
   if(!f.rows.length)continue;
   add(section,'p','초기 반등 확인 후 기준가 하회 · 이미 발생 '+n['already-broken']+'건 · 새로 발생 '+n['new-break']+'건');
   add(section,'p','초기 확인 후 기준가 유지 · 종료 +2% 이상 '+n.held+'건 · +2% 미만 '+n.mixed+'건');
   add(section,'p','늦게 확인 '+n.late+'건 · 끝까지 미확인 '+n.none+'건 · 이전 저점 신규 이탈 '+(f.lowEligible?f.newLows+'/'+f.lowEligible+'건':'비교 불가'));
   for(const r of f.rows)if(r.state==='new-break'||r.newLow)add(section,'p',r.id+(r.state==='new-break'?' · 기준가 하회 '+r.breakDate:'')+(r.newLow?' · 이전 저점 이탈':''));
  }
  for(const w of group.windows){
   const row=add(box,'section');row.dataset.period=w.observations;
   add(row,'h4',w.observations+'회 관측 · 미확보 '+w.incomplete+'건 · 중첩 제외 '+w.overlaps.length+'건');
   if(w.overlaps.length)add(row,'p',w.overlaps.map(o=>o.id+' 제외 ('+o.withId+'와 중첩)').join(' · '));
   showPaths(row,w.observations===60?'기간별 = 60회 공통':'기간별',w.available);
   if(w.observations!==60)showPaths(row,'60회 공통',w.fixed);
  }
 }
}

function renderSigns(root,review,kind){
 const panel=add(root,'details');
 panel.dataset.signReview=kind;
 add(panel,'summary','발표 전 징후별 결과 비교');
 add(panel,'p','직전 종가까지의 징후를 사용합니다. 고점과 저점은 앞 10회와 뒤 10회 종가, 변동성은 각 10회 수익률의 표준편차를 비교합니다.');
 function choose(label,choices){
  const wrap=add(panel,'label',label+' '),select=add(wrap,'select');
  for(const [value,name] of choices)add(select,'option',name).value=value;
  select.onchange=refresh;
  return select;
 }
 const signal=choose('징후',[['low','저점 유지 또는 상승'],['high','고점 상승'],['ma','20일선 상회'],['volatility','변동성 축소'],['breadth','상승 종목 비율 증가'],['credit','신용스프레드 유지 또는 축소']]);
 const period=choose('후속 관측',[5,10,20,60].map(n=>[n,n+'회']));
 const sample=choose('표본',[['available','기간별'],['fixed','60회 공통']]);
 const result=add(panel,'div');result.setAttribute('aria-live','polite');
 function refresh(){
  const r=compareTransitionSigns(review,{kind,observations:Number(period.value),sign:signal.value,fixed:sample.value==='fixed'});
  result.replaceChildren();
  add(result,'p','후속 미확보 '+r.incomplete+'건 · 중첩 제외 '+r.overlaps.length+'건 · 징후 미확인 '+r.missing.length+'건');
  if(r.missing.length)add(result,'p','징후 자료 부족 · '+r.missing.join(', '));
  showPaths(result,'징후 있음',r.yes);
  showPaths(result,'징후 없음',r.no);
  add(result,'p',r.medianGap===null?'한쪽 표본이 없어 차이 계산 보류':'변화율 중앙값 차이(있음 − 없음) '+fmt(r.medianGap)+'%p');
  add(result,'p','선택 사례의 관측 결과입니다. 예측력이나 지속 회복이 확정된 것은 아닙니다.');
 }
 refresh();
}

// Use the very same ten (or fewer) cases shown below, already cut at the selected NY day.
function renderPriorCohorts(parent,past){
 const box=add(parent,'section');box.id='ptPriorCohorts';
 add(box,'h4','선택 발표일 전에 끝난 이전 사례');
 add(box,'p','뉴욕 발표일 당일 종가는 제외합니다. 기간별로 기준 종가부터 겹치지 않는 앞선 사례를 채택합니다.');
 const previous={cases:past};
 const [group]=transitionCohorts(previous);
 for(const {observations,available:s,overlaps,incomplete} of group.windows){
  add(box,'h5',observations+'회 · 채택 '+s.ids.length+'건 · 중첩 제외 '+overlaps.length+'건 · 당시 미확보 '+incomplete+'건');
  if(!s.ids.length)continue;
  add(box,'p',s.ids.join(', ')+' · 변화율 중앙값 '+fmt(s.median)+'% · 가장 큰 낙폭 '+fmt(s.worst)+'%');
  add(box,'p',Object.entries(s.paths).map(([key,n])=>pathLabel[key]+' '+n+'건').join(' · '));
 }
 add(box,'p','아래 비교는 위의 이전 사례만 사용합니다. 60회 공통 표본은 선택 발표일 전에 60회 관측을 마친 사례로 제한합니다.');
 renderSigns(box,previous,group.kind);
}
