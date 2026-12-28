// Metadata only; raw values stay in individual local readers.
const labels={'not-selected':'미선택','size-mismatch':'크기 불일치','hash-mismatch':'해시 불일치','read-error':'읽기 실패','ambiguous-pair':'동일 파일명 복수 · 개별 확인','pair-unverified':'쌍 확인 대기','pair-required':'두 파일 필요','alternate-not-opened':'다른 판본 · 개별 선택 가능','exact-opened':'확정 해시 · 개별 reader 열기 완료','pair-opened':'CSV 쌍 열기 · 고정 SHA 없음','reader-rejected':'개별 reader 확인 실패','new-edition-unverified':'새 판본 확인 대기','new-edition-opened':'새 파일 구조/비교 확인 · 정확 판본 및 원천 미대조','nasdaq-pair-required':'새 나스닥 FRED CSV는 확인된 Trader TXT도 필요'};
export function drawLocalFileBatch(target,state){
 const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;n.textContent=t;return n;};
 target.replaceChildren(el('p',state.status==='error'?'warning':'muted',state.message));
 if(state.status!=='complete')return;
 target.append(el('p','muted','미인식 '+state.unknownCount+'개 · 중복 '+state.duplicateCount+'개 · 이 결과는 마지막 일괄 열기 기록이며 현재 상태는 개별 지표에서 확인합니다.'));
 const list=document.createElement('ul');
 for(const f of state.files)list.append(el('li',['reader-rejected','size-mismatch','hash-mismatch','ambiguous-pair','pair-required','read-error','nasdaq-pair-required','new-edition-opened'].includes(f.state)?'warning':'muted',f.name+' · '+(labels[f.state]||f.state)));
 target.append(list);
}
