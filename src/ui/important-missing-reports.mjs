import {reviewCollectionPacket} from '../analysis/phase2-institution-collection.mjs';

function add(parent,tag,text=''){
 const node=document.createElement(tag);
 node.textContent=text;
 parent.append(node);
 return node;
}

export function renderMissingReports(root,items){
 root.replaceChildren();
 root.dataset.missingReports=String(items.length);
 add(root,'p','중요 자료 반복 미확보 '+items.length+'건 · 입력한 기록 기준');
 if(!items.length)return;
 const list=add(root,'div');
 let index=0;
 const more=add(root,'button','다음 5건 보기');
 more.type='button';
 more.style.minHeight='48px';
 more.onclick=()=>{
  const end=Math.min(items.length,index+5);
  for(;index<end;index++){
   const n=items[index],d=add(list,'details');
   const label=add(d,'summary','중요 · '+n.sourceName+' · '+n.title+' · '+n.count+'회 실패');
   label.style.minHeight='48px';
   add(d,'p','발표일 '+(n.publishedAt??'미확인')+' · 최종 실패 '+n.lastAttemptAt);
   add(d,'p','실패 이유 · '+n.reason);
   add(d,'p','활용 목적 · '+n.purpose);
   add(d,'p','필요 자료 · '+n.needed+' · '+n.requestId);
  }
  more.hidden=index===items.length;
 };
 more.onclick();
}

export function mountMissingReports(parent){
 if(!parent)return;
 const panel=add(parent,'details');
 if(parent.id==='knowledgeBriefing')parent.querySelector('h2')?.after(panel);
 panel.id='importantMissingReports';
 panel.style.overflowWrap='anywhere';
 add(panel,'summary','중요 자료 미확보 안내').style.minHeight='48px';
 add(panel,'p','기관 전망의 자료수집과 같은 상태 JSON을 선택하세요. 중요 자료가 연속 두 번 이상 누락된 경우만 표시합니다. 이 화면에서만 읽으며 자동 요청하거나 전송하지 않습니다.');
 const label=add(panel,'label',' 자료 이용조건 확인');
 const consent=document.createElement('input');
 consent.type='checkbox';
 label.prepend(consent);
 const file=add(add(panel,'label',' 수집 상태 JSON '),'input');
 file.type='file';file.accept='.json,application/json';file.style.maxWidth='100%';file.disabled=true;
 file.style.cssText='display:block;width:100%;min-width:0;max-width:100%;box-sizing:border-box';
 const clear=add(panel,'button','자료 지우기');
 clear.type='button';clear.style.minHeight='48px';
 const status=add(panel,'p','자료 미연결');status.setAttribute('role','status');
 const out=add(panel,'div');
 const link=add(panel,'a','기관 전망에서 자료수집 탭 열기');
 link.href='institution-outlook.html#institutionCollectionReview';
 let epoch=0;
 function reset(){
  ++epoch;out.replaceChildren();delete out.dataset.missingReports;
  file.value='';file.disabled=!consent.checked;status.textContent='자료 미연결';
 }
 function forget(){consent.checked=false;reset();}
 clear.onclick=forget;consent.onchange=reset;
 window.addEventListener('pagehide',forget);
 panel.ontoggle=()=>{if(!panel.open)forget();};
 file.onchange=async()=>{
  const token=++epoch,f=file.files[0];
  out.replaceChildren();delete out.dataset.missingReports;
  status.textContent='입력 확인 중';
  try{
   if(!consent.checked||!f?.size||f.size>2000000)throw Error();
   const bytes=await f.arrayBuffer();
   if(token!==epoch||!panel.open||!panel.isConnected||!consent.checked)return;
   const packet=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
   const asOf=new Date().toISOString();
   const review=reviewCollectionPacket(packet,{consent:true,asOf});
   renderMissingReports(out,review.missingReports);
   status.textContent='확보 여부는 입력 기록과 대조하세요. 원문 및 실제 수집 상태는 미검증입니다.';
  }catch{
   if(token===epoch){reset();status.textContent='확인 보류 · 상태 JSON 형식과 용량(2MB 이하)을 확인하세요.';}
  }
 };
}
