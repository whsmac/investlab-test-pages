import {reviewStoredReleaseDisplay} from '../analysis/phase2-stored-release-display.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const field=(label,value)=>el('p',label+': '+value);
const absent='보관 이력 없음';
// Render private values only inside the separate, consented local review; no shared state.
export function renderStoredReleaseDisplay(root,model){
 const nodes=[];
 if(model.m2){
  const m=model.m2,section=el('section');
  section.append(el('h3','M2 · H.6 '+m.releaseDate+' 발표본'),el('p','계절조정 월평균 · 단위: USD billions (10억 달러) · 보관 발표 '+m.storedReleases+'회. 실제 최초 발표 시각 미확인.'));
  for(const r of m.rows){
   const row=el('div');row.className='stored-release-row';row.dataset.m2Month=r.month;
   row.append(el('h4',r.month),field('이번 보관값',r.value),field('직전 보관값',r.priorValue===null?absent:r.priorValue+' ('+r.priorRelease+')'),
    field('보관 이력 비교',r.comparison==='new-to-stored-history'?'보관 이력에 처음 등장':r.comparison==='revised'?'값 변경':'동일'));
   section.append(row);
  }
  nodes.push(section);
 }
 if(model.tff){
  const t=model.tff,section=el('section');
  section.append(el('h3','CFTC · '+t.observationDate+' 관측'),el('p',t.priorDate+' 보관본 대비 · 단위: 계약 · 보관값 차분(실제 거래량이나 원문 증감표의 독립 대조 아님).'));
  for(const r of t.rows){
   const row=el('div');row.className='stored-release-row';row.dataset.tffContract=r.contract;
   row.append(el('h4',r.contract+' · '+r.field),field('직전 보관값',String(r.previous)),field('이번 보관값',String(r.value)),field('차분',(r.change>0?'+':'')+r.change));
   section.append(row);
  }
  nodes.push(section);
 }
 root.replaceChildren(...nodes);
}
export function mountStoredReleaseDisplay(root){
 const consent=root.querySelector('#storedReleaseConsent'),file=root.querySelector('#storedReleaseFile'),clear=root.querySelector('#storedReleaseClear'),
  status=root.querySelector('#storedReleaseStatus'),out=root.querySelector('#storedReleaseResult');
 let epoch=0;
 function reset(message){
  ++epoch;file.value='';out.replaceChildren();file.disabled=!consent.checked;status.textContent=message;
 }
 consent.onchange=()=>reset(consent.checked?'이미 보관된 발표 문서 JSON을 선택하세요.':'개인 자료 연결 해제');
 clear.onclick=()=>reset('자료를 지웠습니다.');
 file.onchange=async()=>{
  const sequence=++epoch;out.replaceChildren();
  if(!consent.checked){reset('개인 자료 연결 해제');return;}
  const selected=file.files?.[0];
  if(!selected){status.textContent='자료 없음';return;}
  status.textContent='보관 문서 확인 중';
  try{
   if(selected.size<=0||selected.size>1000000)throw Error('size');
   const docs=JSON.parse(await selected.text());
   const model=await reviewStoredReleaseDisplay(docs);
   if(sequence!==epoch||!consent.checked)return;
   renderStoredReleaseDisplay(out,model);
   status.textContent='로컬 보관값 대조 · 인증 및 원문 진위·최초 공개 시각 미확인 · 위험판단·예측·모델 연결 없음';
  }catch{
   if(sequence!==epoch)return;
   out.replaceChildren();status.textContent='자료를 표시할 수 없습니다. 승인된 M2 및 ES·NQ 보관 발표본 JSON의 범위와 형식을 확인하세요.';
  }
 };
 if(typeof window!=='undefined')window.addEventListener('pagehide',()=>{consent.checked=false;reset('개인 보관 자료 미연결');});
 reset('개인 보관 자료 미연결');
}
const root=typeof document==='undefined'?null:document.getElementById('storedReleaseReview');
if(root)mountStoredReleaseDisplay(root);
