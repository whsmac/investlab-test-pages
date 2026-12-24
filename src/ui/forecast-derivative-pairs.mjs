import {derivativePairs} from '../analysis/forecast-derivative-pairs.mjs';
import {researchModelDefinition} from '../analysis/phase2-model-definitions.mjs';
import {showAuditRows} from './directional-audit-list.mjs';
const add=(root,tag,text)=>{
 const el=document.createElement(tag);el.textContent=text;root.append(el);return el;
};
export function forecastIssues(item){
 const reasons={'missing-model':'누락',duplicate:'중복','late-recording':'발행일 이후 기록','baseline-unconfirmed':'기준 종가 미확인',
 'pending-target':'목표일 대기','retrospective-only':'결과 확보 후 기록','missing-target-observation':'목표 종가 없음'};
 return (item.issues??[]).map(x=>' · '+x.modelId+' '+(reasons[x.reason]??'자료 확인 필요')).join('');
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
