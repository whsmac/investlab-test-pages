import {derivativePairs} from '../analysis/forecast-derivative-pairs.mjs';
import {researchModelDefinition} from '../analysis/phase2-model-definitions.mjs';
import {showAuditRows} from './directional-audit-list.mjs';
const add=(root,tag,text)=>{
 const el=document.createElement(tag);el.textContent=text;root.append(el);return el;
};
export function forecastIssues(item){
 const reasons={'missing-model':'누락',duplicate:'중복','late-recording':'발행일 이후 기록','baseline-unconfirmed':'기준 종가 미확인',
 'pending-target':'목표일 대기','retrospective-only':'결과 확보 후 기록','missing-target-observation':'목표 종가 없음'};
 const fields={baseClose:'기준 종가',issuedAt:'발행 시각',inputAvailableThrough:'입력 마감'};
 const diff=(item.differences??[]).map(x=>' · '+x.reference+' 대비 '+x.modelId+' '+x.fields.map(k=>fields[k]).join('·')+' 다름').join('');
 const delayed=item.sameDayDelayed?' · 당일 지연 모델 '+item.sameDayDelayed.join(', '):'';
 return diff+delayed+(item.issues??[]).map(x=>' · '+x.modelId+' '+(reasons[x.reason]??'자료 확인 필요')).join('');
}
export function showDerivativePairs(root,r,fmt){
 if(!r.metrics.some(m=>['E','F'].includes(m.modelId)))return;
 const panel=add(root,'details','');panel.id='fpDerivativePairs';panel.style.overflowWrap='anywhere';
 add(panel,'summary','파생 수급 포함 모델 비교 · '+r.horizonDays+' 달력일');
 add(panel,'p','선택한 모델 전체의 공통 기간을 유지합니다. 오차 감소폭은 기존 모델의 절대오차에서 비교 모델의 절대오차를 뺀 값입니다.');
 add(panel,'p','가중치는 초기 연구 설정입니다. 다른 요소의 비중도 달라지므로 차이를 파생 수급만의 효과로 볼 수 없습니다. 실제 사용 자료와 구현은 미검증입니다.');
 const label=add(panel,'label','발행·기록 시각 일치 기간만 보기 ');
 const strict=add(label,'input','');strict.type='checkbox';label.hidden=r.mode!=='declared-issued';
 const body=add(panel,'div','');
 function draw(){
  body.replaceChildren();
  for(const x of derivativePairs(r,{atIssueOnly:strict.checked})){
   const card=add(body,'section','');card.dataset.derivativePair=x.reference+x.candidate;
   add(card,'h4',x.reference+' → '+x.candidate+' · 파생 수급 비중 '+researchModelDefinition(x.candidate).weights.derivatives+'%');
   if(x.status==='missing-reference'){add(card,'p',x.reference+' 모델을 함께 선택하세요.');continue;}
   if(x.status==='empty'||x.status==='invalid'){add(card,'p',x.status==='empty'?'공통 기간 없음':'오차 계산 범위 초과');continue;}
   if(x.status==='mixed')add(card,'p','모델 버전 또는 설정 혼합 · 기간별 대조만 가능');
   else{
    add(card,'p','공통 '+x.n+'건 · 평균 절대오차 감소폭 '+fmt(x.meanGain)+'%p · 감소 '+x.improved+'건 · 동일 '+x.equal+'건 · 증가 '+x.worse+'건');
    add(card,'p','방향 일치 · '+x.reference+'만 '+x.referenceOnly+'건 · '+x.candidate+'만 '+x.candidateOnly+'건');
   }
   const list=add(card,'details','');add(list,'summary','기준일별 절대오차 '+x.n+'건');
   showAuditRows(list,x.rows,'파생 수급 비교', (parent,p)=>{
    const timing={'at-issue':'발행·기록 일치','same-day':'당일 지연 포함',simulation:'과거 모의'};
    add(parent,'p',p.baseDate+' → '+p.targetDate+' · '+timing[p.timing]+' · '+x.reference+' '+p.referenceVersion+' '+fmt(p.before)+'%p → '+x.candidate+' '+p.candidateVersion+' '+fmt(p.after)+'%p · 감소폭 '+fmt(p.gain)+'%p');
   },{field:'목표일',value:p=>p.targetDate});
  }
 }
 strict.onchange=draw;draw();
}

import {sixModelHorizons} from '../analysis/phase2-forecast-paired.mjs';
export function mountSixHorizons(root,packet,scope,fmt,status){
 const panel=add(root,'details','');panel.id='fpSixHorizons';panel.style.overflowWrap='anywhere';
 add(panel,'summary','A~F 전체 모델 · 예측 기간별 비교');
 add(panel,'p','모델 선택과 관계없이 A~F가 모두 있는 동일 기간만 비교합니다. 평가 목표일 '+scope.from+' ~ '+scope.to+' · '+(scope.version==='first'?'최초':'최신')+' 버전');
 add(panel,'p','같은 길이 안에서 먼저 시작한 기간을 우선합니다. 기간 길이가 다르면 같은 날짜가 포함될 수 있어 건수와 오차를 합산하지 않습니다. 실제 파생 수급 기여도는 검증 전입니다.');
 const button=add(panel,'button','기간별 공통 표본 확인');button.type='button';
 const result=add(panel,'div','');result.setAttribute('aria-live','polite');
 button.onclick=()=>{
  result.replaceChildren();
  try{
   const groups=sixModelHorizons(packet,{...scope,consent:true});
   if(!groups.length){add(result,'p','평가 범위에 A~F 예측 기록이 없습니다.');return;}
   const label=add(result,'label','발행·기록 시각 일치 기간만 보기 ');
   const strict=add(label,'input','');strict.type='checkbox';label.hidden=scope.mode!=='declared-issued';
   const body=add(result,'div','');
   function draw(){
    body.replaceChildren();
    showAuditRows(body,groups,'예측 기간', (parent,r)=>{
     const box=add(parent,'details','');box.dataset.calendarDays=String(r.horizonDays);
     const paired=strict.checked?r.timing.atIssue:r.n;
     add(box,'summary',r.horizonDays+' 달력일 · 공통 '+paired+'/'+r.candidateCount+'건');
     for(const x of derivativePairs(r,{atIssueOnly:strict.checked})){
      const text=x.status==='local'?'평균 절대오차 감소폭 '+fmt(x.meanGain)+'%p · 감소 '+x.improved+'건 · 동일 '+x.equal+'건 · 증가 '+x.worse+'건':
       x.status==='mixed'?'모델 버전 또는 설정 혼합 · 평균 보류':x.status==='invalid'?'계산 범위 초과':'공통 기간 없음';
      add(box,'p',x.reference+' → '+x.candidate+' · '+text);
     }
     const delayed=new Set(strict.checked?r.paired.filter(x=>x.timing!=='at-issue').map(x=>x.targetDate):[]);
     const audit=add(box,'details','');add(audit,'summary','목표일별 포함·제외 근거');
     showAuditRows(audit,r.audit,'여섯 모델 목표일',(page,x)=>{
      const state=x.status==='paired'&&delayed.has(x.targetDate)?'당일 지연 기록 제외':status[x.status];
      add(page,'p',x.baseDate+' → '+x.targetDate+' · '+state+forecastIssues(x));
     },{field:'목표일',value:x=>x.targetDate});
    },{field:'달력일 수',value:x=>String(x.horizonDays),search:true});
   }
   strict.onchange=draw;draw();
  }catch(e){result.replaceChildren();add(result,'p','기간 대조 보류 · '+e.message);}
 };
}
