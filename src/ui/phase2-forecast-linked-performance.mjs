import {selectedPerformance,linkWarningPerformance} from '../analysis/phase2-forecast-linked-performance.mjs';
const add=(parent,tag,text='')=>{const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;};
export function showSelectedPerformance(root,r,base,target,status,open,model,fmt){
 const box=add(root,'section');box.id='fpSelectedPeriod';
 const s=selectedPerformance(r,base,target);
 add(box,'h4','그래프 선택 기간 · '+(status[s.status]??'평가 목표일 범위 밖'));
 if(s.rows.length){
  add(box,'p',base+' → '+target+' · 공통 표본 '+s.position+'/'+r.n+' · 실제 입력 수익률 '+fmt(s.actual)+'%');
  for(const x of s.rows){
   const row=add(box,'div');row.dataset.selectedModel=x.modelId;
   add(row,'strong',model(x.modelId)+' · '+x.seriesId+' v'+x.version);
   add(row,'p','예측 '+fmt(x.predicted)+'% · 오차 '+fmt(x.errorPctPoints)+'%p · 방향 '+(x.directionMatch?'일치':'불일치'));
   add(row,'p',!x.stable?'설정 혼합 · 집계 보류':'이 시점까지 누적 평균 절대오차 '+fmt(x.cumulative)+'%p'+
    (x.remaining===null?' · 다른 표본 없음':' · 선택 기간 제외 '+(r.n-1)+'건 평균 '+fmt(x.remaining)+'%p'));
  }
 }
 if(!r.n)return;
 const select=add(add(box,'label','공통 표본에서 그래프 선택'),'select');select.id='fpPeriodChoice';
 select.style.cssText='max-width:100%;min-height:44px;font-size:16px';
 for(const [i,p] of r.paired.entries())select.append(new Option(p.baseDate+' → '+p.targetDate,String(i)));
 select.selectedIndex=s.rows.length?s.position-1:0;
 const go=add(box,'button','선택 기간 그래프 보기');go.type='button';go.id='fpPeriodGo';go.style.minHeight='44px';
 go.onclick=()=>{if(box.isConnected&&r.paired[select.selectedIndex])open(r.paired[select.selectedIndex]);};
}

export function mountLinkedWarning(parent,model,fmt){
 const panel=document.createElement('details');panel.id='fpWarningBridge';parent.after(panel);
 add(panel,'summary','같은 표본에서 급락 경보와 예측오차 비교');
 add(panel,'p','기존 INVESTLAB_WARNING_LOCAL_V1 파일을 사용합니다. 두 자료에서 기간·모델·설정·입력·발행 및 기록 시각과 공통 관측 근거가 일치하는 기간만 따로 계산합니다.');
 const label=add(panel,'label',' 경보 연구자료 로컬 이용 동의');
 const consent=document.createElement('input');consent.type='checkbox';label.prepend(consent);
 const file=add(panel,'input');file.type='file';file.accept='.json,application/json';file.disabled=true;file.setAttribute('aria-label','급락 경보 연구자료');
 const remove=add(panel,'button','경보 자료 해제');remove.type='button';
 const result=add(panel,'div');result.id='fpWarningResult';result.setAttribute('role','status');
 let epoch=0,warning=null,context=null,message='';
 function refresh(){
  result.replaceChildren();
  if(!warning||!consent.checked){result.textContent=message||'경보 자료 미연결';return;}
  if(!context){result.textContent='동일 표본 평가 조건을 확인하세요.';return;}
  try{
   const {review,packet,options}=context;
   const r=linkWarningPerformance(review,packet,warning,options);
   add(result,'p','경보 공통 표본 '+r.n+'/'+review.n+'건 · '+r.horizon+'개 선언 거래일 · 하락 '+fmt(r.drop)+'% 이상 · 경보 기준 '+fmt(100*r.threshold)+'%');
   add(result,'p','급락 '+r.events+'건 · 비급락 '+(r.n-r.events)+'건 · '+(r.minimumMet?'로컬 기술통계':'표본 부족')+' · 실제 경보 및 모델 반영 없음');
   const rate=v=>v===null?'분모 없음':fmt(100*v)+'%';
   if(r.n)for(const x of r.metrics){
    const row=add(result,'article');row.dataset.warningModel=x.modelId;
    add(row,'h5',model(x.modelId)+' · '+x.version+' · '+x.n+'건');
    add(row,'p','방향 일치 '+x.directionHits+'/'+x.n+'건 · 평균 절대오차 '+fmt(x.mae)+'%p · 보합 '+fmt(x.flatMae)+'%p'+(x.growthMae===null?'':' · 가상 상승 '+fmt(x.growthMae)+'%p'));
    add(row,'p','급락 포착 '+x.tp+'건 ('+rate(x.recall)+') · 미탐 '+x.fn+'건 ('+rate(x.missRate)+') · 오경보 '+x.fp+'건 (비급락 중 '+rate(x.falsePositiveRate)+')');
    add(row,'p',x.leadCount?'포착 '+x.leadCount+'건의 최초 도달까지 평균 '+fmt(x.meanLeadSessions)+'개 선언 거래일':'포착 표본 없음 · 선행기간 보류');
   }
   const details=add(result,'details');add(details,'summary','포함 기간과 제외 사유 '+review.n+'건');
   for(const x of r.windows)add(details,'p',x.base+' → '+x.target+' · '+(x.hit?'최초 도달 '+x.hit:'미도달'));
   for(const x of r.excluded)add(details,'p',x.base+' → '+x.target+' · '+x.reason);
  }catch(e){result.textContent='경보 비교 보류 · '+e.message;}
 }
 function reset(){epoch++;warning=null;message='';file.value='';file.disabled=!consent.checked;refresh();}
 consent.onchange=reset;
 remove.onclick=()=>{consent.checked=false;reset();};
 file.onchange=async()=>{
  const token=++epoch,f=file.files[0];warning=null;message='불러오는 중';refresh();
  try{
   if(!consent.checked||!f||f.size>6000000)throw Error('이용 동의 및 6MB 이하 파일 확인');
   const raw=await f.text();
   if(token!==epoch)return;
   warning=JSON.parse(raw);message=warning?'':'경보 파일 확인';
  }catch{if(token!==epoch)return;message='이용 동의와 경보 JSON 파일 확인';}
  refresh();
 };
 return {sync(c){context=c;refresh();},clear(){context=null;consent.checked=false;reset();}};
}
