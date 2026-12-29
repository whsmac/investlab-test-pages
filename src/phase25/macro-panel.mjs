import {heldPanel} from './held-scenario.mjs';
import {macroStudy,macroEdition} from './macro-sensitivity.mjs';
import {el,fold,fmt,plot} from './ui.mjs';

export function macroPanel(parent,risk,session,current){
 if(!macroEdition(risk))return;
 const box=fold(parent,'제안 · 12월 9일 연구 자료의 방향이 이어졌다면');
 el(box,'p','기존 연구 저장소의 연준 H.6·H.4.1과 재무부 2026년 원본 JSON 3개를 함께 선택하세요. 이 기기에서만 계산하며 저장·발행하지 않습니다.');
 el(box,'p','M2 전월 대비 증가, 총자산 4주간 증가, 2년물 금리 20관측일간 하락을 상승 신호로 가정합니다. 이후 발표분과 다른 판본이며 최초 발표 시각과 독립 백업은 미확인입니다.');
 const input=el(el(box,'label','12월 9일 연구 판본'),'input');
 input.type='file';input.multiple=true;input.accept='.json';input.style.maxWidth='100%';
 const output=el(box,'div');output.setAttribute('aria-live','polite');
 let epoch=0;
 box.ontoggle=()=>{if(!box.open){epoch++;input.value='';output.replaceChildren();}};
 input.onchange=async()=>{
  const files=Array.from(input.files),token=++epoch;
  input.value='';output.replaceChildren();
  const active=()=>token===epoch&&current()&&box.open&&box.isConnected;
  try{
   const result=await macroStudy(risk,session,files);
   if(!active())return;
   el(output,'p','별도 가정 '+result.total+'/47 · 미사용 '+result.held+'개 · 최신 판본의 활용 수는 그대로입니다.');
   for(const v of result.signals){
    const line=el(output,'p',v.source+' · '+v.classification+' · '+v.previousDate+' → '+v.date+' · '+v.retrieved+' 확보 · '+(v.sign>0?'상승':v.sign<0?'하락':'중립')+' 신호');
    const link=el(line,'a',' 원천 →');link.href=v.url;link.target='_blank';link.rel='noopener noreferrer';
   }
   for(const r of result.results){
    el(output,'p',r.symbol+' · 10거래일 추정 · 개인 비교 '+fmt(r.prior.at(-1))+' → 방향 유지 가정 '+fmt(r.adjusted.at(-1)));
    plot(el(output,'div'),{'개인 비교':[r.base,...r.prior],'방향 유지 가정':[r.base,...r.adjusted]},[r.date,...r.prior.map((_,i)=>'+'+(i+1))]);
   }
   heldPanel(output,session,result.results,result.signals);
  }catch{if(active())output.textContent='원본 3개와 검토 시점을 확인할 수 없어 계산을 보류했습니다.';}
 };
}
