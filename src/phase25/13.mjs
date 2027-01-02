import {uploads,uploadMode,ownerBackup,readBundle} from './uploads.mjs';
import {watchModel} from './model-window.mjs';
import {modelAppendix} from './model-appendix.mjs';
import {sharePanel,memberKind} from './sharing.mjs';
import {pointToMaterial,researchDay,library,libraryKey,store,validate,kinds,screens,packet,drafts} from './library.mjs';
import {el,input,select,indices,fold} from './ui.mjs';

function download(name,text){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([text],{type:'application/octet-stream'}));
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
export function render(root,market,shareClient=null){
 el(fold(root,'뉴스·기관 전망은 기본 공유 · 개인용은 비공개'),'p','로그인 후 올린 자료는 내 보관함에 만료 없이 저장됩니다. 새 뉴스와 기관 전망은 전체 회원에게 공유됩니다. 개인용은 공유할 수 없으며 연구 근거와 JSON은 기본 비공개입니다.');
 const box=fold(root,'내 보관함 · 계정 전용');
 const load=el(box,'button','보관 자료 조회'),info=el(box,'p'),contents=el(box,'div');
 const identity=r=>JSON.stringify(validate(r));
 function reflect(rows){
  const next=new Map(library().map(r=>[identity(r),r]));
  for(const r of rows){
   const id=identity(r);
   if(!next.get(id)?.personal)next.set(id,r);
  }
  store([...next.values()]);draw();
 }
 async function show(offset){
  if(load.disabled)return;
  const key=libraryKey();
  load.disabled=true;contents.replaceChildren();info.textContent='확인 중…';
  try{
   const api=await uploads(shareClient);
   const {count,items}=await api.page(offset);
   if(key!==libraryKey())throw Error();
   info.textContent='총 '+count+'건 · 이 탭에 반영하면 해당 화면과 레포트에서 사용할 수 있습니다.';
   items.forEach(r=>{
    const row=el(contents,'article');
    el(row,'p',(r.personal?'개인용 · ':'')+r.title);
    el(row,'small',r.source+' · '+r.date+' · '+screens[r.kind]);
    el(row,'button','개인 백업 저장').onclick=()=>{
     if(key===libraryKey())download('investlab-private-'+r.date+'.json',ownerBackup(r));
    };
    el(row,'button','이 탭에 반영').onclick=()=>{
     if(key!==libraryKey())return;
     try{reflect([r]);info.textContent='반영 완료 · '+r.title;}
     catch{info.textContent='탭 저장 공간을 확인하세요. DB 보관본은 유지됩니다.';}
    };
   });
   if(offset)el(contents,'button','이전').onclick=()=>show(offset-10);
   if(offset+items.length<count)el(contents,'button','다음').onclick=()=>show(offset+10);
  }catch{info.textContent='보관함 조회 실패 · 로그인과 연결 상태를 확인하세요.';}
  finally{load.disabled=false;}
 }
 load.onclick=()=>show(0);
 const upload=el(root,'div');upload.className='upload-panel';
 const form=el(upload,'form');
 const file=input(form,'원문 TXT·MD 또는 공유 묶음 JSON','file');
 file.accept='.txt,.md,.json';
 const meta=el(form,'fieldset');
 const type=select(meta,'자료 구분',kinds);
 const source=input(meta,'출처 또는 기관명'),date=input(meta,'기준일','date');
 el(meta,'small','자료 기준일은 한국 시간으로 확인합니다.');
 const extra=el(meta,'fieldset');
 const index=select(extra,'대상 지수',indices),level=input(extra,'목표 지수','number'),target=input(extra,'목표일','date');
 const published=input(extra,'기관 전망 공개일 (선택)','date');published.required=false;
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
 personal.parentElement.className='privacy-choice';
 const submit=el(form,'button','자료 반영');
 function scopeLabel(){
  const eligible=!meta.disabled;
  personal.parentElement.hidden=!eligible;
  const shared=eligible&&memberKind(type.value)&&!personal.checked;
  submit.classList.toggle('member-upload',shared);
  submit.textContent=shared?'보관 및 전체 회원에게 원문 공유':'내 보관함에 비공개로 저장';
 }
 personal.onchange=scopeLabel;
 type.onchange=()=>{extra.hidden=extra.disabled=type.value!=='target';scopeLabel();};type.onchange();
 const msg=el(upload,'p'),list=el(root,'div');list.className='report-panel';
 msg.setAttribute('role','status');
 submit.disabled=true;
 file.addEventListener('change',()=>{
  const chosen=file.files[0];
  meta.hidden=meta.disabled=/\.json$/i.test(chosen?.name);
  scopeLabel();
  const limit=meta.disabled?3:2;
  const oversized=chosen&&chosen.size>limit*1000000;
  submit.disabled=!chosen||oversized;
  msg.textContent=oversized?limit+'MB 이하 파일을 선택하세요.':'';
  file.setCustomValidity(msg.textContent);
 });
 form.onsubmit=async e=>{
  e.preventDefault();
  if(submit.disabled)return;
  const bundle=meta.disabled,key=libraryKey();
  let mode=uploadMode(type.value,bundle,personal.checked);
  submit.disabled=meta.disabled=file.disabled=true;
  try{
   const f=file.files[0];
   if(f.size>(bundle?3000000:2000000))throw Error(bundle?'JSON은 3MB 이하 파일을 선택하세요.':'2MB 이하 파일을 선택하세요.');
   const text=await f.text();
   let entries;
   if(bundle){
    ({entries,mode}=readBundle(text));
   }else entries=[{title:f.name,source:source.value,date:date.value,kind:type.value,body:text,index:index.value,level:+level.value,target:target.disabled?year.value+'년 말':target.value,precision:precision.value,published:published.value,url:url.value}];
   const incoming=[...new Map(entries.map(validate).map(r=>[identity(r),r])).values()];
   if(!incoming.length)throw Error('자료가 없습니다.');
   if(key!==libraryKey())throw Error('계정 변경 · 다시 시도하세요.');
   let saved;
   try{
    const api=await uploads(shareClient);
    if(key!==libraryKey())throw Error();
    saved=await api.save(incoming,mode);
   }catch{
    msg.textContent='DB 보관 미확인 · 원본을 유지하고 로그인·연결·용량을 확인한 후 다시 시도하세요.';
    return;
   }
   if(key!==libraryKey())return;
   info.textContent='보관 자료를 다시 조회하세요.';contents.replaceChildren();
   msg.textContent='DB 보관 완료 '+saved+'건 · 중복 제외 '+(entries.length-saved)+'건';
   if(bundle&&mode==='personal'&&saved)msg.textContent+=' · 신규 자료 전체 개인용 보관';
   if(mode==='members'&&saved)msg.textContent+=' · 전체 회원 공유 완료';
   if(saved!==incoming.length){
    msg.textContent+=' · 기존 자료의 공유 범위는 유지됩니다. 내 보관함에서 조회해 반영하세요.';
    return;
   }
   try{
    reflect(incoming.map(r=>mode==='personal'?{...r,personal:true}:r));
    msg.textContent+=' · 이 탭에 반영 완료';
   }catch{msg.textContent+=' · 탭 공간 부족 시 내 보관함에서 개별 반영하세요.';}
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
   const link=el(row,'a',r.source+' · '+r.date+' · '+screens[r.kind]+' 반영 →');
   link.href='#'+screens[r.kind];
   link.onclick=e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey)pointToMaterial(i);};
   el(fold(row,'원문'),'p',r.body);
   el(row,'button','이 탭에서만 제거').onclick=()=>{store(items.filter((_,j)=>j!==i));draw();};
   if(r.personal){el(row,'small','개인용 · 공유 제외');return;}
   const check=el(row,'button','자료 선택');
   check.onclick=()=>{
    if(selected.has(i))selected.delete(i);else selected.add(i);
    check.textContent=selected.has(i)?'공유 선택 취소':'자료 선택';
    exportButton.disabled=!selected.size;
    if(market&&scope.value==='selected')draftList();
   };
  });
  dispose=sharePanel(list,items,selected,shareClient,r=>{
   if(items.some(v=>identity(v)===identity(r)))throw Error('이미 반영된 자료입니다.');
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
