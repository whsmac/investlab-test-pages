import {watchModel} from './model-window.mjs';
import {modelAppendix} from './model-appendix.mjs';
import {sharePanel,shareUpload,memberKind} from './sharing.mjs';
import {researchDay,library,store,validate,kinds,screens,packet,drafts} from './library.mjs';
import {el,input,select,indices,fold} from './ui.mjs';

function download(name,text){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([text],{type:'application/octet-stream'}));
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
export function render(root,market,shareClient=null){
 el(root,'p','새 뉴스와 기관 전망은 전체 회원에게 공유됩니다. 개인용을 선택하면 이 탭에만 보관합니다. 연구 근거와 가져온 JSON은 기본 비공개입니다. 탭을 닫아도 공유본은 해제 전까지 남습니다.');
 const form=el(root,'form');
 const file=input(form,'원문 TXT·MD 또는 공유 묶음 JSON','file');
 file.accept='.txt,.md,.json';
 const meta=el(form,'fieldset');
 const type=select(meta,'자료 구분',kinds);
 const source=input(meta,'출처 또는 기관명'),date=input(meta,'기준일','date');
 el(meta,'small','자료 기준일은 한국 시간으로 확인합니다.');
 const extra=el(meta,'fieldset');
 const index=select(extra,'대상 지수',indices),level=input(extra,'목표 지수','number'),target=input(extra,'목표일','date');
 const precision=select(extra,'목표 시점 구분',{day:'특정 날짜','year-end':'연말'});
 const year=input(extra,'목표 연도','number',researchDay().slice(0,4));year.step=1;year.min=1900;year.max=9999;
 precision.onchange=()=>{
  target.parentElement.hidden=target.disabled=precision.value==='year-end';
  year.parentElement.hidden=year.disabled=!target.disabled;
 };
 precision.onchange();
 const url=input(extra,'발행기관 원문 주소(선택)','url');url.required=false;
 const personal=input(meta,'개인용 · 전체 회원에게 공유하지 않음','checkbox');
 personal.required=false;
 const submit=el(form,'button','자료 반영');
 function scopeLabel(){
  const eligible=!meta.disabled&&memberKind(type.value);
  personal.parentElement.hidden=!eligible;
  submit.textContent=eligible&&!personal.checked?'자료 반영 및 전체 회원에게 원문 공유':'이 탭에 비공개로 반영';
 }
 personal.onchange=scopeLabel;
 type.onchange=()=>{extra.hidden=extra.disabled=type.value!=='target';scopeLabel();};type.onchange();
 file.onchange=()=>{meta.hidden=meta.disabled=/\.json$/i.test(file.files[0]?.name);scopeLabel();};
 const msg=el(root,'p'),list=el(root,'div');
 form.onsubmit=async e=>{
  e.preventDefault();
  if(submit.disabled)return;
  const bundle=meta.disabled,privateOnly=personal.checked;
  submit.disabled=meta.disabled=file.disabled=true;
  try{
   const f=file.files[0];
   if(f.size>2000000)throw Error('2MB 이하 파일을 선택하세요.');
   const text=await f.text();
   let entries;
   if(bundle){
    const data=JSON.parse(text);
    if(data.format!=='InvestLab-25'||!Array.isArray(data.items))throw Error('공유 파일 형식 오류');
    entries=data.items;
   }else entries=[{title:f.name,source:source.value,date:date.value,kind:type.value,body:text,index:index.value,level:+level.value,target:target.disabled?year.value+'년 말':target.value,precision:precision.value,url:url.value}];
   const items=library(),seen=new Set(items.map(r=>JSON.stringify(r)));
   const incoming=entries.map(validate).filter(r=>{
    const key=JSON.stringify(r);
    if(seen.has(key))return false;
    seen.add(key);return true;
   });
   if(!incoming.length){msg.textContent='새로 반영할 자료가 없습니다.';return;}
   store([...items,...incoming]);msg.textContent='반영 완료 · '+incoming.length+'건 · 중복 제외 '+(entries.length-incoming.length)+'건';draw();
   if(!bundle&&memberKind(incoming[0].kind)&&!privateOnly){
    msg.textContent='이 탭에 반영 완료 · 전체 공유 중…';
    try{
     await shareUpload(shareClient,incoming[0],privateOnly);
     msg.textContent='전체 회원에게 공유 완료 · 공유 목록에서 해제할 수 있습니다.';
    }catch{
     msg.textContent='이 탭에 반영 완료 · 전체 공유 확인 실패. 로그인 후 공유 목록을 확인하고 누락된 자료만 선택해 다시 공유하세요.';
    }
   }
  }catch(err){msg.textContent=err.message;}
  finally{submit.disabled=file.disabled=false;meta.disabled=bundle;scopeLabel();}
 };
 let dispose,stopWindow;
 function draw(){
  stopWindow?.();dispose?.();
  list.replaceChildren();
  const items=library(),selected=new Set();
  const exportButton=el(list,'button','선택 자료만 공유 파일로 저장');exportButton.disabled=true;
  exportButton.onclick=()=>download('investlab-share.json',packet(items,selected));
  items.forEach((r,i)=>{
   const row=el(list,'article');
   el(row,'h2',r.title);
   el(row,'a',r.source+' · '+r.date+' · '+screens[r.kind]+' 반영 →').href='#'+screens[r.kind];
   el(fold(row,'원문'),'p',r.body);
   const check=el(row,'button','자료 선택');
   check.onclick=()=>{
    if(selected.has(i))selected.delete(i);else selected.add(i);
    check.textContent=selected.has(i)?'공유 선택 취소':'자료 선택';
    exportButton.disabled=!selected.size;
    if(market&&scope.value==='selected')draftList();
   };
   el(row,'button','이 탭에서만 제거').onclick=()=>{store(items.filter((_,j)=>j!==i));draw();};
  });
  dispose=sharePanel(list,items,selected,shareClient,r=>{
   if(items.some(v=>JSON.stringify(v)===JSON.stringify(r)))throw Error('이미 반영된 자료입니다.');
   store([...items,r]);msg.textContent='받은 자료를 이 탭에 비공개로 반영했습니다.';draw();
  });
  if(!market)return;
  const scope=select(list,'레포트 자료 범위',{public:'공개 자료만',selected:'공개 자료와 위에서 선택한 자료'});
  const appendix=select(list,'제안 v74 · 이번 주·이번 달 초안',{none:'기존 구성',model:'선택 모델의 공개 전망 부록 포함'});
  const reports=el(list,'div');
  function draftList(){
   reports.replaceChildren();
   const included=scope.value==='selected'?items.filter((_,i)=>selected.has(i)):[];
   if(scope.value==='selected'&&!included.length)el(reports,'p','선택한 자료가 없어 공개 자료만 사용합니다.');
   const extra=appendix.value==='model'?modelAppendix(market):null;
   if(appendix.value==='model'&&!extra)el(reports,'small','공개 전망 부록 보류 · 두 지수의 같은 기준일 전망이 필요합니다.');
   for(const monthly of [false,true]){
    for(const [i,draft] of drafts(market,included,monthly).entries()){
     const text=!i&&extra?draft+'\n\n'+extra:draft;
     const box=fold(reports,text.split('\n')[0]);
     el(box,'p',text);
     el(box,'button',included.length?'개인 초안 저장 · 선택 자료 포함':'공개 자료 초안 저장').onclick=()=>{
      // A suspended tab may resume between the deadline and the timer.
      if(!i&&extra&&modelAppendix(market)!==extra){draftList();return;}
      download(monthly?'monthly.txt':'weekly.txt',text);
     };
    }
   }
  }
  scope.onchange=appendix.onchange=draftList;draftList();
  stopWindow=watchModel(market.model,()=>{if(appendix.value==='model')draftList();});
 }
 draw();
}
