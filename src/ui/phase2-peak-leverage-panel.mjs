import {readLocalLeverage,reviewLocalLeverage} from '../analysis/phase2-local-leverage.mjs';
export function mountPeakLeverage(root){
 const get=id=>root.querySelector('#'+id),consent=get('edLevConsent'),file=get('edLevFile'),status=get('edLevStatus'),returns=get('edLevRows'),candidates=get('edLevCandidates');
 let raw=null,selected=null,epoch=0;
 const number=n=>Number.isFinite(n)?n.toFixed(2):'미확인';
 const row=(parent,values)=>{const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=String(v);tr.append(td);}parent.append(tr);};
 function render(){
  root.hidden=selected?.ticker!=='NDX';returns.replaceChildren();candidates.replaceChildren();
  status.textContent='나스닥100 (NDX)·TQQQ 자료 미연결';if(root.hidden||!raw)return;
  try{
   const r=reviewLocalLeverage(raw,selected,{consent:consent.checked});
   status.textContent='기준 '+r.cutoff+' 이전 · '+(r.through??'가용 쌍 없음')+' · 연속 제공 쌍 '+r.pairedSuffix+'개 / 제외 '+r.excludedRows+'개 · 나스닥100 (NDX) '+r.ndxSource+' / TQQQ '+r.tqqqSource+' · 원문·거래일 미검증';
   for(const w of r.windows)row(returns,[w.observations+'관측 간격',w.status==='observed'?w.from+'~'+w.to:'자료 부족',number(w.ndxPct),number(w.tqqqPct),w.flow==='same'?'동일':w.flow==='different'?'상이':'미확인',number(w.dailyResetPct),number(w.naiveTriplePct),number(w.compoundingDifferencePctPoints),number(w.unattributedDifferencePctPoints)]);
   const names={'first-decline':'초기 조정','rebound-observed':'반등','near-peak-deceleration':'전고점 접근 탄력 둔화','rebound-failure-candidate':'반등 실패 후보','prior-low-broken':'직전 저점 이탈','peak-recovered':'전고점 회복','rolling-breakout':'고점 돌파','observation-expired':'관찰기간 종료'};
   for(const c of r.candidates)row(candidates,[c.date,names[c.kind]??c.kind,c.ndx?'관측':'—',c.tqqq?'관측':'—',c.match==='same'?'동시':'상이']);
   if(!r.candidates.length)row(candidates,['—','해당 공통 구간 후보 없음','—','—','—']);
  }catch(e){status.textContent='비교 보류: '+e.message;}
 }
 function reset(){++epoch;raw=null;consent.checked=false;file.disabled=true;file.value='';render();}
 consent.onchange=()=>{if(!consent.checked)reset();else file.disabled=false;};
 file.onchange=async()=>{const token=++epoch;raw=null;render();try{const f=file.files[0];if(!f||f.size>4000000||!consent.checked)throw Error('파일·이용조건 확인');const parsed=JSON.parse(await f.text());if(token!==epoch||!consent.checked)return;readLocalLeverage(parsed,{consent:true});raw=parsed;render();}catch(e){if(token===epoch)status.textContent='자료 등록 보류: '+e.message;}};
 get('edLevClear').onclick=reset;
 return {select(e){selected=e;render();},reset};
}
