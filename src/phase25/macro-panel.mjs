import {heldPanel,publicAssumptions} from './held-scenario.mjs';
import {macroStudy,macroEdition,macroDirections,localProjection,archiveMode} from './macro-sensitivity.mjs';
import {el,fold,fmt,plot,select} from './ui.mjs';

function extraFiles(box){
 el(box,'small','제안 v23 · 재무부 2026년 파일에 2025년 자료를 추가하면 비교 기간이 늘어납니다. 1990~2024년 합본은 두 연도 파일과 함께 선택하세요. 최대 5개 파일을 한 번에 읽습니다.');
}
function strengthPanel(parent,signals){
 if(signals.every(s=>s.run)){
  const view=fold(parent,'제안 v125 · 세 구간 방향 지속성');
  el(view,'small','12월 9일 보관판의 전월비, 4주 변화, 20관측일 변화를 각각 세 구간 대조합니다. 마지막 구간부터 같은 방향이 이어진 횟수만큼 ⅓씩 적용합니다. 보합은 중립입니다. 최신 발표값이나 실현 성과가 아닙니다.');
  for(const s of signals){
   const {from,signs,count}=s.run;
   el(view,'p',s.source+' · 보고 · '+from+' ~ '+s.date+' · 원값 '+signs.map(x=>['하락','보합','상승'][x+1]).join(' → ')+' · 가정 비중 '+count+'/3');
  }
 }
 const short=signals.find(s=>s.id==='us2y');
 if(short?.curve){
  const {shortBp,longBp,spreadBp,ratio}=short.curve;
  const panel=fold(parent,'제안 v35 · 미국 국채 2년물과 10년물 대조');
  el(panel,'p','미국 재무부 · 보고 · '+short.previousDate+' → '+short.date+' · 2년물 '+shortBp+'bp · 10년물 '+longBp+'bp · 장단기 금리차 변동 '+spreadBp+'bp');
  el(panel,'small','같은 21개 관측에서 두 금리가 같은 방향으로 움직인 경우 10년물 변동폭을 2년물 변동폭으로 나눠 100%까지 반영합니다. v30의 2년물 강도에 '+fmt(ratio*100)+'%를 곱합니다. 10년물에 별도 표를 주지 않습니다.');
 }
 const detail=fold(parent,'제안 v30 · 구판 신호의 방향 전환');
 el(detail,'small','마지막 기간의 순변동 절댓값을 각 관측 간 변동 절댓값의 합으로 나눠 v23 강도에 곱합니다. 보합은 전환 횟수에서 제외합니다. M2는 한 달 구간이라 추가 감쇠가 없습니다.');
 for(const s of signals){
  const c=s.continuity;
  el(detail,'p',s.source+' · 보고 · '+s.previousDate+' ~ '+s.date+' · '+c.intervals+'구간 · 방향 전환 '+c.reversals+'회 · 반영률 '+fmt(100*c.ratio)+'%');
 }
 const box=fold(parent,'제안 v23 · 구판 변동 강도와 비교 기간');
 el(box,'small','2021년 12월 6일 이후 겹치지 않는 동일 길이 구간에서 마지막 변동의 절댓값보다 작은 비율을 사용합니다. 동률은 절반으로 셉니다. 10개 미만이면 직전과 같은 방향만 반영합니다. M2는 정의가 바뀐 2026년 7월부터 비교합니다.');
 el(box,'small','전망과 반대인 신호의 강도를 전체 신호 수로 나눈 합의 ¼만큼 전망 변동폭을 줄입니다. 개인 비교의 기존 7개는 방향만 사용합니다. 과거 자료를 이용한 민감도 가정입니다.');
 for(const s of signals){
  const {count,rank,from,through}=s.strength;
  const line=el(box,'p',s.source+' · '+from+' ~ '+through+' · '+count+'구간 · '+(rank===null?'표본 부족으로 두 기간 일치 규칙 적용':'상대 강도 '+fmt(rank*100)+'%'));
  for(const [i,url] of s.historyUrls.entries()){
   const a=el(line,'a',' 재무부 이전 원본 '+(i+1)+' →');a.href=url;a.target='_blank';a.rel='noopener noreferrer';
  }
 }
}

