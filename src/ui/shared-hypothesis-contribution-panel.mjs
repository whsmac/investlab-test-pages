// Synthetic local analysis only. History is isolated from ordinary hypothesis reviews.
import {createHypothesisContributionHistory} from '../analysis/shared-hypothesis-contribution.mjs';
export function attachHypothesisContribution({get,getRecords}){
 const history=createHypothesisContributionHistory(),root=get('skContributionReview'),file=get('skHcFile'),consent=get('skHcConsent'),status=get('skHcStatus'),out=get('skHcHistory');
 let entry=null,generation=0,busy=false;
 const text=(parent,tag,value)=>{const e=document.createElement(tag);e.textContent=value;parent.append(e);return e;};
 const number=(v,suffix)=>v===null?'미산정':v.toFixed(2)+suffix;
 const pct=v=>number(v===null?null:v*100,'%');
 const reasons={'missing-model':'비교 모델 자료 누락','different-cutoff':'발행·입력 시점 불일치','different-observation':'기준·실제 관측자료 불일치','training-after-cutoff':'학습자료 시점 초과','research-after-cutoff':'연구·계획 시점 초과','evidence-missing':'가설 근거 누락','evidence-time-mismatch':'근거 이용 시점 불일치','input-link-mismatch':'입력 식별정보 불일치'};
 const labels={improved:'개선',worsened:'악화',unchanged:'동일'};
 function sync(){file.disabled=busy||!entry||!consent.checked;}
 function render(){
  out.replaceChildren();if(!entry)return;
  const rows=history.list(entry.id);
  for(const run of [...rows].reverse()){
   const r=run.result,p=run.packet,a=text(out,'article','');a.className='claim';
   text(a,'h4','기여도 검토 v'+run.version);
   text(a,'p',run.asOf+' · '+r.ticker+' · '+(r.mode==='declared-issued'?'발행 선언':'사후 모의')+' · '+p.plan.horizonDays+'일');
   text(a,'p','동일 표본 '+r.n+'/'+r.plannedCount+'건 · 제외 '+(r.plannedCount-r.n)+'건 · '+(r.minimumSampleMet?'입력 표본 조건 충족':'입력 표본 또는 기간 부족')+' · 전체 표본 확보 여부 미확인');
   const compare=(title,vals,fmt,max)=>{text(a,'h5',title);for(let i=0;i<2;i++){const line=text(a,'p',(i?'가설 추가 모델 ':'기존 모델 ')+[p.baseline.id,p.augmented.id][i]+' · '+fmt(vals[i]));if(vals[i]!==null){const meter=document.createElement('meter');meter.min=0;meter.max=max;meter.value=vals[i];meter.setAttribute('aria-label',title+' '+(i?'가설 추가':'기존'));meter.style.width='100%';line.append(meter);}}};
   compare('평균 절대오차 (낮을수록 작음)',[r.baselineMae,r.augmentedMae],v=>number(v,'%p'),Math.max(1,r.baselineMae??0,r.augmentedMae??0));
   text(a,'p','평균 절대오차 감소량 '+number(r.maeImprovement,'%p')+' (음수는 악화)');
   compare('방향 적중률',[r.baselineDirectionRate,r.augmentedDirectionRate],pct,1);
   text(a,'p','방향 적중률 변화 '+number(r.directionChangePctPoints,'%p'));
   text(a,'p','개선 '+r.improved+'건 · 악화 '+r.worsened+'건 · 동일 '+r.unchanged+'건');
   const d=text(a,'details','');text(d,'summary','사례별 검토 및 제외 사유 ('+r.plannedCount+'건)');
   const pairs=new Map(r.paired.map(x=>[x.targetDate,x]));
   for(const item of r.audit){
    const pair=pairs.get(item.targetDate);
    const row=text(d,'p',item.baseDate+' ~ '+item.targetDate+' · '+(pair?labels[pair.classification]+' · 기존 오차 '+number(pair.baselineErrorPctPoints,'%p')+' / 추가 오차 '+number(pair.augmentedErrorPctPoints,'%p')+' · 방향 '+(pair.baselineDirectionMatch?'적중':'불일치')+' → '+(pair.augmentedDirectionMatch?'적중':'불일치'):'제외: '+reasons[item.status]));
    row.dataset.status=item.status;
   }
   text(a,'p','합성 미검증 · 학습조건·원본·인과 미확인 · 모델 반영 불가');
  }
  if(!rows.length)text(out,'p','보존된 기여도 검토 없음');
 }
 function open(r){generation++;busy=false;entry=r?.entry_kind==='derived'?r:null;file.value='';consent.checked=false;root.hidden=!entry;root.open=false;status.textContent='비교자료 미연결';sync();render();}
 function reset(){history.reset();open(null);}
 consent.onchange=()=>{generation++;busy=false;file.value='';sync();status.textContent='비교자료 미연결 · 이전 검토 보존';};
 file.onchange=async()=>{const token=++generation,f=file.files[0],selected=entry?.id;busy=true;sync();
  try{
   if(!consent.checked||!selected||!f||f.size>2000000)throw Error('선택 연구와 2MB 이하 합성 자료 확인 필요');
   const raw=JSON.parse(await f.text());
   if(token!==generation||!consent.checked||entry?.id!==selected)return;
   const r=history.append(getRecords(),raw,{entryId:selected,asOf:new Date().toISOString(),consent:true});render();
   status.textContent='기여도 검토 v'+r.snapshot.version+' 현재 탭 보존 · '+(r.duplicate?'동일 재검토':'새 검토')+' · 모델 반영 불가';
  }catch(e){if(token===generation)status.textContent='비교 보류: '+e.message+' · 기존 검토 유지';}
  finally{if(token===generation){busy=false;consent.checked=false;file.value='';sync();}}
 };
 return {open,reset};
}
