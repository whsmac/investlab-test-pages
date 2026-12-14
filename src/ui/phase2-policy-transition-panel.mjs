import {setPolicyContrastReview} from './phase2-policy-contrast-panel.mjs';
import {readTransitionPacket,reviewPolicyTransitions} from '../analysis/phase2-policy-transition.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const kinds={'hike-slowdown':'인상 둔화','hike-stop':'인상 중단','hold':'동결','cut':'인하','dovish-remarks':'완화적 발언','qt-change':'QT 변화'};
const status={'observed':'60 관측일 확보','incomplete':'후속 관측 부족','missing-anchor':'기준일 미연결','future-publication':'공개시점 미도래'};
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
const yn=x=>x===null||x===undefined?'미확인':x?'예':'아니오';
let data=null,packet=null,epoch=0;
function clear(){setPolicyContrastReview(null);++epoch;packet=null;$('ptFile').value='';$('ptRows').replaceChildren();$('ptDetail').replaceChildren();$('ptStatus').textContent='정책 전환 자료 미연결';}
export function setTransitionData(d){data=d;clear();$('ptConsent').checked=false;$('ptFile').disabled=true;}
function detail(c){const p=$('ptDetail');p.replaceChildren();add(p,'h3',c.id+' · '+kinds[c.kind]);add(p,'p','최초 공개 '+c.publishedAt+' · 실제 결정 '+(c.decisionAt??'미확인/미도래')+' · 기준 종가 '+c.preCloseDate+' · 최초 영향 관측일 '+c.firstAffectedDate);const a=add(p,'a','입력 원문 주소 (미검증)');a.href=c.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';
 add(p,'p','발표 전 저점 갱신 중단 후보: '+yn(c.pre?.lowNotRenewed)+' · 20일선 위: '+yn(c.pre?.aboveMA20)+' · 중첩: '+yn(c.overlap));
 const w=add(p,'div');w.className='wave-scroll';const t=add(w,'table'),h=add(add(t,'thead'),'tr');for(const x of ['관측일','수익률 %','MDD %','이전 20일 종가 저점 이탈','종료일'])add(h,'th',x);const body=add(t,'tbody');for(const v of c.windows){const tr=add(body,'tr');for(const x of [v.observations,fmt(v.returnPct),fmt(v.maxDrawdownPct),yn(v.renewedLow),v.endDate??'—'])add(tr,'td',String(x));}
}
function render(){setPolicyContrastReview(null); $('ptRows').replaceChildren();$('ptDetail').replaceChildren();if(!packet||!data||!$('ptConsent').checked){$('ptStatus').textContent='가격 또는 정책 자료 미연결';return;}
 try{const ticker=$('ptTicker').value,series=data.series?.[ticker],segments=series?.segments??(series?.rows?[series.rows]:[]),rows=[];for(const s of segments){if(rows.length&&s.length){const gap=new Date(Date.parse(rows.at(-1).date)+86400000).toISOString().slice(0,10);if(gap<s[0].date)rows.push({date:gap,close:null});else throw Error('자료 구간 경계 확인 필요');}rows.push(...s);}
 const r=reviewPolicyTransitions(packet,{consent:true,ticker,rows,asOf:new Date().toISOString()});$('ptStatus').textContent='입력 '+r.cases.length+'건 · 원문/공식 거래일/현재 기준점/실증 미검증';
 setPolicyContrastReview(r);for(const c of r.cases){const tr=add($('ptRows'),'tr'),td=add(tr,'td'),b=add(td,'button',c.id);b.type='button';b.onclick=()=>detail(c);const rec=c.recovery,lag=rec?.status==='candidate-observed'?rec.confirmationOffset+' 관측일':rec?.status==='not-met'?'60일 내 미충족':rec?.status==='censored'?'관측 부족':'미확인';for(const x of [kinds[c.kind],c.publishedAt,status[c.status],lag,c.overlap?'중첩':'—'])add(tr,'td',x);}
 }catch(e){$('ptStatus').textContent='연구 보류: '+e.message;}}
$('ptConsent').onchange=()=>{clear();$('ptFile').disabled=!$('ptConsent').checked;};$('ptClear').onclick=()=>{clear();$('ptConsent').checked=false;$('ptFile').disabled=true;};
$('ptTicker').onchange=render;
$('ptFile').onchange=async()=>{const f=$('ptFile').files[0];clear();const token=epoch;try{if(!f||f.size>1000000||!$('ptConsent').checked)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(token!==epoch||!$('ptConsent').checked)return;readTransitionPacket(p,{consent:true});packet=p;render();}catch(e){if(token===epoch)$('ptStatus').textContent='등록 보류: '+e.message;}};