export function macroPanel(parent,risk,session,current,held,weekly){
 if(!macroEdition(risk))return;
 const box=fold(parent,'제안 · 12월 9일 연구 자료의 방향이 이어졌다면');
 if(['v21','v22','v24','v25','v26','v27','v29','v31','v32','v43','v47','v52','v54','v59','v63','v67','v73','v79','v86','v132','v90','v99','v118'].includes(risk.version))el(box,'p','12월 9일에 확보한 연준 H.6·H.4.1과 재무부 원본 JSON 중 1~3개를 선택하세요. 선택한 자료만 이 기기에서 계산하며 저장·발행하지 않습니다.');
 else el(box,'p','기존 연구 저장소의 연준 H.6·H.4.1과 재무부 2026년 원본 JSON 3개를 함께 선택하세요. 이 기기에서만 계산하며 저장·발행하지 않습니다.');
 el(box,'p','M2 전월 대비 증가, 총자산 4주간 증가, 2년물 금리 20관측일간 하락을 상승 신호로 가정합니다. 이후 발표분과 다른 판본이며 최초 발표 시각과 독립 백업은 미확인입니다.');
 extraFiles(box);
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
   strengthPanel(output,result.signals);
   for(const r of result.results){
    el(output,'p',r.symbol+' · 10거래일 추정 · 개인 비교 '+fmt(r.prior.at(-1))+' → 방향 유지 가정 '+fmt(r.adjusted.at(-1))+' · 강도 반영 '+fmt(r.scaled.at(-1))+' · v30 방향 전환 반영 '+fmt(r.continuous.at(-1))+(r.run?' · 세 구간 지속 '+fmt(r.run.at(-1)):'')+(r.curve?' · v35 금리 대조 '+fmt(r.curve.at(-1)):''));
    plot(el(output,'div'),{'개인 비교':[r.base,...r.prior],'방향 유지 가정':[r.base,...r.adjusted],'강도 반영':[r.base,...r.scaled]},[r.date,...r.prior.map((_,i)=>'+'+(i+1))]);
   }
   const mode=select(output,'개인 비교 후 남은 지표의 기준',{adjusted:'방향 유지',scaled:'강도 반영',continuous:'v30 방향 전환 반영',...(result.results.every(r=>r.run)?{run:'v125 세 구간 지속'}:{}),...(result.results.every(r=>r.curve)?{curve:'v35 금리 대조'}:{})});
   const manual=el(output,'div');
   mode.onchange=()=>{
    manual.replaceChildren();
    heldPanel(manual,session,result.results.map(r=>({...r,adjusted:r[mode.value]})),archiveMode(result.signals,mode.value),mode.value==='run'?'v125 세 구간 지속':mode.value==='curve'?'v35 금리 대조':mode.value==='continuous'?'v30 방향 전환 반영':mode.value==='scaled'?'구판 강도 반영':'구판 방향 유지',risk,held,weekly);
   };
   mode.onchange();
  }catch{if(active())output.textContent=(['v21','v22','v24','v25','v26','v27','v29','v31','v32','v43','v47','v52','v54','v59','v63','v67','v73','v79','v86','v132','v90','v99','v118'].includes(risk.version)?'원본 1~3개':'원본 3개')+'와 검토 시점을 확인할 수 없어 계산을 보류했습니다.';}
 };
}

