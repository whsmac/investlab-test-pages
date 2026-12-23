import {mountValuationChart} from './phase2-valuation-chart.mjs';
import {connectValuations} from '../analysis/phase2-valuation-bridge.mjs';
import {currentAllocationForHistory,forgetValuationPanel} from './phase2-quarter-alternatives.mjs';
import {reviewSecurityPaths,HISTORY_FORMAT,reviewHistoryOnly} from '../analysis/phase2-security-paths.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={optimistic:'낙관',base:'기준',pessimistic:'비관'},fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:d}):'미확인';
let result=null,epoch=0;
function clear(){forgetValuationPanel();++epoch;result=null;$('spFile').value='';$('spOutput').replaceChildren();$('spDetail').replaceChildren();$('spScenario').disabled=true;$('spStatus').textContent='가상 연구 및 과거 평가자료 미연결';}
function table(root,headers){const wrap=add(root,'div');wrap.className='wave-scroll';const t=add(wrap,'table'),h=add(add(t,'thead'),'tr');for(const x of headers)add(h,'th',x);return add(t,'tbody');}
function row(body,values){const tr=add(body,'tr');for(const v of values)add(tr,'td',String(v));}
function attachHistory(root){
 const button=add(root,'button','과거 평가액과 여섯 전략 연결');button.type='button';button.id='spBridge';
 const panel=add(root,'div');panel.id='spLinked';panel.setAttribute('role','status');
 const strategies={hold:'장기보유','fixed-cash':'일정 현금비율','risk-cash':'위험 상태 연동','dip-staged':'하락 후 분할매수',mixed:'성장·방어 혼합',periodic:'정기 리밸런싱'};
 button.onclick=()=>{
  panel.replaceChildren();
  try{
   const b=connectValuations(result,currentAllocationForHistory(panel),$('spConsent').checked);
   add(panel,'h3','과거 입력 평가액 → 전략별 가상 평가액');
   const info=add(panel,'div'),tables=document.createElement('div');
   tables.id='spRangeTables';
   add(panel,'p','미래 구간은 자산배분 화면의 동일한 자산군 경로를 사용합니다. 종목 파일에서는 과거 평가 이력만 연결합니다. 과거 원금 변동과 가상 손익을 합쳐 실제 수익률로 표시하지 않습니다.');
   function updateRange(view){
    const opened=new Set([...tables.querySelectorAll('details[open]')].map(x=>x.dataset.scenario));
    const first=!tables.childElementCount;
    info.replaceChildren();tables.replaceChildren();
    if(!view)return;
    add(info,'p',view.start+' 시작 '+fmt(view.opening)+'원 · 순외부입출금 '+fmt(view.net)+'원 · 입출금 제외 변화 '+fmt(view.past)+'원 → '+view.end+' 평가액 '+fmt(view.closing)+'원');
    add(info,'p',result.ticker+' · '+view.target+' 조회 종료일 · '+(view.feePct===null?'비용 미반영':'가상 비용 '+fmt(view.feePct,4)+'% 반영')+' · 추가 입출금 없음');
    for(const [key,label] of Object.entries(labels)){
     const rows=view.rows.filter(r=>r.scenario===key);
     const group=add(tables,'details');group.dataset.scenario=key;group.open=first?key==='base':opened.has(key);
     add(group,'summary',label+' 시나리오 · '+view.target+'까지');
     const t=table(group,['전략',...rows[0].path.map(x=>x.month+'개월 원'),'미래 손익 원','미래 수익률 %','장기보유 대비 원','과거 투자 변화와 미래 손익 합계 원']);
     for(const x of rows)row(t,[strategies[x.strategy],...x.path.map(y=>fmt(y.value)),fmt(x.future),fmt(x.returnPct,2),fmt(x.vsHold),fmt(view.past+x.future)]);
    }
   }
   mountValuationChart(panel,b,strategies,labels,updateRange);
   panel.append(tables);
  }catch(e){panel.textContent=e.message;}
 };
}
function detail(){const root=$('spDetail');root.replaceChildren();if(!result||result.historyOnly)return;const s=result.scenarios.find(x=>x.name===$('spScenario').value);if(!s)return;
 add(root,'h3',labels[s.name]+' 최종 종목별 가상 평가');
 const b=table(root,['종목 ID','계산 방식','통화','입력 수량 (유지)','현지 단가','평가액 원','가격효과 원','환율효과 원']);
 for(const a of s.final.instruments)row(b,[a.id,a.mode==='direct'?'직접 입력':'이상적 일별 재설정',a.currency,fmt(a.quantity,8),fmt(a.price,4),fmt(a.valueKrw),fmt(a.priceEffectKrw),fmt(a.fxEffectKrw)]);
 add(root,'p','마지막 입력 현금: 원화 '+fmt(s.final.krwCash)+'원 · 달러 '+fmt(s.final.usdCash,2)+' USD · 환율 '+fmt(s.final.fxKrwPerUsd,4)+'원/USD · 환산 '+fmt(s.final.cashKrw)+'원 (실제 잔고 아님)');
 renderImpact(root,s);
 add(root,'h3','입력 관측 경로 (최근 최대 60개 표시)');
 const t=table(root,['관측일','평가액 원','현금 원','가격효과 원','환율효과 원','수익률 %','고점 대비 %']);for(const a of s.rows.slice(-60))row(t,[a.date,fmt(a.valueKrw),fmt(a.cashKrw),fmt(a.priceEffectKrw),fmt(a.fxEffectKrw),fmt(a.returnPct,2),fmt(a.drawdownPct,2)]);
}
function render(){const root=$('spOutput');root.replaceChildren();if(!result)return;const r=result;
 if(r.historyOnly){
  const h=r.history;
  add(root,'h3','평가 이력만 연결 · '+r.ticker+' · '+r.months+'개월');
  add(root,'p',h.firstDate+' ~ '+h.lastDate+' · '+h.intervalCount+'개 구간 · 마지막 평가액 '+fmt(h.lastValueKrw,2)+'원');
  add(root,'p','순외부입출금 '+fmt(h.netFlowKrw,2)+'원 · 입출금 제외 변화 '+fmt(h.investmentChangeKrw,2)+'원');
  add(root,'p','자산배분 전략의 기준일과 시작액이 일치해야 연결됩니다. 입출금 시각이 없어 과거 수익률은 계산하지 않습니다.');
  attachHistory(root);
  $('spStatus').textContent='평가 이력 입력 완료 · 출처 미검증 · 종목별 가상 경로 없음';
  return;
 }
 add(root,'p','기준 '+r.baseDate+' · '+r.ticker+' · '+r.months+'개월 · 초기 가상 평가액 '+fmt(r.initialKrw)+'원 · 달력상 목표 '+r.targetDate);
 const b=table(root,['가상 경로','마지막 입력일','입력점 수','평가액 원','수익률 %','입력단계 MDD %','가격효과 원','환율효과 원']);
 for(const s of r.scenarios)row(b,[labels[s.name],s.final.date+(s.targetDateMatched?'':' (목표일 미일치)'),s.observations,fmt(s.final.valueKrw),fmt(s.final.returnPct,2),fmt(s.maxDrawdownPct,2),fmt(s.final.priceEffectKrw),fmt(s.final.fxEffectKrw)]);
 add(root,'h3','과거 입력 평가액 · 순외부입출금 분리');
 add(root,'p',r.historyLink==='declared-date-value-match'?'입력 기준일과 평가액 일치 · 자료 진위 미검증':r.historyLink==='mismatch'?'과거 마지막 일자 또는 평가액 불일치 · 연결 보류':'과거 평가자료 없음');
 if(r.history.rows.length){const h0=r.history,link=r.historyLinkDetail;add(root,'p','입력 평가 기간 '+h0.firstDate+' ~ '+h0.lastDate+' · 비교 구간 '+h0.intervalCount+'개 · 기준일 '+(link.dateMatched?'일치':'불일치')+' · 기준 평가액 '+(link.valueMatched?'일치':'불일치')+' · 차이 '+fmt(link.valueDifferenceKrw,2)+'원');if(!h0.intervalCount)add(root,'p','기준 평가점만 있어 순외부입출금·투자 관련 변화·수익률은 미확인입니다.');else add(root,'p','전체 평가액 변화 '+fmt(h0.valuationChangeKrw)+'원 · 누적 순외부입출금 '+fmt(r.history.netFlowKrw)+'원 · 입출금 제외 평가액 변화 '+fmt(r.history.investmentChangeKrw)+'원 · 수익률 미산출 (입출금 시각 미검증)');const h=table(root,['날짜','입력 평가액 원','순외부입출금 원','입출금 제외 변화 원','누적 입출금 제외 변화 원']);for(const x of r.history.rows.slice(-60))row(h,[x.date,fmt(x.valueKrw),fmt(x.externalNetFlowKrw),fmt(x.investmentChangeKrw),x.investmentChangeKrw===null?'기준점':fmt(x.cumulativeInvestmentChangeKrw)]);add(root,'p','과거 입력 '+r.history.rows.length+'개 중 최근 최대 60개 표시');}
 attachHistory(root);
 $('spScenario').disabled=false;detail();$('spStatus').textContent='가상 경로 및 입력 평가자료 계산 · 실제 계좌/시세/거래일 미검증';
}
$('spConsent').onchange=()=>{clear();$('spFile').disabled=!$('spConsent').checked;};$('spClear').onclick=()=>{clear();$('spConsent').checked=false;$('spFile').disabled=true;};$('spScenario').onchange=detail;
$('spFile').onchange=async()=>{const f=$('spFile').files[0];clear();const n=epoch;try{if(!f||f.size>4000000||!$('spConsent').checked)throw Error('자료 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!$('spConsent').checked)return;result=(p?.format===HISTORY_FORMAT?reviewHistoryOnly:reviewSecurityPaths)(p,{consent:true,ticker:$('lsTicker').value,baseDate:$('lsDate').value,months:Number($('lsHorizon').value)});render();}catch(e){if(n===epoch)$('spStatus').textContent='계산 보류: '+e.message;}};
for(const id of ['lsTicker','lsDate','lsHorizon'])for(const ev of ['input','change'])$(id).addEventListener(ev,clear);
$('lsClear').addEventListener('click',()=>{clear();$('spConsent').checked=false;$('spFile').disabled=true;});

function renderImpact(root,s){
 const area=add(root,'section');area.id='spImpact';
 add(area,'h3',labels[s.name]+' · 전체 손익과 종목별 기여');
 add(area,'p','같은 구간의 시작 평가액 대비 기여도입니다. 가격 변화는 구간 시작 환율로 계산하고 환율 변화는 마지막 보유액에 적용합니다.');
 function show(title,x){
  add(area,'h4',title+' · '+x.from+' ~ '+x.to);
  add(area,'p','손실 합계 '+fmt(x.losses,2)+'원 · 이익 합계 '+fmt(x.gains,2)+'원 · 순변화 '+fmt(x.change,2)+'원');
  const body=table(area,['항목','가격 효과 원','환율 효과 원','순변화 원','기여도 %p']);
  for(const a of x.items)row(body,[a.id===null?'현금(원화·달러)':'종목 '+a.id,fmt(a.price,2),fmt(a.fx,2),fmt(a.change,2),fmt(a.points,4)]);
 }
 show(s.targetDateMatched?'기준일에서 목표일':'기준일에서 마지막 관측일',s.finalImpact);
 if(!s.drawdown){add(area,'p','입력 관측점에서 낙폭 없음');return}
 const d=s.drawdown;
 show('전체 자산의 최대 낙폭 구간',d.impact);
 add(area,'p',(d.requiredPct===null?'저점 평가액 0원 · 회복률 계산 불가':'저점에서 고점 회복에 필요한 상승률 '+fmt(d.requiredPct,2)+'%')+' · '+(d.recoveredAt?'첫 고점 회복 관측 '+d.recoveredAt:'이후 고점 회복 미관측'));
 if(!d.subsequentCount){
  add(area,'p','저점 이후 관측이 없어 회복 구간 비교를 보류합니다.');
 }else if(d.rebound){
  show(d.recoveredAt?'저점에서 첫 고점 회복까지':'저점에서 마지막 관측까지 · 미회복',d.rebound);
  add(area,'p','저점 평가액 기준입니다. 하락 구간과 기여도 분모가 달라 두 구간의 %p는 합산하지 않습니다.');
  add(area,'p',d.recoveredAt?'첫 회복 시 이전 고점 초과액 '+fmt(Math.abs(d.gapToPeak),2)+'원':'마지막 관측에서 이전 고점까지 부족액 '+fmt(d.gapToPeak,2)+'원');
  if(d.firstBelowAgain)add(area,'p','첫 회복 뒤 이전 고점 재하회 '+d.firstBelowAgain);
 }
 if(d.versusPeak){
  const v=d.versusPeak;
  const box=add(area,'details');box.id='spPeakOffset';
  add(box,'summary','전체 고점 당시보다 평가액이 낮은 종목 '+v.behind.length+'개');
  add(box,'p',v.from+' 전체 고점일과 '+v.to+(d.recoveredAt?' 첫 회복일':' 마지막 관측일')+'의 원화 평가액을 비교합니다. 개별 종목 최고가와는 다를 수 있습니다.');
  add(box,'p','상승 종목 '+(v.ahead.join(', ')||'없음')+' · 하락 종목 '+(v.behind.join(', ')||'없음'));
  add(box,'p','현금 포함 증가액 '+fmt(v.gains,2)+'원 · 감소액 '+fmt(v.losses,2)+'원 · 서로 상쇄된 금액 '+fmt(v.offset,2)+'원 · 순변화 '+fmt(v.change,2)+'원');
  const body=table(box,['항목','고점일 환율 기준 가격 효과 원','환율 효과 원','고점일 대비 차액 원']);
  for(const item of v.items)row(body,[item.id===null?'현금(원화·달러)':'종목 '+item.id,fmt(item.price,2),fmt(item.fx,2),fmt(item.change,2)]);
 }
}
