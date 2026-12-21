import {reviewSecurityPaths} from '../analysis/phase2-security-paths.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={optimistic:'낙관',base:'기준',pessimistic:'비관'},fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:d}):'미확인';
let result=null,epoch=0;
function clear(){++epoch;result=null;$('spFile').value='';$('spOutput').replaceChildren();$('spDetail').replaceChildren();$('spScenario').disabled=true;$('spStatus').textContent='가상 연구 및 과거 평가자료 미연결';}
function table(root,headers){const wrap=add(root,'div');wrap.className='wave-scroll';const t=add(wrap,'table'),h=add(add(t,'thead'),'tr');for(const x of headers)add(h,'th',x);return add(t,'tbody');}
function row(body,values){const tr=add(body,'tr');for(const v of values)add(tr,'td',String(v));}
function detail(){const root=$('spDetail');root.replaceChildren();if(!result)return;const s=result.scenarios.find(x=>x.name===$('spScenario').value);if(!s)return;
 add(root,'h3',labels[s.name]+' 최종 종목별 가상 평가');
 const b=table(root,['종목 ID','계산 방식','통화','입력 수량 (유지)','현지 단가','평가액 원','가격효과 원','환율효과 원']);
 for(const a of s.final.instruments)row(b,[a.id,a.mode==='direct'?'직접 입력':'이상적 일별 재설정',a.currency,fmt(a.quantity,8),fmt(a.price,4),fmt(a.valueKrw),fmt(a.priceEffectKrw),fmt(a.fxEffectKrw)]);
 add(root,'p','마지막 입력 현금: 원화 '+fmt(s.final.krwCash)+'원 · 달러 '+fmt(s.final.usdCash,2)+' USD · 환율 '+fmt(s.final.fxKrwPerUsd,4)+'원/USD · 환산 '+fmt(s.final.cashKrw)+'원 (실제 잔고 아님)');
 add(root,'h3','입력 관측 경로 (최근 최대 60개 표시)');
 const t=table(root,['관측일','평가액 원','현금 원','가격효과 원','환율효과 원','수익률 %','고점 대비 %']);for(const a of s.rows.slice(-60))row(t,[a.date,fmt(a.valueKrw),fmt(a.cashKrw),fmt(a.priceEffectKrw),fmt(a.fxEffectKrw),fmt(a.returnPct,2),fmt(a.drawdownPct,2)]);
}
function render(){const root=$('spOutput');root.replaceChildren();if(!result)return;const r=result;
 add(root,'p','기준 '+r.baseDate+' · '+r.ticker+' · '+r.months+'개월 · 초기 가상 평가액 '+fmt(r.initialKrw)+'원 · 달력상 목표 '+r.targetDate);
 const b=table(root,['가상 경로','마지막 입력일','입력점 수','평가액 원','수익률 %','입력단계 MDD %','가격효과 원','환율효과 원']);
 for(const s of r.scenarios)row(b,[labels[s.name],s.final.date+(s.targetDateMatched?'':' (목표일 미일치)'),s.observations,fmt(s.final.valueKrw),fmt(s.final.returnPct,2),fmt(s.maxDrawdownPct,2),fmt(s.final.priceEffectKrw),fmt(s.final.fxEffectKrw)]);
 add(root,'h3','과거 입력 평가액 · 순외부입출금 분리');
 add(root,'p',r.historyLink==='declared-date-value-match'?'입력 기준일과 평가액 일치 · 자료 진위 미검증':r.historyLink==='mismatch'?'과거 마지막 일자 또는 평가액 불일치 · 연결 보류':'과거 평가자료 없음');
 if(r.history.rows.length){const h0=r.history,link=r.historyLinkDetail;add(root,'p','입력 평가 기간 '+h0.firstDate+' ~ '+h0.lastDate+' · 비교 구간 '+h0.intervalCount+'개 · 기준일 '+(link.dateMatched?'일치':'불일치')+' · 기준 평가액 '+(link.valueMatched?'일치':'불일치')+' · 차이 '+fmt(link.valueDifferenceKrw,2)+'원');if(!h0.intervalCount)add(root,'p','기준 평가점만 있어 순외부입출금·투자 관련 변화·수익률은 미확인입니다.');else add(root,'p','전체 평가액 변화 '+fmt(h0.valuationChangeKrw)+'원 · 누적 순외부입출금 '+fmt(r.history.netFlowKrw)+'원 · 입출금 제외 평가액 변화 '+fmt(r.history.investmentChangeKrw)+'원 · 수익률 미산출 (입출금 시각 미검증)');const h=table(root,['날짜','입력 평가액 원','순외부입출금 원','입출금 제외 변화 원','누적 입출금 제외 변화 원']);for(const x of r.history.rows.slice(-60))row(h,[x.date,fmt(x.valueKrw),fmt(x.externalNetFlowKrw),fmt(x.investmentChangeKrw),x.investmentChangeKrw===null?'기준점':fmt(x.cumulativeInvestmentChangeKrw)]);add(root,'p','과거 입력 '+r.history.rows.length+'개 중 최근 최대 60개 표시');}
 $('spScenario').disabled=false;detail();$('spStatus').textContent='가상 경로 및 입력 평가자료 계산 · 실제 계좌/시세/거래일 미검증';
}
$('spConsent').onchange=()=>{clear();$('spFile').disabled=!$('spConsent').checked;};$('spClear').onclick=()=>{clear();$('spConsent').checked=false;$('spFile').disabled=true;};$('spScenario').onchange=detail;
$('spFile').onchange=async()=>{const f=$('spFile').files[0];clear();const n=epoch;try{if(!f||f.size>4000000||!$('spConsent').checked)throw Error('자료 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!$('spConsent').checked)return;result=reviewSecurityPaths(p,{consent:true,ticker:$('lsTicker').value,baseDate:$('lsDate').value,months:Number($('lsHorizon').value)});render();}catch(e){if(n===epoch)$('spStatus').textContent='계산 보류: '+e.message;}};
for(const id of ['lsTicker','lsDate','lsHorizon'])for(const ev of ['input','change'])$(id).addEventListener(ev,clear);
$('lsClear').addEventListener('click',()=>{clear();$('spConsent').checked=false;$('spFile').disabled=true;});
