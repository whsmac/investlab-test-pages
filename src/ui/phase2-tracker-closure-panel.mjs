// Explicit private file selection; never store, export or transmit the raw backups.
const add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
export function mountTrackerClosurePanel(anchor){
 const root=add(anchor,'details');root.id='qpTrackerReview';root.style.overflowWrap='anywhere';
 add(root,'summary','1단계 종료 전략 실적 대조 (개인)');
 add(root,'p','1단계에서 이미 저장한 투자전략 백업과 TEST 서버 원장 포함 백업을 선택하세요. 파일은 브라우저 메모리에서만 대조하고 기존 원장·전략은 변경하지 않습니다.');
 const label=add(root,'label','본인 자료 이용 확인 '),consent=add(label,'input');consent.type='checkbox';consent.id='qpTrackerConsent';
 function input(id,name){const l=add(root,'label',name),n=add(l,'input');n.type='file';n.accept='.json,application/json';n.id=id;n.disabled=true;return n;}
 const tracker=input('qpTrackerFile','1단계 투자전략 백업 JSON'),ledger=input('qpTrackerLedger','1단계 TEST 통합원장 포함 백업 JSON');
 const run=add(root,'button','종료 기록 대조');run.type='button';run.id='qpTrackerRun';run.disabled=true;
 const clear=add(root,'button','자료 지우기');clear.type='button';clear.className='secondary';clear.id='qpTrackerClear';
 const status=add(root,'p','개인 자료 미연결');status.id='qpTrackerStatus';status.setAttribute('role','status');
 const output=add(root,'div');output.id='qpTrackerOutput';
 let epoch=0;const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:4})+'%':'미확인';
 function wipe(){epoch++;tracker.value='';ledger.value='';output.replaceChildren();status.textContent='개인 자료 미연결';run.disabled=true;}
 function consentChange(){wipe();tracker.disabled=ledger.disabled=!consent.checked;}
 function changed(){epoch++;output.replaceChildren();status.textContent='대조할 파일을 확인하세요.';run.disabled=!consent.checked||!tracker.files.length||!ledger.files.length;}
 consent.onchange=consentChange;tracker.onchange=ledger.onchange=changed;clear.onclick=wipe;
 const revoke=()=>{consent.checked=false;consentChange();};
 window.addEventListener('pagehide',revoke);document.addEventListener('visibilitychange',()=>{if(document.hidden)revoke();});
 run.onclick=async()=>{
  const token=++epoch,a=tracker.files[0],b=ledger.files[0];output.replaceChildren();run.disabled=true;
  status.textContent='종료 기록 대조 중';
  try{
   if(!consent.checked||!a||!b||a.size>5*1024*1024||b.size>20*1024*1024)throw Error();
   const [{reviewTrackerClosures},x,y]=await Promise.all([import('../analysis/phase2-tracker-closure-review.mjs'),a.text(),b.text()]);
   if(token!==epoch||!consent.checked)return;
   const result=reviewTrackerClosures(JSON.parse(x),JSON.parse(y),{consent:true,asOf:new Date().toISOString()});
   if(token!==epoch||!consent.checked)return;
   status.textContent='원장 연결 '+result.rows.filter(r=>r.status==='ledger-linked').length+'건 · 재검토 '+result.rows.filter(r=>r.status==='review-required').length+'건 · 운용 중 '+result.rows.filter(r=>r.status==='active').length+'건';
   add(output,'p','동일 소유자 표기·원장 배정 및 종료 산술만 대조합니다. 실제 최초 가용 시각·시장 가격·수익률의 독립 검증은 아닙니다. 기록 수익률은 입출금 차감 단순 수치이며 시간가중 수익률이 아닙니다.');
   for(const r of result.rows){
    const row=add(output,'article');row.dataset.trackerReviewStatus=r.status;
    add(row,'h4',r.name+' · '+r.target);
    add(row,'p',r.startedAt+' ~ '+(r.endedAt??'운용 중'));
    if(r.status==='ledger-linked'){
     add(row,'p','종료 기록 수익률 '+fmt(r.declaredReturnPct)+' · 실제 확보량 증가 '+fmt(r.actualIncreasePct)+' · 예상 전환량 증가 '+fmt(r.estimateIncreasePct));
     add(row,'p',r.externalFunding?'입출금 배정 존재 · 전략 간 직접 비교 보류':'입출금 배정 없음');
    }else add(row,'p',r.reason??'종료 기록 없음');
   }
   if(!result.comparisonGroups.length)add(output,'p','동일 시작·종료 시각, 목표 자산 및 입출금 없는 비교 묶음 없음');
   for(const ids of result.comparisonGroups){const rows=result.rows.filter(r=>ids.includes(r.id));add(output,'p','동일 기간 종료 기록 수치: '+rows.map(r=>r.name+' '+fmt(r.declaredReturnPct)).join(' / ')+' · 독립 성과 순위 아님');}
  }catch{if(token===epoch&&consent.checked){output.replaceChildren();status.textContent='대조 보류 · 같은 계정의 정상 백업 두 개 및 종료 기록을 확인하세요.';}}
  finally{if(token===epoch){tracker.value='';ledger.value='';run.disabled=true;}}
 };
}
