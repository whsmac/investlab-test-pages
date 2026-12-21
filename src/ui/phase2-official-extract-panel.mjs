import {EXTRACT_CHECKPOINT,openPinnedOfficialExtract} from '../analysis/phase2-official-extract-view.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
let packet=null,epoch=0;
const flags={'official-missing-appropriations-lapse':'공식 결측','population-controls-revision':'인구 추계 개정','overlap-candidate':'118차 기존값 대조 일치','after-prior-cutoff':'신규 후보 · 미병합'};
function show(){const root=$('riXOutput');root.replaceChildren();if(!packet)return;
 const key=$('riXSeries').value,rows=key==='spread'?packet.spread:packet.series[key];
 const conflicts=new Set(key==='I09'?(packet.reconciliation?.conflictDates??[]):[]);
 if(conflicts.size)add(root,'p','CSV 원자료와 '+conflicts.size+'일 값 불일치 · 원인 미확정 · 해당 관측 연구/모델 적용 보류. 아래는 이전 발췌값이며 원자료로 교체하지 않았습니다.');
 add(root,'p','표시 '+rows.length+'행 · '+(key==='I09'?'발췌 자료만 표시, 연속 시계열 아님':key==='spread'?'10년물 − 2년물, 단위 %p':'관측값, 단위 %')+' · 발표시각 미검증');
 const wrap=add(root,'div');wrap.style.overflowX='auto';const table=add(wrap,'table'),head=add(table,'thead'),hr=add(head,'tr');for(const x of ['관측일/월','관측값','비고'])add(hr,'th',x);const body=add(table,'tbody');for(const row of rows){const tr=add(body,'tr');add(tr,'td',row.date);add(tr,'td',row.value??'—');add(tr,'td',conflicts.has(row.date)?'원자료 불일치 · 검증 보류':flags[row.flag]??'—');}
}
function clear(message='로컬 파일 미선택'){++epoch;packet=null;$('riXFile').value='';$('riXFile').disabled=!$('riXConsent').checked;$('riXSeries').disabled=true;$('riXStatus').textContent=message;show();}
$('riXConsent').onchange=()=>clear();$('riXClear').onclick=()=>clear();$('riXSeries').onchange=show;
$('riXFile').onchange=async()=>{const f=$('riXFile').files[0],g=++epoch;packet=null;$('riXSeries').disabled=true;show();$('riXFile').value='';try{if(!f||f.size!==EXTRACT_CHECKPOINT.bytes||!$('riXConsent').checked)throw Error('118차 파일 크기/이용 확인 필요');const p=await openPinnedOfficialExtract(new Uint8Array(await f.arrayBuffer()),{consent:true});if(g!==epoch||!$('riXConsent').checked)return;packet=p;$('riXSeries').disabled=false;$('riXStatus').textContent='118차 추출본 해시 일치 · 로컬 조회만 가능 · 실질금리 6일 불일치 · 실증/모델 적용 0건';show();}catch(e){if(g===epoch)$('riXStatus').textContent='열기 보류: '+e.message;}};
clear();

