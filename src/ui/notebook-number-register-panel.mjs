import {makeNumberRegister,compareNumberRegister} from '../analysis/notebook-number-register.mjs';
const labels={missing:'현재 파일에 없음',reassigned:'연구 ID 또는 번호가 달라짐',changed:'기존 판본 변경',
 shorter:'이전보다 짧은 이력',same:'일치',extended:'이력 추가',added:'신규'};
function add(parent,tag,text=''){
 const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
}
export function mountNumberRegister(anchor,packet,opts,selectRecord,isActive){
 document.getElementById('nbRegister')?.remove();
 if(!packet.entries.length||!opts.consent)return;
 const box=document.createElement('details');box.id='nbRegister';box.style.overflowWrap='anywhere';
 anchor.after(box);
 const saved=makeNumberRegister(packet,opts);
 add(box,'summary','연구번호 대장 · '+saved.numbers.length+'건');
 add(box,'p','대장에는 연구노트와 첨부가 포함됩니다. 기기에 비공개로 보관하세요. 연구기록 JSON 열기로 다시 열 수 있습니다. 원본 진위와 보관 기간은 보증하지 않습니다.');
 const save=add(box,'button','번호 대장과 연구노트 저장');save.type='button';
 const status=add(box,'p');status.setAttribute('role','status');
 const search=add(add(box,'label','연구번호 또는 연구 ID 찾기 '),'input');
 search.type='search';search.maxLength=600;search.style.maxWidth='100%';
 const list=add(box,'div');
 function draw(){
  const q=search.value.trim().toLowerCase();list.replaceChildren();
  const matches=saved.numbers.filter(x=>[x.number,x.researchId].some(s=>s.toLowerCase().includes(q)));
  add(list,'p','일치 '+matches.length+'건'+(matches.length>20?' · 앞 20건 표시':''));
  for(const x of matches.slice(0,20)){
   const go=add(list,'button',x.number+' · '+x.researchId+' · v'+x.lastVersion);
   go.style.whiteSpace='normal';go.style.maxWidth='100%';go.style.overflowWrap='anywhere';
   go.type='button';go.onclick=()=>{if(go.isConnected&&isActive())selectRecord(x.researchId);};
  }
 }
 search.oninput=draw;draw();
 save.onclick=()=>{
  if(!isActive()||!save.isConnected)return;
  const blob=new Blob([JSON.stringify(saved)],{type:'application/json'});
  if(blob.size>8000000||new Blob([JSON.stringify(saved.packet)]).size>4000000){status.textContent='대장 재열기 한도 8MB 초과 · 기존 연구기록 저장을 이용하세요.';return;}
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='INVESTLAB-event-register.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const file=add(add(box,'label','이전 대장과 비교 '),'input');
 file.type='file';file.accept='.json,application/json';file.style.maxWidth='100%';
 const result=add(box,'div');result.setAttribute('aria-live','polite');
 let revision=0;
 file.onchange=async()=>{
  const token=++revision,f=file.files[0];file.value='';result.replaceChildren();
  const active=()=>revision===token&&box.isConnected&&isActive();
  if(!active()||!f)return;
  try{
   if(!f.size||f.size>8000000)throw Error();
   const raw=await f.text();if(!active())return;
   const diff=compareNumberRegister(JSON.parse(raw),packet,opts);
   add(result,'p',diff.consistent?'이전 판본 유지 확인':'이력 불일치 · 원본 파일 확인 필요');
   for(const r of diff.rows)add(result,'p',r.number+' · '+r.researchId+' · '+labels[r.status]+
    (r.firstChanged?' · 최초 차이 v'+r.firstChanged:'')+' · 이전 '+r.lastVersion+' / 현재 '+(r.now??'없음'));
  }catch{if(active())result.textContent='대조 보류 · 대장 형식과 연구번호를 확인하세요.';}
 };
}
