// Local automatic discovery on connected data; explicit selection for research. No automatic notebook/alert/model/storage calls.
import {priorStructuralCases,discoverStructuralRisk} from '../analysis/phase2-structural-risk-discovery.mjs';
import {eventPeriodStart} from '../analysis/phase2-event-discovery.mjs';
const $=id=>document.getElementById(id);
const append=(parent,tag,value)=>{const el=document.createElement(tag);if(value!==undefined)el.textContent=String(value);parent.append(el);return el;};
const label=t=>t==='NDX'?'나스닥100':'S&P500';
const families={'price-shock':'가격 급락','trend-structure':'이평 추세 약화','peak-rebound':'고점·반등'};
const kinds={'move':'변동폭','daily-ma':'일봉 이평','monthly-ma':'월봉 이평','ma-pair':'이평 교차','ma-sequence':'연속 돌파','ma-failure':'돌파 실패','ma-slope':'기울기 전환','ma-order':'배열 전환','ma-gap':'이격 확대','first-decline':'초기 조정','near-peak-deceleration':'고점 접근 둔화','rebound-failure-candidate':'반등 실패 후보','prior-low-broken':'직전 저점 이탈'};
const fmt=v=>Number.isFinite(v)?v.toFixed(2)+'%':'미확보';
let data=null,join=null,openResearch=null,items=[],offset=0,summary='',pending=false;
function reset(message){
 items=[];offset=0;summary='';$('structRiskOutput').replaceChildren();$('structRiskDetail').replaceChildren();
 $('structRiskPrev').disabled=$('structRiskNext').disabled=$('structRiskClear').disabled=true;
 $('structRiskStatus').textContent=message;
}
export function setStructuralRiskData(next,joinRows,onOpenResearch){
 data=next;join=joinRows;openResearch=onOpenResearch;
 for(const id of ['structRiskIndex','structRiskMonths','structRiskRun'])$(id).disabled=!data;
 scheduleDiscovery();
}
function scheduleDiscovery(){
 pending=!!data;
 reset(pending?'연결 자료 · 후보 자동 발굴 대기':'자료 미연결');
 // Only calculate while requested panel is open. A closed panel never triggers
 // computation, storage, collection or a separate research record.
 if(pending&&$('structRiskStudy').open)run('automatic');
}
function table(parent,headers){
 const wrap=append(parent,'div');wrap.className='wave-scroll';
 const t=append(wrap,'table'),head=append(append(t,'thead'),'tr');
 for(const h of headers){const th=append(head,'th',h);th.scope='col';}
 return append(t,'tbody');
}
function detail(c){
 const root=$('structRiskDetail');root.replaceChildren();
 append(root,'h3',label(c.ticker)+' · 복합 조건 충족일 '+c.qualificationDate);
 append(root,'p','최초 관측일 '+c.firstObservationDate+' · 충족일 종가 '+c.qualificationClose.toFixed(2)+' · '+c.memberCount+'개 조건 (독립 표본 수 아님)');
 append(root,'p','충족 시점까지 관측된 유형: '+c.families.map(x=>families[x]).join(' · ')+' / 세부 조건: '+c.kinds.map(x=>kinds[x]??x).join(' · '));
 const history=priorStructuralCases(c,items,join(data.series[c.ticker]));
 append(root,'p',history.intervals?'최초 관측부터 충족까지 '+history.intervals+'개 관측 간격 · 종가 변화 '+fmt(history.changePct)+' · 간격당 단순 변화 '+fmt(history.changePerInterval):'최초 관측 당일 충족 · 변화 속도 산출 불가');
 const panel=append(root,'details');
 panel.id='structRiskPrior';
 append(panel,'summary','같은 지수·같은 유형 조합의 이전 후보 '+history.priorCount+'건');
 append(panel,'p','조회 기간 안에서 이번 최초 관측일 전에 결과가 나온 사례만 비교합니다. 기간별로 먼저 시작한 사례를 남기고 종료일이 겹치는 사례를 제외합니다. 가격 신호만 비교하며 급락 확률을 뜻하지 않습니다.');
 const common=history.common;
 const paired=append(panel,'details');
 paired.id='structRiskCommon';
 append(paired,'summary','동일 사례로 5·20·60회 비교 · '+common.cases.length+'건');
 append(paired,'p','세 시점의 결과가 모두 있는 사례만 60회 구간 기준으로 다시 골랐습니다. 결과 미확인 '+common.incomplete+'건 · 중복 제외 '+common.overlap+'건');
 if(common.cases.length){
  append(paired,'p','각 수익률의 기준은 충족일 종가입니다. 두 시점 중 한 곳이라도 0%면 부호 전환에서 제외합니다.');
  for(const t of common.transitions){
   append(paired,'p',t.from+' → '+t.to+'회 · 음수에서 양수 '+t.turnedPositive+'건 · 양수에서 음수 '+t.turnedNegative+'건 · 부호 유지 '+t.sameSign+'건 · 0% 포함 '+t.touchesZero+'건');
  }
  for(const v of common.cases){
   append(paired,'h4','최초 '+v.first+' · 충족 '+v.qualified);
   for(const f of v.path)append(paired,'p',f.sessions+'회 '+f.date+' · 수익률 '+fmt(f.returnPct)+' · 최대낙폭 '+fmt(f.maxDrawdownPct));
  }
 }
 append(panel,'h4','기간별로 따로 선정한 사례');
 for(const h of history.horizons){
  append(panel,'p',h.sessions+'회 후 · 비교 '+h.cases.length+'건 · 결과 미확인 '+h.incomplete+'건 · 중복 제외 '+h.overlap+'건');
  if(!h.cases.length)continue;
  append(panel,'p','수익률 중앙값 '+fmt(h.medianReturnPct)+' · 최대낙폭 중앙값 '+fmt(h.medianDrawdownPct));
  const list=append(panel,'ul');
  for(const v of h.cases)append(list,'li','최초 '+v.first+' · 충족 '+v.qualified+' → '+v.end+' · 수익률 '+fmt(v.returnPct)+' · 최대낙폭 '+fmt(v.maxDrawdownPct));
 }
 append(root,'p','충족일 이후 수익률 및 최대낙폭 · 사후 관측만 표시 · 실제 예측 검증 아님');
 const open=append(root,'button','선택 후보 심층연구 열기');open.type='button';open.id='structRiskOpenResearch';
 open.onclick=async()=>{const source=data,current=()=>!!source&&source===data&&items.includes(c)&&open.isConnected&&$('evtTab1').getAttribute('aria-selected')==='true';if(!current())return;open.disabled=true;try{if(typeof openResearch!=='function'||!await openResearch(c,source,current)){if(current())$('structRiskStatus').textContent='연결 보류 · 현재 자료에서 후보를 다시 조회하세요.';}}catch(e){if(current())$('structRiskStatus').textContent='연결 보류 · '+e.message;}finally{if(open.isConnected)open.disabled=false;}};
 append(root,'p','명시적 선택 시 충족일을 기준으로 개별 사건 심층연구를 엽니다. 연구기록·경보는 자동 생성하지 않습니다.');
 const body=table(root,['관측 기간','종료일','수익률','최대낙폭']);
 for(const f of c.follow){const tr=append(body,'tr');for(const value of [f.sessions+'일',f.date??'미확보',fmt(f.returnPct),fmt(f.maxDrawdownPct)])append(tr,'td',value);}
}
function page(){
 const root=$('structRiskOutput');root.replaceChildren();$('structRiskDetail').replaceChildren();
 if(items.length){
   const body=table(root,['충족일','최초 관측일','지수','관측 유형','조건 수']);
   for(const c of items.slice(offset,offset+20)){
     const row=append(body,'tr'),cell=append(row,'td'),button=append(cell,'button',c.qualificationDate);button.type='button';button.onclick=()=>detail(c);
     for(const v of [c.firstObservationDate,label(c.ticker),c.families.map(x=>families[x]).join(' · '),c.memberCount])append(row,'td',v);
   }
 }
 $('structRiskPrev').disabled=offset===0;$('structRiskNext').disabled=offset+20>=items.length;
 $('structRiskStatus').textContent=summary+(items.length?' · 목록 '+(offset+1)+'~'+Math.min(offset+20,items.length)+' / '+items.length+'건':' · 선택 자료에서 충족 후보 없음 (위험 없음 의미 아님)');
}
function run(mode='manual'){
 pending=false;
 reset('조회 중');
 if(!data)return reset('자료 미연결');
 try{
   const tickers=$('structRiskIndex').value==='both'?['NDX','SPX']:[$('structRiskIndex').value],months=Number($('structRiskMonths').value),status=[];
   for(const ticker of tickers){
     const s=data.series?.[ticker];if(s?.status!=='ok'){status.push(label(ticker)+' 자료 미확보');continue;}
     const to=s.last,from=[eventPeriodStart(to,months),'2000-01-01'].sort().at(-1),result=discoverStructuralRisk(join(s),{ticker,from,to});
     items.push(...result.candidates);
     status.push(label(ticker)+' 입력 '+s.first+'~'+to+' · 연구 '+from+'~'+to+' · 충족 '+result.coverage.qualifiedGroups+' / 하락 묶음 '+result.coverage.downwardGroups+'건 · 미충족 '+result.coverage.unqualifiedGroups+'건');
   }
   items.sort((a,b)=>b.qualificationDate.localeCompare(a.qualificationDate)||a.id.localeCompare(b.id));
   summary='연결 자료 · '+(mode==='automatic'?'자동 발굴':'직접 조회')+' · '+status.join(' / ')+' · 원자료 독립 검증 전 · 실제 경보 아님';
   $('structRiskClear').disabled=false;page();
 }catch(e){reset('조회 보류: '+e.message);}
}
$('structRiskRun').onclick=()=>run('manual');
$('structRiskClear').onclick=()=>{pending=false;reset(data?'연결 자료 · 조회 초기화됨 (다시 조회 가능)':'자료 미연결');};
$('structRiskStudy').addEventListener('toggle',()=>{if(pending&&$('structRiskStudy').open)run('automatic');});
for(const id of ['structRiskIndex','structRiskMonths'])$(id).onchange=scheduleDiscovery;
$('structRiskPrev').onclick=()=>{offset=Math.max(0,offset-20);page();};
$('structRiskNext').onclick=()=>{if(offset+20<items.length){offset+=20;page();}};
