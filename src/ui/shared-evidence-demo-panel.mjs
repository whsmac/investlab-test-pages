// Synthetic shared compose attachment controls. No network, persistent storage or binary retention.
import {normalizeEvidence,inspectEvidenceBytes,REVIEW_FILE_MAX} from '../analysis/shared-evidence-review.mjs';
const temporaryEntry='00000000-0000-0000-0000-000000000000';
export function attachSharedEvidenceDemo({get,onChange}){
 let items=[],generation=0,pending=false;
 const status=get('skEvidenceStatus'),list=get('skEvidenceList'),file=get('skEvidenceFile');
 const base=()=>({id:crypto.randomUUID(),label:'',observedDate:new Date(Date.now()+9*3600000).toISOString().slice(0,10)});
 function render(){
  list.replaceChildren();
  for(const item of items){
   const row=list.ownerDocument.createElement('p'),b=list.ownerDocument.createElement('button');
   row.textContent=(item.kind==='file'?item.name:item.kind==='url'?item.url:'AI 질문·답변')+' · 미검증 · 미저장 ';
   b.type='button';b.textContent='제외';b.onclick=()=>{generation++;pending=false;items=items.filter(x=>x.id!==item.id);onChange();render();};row.append(b);list.append(row);
  }
 }
 function add(next){normalizeEvidence([...items,...next],{entryId:temporaryEntry,consent:true});items=[...items,...next];onChange();render();status.textContent='첨부 후보 '+items.length+'건 · 실제 저장 없음';}
 function inputChanged(){generation++;pending=false;onChange();}
 for(const id of ['skEvidenceUrl','skEvidenceQuestion','skEvidenceAnswer'])get(id).addEventListener('input',inputChanged);
 get('skEvidenceAddUrl').onclick=()=>{try{add([{...base(),kind:'url',url:get('skEvidenceUrl').value}]);get('skEvidenceUrl').value='';}catch(e){status.textContent=e.message;}};
 get('skEvidenceAddAI').onclick=()=>{try{add([{...base(),kind:'ai_exchange',question:get('skEvidenceQuestion').value,answer:get('skEvidenceAnswer').value}]);get('skEvidenceQuestion').value=get('skEvidenceAnswer').value='';}catch(e){status.textContent=e.message;}};
 file.onchange=async()=>{
  const selected=Array.from(file.files||[]),g=++generation;pending=true;onChange();status.textContent='파일 기초 검사 중';
  try{
   if(items.length+selected.length>10)throw Error('첨부는 최대 10건');
   const next=[];
   for(const f of selected){
    if(f.size<=0||f.size>REVIEW_FILE_MAX)throw Error('파일 용량 오류');
    const info=await inspectEvidenceBytes(new Uint8Array(await f.arrayBuffer()),f.type);
    if(g!==generation)return;
    next.push({...base(),kind:'file',name:f.name,mime:info.mime,size:info.size,sha256:info.sha256});
   }
   if(g===generation)add(next);
  }catch(e){if(g===generation)status.textContent=e.message;}
  finally{if(g===generation){pending=false;file.value='';}}
 };
 function snapshot(){
  if(pending)throw Error('파일 검사 완료 후 미리보기');
  if(get('skEvidenceUrl').value.trim()||get('skEvidenceQuestion').value.trim()||get('skEvidenceAnswer').value.trim())throw Error('입력한 링크 또는 AI 답변을 추가하거나 비워 주세요');
  return structuredClone(items);
 }
 function reset(){generation++;pending=false;items=[];for(const id of ['skEvidenceFile','skEvidenceUrl','skEvidenceQuestion','skEvidenceAnswer'])get(id).value='';status.textContent='';render();}
 return {snapshot,reset};
}
