import {reviewPatternClaims,appendPatternClaims,TOP_PATTERNS} from '../analysis/phase2-pattern-claims.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const fmt=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확인';
const labels={target:'목표 먼저 도달',invalidated:'폐기조건 먼저 도달',neither:'두 조건 미충족',incomplete:'관측기간 부족','missing-points':'기준/판독점 미확보'};
const name=x=>x.kind==='top'?TOP_PATTERNS.find(p=>p[0]===x.pattern)[1]:x.kind==='wave'?'파동 '+x.stage+' 해석':'기타 대안';
let epoch=0,packet=null,busy=false;
const LIMIT=4000000;
function sync(){const enabled=$('pclConsent').checked&&!busy;$('pclFile').disabled=!enabled||packet!==null;$('pclAppendFile').disabled=!enabled||packet===null;$('pclExport').disabled=!enabled||packet===null;}
function clear(){++epoch;packet=null;busy=false;$('pclFile').value='';$('pclAppendFile').value='';$('pclOutput').replaceChildren();$('pclStatus').textContent='자료 미연결';sync();}
function table(root,headers){const w=add(root,'div');w.className='wave-scroll';const t=add(w,'table'),h=add(add(t,'thead'),'tr');for(const x of headers)add(h,'th',x);return add(t,'tbody');}
function row(t,a){const tr=add(t,'tr');for(const x of a)add(tr,'td',String(x));}
function draw(r){const root=$('pclOutput');root.replaceChildren();add(root,'p','동시 비교 '+r.claims.length+'개 · 해석 자동 선택 없음');add(root,'p',r.ticker+' · 기준 '+r.cutoff+' · 기준 종가 '+r.anchorDate+' / '+fmt(r.anchorClose)+' · '+r.horizon+' 후속 관측점');
 const source=add(root,'a','입력 종가 출처 (미검증)');source.href=r.priceSource;source.target='_blank';source.rel='noopener noreferrer';source.referrerPolicy='no-referrer';
 const t=table(root,['해석 후보','판독','목표 %','폐기 %','결과','목표일','폐기일','확보 관측점','기간수익률 %','MDD %']);for(const c of r.claims)row(t,[c.id,name(c),fmt(c.targetPct),fmt(c.invalidatePct),labels[c.status],c.targetDate??'—',c.invalidateDate??'—',c.observed,fmt(c.returnPct),fmt(c.maxDrawdownPct)]);
 for(const c of r.claims){const d=add(root,'details');add(d,'summary',c.id+' · '+name(c)+' · '+(c.origin==='external'?'외부 주장':'연구자 해석'));add(d,'p',c.interpretation+' · 반대 근거: '+c.counterargument);add(d,'p','공개 '+c.publishedAt+' · 가용 '+c.availableAt);const a=add(d,'a','선언 출처');a.href=c.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';const q=table(d,['판독점','관측일','입력 종가']);for(const v of c.pivots)row(q,[v.label,v.date,fmt(v.close)]);}
 add(root,'p','목표/폐기조건 도달은 입력 종가와 선언 조건의 비교일 뿐, 패턴·파동 카운트의 타당성을 증명하지 않습니다. 복수 해석 중 자동 선택 없음.');
 $('pclStatus').textContent='로컬 후보 비교 · 원문/거래일/파동 해석 미검증 · 자동 모델 반영 없음';
}
for(const [id,label,desc] of TOP_PATTERNS){const d=add($('pclCatalog'),'details');add(d,'summary',label);add(d,'p',desc+' · 사람이 지정한 연구 후보이며 자동 검출하지 않습니다.');}
$('pclConsent').onchange=clear;$('pclClear').onclick=()=>{$('pclConsent').checked=false;clear();};
const encode=p=>JSON.stringify(p);
async function load(id,append){
 const input=$(id),f=input.files[0];input.value='';
 if(busy||!$('pclConsent').checked||append!==Boolean(packet))return;
 const n=++epoch;busy=true;sync();
 try{if(!f||!f.size||f.size>LIMIT)throw Error('파일 및 이용조건 확인');
 const raw=JSON.parse(await f.text());if(n!==epoch||!$('pclConsent').checked)return;
 const opts={consent:true,asOf:new Date().toISOString()},next=append?appendPatternClaims(packet,raw,opts):raw,result=reviewPatternClaims(next,opts);
 if(new Blob([encode(next)]).size>LIMIT)throw Error('합친 연구자료 4MB 한도 초과');
 packet=next;draw(result);
 }catch(e){if(n===epoch)$('pclStatus').textContent=(append?'추가 보류 · 기존 해석 유지: ':'검토 보류: ')+e.message;}finally{if(n===epoch){busy=false;sync();}}
}
$('pclFile').onchange=()=>load('pclFile',false);$('pclAppendFile').onchange=()=>load('pclAppendFile',true);
$('pclExport').onclick=()=>{if(!packet||busy||!$('pclConsent').checked)return;const url=URL.createObjectURL(new Blob([encode(packet)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='investlab-pattern-alternatives.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('pclConsent').checked=false;clear();
