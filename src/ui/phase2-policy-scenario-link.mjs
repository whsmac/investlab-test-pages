import {researchIndexLabel,researchObservationPeriod} from './phase2-research-display.mjs';
import {CORE_INDICATORS} from '../analysis/phase2-core-indicators.mjs';
import {savedForecastReview} from './phase2-forecast-references-panel.mjs';
import {compareSavedPolicyContext,matchPolicyReference,readPolicyStudy,POLICY_PATHS} from '../analysis/phase2-policy-contrast.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
let ref=null,linked=null,epoch=0;
function render(){const root=$('psOutput');root.replaceChildren();if(!ref){$('psStatus').textContent='정책 환경 연구 참조 미연결';return;}
 try{const m=matchPolicyReference(ref,{asOf:new Date().toISOString(),consent:true,ticker:$('lsTicker').value,baseDate:$('lsDate').value,months:Number($('lsHorizon').value)});if(!m.matched){$('psStatus').textContent='참조 불일치: 지수·기준일을 확인하세요. 자동 변경하지 않습니다.';return;}
 const x=m.reference;$('psStatus').textContent='선언 지수·기준일 일치 · 실제 자료와 기준점 미검증';
 add(root,'p',x.researchId+' · 버전 '+x.dataVersion+' · ' +researchIndexLabel(x.ticker)+' · '+x.baseDate+' · 비교시점 '+x.cutoff+' · 사례 '+x.caseIds.join(', '));
 const t=m.timing;
 const saved=savedForecastReview();
 let link=compareSavedPolicyContext(m,saved);
 if(linked){
  const {eventDate,link:pair}=linked,c=pair.pattern.case,s=c.selected;
  const section=add(root,'section');section.id='psPattern';section.style.overflowWrap='anywhere';
  add(section,'h4','09번 유사사례와 11번 정책 사건');
  add(section,'p',pair.eventId+' · 뉴욕 발표일 '+eventDate+' · 과거 구간 '+s.start+' ~ '+s.end);
  add(section,'p','비교 구간 '+c.queryStart+' ~ '+c.queryEnd+' · 선택 순위 '+s.rank+' / '+c.matchCount+' · 거리 '+s.distancePct+'%');
  add(section,'p','수익률 기준일 '+s.end+' · 관측 종료 '+s.outcomeEnd);
  add(section,'p','정책 발표 직전 종가와 유사패턴 종료일 종가의 날짜가 다르면 등락 방향도 달라질 수 있습니다.');
  add(section,'p','과거 사례 이후 '+researchObservationPeriod(c.horizon)+' 수익률 '+s.forwardReturnPct+'% · 최대 낙폭 '+s.maxDrawdownPct+'% · 향후 전망치로 사용하지 않습니다.');
  if(linked.basis){
   const names={hike:'금리 인상','hike-slowdown':'인상 속도 둔화','hike-stop':'인상 중단',hold:'동결',cut:'금리 인하','dovish-remarks':'완화 발언','qt-change':'양적긴축 변경',unknown:'유형 미확인'};
   const b=linked.basis;
   add(section,'p','정책 사건 · '+names[b.kind]+' · 발표 24시간 전과 비교 기준일 직전의 지표 방향');
   for(const [key,label] of [['same','방향 일치'],['different','방향 다름'],['unknown','비교 보류']]){
    const rows=b.evidence.filter(v=>v.relation===key);
    if(rows.length)add(section,'p',label+' '+rows.length+'개 · '+rows.map(v=>CORE_INDICATORS.find(i=>i.id===v.indicatorId).label).join(', '));
   }
   add(section,'p','자료 마감일의 사후 값은 제외했습니다. 방향 일치는 정책 효과나 위험 원인을 입증하지 않습니다.');
  }else add(section,'p','기준일 전 정책 근거 미연결');
  if(link.status==='retrospective'&&(link.eventId!==pair.eventId||saved.rows.find(v=>v.researchId===x.researchId)?.event.date!==eventDate))link={status:'linkedEvent'};
 }
 const summary=add(root,'section','');summary.id='psForecastContext';
 add(summary,'h4','보존 전망의 연구 근거 대조');
 if(link.status==='retrospective'){
  const impact={upward:'상향',downward:'하향',mixed:'상충',uncertainty:'불확실성',none:'영향 없음'};
  add(summary,'p',link.forecastId+' · '+link.forecastCutoff+' · 사건 '+link.eventId+' · 연구 v'+link.version);
  add(summary,'p','당시 '+(link.disposition==='used'?'활용':'미활용')+' 선언 · '+impact[link.impact]+' · 지지 '+link.supports+'건 · 반대 '+link.counter+'건 · 가용 미확인 '+link.unknown+'건');
  add(summary,'p','정책 자료 버전과 연구 버전은 별개입니다. 뒤에 나온 정책 자료는 당시 전망에 반영하지 않습니다.');
 }else add(summary,'p',({linkedEvent:'연결한 유사사례의 정책 사건 ID 또는 발표일과 보존 전망 사건이 다릅니다.',unlinked:'보존 전망 참조 파일을 연결하면 당시 선언을 비교할 수 있습니다.',context:'지수·기준일·전망기간 불일치',research:'보존 전망에 같은 연구 ID 없음',case:'연구 ID는 같지만 사건 ID 불일치',order:'전망 마감 이후 자료인지 확인 필요'})[link.status]);
 const scope=add(root,'section','');scope.id='psTiming';
 add(scope,'h4','사후 검토용 · 전망 기준일 이후 자료');
 add(scope,'p','목표일 '+t.targetDate+' · 자료 마감일 '+t.cutoffDate+' (뉴욕) · 기준일에서 '+t.elapsedDays+'일 경과');
 add(scope,'p',t.phase==='during'?'자료 마감일부터 목표일까지 '+t.remainingDays+'일':t.phase==='target-day'?'자료 마감일이 목표일과 같습니다.':'자료 마감일이 목표일을 지났습니다.');
 add(scope,'p','달력일 기준입니다. 당시 전망의 사전 근거로 사용할 수 없으며 사례 원문과 실제 발표 시각은 별도 확인이 필요합니다.');
 const details=add(scope,'details');
 add(details,'summary','같은 자료 마감일로 전망기간 5개 비교');
 const list=add(details,'ul');
 for(const h of m.horizons){
  const delta=h.phase==='during'?'목표일까지 '+h.remainingDays+'일':h.phase==='after'?'목표일 '+h.pastDays+'일 경과':'목표일 당일';
  const item=add(list,'li',h.months+'개월 · '+h.targetDate+' · '+delta);
  if(h.months===t.months){item.setAttribute('aria-current','true');add(item,'strong',' · 선택');}
 }
 for(const p of POLICY_PATHS){add(root,'h3',p.label);add(root,'p','검토 조건: '+p.condition+' · 반대 근거: '+p.counter);}
 add(root,'p','참조 정보만 연결합니다. 위 가정은 낙관·기준·비관 수익률과 자동 대응하지 않으며, 수익률·위험·현금 비율·주문을 자동 변경하지 않습니다.');
 }catch(e){$('psStatus').textContent='연결 보류: '+e.message;}}
function forget(){++epoch;ref=null;linked=null;$('psFile').value='';render();}
$('psConsent').onchange=()=>{forget();$('psFile').disabled=!$('psConsent').checked;};$('psClear').onclick=()=>{forget();$('psConsent').checked=false;$('psFile').disabled=true;};
$('psFile').onchange=async()=>{const f=$('psFile').files[0];forget();const n=epoch;try{if(!f||f.size>65536||!$('psConsent').checked)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!$('psConsent').checked)return;({reference:ref,linked}=readPolicyStudy(p,{asOf:new Date().toISOString(),consent:true}));render();}catch(e){if(n===epoch)$('psStatus').textContent='등록 보류: '+e.message;}};
for(const id of ['lsTicker','lsDate','lsHorizon'])for(const e of ['input','change'])$(id).addEventListener(e,render);
$('lsClear').addEventListener('click',()=>{forget();$('psConsent').checked=false;$('psFile').disabled=true;});
render();

document.addEventListener('investlab-forecast-review-change',render);
