import {compareHoldingsScenarios,holdingsScenarioBase,HOLDINGS_SCENARIOS} from '../analysis/phase2-holdings-scenarios.mjs';
import {LONG_HORIZONS} from '../analysis/phase2-scenario-calendar.mjs';
const rendered=new WeakMap(),watched=new WeakSet();
const labels={optimistic:'낙관',base:'기준',pessimistic:'비관'};
const won=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:0})+'원';
export function renderHoldingsScenarios(allocation,{asOf,authorized=false,revision=null}={}){
 const root=document.getElementById('positionScenario');
 if(!root)return;
 let base=null;
 try{if(authorized===true&&asOf&&revision&&document.getElementById('portfolioPrivate')?.hidden===false)base=holdingsScenarioBase(allocation);}catch{}
 const key=base?JSON.stringify([revision,asOf,allocation.selected,base]):null;
 if(key&&rendered.get(root)===key&&!root.hidden)return;
 rendered.delete(root);root.ontoggle=null;root.hidden=true;root.open=false;root.replaceChildren();
 if(!base)return;
 const add=(parent,tag,text='')=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
 const input=(parent,tag,label)=>{
  const node=add(parent,tag);node.setAttribute('aria-label',label);
  node.style.cssText='box-sizing:border-box;width:100%;max-width:240px;min-height:48px;font-size:17px';
  return node;
 };
 add(root,'summary','현재 보유 구성 유지 · 낙관·기준·비관 가상 평가');
 add(root,'p',asOf+' · '+(allocation.selected==='ALL'?'전체 계좌':'선택 계좌')+' · '+won(base.total)+' · 현금 '+won(base.cash));
 add(root,'p','기존 기준일 평가액과 보유수량을 읽기만 합니다. 각 종목의 목표일까지의 원화 누적 등락률을 직접 입력하세요. 현금, 수량, 환율은 고정하며 배당·세금·비용은 제외합니다. 레버리지 상품도 개별 등락률을 입력하며 지수 등락률을 배수로 변환하지 않습니다.');
 const periodLabel=add(root,'label','가상 전망기간 '),period=input(periodLabel,'select','가상 전망기간');
 period.id='holdingScenarioMonths';
 for(const n of LONG_HORIZONS){const option=add(period,'option',n+'개월');option.value=String(n);}
 period.value='3';
 const controls=new Map();
 for(const p of base.positions){
  const item=add(root,'div');item.style.cssText='border-top:1px solid var(--line,#9ba7b8);padding:12px 0';
  add(item,'h3',p.ticker+' · '+p.quantity.toLocaleString('ko-KR',{maximumFractionDigits:8})+'주 · '+won(p.value));
  const fields={};
  for(const s of HOLDINGS_SCENARIOS){
   const label=add(item,'label',labels[s]+' 누적 등락률 (%) ');label.style.display='block';
   const field=input(label,'input',p.ticker+' '+labels[s]+' 누적 등락률');field.type='number';field.min='-100';field.max='10000';field.step='any';fields[s]=field;
  }
  controls.set(p.ticker,fields);
 }
 const run=add(root,'button','현재 구성 평가 계산');run.type='button';run.id='holdingScenarioRun';run.style.minHeight='48px';
 const clear=add(root,'button','가정 지우기');clear.type='button';clear.style.minHeight='48px';clear.id='holdingScenarioClear';
 const prompt=base.positions.length?'종목별 가정을 입력하세요.':'현금만 보유 · 별도 종목 가정 없이 계산할 수 있습니다.';
 const status=add(root,'p',prompt);status.setAttribute('role','status');status.id='holdingScenarioStatus';
 const output=add(root,'div');output.id='holdingScenarioOutput';
 const current=()=>root.isConnected&&root.contains(run)&&!root.hidden&&root.open&&document.getElementById('portfolioPrivate')?.hidden===false;
 function invalidate(){output.replaceChildren();status.textContent='가정 변경 · 다시 계산하세요.';}
 function reset(){for(const fields of controls.values())for(const field of Object.values(fields))field.value='';period.value='3';output.replaceChildren();status.textContent=prompt;}
 for(const fields of controls.values())for(const field of Object.values(fields))field.oninput=invalidate;
 period.onchange=invalidate;clear.onclick=reset;
 run.onclick=()=>{
  if(!current())return;
  output.replaceChildren();
  try{
   const assumptions=[...controls].map(([ticker,fields])=>({ticker,...Object.fromEntries(Object.entries(fields).map(([s,f])=>{
    if(f.value.trim()===''||!f.validity.valid)throw Error('모든 종목의 가정과 입력 범위를 확인하세요.');
    return [s,Number(f.value)];
   }))}));
   const r=compareHoldingsScenarios({allocation,baseDate:asOf,months:Number(period.value),assumptions});
   add(output,'p',r.baseDate+' → '+r.targetDate+' · 달력 기준 목표일 · 거래일 미확인');
   for(const s of r.scenarios){
    const item=add(output,'section');item.dataset.holdingScenario=s.scenario;
    add(item,'h3',labels[s.scenario]+' · '+won(s.endValue));
    add(item,'p','가상 손익 '+won(s.pnl)+' · '+s.returnPct.toLocaleString('ko-KR',{maximumFractionDigits:2})+'% · 현금 '+won(s.cash));
    for(const row of s.rows)add(item,'p',row.ticker+' · '+won(row.value)+' → '+won(row.endValue)+' ('+row.returnPct+'%)');
   }
   status.textContent='현재 구성 유지 가상 계산 · 실제 예측·주문 아님';
  }catch(e){status.textContent='계산 보류: '+e.message;}
 };
 root.ontoggle=()=>{if(!root.open)reset();};
 if(!watched.has(root)&&typeof window!=='undefined'){
  watched.add(root);
  window.addEventListener('pagehide',()=>renderHoldingsScenarios(null));
  window.addEventListener('storage',e=>{if(e.key===null||['investlab_shared_data_auth_v1','investlab_shared_data_connection_v1','investlab_pilot_ledger_local_v1'].includes(e.key))renderHoldingsScenarios(null);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)renderHoldingsScenarios(null);});
 }
 rendered.set(root,key);root.hidden=false;
}
