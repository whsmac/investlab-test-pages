import {reviewEconomicCycles,cycleLabels,commonPerformance,selectedPerformance,linkWarningPerformance} from '../analysis/phase2-forecast-linked-performance.mjs';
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

export function mountLinkedWarning(parent,model,fmt,update){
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
  result.replaceChildren();update(null);
  if(!warning||!consent.checked){if(message)update({blocked:true});result.textContent=message||'경보 자료 미연결';return;}
  if(!context){result.textContent='동일 표본 평가 조건을 확인하세요.';return;}
  try{
   const {review,packet,options}=context;
   const r=linkWarningPerformance(review,packet,warning,options);update(r);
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
  }catch(e){update({blocked:true});result.textContent='경보 비교 보류 · '+e.message;}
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

export function mountCommonPerformance(parent,model,fmt){
 const box=document.createElement('section');box.id='fpCommonPerformance';parent.before(box);
 box.style.overflowWrap='anywhere';
 let review=null;
 const sources={regime:null,institution:null,warning:null,cycle:null};
 const panel=document.createElement('details');box.before(panel);panel.id='fpCycle';panel.hidden=true;
 add(panel,'summary','경제 국면 예측과 사후 판정 연결');
 add(panel,'p','발행 즉시 기록한 최초 예측만 비교합니다. 가격 등락과 별개로 '+cycleLabels.join('·')+' 중 하나를 입력합니다. 판정 기준은 모든 기간에 동일하게 적용하세요. 실제 출처와 기록 시각은 미검증입니다.');
 add(panel,'p','사용 권한이 있는 연구용 JSON만 붙여 넣으세요. 개인자료 입력 금지. 목표일 종료 후 공개된 판정에 한하며 시간은 UTC 기준입니다. 비교 조건이 바뀌면 입력을 지웁니다.');
 const label=add(panel,'label','경제 국면 기록'),input=add(label,'textarea');
 input.rows=6;input.maxLength=1000000;input.id='fpCycleInput';input.style.width='100%';
 const template=add(panel,'button','첫 비교 기간의 빈 양식'),apply=add(panel,'button','국면 연결'),clear=add(panel,'button','연결 해제');
 for(const b of [template,apply,clear])b.type='button';
 const status=add(panel,'p');status.setAttribute('role','status');
 let packet=null,asOf=null;
 function resetCycle(){
  input.value='';status.textContent='';sources.cycle=null;panel.open=false;
 }
 clear.onclick=()=>{resetCycle();draw();};
 input.oninput=()=>{
  sources.cycle=input.value.trim()?{blocked:true}:null;
  status.textContent=sources.cycle?'입력 중 · 연결을 눌러 비교하세요.':'';draw();
 };
 template.onclick=()=>{
  const p=review.paired.find(x=>x.timing==='at-issue');
  if(!p){status.textContent='발행 즉시 기록한 표본 없음';return;}
  input.value=JSON.stringify({ticker:review.ticker,policy:'',windows:[{baseDate:p.baseDate,targetDate:p.targetDate,
   actual:'',availableAt:'',source:'',predictions:p.errors.map(({modelId,seriesId})=>({modelId,seriesId,recordedAt:'',cycle:''}))}]},null,2);
  input.oninput();
 };
 apply.onclick=()=>{
  try{
   sources.cycle=reviewEconomicCycles(review,packet,JSON.parse(input.value),asOf);
   status.textContent='경제 국면 '+sources.cycle.rows.size+'건 연결';
  }catch(e){sources.cycle={blocked:true};status.textContent=e instanceof SyntaxError?'JSON 형식 확인':e.message;}
  draw();
 };
 function draw(){
  box.replaceChildren();
  if(!review)return;
  const {regime,institution,warning,cycle}=sources;
  const blocked=Object.entries(sources).filter(([,x])=>x?.blocked).map(([k])=>({cycle:'경제 국면',institution:'기관',regime:'국면',warning:'경보'}[k]));
  if(blocked.length){
   add(box,'p','종합 성과 보류 · '+blocked.join('·')+' 자료의 연결 상태를 확인하거나 해제하세요.');
   return;
  }
  const c=commonPerformance(review,sources);
  add(box,'h4','모델별 종합 성과 · 연결 자료 공통 '+c.n+'/'+review.n+'건');
  add(box,'p','국면 '+(regime?'최초 예측(±5%)':'미연결')+' · 기관 '+(institution?institution.institutionName+' / '+institution.scenario:'미연결')+' · 급락 경보 '+(warning?warning.horizon+'개 선언 거래일 / '+fmt(warning.drop)+'% 하락 / 기준 '+fmt(100*warning.threshold)+'%':'미연결'));
  add(box,'p','연결된 평가에 모두 포함된 기간만 집계합니다. 기관 비교는 자료 기준까지 발표되고 발행 즉시 기록한 경우만 포함합니다. 자료를 해제하면 표본이 달라집니다.');
  add(box,'p','경제 국면 · '+(cycle?cycle.policy+' (입력 판정, 미검증)':'미연결'));
  if(!c.enough)add(box,'p','표본 부족 · 모델 순위 및 실제 성과 판정 보류');
  if(c.n){
   const bases=['보합 '+fmt(c.flat)+'%p'];
   if(c.growth!==null)bases.push('가상 상승 '+fmt(c.growth)+'%p');
   if(c.institutionMae!==null)bases.push('기관 '+fmt(c.institutionMae)+'%p');
   add(box,'p','기준별 평균 절대오차 · '+bases.join(' · '));
   const rate=(n,d)=>d?n+'/'+d+'건 ('+fmt(n*100/d)+'%)':'해당 표본 없음';
   add(box,'p','기준의 절대오차에서 모델의 절대오차를 뺀 평균입니다. 양수이면 모델의 오차가 더 작습니다.');
   for(const m of c.metrics){
    const card=add(box,'section');card.dataset.commonModel=m.modelId;
    add(card,'strong',model(m.modelId)+' · '+(m.mixed?'설정 혼합으로 비교 보류':m.version));
    if(m.mixed)continue;
    add(card,'p','방향 적중 '+rate(m.hits,c.n)+' · 평균 절대오차 '+fmt(m.mae)+'%p');
    if(cycle)add(card,'p','경제 국면 일치 '+rate(m.cycleHits,c.n));
    if(regime)add(card,'p','가격 국면 적중 '+rate(m.regimeHits,c.n));
    for(const [key,name] of [['institution','기관'],['flat','보합'],['growth','가상 상승']]){
     const row=m.comparisons[key];
     if(!row)continue;
     add(card,'p',name+' 대비 오차 감소 '+fmt(row.improvement)+'%p · '+row.n+'건 중 오차 작음 '+row.better+'건 / 같음 '+row.equal+'건 / 큼 '+row.worse+'건');
    }
    const a=m.alarm;
    if(a){
     add(card,'p','급락 포착 '+rate(a.tp,c.events)+' · 미탐 '+rate(a.fn,c.events)+' · 비급락 중 오경보 '+rate(a.fp,c.n-c.events));
     add(card,'p','발령 경보 중 적중 '+rate(a.tp,a.tp+a.fp)+' · 발령 경보 중 오경보 '+rate(a.fp,a.tp+a.fp));
     add(card,'p',a.leadCount?'평균 선행기간 '+fmt(a.meanLeadSessions)+'개 선언 거래일 · 포착 '+a.leadCount+'건':'선행기간 산출 보류');
    }
   }
  }
  add(box,'p','아래 기간별 상세와 누적 오차 그래프는 연결 전 예측 공통 표본 '+review.n+'건 기준입니다.');
  const d=add(box,'details');add(d,'summary','종합 성과 포함 '+c.n+'건 · 제외 '+c.excluded.length+'건');
  for(const x of c.periods)add(d,'p',x.base+' → '+x.target+' · 포함'+(x.record?' · 기관 '+x.record:'')+(x.regime?' · '+({UP:'상승',SIDEWAYS:'횡보',DOWN:'하락'}[x.regime]):'')+(warning?' · '+(x.hit?'최초 도달 '+x.hit:'미도달'):''));
  if(cycle)for(const x of c.periods){
   const e=x.economic;
   add(d,'p',x.target+' · 사후 '+e.actual+' · '+e.source+' · '+e.availableAt+' · '+[...e.predictions].map(([id,k])=>model(id)+' '+k).join(' / '));
  }
  for(const x of c.excluded)add(d,'p',x.base+' → '+x.target+' · '+x.reasons.join(' / '));
 }
 return {setReview(value,raw=null,time=null){
  resetCycle();review=value;packet=raw;asOf=time;
  panel.hidden=!(review?.n&&review.mode==='declared-issued'&&review.version==='first');
  draw();
 },set(kind,result){sources[kind]=result;draw();}};
}
