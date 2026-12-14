import {compareMarketCases} from '../analysis/phase2-market-case-compare.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={event:'하락 기준 충족',control:'하락 기준 미충족 (대조)',unknown:'미확인',same:'동일 방향',match:'일치',different:'불일치',common:'선택 사건 공통', 'single-case':'선택 사건 중 1건',some:'일부 사건',none:'일치 없음',insufficient:'분류 보류',increasing:'증가',decreasing:'감소',unchanged:'유지'};
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확인';
let data=null,epoch=0;
function clear(){++epoch;$('mcFile').value='';$('mcOutput').replaceChildren();$('mcStatus').textContent=data?'지수 자료 연결 · 비교 JSON 선택':'지수 자료 미연결';}
export function setMarketCaseData(next){data=next;clear();$('mcConsent').checked=false;$('mcConsent').disabled=!data;$('mcFile').disabled=true;}
function table(root,headers){const w=add(root,'div');w.className='wave-scroll';const t=add(w,'table'),h=add(add(t,'thead'),'tr');for(const s of headers)add(h,'th',s);return add(t,'tbody');}
function row(body,vals){const tr=add(body,'tr');for(const s of vals)add(tr,'td',String(s));}
function render(r){
 const root=$('mcOutput'),counts=Object.fromEntries(['event','control','unknown'].map(k=>[k,r.cases.filter(c=>c.outcome===k).length]));
 add(root,'p',r.ticker+' · 비교 기준 '+r.comparisonDate+' · 이후 '+r.horizon+' 입력 관측일 · 기준 종가 대비 -'+r.thresholdPct+'%');
 add(root,'p','하락 기준 충족 '+counts.event+'건 · 하락 기준 미충족 (대조) '+counts.control+'건 · 미확인 '+counts.unknown+'건');
 add(root,'p','비교 기준일 종가 '+(r.current.anchorPresent?'입력자료 있음':'미확보')+' · 실시간/실제 현재 시장 미검증');
 const s=table(root,['지표','원수치 조건','하락군 일치/불일치/미확인','대조군 일치/불일치/미확인','선택 사건 분류','비교 기준일 D-1']);
 for(const x of r.summary)row(s,[x.label,labels[x.direction],...['event','control'].map(k=>['match','different','unknown'].map(v=>x[k][v]).join('/')),labels[x.pattern],labels[x.current]]);
 const relation=table(root,['사례',...r.summary.map(x=>x.label+' D-1 방향 비교')]);for(const c of r.cases)row(relation,[c.id,...c.currentRelations.map(x=>labels[x.relation])]);
 const b=table(root,['사례','기준일','결과','확보 관측점','최저 기준 대비 %','종료일','기간 중첩']);
 for(const c of r.cases)row(b,[c.id,c.date,labels[c.outcome],c.observed,fmt(c.minReturnPct),c.endDate??'미확인',c.overlap?'있음':'없음']);
 for(const c of [...r.cases,r.current]){const d=add(root,'details');add(d,'summary',(c.id??'비교 기준일')+' · '+c.date);const t=table(d,['지표','조건','가장 이른 일치 체크포인트','D-90','D-60','D-30','D-14','D-7','D-1']);
 for(const x of c.rules)row(t,[x.label,labels[x.direction],x.earliestMatchingOffset===null?'미확인':'D-'+x.earliestMatchingOffset,...x.points.map(p=>labels[p.state])]);
 const h=table(d,['체크포인트','일치','불일치','미확인','모든 조건']);for(const p of c.simultaneous)row(h,['D-'+p.days,p.matched,p.different,p.unknown,labels[p.all]]);
 const e=table(d,['지표','체크포인트','관측일','가용시각','출처 ID','단위','근거 참조']);for(const x of c.rules)for(const p of x.points)row(e,[x.label,'D-'+p.days,p.observationDate??'미확인',p.availableAt??'미확인',p.sourceId??'미확인',p.unit??'미확인',p.evidenceRef??'미확인']);}
 $('mcStatus').textContent='선택 사례 및 대조군 연구 · 실제 자료/거래일/표본 독립성 미검증 · 확률/경보 없음';
}
$('mcConsent').onchange=()=>{clear();$('mcFile').disabled=!data||!$('mcConsent').checked;};$('mcClear').onclick=()=>{clear();$('mcConsent').checked=false;$('mcFile').disabled=true;};$('mcFile').onchange=async()=>{const f=$('mcFile').files[0];clear();const n=epoch;try{if(!f||f.size>4000000||!data||!$('mcConsent').checked)throw Error('자료 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!data||!$('mcConsent').checked)return;render(compareMarketCases(p,data,{consent:true,asOf:new Date().toISOString()}));}catch(e){if(n===epoch)$('mcStatus').textContent='비교 보류: '+e.message;}};setMarketCaseData(null);
