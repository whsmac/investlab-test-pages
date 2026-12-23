import {researchIndexLabel} from './phase2-research-display.mjs';
import {reviewMacroCredit} from '../analysis/phase2-macro-credit.mjs';
import {CORE_INDICATORS} from '../analysis/phase2-core-indicators.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={soft:'연착륙 가설',hard:'경착륙 가설',mixed:'혼재 또는 조건 불일치',noFall:'하락 없음',...Object.fromEntries(CORE_INDICATORS.map(x=>[x.id,x.label])),'index-close':'선택 지수 종가','inflation-yoy':'물가 전년비','cdx-ig':'CDX IG',spread:'10년−2년 금리차',index:'주가지수 하회',credit:'CDX IG 상회','disinflation-candidate':'금리 하락 · 물가 안정 가설','recession-candidate':'금리 하락 · 경기 위축 가설','policy-cut-disinflation':'기준금리 인하 · 물가 안정 가설','policy-cut-stress':'기준금리 인하 · 경기 위축 가설',up:'상승',down:'하락',flat:'유지',unknown:'미확인'};
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:3}):'미확인',state=x=>x===null?'미확인':x?'충족':'미충족';
let epoch=0;
function clear(){++epoch;$('maCreditFile').value='';$('maCreditOutput').replaceChildren();$('maCreditStatus').textContent='연구 파일 미연결';}
function table(root,headers){const w=add(root,'div');w.className='wave-scroll';const t=add(w,'table'),h=add(add(t,'thead'),'tr');for(const v of headers)add(h,'th',v);return add(t,'tbody');}
function row(t,a){const tr=add(t,'tr');for(const x of a)add(tr,'td',String(x));}
const changeLabels={entered:'충족 전환',exited:'충족 해제',unchanged:'판정 유지',reused:'같은 관측 재사용',revision:'동일 관측일 수정판',older:'이전 관측으로 후퇴',new:'새 관측',missing:'자료 부족',unknown:'미확인',uncomparable:'수정판 또는 관측일 후퇴로 전환 판단 보류'};
function draw(r){const root=$('maCreditOutput');add(root,'p',researchIndexLabel(r.ticker)+' · '+r.from+' → '+r.to+' · 지수 관측점 수익률 '+fmt(r.indexReturnPct)+'%');add(root,'p','10년−2년 금리차 '+fmt(r.snapshots[0].spreadBp)+' → '+fmt(r.snapshots[1].spreadBp)+' bp · 변화 '+fmt(r.spreadChangeBp)+' bp (동일 관측일 금리만 결합)');
 if(r.curve){
  const c=r.curve;
  add(root,'p','금리차 변화 분해 · 10년물 '+fmt(c.longBp)+' bp − 2년물 ('+fmt(c.shortBp)+' bp) = '+fmt(c.spreadBp)+' bp');
 }else add(root,'p','금리차 변화 분해 보류 · 서로 다른 두 관측일에 각각 두 만기가 필요합니다.');
 const t=table(root,['복합 조건','선언 기준','이전','이후','변화']);
 const rules={spread:'≤ '+r.thresholds.spreadBp+' bp',index:'< '+r.thresholds.indexBelow+' 포인트',credit:'> '+r.thresholds.cdxAboveBp+' bp'};
 for(const x of r.transitions)row(t,[labels[x.key],rules[x.key],state(r.previous[x.key]),state(r.combined[x.key]),changeLabels[x.state]]);
 add(root,'p','세 조건 모두 충족: '+state(r.all)+' · CDX IG 미확보 시 다른 신용지표로 대체하지 않음');
 add(root,'p','복합 판정 '+state(r.previousAll)+' → '+state(r.all)+' · '+changeLabels[r.transition]);
 add(root,'p','세 조건 관측일 · '+r.alignment.map(x=>x===null?'미확인':x?'동일':'서로 다름').join(' → ')+' · 각 기준시각에 가용한 값으로 비교합니다.');
 const q=table(root,['지표','이전 값 · 관측일','이후 값 · 관측일','비교 기준','변화','방향']);
 const value=v=>v?fmt(v.value)+' '+v.unit+' · '+v.observationDate:'미확인';
 for(const x of r.changes)row(q,[labels[x.id],value(x.before),value(x.after),changeLabels[x.basis],fmt(x.delta),labels[x.direction]]);
 add(root,'h4','금리 하락 배경과 시장 반응');
 for(const c of r.causes)add(root,'p',labels[c.id]+' · '+labels[c.result]);
 add(root,'p','물가 둔화와 고용·생산·신용 개선을 연착륙 조건으로, 고용·생산·신용 동반 악화를 경착륙 조건으로 비교합니다. 동행한 변화만으로 원인을 확정할 수 없습니다.');
 if(r.followup){
  const f=r.followup;
  add(root,'p','후속 기준 '+f.at+' · '+(f.returnPct===null?'비교 보류 · 판단일(UTC) 종가와 이후 관측일 종가가 필요합니다.':'후속 지수 수익률 '+fmt(f.returnPct)+'% · '+f.close.observationDate+' 종가 '+fmt(f.close.value)));
  if(f.close)add(root,'p',[f.close.sourceId,f.close.versionId,f.close.availableAt,f.close.evidenceRef].join(' · '));
 }
 for(const v of [...r.landing,...r.templates]){const d=add(root,'details');add(d,'summary',labels[v.id]+' · '+state(v.state));for(const c of v.conditions)add(d,'p',labels[c.id]+' '+labels[c.expected]+' · '+state(c.match));}
 const e=add(root,'details');add(e,'summary','출처 및 가용시각');const b=table(e,['지표','시점','출처 ID','버전','관측일','가용시각','근거 참조']);for(const x of r.changes)for(const [k,v] of [['이전',x.before],['이후',x.after]])row(b,[labels[x.id],k,v?.sourceId??'미확인',v?.versionId??'미확인',v?.observationDate??'미확인',v?.availableAt??'미확인',v?.evidenceRef??'미확인']);
 $('maCreditStatus').textContent='입력자료 복합 가설 검토 · 실제 인과/국면/원자료 미검증 · 자동 반영 없음';
}
$('maCreditConsent').onchange=()=>{clear();$('maCreditFile').disabled=!$('maCreditConsent').checked;};$('maCreditClear').onclick=()=>{clear();$('maCreditConsent').checked=false;$('maCreditFile').disabled=true;};$('maCreditFile').onchange=async()=>{const f=$('maCreditFile').files[0];clear();const n=epoch;try{if(!f||f.size>4000000||!$('maCreditConsent').checked)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!$('maCreditConsent').checked)return;draw(reviewMacroCredit(p,{consent:true,asOf:new Date().toISOString()}));}catch(e){if(n===epoch)$('maCreditStatus').textContent='검토 보류: '+e.message;}};
clear();$('maCreditConsent').checked=false;$('maCreditFile').disabled=true;
