import {reviewMacroCredit} from '../analysis/phase2-macro-credit.mjs';
import {CORE_INDICATORS} from '../analysis/phase2-core-indicators.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={...Object.fromEntries(CORE_INDICATORS.map(x=>[x.id,x.label])),'index-close':'선택 지수 종가','inflation-yoy':'물가 전년비','cdx-ig':'CDX IG',spread:'10년−2년 금리차',index:'주가지수 하회',credit:'CDX IG 상회','disinflation-candidate':'금리 하락 · 물가 안정 가설','recession-candidate':'금리 하락 · 경기 위축 가설','policy-cut-disinflation':'기준금리 인하 · 물가 안정 가설','policy-cut-stress':'기준금리 인하 · 경기 위축 가설',up:'상승',down:'하락',flat:'유지',unknown:'미확인'};
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:3}):'미확인',state=x=>x===null?'미확인':x?'충족':'미충족';
let epoch=0;
function clear(){++epoch;$('maCreditFile').value='';$('maCreditOutput').replaceChildren();$('maCreditStatus').textContent='연구 파일 미연결';}
function table(root,headers){const w=add(root,'div');w.className='wave-scroll';const t=add(w,'table'),h=add(add(t,'thead'),'tr');for(const v of headers)add(h,'th',v);return add(t,'tbody');}
function row(t,a){const tr=add(t,'tr');for(const x of a)add(tr,'td',String(x));}
function draw(r){const root=$('maCreditOutput');add(root,'p',r.ticker+' · '+r.from+' → '+r.to+' · 지수 관측점 수익률 '+fmt(r.indexReturnPct)+'%');add(root,'p','10년−2년 금리차 '+fmt(r.snapshots[0].spreadBp)+' → '+fmt(r.snapshots[1].spreadBp)+' bp · 변화 '+fmt(r.spreadChangeBp)+' bp (동일 관측일 금리만 결합)');
 const t=table(root,['복합 조건','선언 기준','판정']);row(t,[labels.spread,'≤ '+r.thresholds.spreadBp+' bp',state(r.combined.spread)]);row(t,[labels.index,'< '+r.thresholds.indexBelow+' 포인트',state(r.combined.index)]);row(t,[labels.credit,'> '+r.thresholds.cdxAboveBp+' bp',state(r.combined.credit)]);add(root,'p','세 조건 모두 충족: '+state(r.all)+' · CDX IG 미확보 시 다른 신용지표로 대체하지 않음');
 const q=table(root,['지표','이전 값 · 관측일','이후 값 · 관측일','변화','방향']);for(const x of r.changes)row(q,[labels[x.id],x.before?fmt(x.before.value)+' '+x.before.unit+' · '+x.before.observationDate:'미확인',x.after?fmt(x.after.value)+' '+x.after.unit+' · '+x.after.observationDate:'미확인',fmt(x.delta),labels[x.direction]]);
 for(const v of r.templates){const d=add(root,'details');add(d,'summary',labels[v.id]+' · '+state(v.state));for(const c of v.conditions)add(d,'p',labels[c.id]+' '+labels[c.expected]+' · '+state(c.match));}
 const e=add(root,'details');add(e,'summary','출처 및 가용시각');const b=table(e,['지표','시점','출처 ID','관측일','가용시각','근거 참조']);for(const x of r.changes)for(const [k,v] of [['이전',x.before],['이후',x.after]])row(b,[labels[x.id],k,v?.sourceId??'미확인',v?.observationDate??'미확인',v?.availableAt??'미확인',v?.evidenceRef??'미확인']);
 $('maCreditStatus').textContent='입력자료 복합 가설 검토 · 실제 인과/국면/원자료 미검증 · 자동 반영 없음';
}
$('maCreditConsent').onchange=()=>{clear();$('maCreditFile').disabled=!$('maCreditConsent').checked;};$('maCreditClear').onclick=()=>{clear();$('maCreditConsent').checked=false;$('maCreditFile').disabled=true;};$('maCreditFile').onchange=async()=>{const f=$('maCreditFile').files[0];clear();const n=epoch;try{if(!f||f.size>4000000||!$('maCreditConsent').checked)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!$('maCreditConsent').checked)return;draw(reviewMacroCredit(p,{consent:true,asOf:new Date().toISOString()}));}catch(e){if(n===epoch)$('maCreditStatus').textContent='검토 보류: '+e.message;}};
clear();$('maCreditConsent').checked=false;$('maCreditFile').disabled=true;
