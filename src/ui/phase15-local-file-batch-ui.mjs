// Metadata only; raw values stay in individual local readers.
import {LOCAL_FILE_PLAN} from '../market/phase15-local-file-plan.mjs';
const specs=new Map(LOCAL_FILE_PLAN.map(r=>[r.name,r]));
const opened=new Set(['sheet-opened','exact-opened','pair-opened','new-edition-opened']);
const labels={'sheet-opened':'공식 이력 시트·기존 759일 일치 · 파일 해시 다름','not-selected':'미선택','size-mismatch':'크기 불일치','hash-mismatch':'해시 불일치','read-error':'읽기 실패','ambiguous-pair':'동일 파일명 복수 · 개별 확인','pair-unverified':'쌍 확인 대기','pair-required':'두 파일 필요','alternate-not-opened':'다른 판본 · 최신 우선 정책으로 미개방 (오류 아님)','exact-opened':'확정 해시 · 개별 reader 열기 완료','pair-opened':'CSV 쌍 열기 · 고정 SHA 없음','reader-rejected':'개별 reader 확인 실패','new-edition-unverified':'새 판본 확인 대기','new-edition-opened':'새 파일 구조/비교 확인 · 정확 판본 및 원천 미대조','giw-base-required':'GIW 기존 12/24 원본도 동시 선택 필요','nasdaq-pair-required':'새 나스닥 FRED CSV는 확인된 Trader TXT도 필요'};
export function describeLocalFileBatch(state){
 const rows=state.files.map(f=>{
  const storage=specs.get(f.name)?.storage;
  const reason=f.state==='not-selected'?(storage==='prior-temporary-read'?' · 이전 임시 확인 파일, 별도 직접 확보':storage==='existing-user-file'?' · 본인 보관 VIX 두 CSV 필요':' · 보관 판본 미선택'):'';
  return {...f,storage,label:(labels[f.state]||f.state)+reason};
 });
 const selectedIds=new Set(rows.flatMap(f=>f.ids)),withOpened=new Set(rows.filter(f=>opened.has(f.state)).flatMap(f=>f.ids));
 return {rows,selectedCount:state.selectedCount,openedFiles:state.openedFiles,openedGroups:state.openedGroups,alternates:rows.filter(f=>f.state==='alternate-not-opened').length,
  missing:rows.filter(f=>f.state==='not-selected').length,missingTemporary:rows.filter(f=>f.state==='not-selected'&&f.storage==='prior-temporary-read').length,
  missingExisting:rows.filter(f=>f.state==='not-selected'&&f.storage==='existing-user-file').length,missingSaved:rows.filter(f=>f.state==='not-selected'&&f.storage==='library-saved').length,
  affected:withOpened.size,totalAffected:selectedIds.size};
}
export function drawLocalFileBatch(target,state){
 const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;n.textContent=t;return n;};
 target.replaceChildren(el('p',state.status==='error'?'warning':'muted',state.message));
 if(state.status!=='complete')return;
 const s=describeLocalFileBatch(state);
 target.append(el('p','muted','선택 '+s.selectedCount+'개 · 열린 파일 '+s.openedFiles+'개 · 우선 판본 선택으로 미개방 '+s.alternates+'개 · 목록 미선택 '+s.missing+'개 (임시자료 '+s.missingTemporary+' · 본인 VIX '+s.missingExisting+' · 보관판 '+s.missingSaved+')'),
  el('p','muted','개인 참고가 열린 영향 항목 '+s.affected+'/'+s.totalAffected+' · 본 그래프 연결 또는 수용 충족 수 아님'),
  el('p','muted','미인식 '+state.unknownCount+'개 · 중복 '+state.duplicateCount+'개 · 이 결과는 마지막 일괄 열기 기록이며 현재 상태는 개별 지표에서 확인합니다.'));
 const list=document.createElement('ul');
 for(const f of s.rows){
  const line=el('li',['reader-rejected','size-mismatch','hash-mismatch','ambiguous-pair','pair-required','read-error','nasdaq-pair-required','giw-base-required','new-edition-opened'].includes(f.state)?'warning':'muted',f.name+' · '+f.label);
  // Navigation is explicit and optional; this never automatically downloads or reads any source.
  const spec=specs.get(f.name);
  if(f.state==='not-selected'&&f.storage==='prior-temporary-read'&&spec?.source?.startsWith('https://')){
   const link=el('a','muted','원천 직접 열기');link.href=spec.source;link.target='_blank';link.rel='noopener noreferrer';line.append(el('span','',' · '),link);
  }
  list.append(line);
 }
 target.append(list);
}
