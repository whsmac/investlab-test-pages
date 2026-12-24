import {researchIndexLabel} from './phase2-research-display.mjs';
// Synthetic local analysis only. History is isolated from ordinary hypothesis reviews.
import {compareContributionRuns,createHypothesisContributionHistory,summarizeContributionHistory,classifyContributionHistory} from '../analysis/shared-hypothesis-contribution.mjs';
export function attachHypothesisContribution({get,getRecords,openOriginal}){
 const history=createHypothesisContributionHistory(),root=get('skContributionReview'),file=get('skHcFile'),consent=get('skHcConsent'),status=get('skHcStatus'),out=get('skHcHistory');
 let entry=null,generation=0,busy=false;
 const archiveConsent=get('skHcArchiveConsent'),restore=get('skHcRestore'),download=get('skHcExport'),summary=get('skHcSummary');
 const text=(parent,tag,value)=>{const e=document.createElement(tag);e.textContent=value;parent.append(e);return e;};
 const number=(v,suffix)=>v===null?'미산정':v.toFixed(2)+suffix;
 const pct=v=>number(v===null?null:v*100,'%');
 const reasons={'missing-model':'비교 모델 자료 누락','different-cutoff':'발행·입력 시점 불일치','different-observation':'기준·실제 관측자료 불일치','training-after-cutoff':'학습자료 시점 초과','research-after-cutoff':'연구·계획 시점 초과','evidence-missing':'가설 근거 누락','evidence-time-mismatch':'근거 이용 시점 불일치','input-link-mismatch':'입력 식별정보 불일치'};
 const labels={improved:'개선',worsened:'악화',unchanged:'동일'};
 function sync(){const n=entry?history.list(entry.id).length:0;file.disabled=busy||!entry||!consent.checked;restore.disabled=busy||!entry||!archiveConsent.checked||n>0;download.disabled=busy||!entry||!archiveConsent.checked||!n;}
 const tracking=get('skHcTrackingRows'),trackingSummary=get('skHcTrackingCount'),trackingFilter=get('skHcTrackingFilter');
 const states={'unreviewed':'미검토','conflicting':'결과 상충','insufficient':'표본·기간 부족','scope-changed':'비교 범위 변경','inputs-changed':'입력 변경 확인','follow-up':'추가 검토 후보','deteriorated':'악화 관측','unchanged':'변화 없음','mixed':'지표별 혼재'};
 function refresh(){
  tracking.replaceChildren();
  const rows=getRecords().filter(r=>r.entry_kind==='derived').map(r=>({r,review:classifyContributionHistory(history.list(r.id))}));
  const counts=Object.fromEntries(Object.keys(states).map(k=>[k,0]));
  for(const {review} of rows)counts[review.status]++;
  const selected=rows.filter(({review})=>!trackingFilter.value||review.status===trackingFilter.value);
  trackingSummary.textContent='파생 연구 '+rows.length+'건 · 검토 이력 보유 '+(rows.length-counts.unreviewed)+'건 · 표시 '+selected.length+'건 · '+Object.entries(states).filter(([k])=>counts[k]>0).map(([k,v])=>v+' '+counts[k]+'건').join(' / ');
  for(const {r,review} of selected){
   const a=text(tracking,'article','');a.className='claim';a.dataset.reviewState=review.status;
   text(a,'h4',r.title||Array.from(r.body).slice(0,70).join(''));
   text(a,'p',states[review.status]+' · 검토 '+review.reviewCount+'회 · 입력 표본 조건 충족 '+review.eligibleCount+'회');
   const last=review.latest;
   if(last){text(a,'p','최근 v'+last.version+' · '+last.asOf+' · '+researchIndexLabel(last.ticker)+' · '+(last.mode==='declared-issued'?'발행 선언':'사후 모의')+' · '+last.horizonDays+'일 · 동일 표본 '+last.n+'/'+last.plannedCount+'건');text(a,'p','절대오차 감소 '+number(last.maeImprovement,'%p')+' · 방향 적중률 변화 '+number(last.directionChangePctPoints,'%p'));}
   text(a,'p','합성 검토 · 실제 모델·경보 반영 불가');
   const b=text(a,'button','연구 원본 및 검토 열기');b.type='button';b.onclick=()=>{openOriginal(r.id);root.open=true;};
  }
  if(!selected.length)text(tracking,'p','선택 조건의 파생 연구 없음');
 }
 trackingFilter.onchange=refresh;
 function renderComparison(previous,run){
  const diff=compareContributionRuns(previous,run),c=diff.counts;
  const panel=text(out,'details','');
  panel.dataset.contributionChange=String(run.version);
  text(panel,'summary','검토 v'+previous.version+' → v'+run.version+' · 새로 포함 '+c.included+'건 · 새로 제외 '+c.excluded+'건 · 계획 추가 '+c.added+'건 · 계획 삭제 '+c.removed+'건');
  const names={plan:'계획',baseline:'기존 모델',augmented:'가설 추가 모델',researchPacket:'연구 묶음',baseDate:'기준일',issuedAt:'발행 시각',inputAvailableThrough:'입력 마감',evidence:'근거',baselineCase:'기존 사례',augmentedCase:'가설 추가 사례'};
  text(panel,'p',diff.scope.length?'공통 설정·자료 변경 · '+diff.scope.map(k=>names[k]).join(', '):'공통 설정·연구 묶음 동일');
  text(panel,'p','목표일로만 연결한 내역입니다. 같은 날짜라도 조건이 다를 수 있어 성과를 합산하지 않습니다.');
  const kinds={included:'새로 포함',excluded:'새로 제외',added:'계획 추가',removed:'계획 삭제',changed:'입력 또는 사유 변경',same:'개별 입력과 포함 상태 동일'};
  const list=text(text(panel,'label','목표일 '),'select','');
  list.style.cssText='max-width:100%;min-height:48px';
  for(const row of diff.rows)list.add(new Option(row.targetDate+' · '+kinds[row.kind],row.targetDate));
  const status=text(panel,'p','');status.setAttribute('role','status');
  const describe=x=>x===null?'계획 없음':x==='paired'?'표본 포함':reasons[x];
  list.onchange=()=>{
   const row=diff.rows[list.selectedIndex];
   status.textContent=row.targetDate+' · '+describe(row.prior)+' → '+describe(row.current)+
    (row.fields.length?' · 변경 항목 '+row.fields.map(k=>names[k]).join(', '):'');
  };
  list.selectedIndex=Math.max(0,diff.rows.findIndex(r=>r.kind!=='same'));
  list.onchange();
 }
 function render(){
  refresh();out.replaceChildren();summary.textContent='';if(!entry)return;
  const rows=history.list(entry.id);
  if(rows.length){const s=summarizeContributionHistory(rows);summary.textContent=['반복 검토 '+s.reviewCount+'회 · 입력 표본 조건 충족 '+s.eligibleCount+'회 · 부족 '+s.insufficientCount+'회',s.reviewCount>1?(s.sameDeclaredScope?(s.changedInputs?'동일 선언 범위 · 입력 내용 변경 확인 필요':'동일 자료 반복 · 독립 검증 아님'):'비교 범위 또는 포함 표본 변경 · 직접 비교 주의'):'반복 비교자료 없음',s.maeConflict?'절대오차 개선·악화 결과 상충': '절대오차 상충 미확인',s.directionConflict?'방향 적중률 결과 상충':'방향 적중률 상충 미확인','반복 검토를 합산하지 않음 · 모델 승인 아님'].join('\n');}
  for(const run of [...rows].reverse()){
   if(run.version>1)renderComparison(rows[run.version-2],run);
   const r=run.result,p=run.packet,a=text(out,'article','');a.className='claim';
   text(a,'h4','기여도 검토 v'+run.version);
   text(a,'p',run.asOf+' · '+researchIndexLabel(r.ticker)+' · '+(r.mode==='declared-issued'?'발행 선언':'사후 모의')+' · '+p.plan.horizonDays+'일');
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
 function open(r){generation++;busy=false;entry=r?.entry_kind==='derived'?r:null;file.value='';consent.checked=false;archiveConsent.checked=false;restore.value='';root.hidden=!entry;root.open=false;status.textContent='비교자료 미연결';sync();render();}
 function reset(){history.reset();open(null);trackingFilter.value='';tracking.replaceChildren();trackingSummary.textContent='';}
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
 archiveConsent.onchange=()=>{generation++;busy=false;restore.value='';file.value='';sync();};
 download.onclick=()=>{try{
  const raw=history.export(entry?.id,{consent:archiveConsent.checked,asOf:new Date().toISOString()});
  const url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='INVESTLAB-hypothesis-contribution-history.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  archiveConsent.checked=false;sync();status.textContent='검토이력 파일 내보내기 요청 · 실제 보관 확인 필요';
 }catch(e){status.textContent=e.message;}};
 restore.onchange=async()=>{const token=++generation,f=restore.files[0],selected=entry?.id;busy=true;sync();
  try{
   if(!archiveConsent.checked||!selected||!f||f.size>8100000)throw Error('빈 검토이력 및 합성 파일 확인 필요');
   const raw=JSON.parse(await f.text());
   if(token!==generation||!archiveConsent.checked||entry?.id!==selected)return;
   const r=history.restore(getRecords(),raw,{entryId:selected,asOf:new Date().toISOString(),consent:true});
   render();status.textContent='기여도 검토 '+r.restoredCount+'건 복원 · 원래 검토시점으로 재계산 · 모델 반영 불가';
  }catch(e){if(token===generation)status.textContent='복원 보류: '+e.message;}
  finally{if(token===generation){busy=false;archiveConsent.checked=false;restore.value='';sync();}}
 };
 return {open,reset,refresh};
}
