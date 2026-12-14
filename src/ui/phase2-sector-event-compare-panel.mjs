import {readSectorComparison,MAX_SECTOR_COMPARE_BYTES} from '../analysis/phase2-sector-event-compare-review.mjs';
const $=id=>document.getElementById(id);
const add=(parent,tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=String(value);parent.append(n);return n;};
const studyLabels={'dollar-em':'달러와 신흥국 주식','yield-homebuilders':'명목 국채금리와 주택건설주','oil-consumer':'국제유가와 소비주','credit-breadth':'신용위험과 시장 건전성'};
const kindLabels={decline:'급락',surge:'급등',weekly_below:'주간 이평선 하향',weekly_above:'주간 이평선 상향'};
const fmt=n=>n===null?'미확인':n.toLocaleString('ko-KR',{maximumFractionDigits:2})+'%';
let epoch=0;
function reset(){++epoch;$('secCmpFile').value='';$('secCmpOutput').replaceChildren();$('secCmpFile').disabled=!$('secCmpConsent').checked;$('secCmpStatus').textContent='로컬 연구 집계 JSON 선택 · 서버 전송 없음';}
function render(r){
 const root=$('secCmpOutput');
 add(root,'p',(r.ticker==='NDX'?'나스닥100':'S&P500')+' · '+studyLabels[r.study]+' · '+(r.classification==='synthetic'?'합성 예시 자료':'사용자 제공 미검증 자료'));
 add(root,'p','전체 사건 연결 '+r.overall.eventLinks+'건 · 고유 분석 기준일 '+r.overall.uniqueMatchedAnchors+'건 · 유효 '+r.overall.includedUniqueAnchors+'건 · 미일치 '+r.overall.unmatchedEventLinks+'건 · 중복 연결 '+r.overall.duplicateMatchedLinks+'건');
 add(root,'p','복수 사건 종류에 해당하는 기준일 '+r.anchorsInMultipleKinds+'건 · 종류별 합계는 전체와 다를 수 있습니다.');
 const w=add(root,'div');w.className='wave-scroll';w.style.maxWidth='100%';w.style.overflowX='auto';
 const t=add(w,'table'),h=add(add(t,'thead'),'tr');
 for(const label of ['구분','고유 기준일','유효/제외','회복 건수','회복 비율','상대수익률 중앙값','최대낙폭 중앙값'])add(h,'th',label);
 const body=add(t,'tbody');
 for(const [name,s] of [['전체',r.overall],...r.groups.map(g=>[kindLabels[g.kind],g])]){
  const tr=add(body,'tr');for(const v of [name,s.uniqueMatchedAnchors,s.includedUniqueAnchors+'/'+s.excludedMatchedAnchors,s.recoveredUniqueAnchors,fmt(s.descriptiveRecoveryPct),fmt(s.medianRelativeReturnPct),fmt(s.medianMaxDrawdownPct)])add(tr,'td',v);
 }
 add(root,'p','출처 선언 '+(r.sourceManifestDeclared?'있음':'없음')+' · 원본·거래일·표본 독립성 미검증. 실제 예측성과, 확률, 경보, 모델 반영 또는 공동 공유가 아닙니다.');
 $('secCmpStatus').textContent='미검증 로컬 집계 표시 · 계산 재검증 아님';
}
$('secCmpConsent').onchange=reset;
$('secCmpClear').onclick=()=>{$('secCmpConsent').checked=false;reset();};
$('secCmpFile').onchange=async()=>{const f=$('secCmpFile').files[0];reset();const n=epoch;try{if(!f||f.size>MAX_SECTOR_COMPARE_BYTES||!$('secCmpConsent').checked)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!$('secCmpConsent').checked)return;render(readSectorComparison(p,{consent:true}));}catch(e){if(n===epoch)$('secCmpStatus').textContent='표시 보류: '+e.message;}};
reset();