export function localMacroPanel(parent,coverage,path,last,symbol){
 const box=fold(parent,'제안 · 계정 없이 보관 원본으로 비교');
 el(box,'p','2026년 12월 9일 보관한 M2·연준 총자산·미국 2년물 원본 JSON을 1~3개 선택하세요. 구판의 방향이 지속된다는 가정입니다. 이 탭에서만 계산하고 발행·저장하지 않습니다.');
 el(box,'small','M2 한 달, 총자산 4주, 2년물 20관측일의 변화를 직전 같은 길이 구간과 비교합니다. M2·총자산은 증가, 금리는 하락을 상승 요인으로 봅니다. 두 구간이 다르면 중립으로 두고, 전망과 반대인 비율의 ¼만큼 변동폭을 줄입니다.');
 extraFiles(box);
 const input=el(el(box,'label','보관 원본 선택 '),'input');
 input.type='file';input.multiple=true;input.accept='.json';input.style.maxWidth='100%';
 const area=el(box,'div'),manual=el(parent,'div');
 let epoch=0,applied=false;
 function reset(){
  epoch++;input.value='';area.replaceChildren();
  if(applied){
   manual.replaceChildren();
   publicAssumptions(manual,coverage,path,last,symbol);
   applied=false;
  }
 }
 el(box,'button','원본 해제').onclick=reset;
 publicAssumptions(manual,coverage,path,last,symbol);
 input.onchange=async()=>{
  const files=Array.from(input.files);
  reset();
  const token=epoch,active=()=>token===epoch&&box.open&&box.isConnected&&!document.hidden;
  try{
   const signals=await macroDirections(files,true);
   if(!active())return;
   const r=localProjection(coverage,path,last,signals);
   el(area,'p','선택 '+signals.length+'개 · 두 기간 같은 방향 '+r.consistent+'개 · 최신 관측 추가 0개');
   for(const s of signals){
    const line=el(area,'p',s.source+' · 보고 · '+s.retrieved+' 확보');
    const a=el(line,'a',' 원천 →');a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';
    el(area,'small',s.earlier+' → '+s.previousDate+' '+fmt(s.priorChange)+s.changeUnit+' · '+s.previousDate+' → '+s.date+' '+fmt(s.change)+s.changeUnit+' · '+(s.sign!==s.previousSign||!s.sign?'중립':s.sign>0?'상승 요인':'하락 요인'));
   }
   strengthPanel(area,signals);
   el(area,'p',symbol+' · '+last.date+' 기준 10거래일 추정 · 공개 '+fmt(r.prior.at(-1))+' · 마지막 기간 유지 '+fmt(r.all.at(-1))+' · 두 기간 일치 '+fmt(r.adjusted.at(-1))+' · 강도 반영 '+fmt(r.scaled.at(-1))+' · v30 방향 전환 반영 '+fmt(r.continuous.at(-1))+(r.run?' · 세 구간 지속 '+fmt(r.run.at(-1)):'')+(r.curve?' · v35 금리 대조 '+fmt(r.curve.at(-1)):''));
   plot(el(area,'div'),{'공개 모델':[r.base,...r.prior],'마지막 기간 유지':[r.base,...r.all],'두 기간 일치':[r.base,...r.adjusted],'강도 반영':[r.base,...r.scaled]},[r.date,...path.map(v=>'+'+v.session)]);
   const mode=select(area,'공개 비교 후 남은 지표의 기준',{adjusted:'두 기간 일치',scaled:'강도 반영',continuous:'v30 방향 전환 반영',...(r.run?{run:'v125 세 구간 지속'}:{}),...(r.curve?{curve:'v35 금리 대조'}:{})});
   mode.onchange=()=>{
    if(!active())return;
    manual.replaceChildren();applied=true;
    publicAssumptions(manual,coverage,path.map((v,i)=>({...v,close:r[mode.value][i]})),last,symbol,signals,mode.value==='run'?'v125 세 구간 지속':mode.value==='curve'?'v35 금리 대조':mode.value==='continuous'?'v30 방향 전환 반영':mode.value==='scaled'?'구판 강도 반영':'구판 두 기간 일치');
   };
   mode.onchange();
  }catch{if(active())area.textContent='원본 판본과 중복 여부를 확인하세요. 이미 모델에 포함된 지표는 다시 적용할 수 없습니다.';}
 };
 box.ontoggle=()=>{if(!box.open)reset();};
 const hidden=()=>{if(document.hidden)reset();};
 document.addEventListener('visibilitychange',hidden);
 window.addEventListener('pagehide',reset);
 return ()=>{epoch++;document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',reset);};
}
