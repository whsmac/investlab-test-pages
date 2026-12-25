import {retainedReportUrlCandidates} from '../analysis/phase2-retained-report-identity.mjs';
import {stageManualSource} from '../analysis/institution-manual-intake.mjs';

export function mountManualIntake(root,packet,requests,current,apply){
 const add=(p,tag,t='')=>{
  const n=document.createElement(tag);n.textContent=t;p.append(n);return n;
 };
 const available=requests.filter(x=>x.state!=='rights-blocked');
 if(!available.length)return;
 const box=add(root,'details');box.id='icIntake';
 add(box,'summary','수동 확보 자료와 요청 연결');
 add(box,'p','원본은 직접 보관하세요. PDF·사진의 파일 지문만 수집 상태에 추가합니다. 기존 수집 상태와 개인 보존 기관 보고서의 지문을 함께 대조합니다. 자료의 진위와 사용 권한은 자동으로 확인되지 않습니다.');
 const select=add(add(box,'label','확보 요청 '),'select');select.style.maxWidth='100%';
 for(const j of available)select.add(new Option(j.manualRequest.requestId+' · '+j.title,j.id));
 const note=add(box,'p');
 const label=add(box,'label',' 이 요청에 해당하는 자료로 이용권한을 확인했습니다.');
 const consent=document.createElement('input');consent.type='checkbox';label.prepend(consent);
 const file=add(add(box,'label',' 기기 파일 '),'input');file.type='file';file.accept='application/pdf,image/jpeg,image/png,image/webp';file.style.maxWidth='100%';
 const button=add(box,'button','기존 지문 대조 후 검토 대기로 등록');button.type='button';
 const status=add(box,'p');status.setAttribute('role','status');
 let revision=0;
 function clear(){
  revision++;file.value='';file.disabled=!consent.checked;button.disabled=true;status.textContent='';
  const job=available[select.selectedIndex];
  const retained=retainedReportUrlCandidates(job.sourceUrl);
  note.textContent=job.sourceName+' · '+job.title+' · '+job.needed+(retained.length?' · 보존 원문과 같은 URL: '+retained.map(d=>d.number+'번').join(', ')+' (동일 판본 단정 불가, 기존 원문부터 확인)':'');
 }
 select.onchange=()=>{consent.checked=false;clear();};
 consent.onchange=clear;
 file.onchange=()=>{revision++;button.disabled=!file.files.length||!consent.checked;status.textContent='';};
 box.ontoggle=()=>{if(!box.open)select.onchange();};
 button.onclick=async()=>{
  const token=++revision;
  const valid=()=>token===revision&&box.isConnected&&box.open&&current()&&consent.checked;
  if(!valid())return;
  button.disabled=true;status.textContent='기존 등록 자료 대조 중';
  try{
   const next=await stageManualSource(packet,select.value,file.files[0],{consent:true,asOf:new Date().toISOString()});
   if(valid())apply(next);
  }catch(e){if(valid()){status.textContent=e.message;button.disabled=false;}}
 };
 clear();
}

export function saveIntakeButton(parent,packet){
 const note=document.createElement('p');
 note.textContent='검토 대기 · 원본 파일 및 파일명 미포함. 기존 수집 상태 전체와 새 지문을 함께 저장합니다. 화면을 떠나기 전에 개인 파일로 보관하세요.';
 const save=document.createElement('button');save.type='button';save.id='icIntakeSave';save.textContent='갱신한 수집 상태 저장';
 save.onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(packet)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='investlab-collection-review.json';save.after(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 parent.append(note,save);
}
