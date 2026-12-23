import {researchObservationPeriod} from './phase2-research-display.mjs';
import {setHikeComparison} from './phase2-hike-comparison-panel.mjs';
import {readHikePacket,reviewHikeCases} from '../analysis/phase2-rate-hike-study.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
const labels={'threshold-met':'추가 하락 기준 충족','threshold-not-met':'기준 미충족 (대조)','incomplete':'후속기간 미확보','missing-anchor':'기준일 연결 미확보','future-publication':'발표시점 미도래'};
let data=null,packet=null,epoch=0;
function clear(){setHikeComparison(null,{clearPacket:true});++epoch;packet=null;$('rhFile').value='';$('rhRows').replaceChildren();$('rhDetail').replaceChildren();$('rhStatus').textContent='금리 인상 연구자료 미연결';}
export function setHikeStudyData(d){data=d;clear();$('rhConsent').checked=false;$('rhFile').disabled=true;}
function detail(c){
 const root=$('rhDetail');root.replaceChildren();add(root,'h3',c.id+' · '+labels[c.status]);add(root,'p','발표 '+c.publishedAt+' · 인상 '+fmt(c.hikeBasisPoints)+'bp · 기준 종가일 '+c.preCloseDate+' · 첫 영향 관측일 '+c.firstAffectedDate);
 const a=add(root,'a','입력 원문 주소 확인');a.href=c.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';
 add(root,'p',c.overlap?'다른 사건과 기간 중첩 · 독립 표본 아님':'중첩 여부는 입력 사건 기준');
 const wrap=add(root,'div');wrap.className='wave-scroll';const t=add(wrap,'table'),head=add(add(t,'thead'),'tr');for(const x of ['관측일 수','인상 전 수익률 %','이전 고점 대비 %','후속 수익률 %','기준 대비 최저 %','MDD %','종료일'])add(head,'th',x);
 const body=add(t,'tbody');for(const w of c.windows){const tr=add(body,'tr');for(const x of [w.sessions,fmt(w.preReturnPct),fmt(w.prePeakDistancePct),fmt(w.returnPct),fmt(w.minFromAnchorPct),fmt(w.maxDrawdownPct),w.endDate??'—'])add(tr,'td',String(x));}
 if(c.windows.length){
  const section=add(root,'section');section.id='rhRecovery';
  add(section,'h4','추가 하락과 인상 전 종가 회복');
  add(section,'p','첫 영향 관측일부터 기간별 최저 종가를 찾고, 하락 기준을 충족한 경우 저점 이후 처음 기준 종가 이상인 날을 표시합니다. 같은 저점은 첫날을 사용합니다. 장중 움직임은 포함하지 않습니다.');
  for(const w of c.windows){
   const x=w.pathReview,box=add(section,'div');box.dataset.hikeSessions=w.sessions;
   add(box,'strong',w.sessions+'회 관측');
   if(!x){add(box,'p','후속기간 미확보 · 판정 보류');continue;}
   const mark=v=>v.date+' (제'+v.session+'회, '+fmt(v.returnPct)+'%)';
   add(box,'p','기간 최저 종가일 '+mark(x.lowest));
   if(!x.firstHit){add(box,'p',fmt(x.thresholdPct)+'% 하락 기준 미충족 · 대조 사례');continue;}
   add(box,'p',fmt(x.thresholdPct)+'% 하락 최초 충족 '+mark(x.firstHit));
   add(box,'p',x.recovery?'기준 종가 회복 '+mark(x.recovery)+' · 저점 이후 '+x.recoverySessions+'회':
    x.remainingSessions?'저점 이후 '+x.remainingSessions+'회 관측 내 회복 미확인':'마지막 관측이 저점 · 회복 관측 기회 없음');
  }
 }
 add(root,'p','기준일 이동평균선: '+c.averages.map(x=>x.sessions+'일 '+fmt(x.value)).join(' · '));
}
function render(){
 setHikeComparison(null);$('rhRows').replaceChildren();$('rhDetail').replaceChildren();
 if(!packet||!data||!$('rhConsent').checked){$('rhStatus').textContent='가격 또는 금리 인상 자료 미연결';return;}
 const ticker=$('rhTicker').value,series=data.series?.[ticker];
 try{
  const segments=series?.segments??(series?.rows?[series.rows]:[]),rows=[];
  for(const s of segments){if(rows.length&&s.length){const gap=new Date(Date.parse(rows.at(-1).date)+86400000).toISOString().slice(0,10);if(gap<s[0].date)rows.push({date:gap,close:null});else throw Error('자료 구간 경계 확인 필요');}rows.push(...s);}
  const raw=$('rhThreshold').value;if(!raw.trim()||!$('rhThreshold').validity.valid)throw Error('추가 하락 기준 확인 필요');
  const asOf=new Date().toISOString();const r=reviewHikeCases(packet,{consent:true,ticker,rows,asOf,thresholdPct:Number(raw),horizon:Number($('rhHorizon').value)});
  setHikeComparison(r,{current:{rows,series,asOf}});
  $('rhStatus').textContent='입력 사건 '+r.cases.length+'건 · '+Object.entries(labels).map(([k,v])=>v+' '+(r.counts[k]??0)+'건').join(' · ')+' · 공식 전수/달력/원문 검증 전';
  add($('rhStatus'),'strong',' · 뉴욕 발표일 기준 · 이후 '+researchObservationPeriod(r.horizon)+' 종가 기준 '+r.thresholdPct+'% 이상 하락');
  for(const g of r.periods){
   const n=g.met+g.controls;
   const summary=n+g.missing+g.incomplete===0?'발표 자료 없음':
    '하락 '+g.met+'건 · 대조 '+g.controls+'건 · 기준일 누락 '+g.missing+'건 · 관측 미완료 '+g.incomplete+'건 · 관측 완료 중 중첩 '+g.overlapping+'건';
   const item=add($('rhStatus'),'span',g.label+' · '+summary);
   item.style.display='block';
   item.dataset.hikePeriod=g.label;
  }
  for(const c of r.cases){const tr=add($('rhRows'),'tr'),td=add(tr,'td'),b=add(td,'button',c.id);b.type='button';b.onclick=()=>detail(c);for(const x of [c.publishedAt,c.preCloseDate,fmt(c.hikeBasisPoints),labels[c.status],c.overlap?'중첩':'—'])add(tr,'td',x);}
 }catch(e){$('rhStatus').textContent='연구 보류: '+e.message;}
}
$('rhConsent').onchange=()=>{clear();$('rhFile').disabled=!$('rhConsent').checked;};$('rhClear').onclick=()=>{clear();$('rhConsent').checked=false;$('rhFile').disabled=true;};
$('rhFile').onchange=async()=>{const f=$('rhFile').files[0];clear();const token=epoch;try{if(!f||f.size>1000000||!$('rhConsent').checked)throw Error('파일 및 이용조건 확인');const raw=JSON.parse(await f.text());if(token!==epoch||!$('rhConsent').checked)return;readHikePacket(raw,{consent:true});packet=raw;render();}catch(e){if(token===epoch)$('rhStatus').textContent='등록 보류: '+e.message;}};
for(const id of ['rhTicker','rhHorizon','rhThreshold'])$(id).onchange=render;
