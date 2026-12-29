const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const next={'tracker-input-missing':'선택 파일에 해당 지표 없음','basis-review':'정의·기준일 또는 수치 구조 확인','review-exceptions':'기존 자료 차이·충돌 대조','compare-existing-first':'기존 보관/1단계 경로 우선 대조'};
const range=r=>r.days?' '+r.days+'일 ('+r.first+' ~ '+r.last+')':' 없음';
export function renderTrackerCumulativeWorklist(p){
 if(!p)return null;
 const d=el('details');d.append(el('summary','','47개 지표별 누적 입력 범위 및 후속 작업'),el('p','muted','선택 파일 내 지표 '+p.withInput+'/'+p.total+' · 날짜/숫자 구조 확인 '+p.withDated+'/'+p.total+' · 별도 섹션/미식별 '+p.otherRows+'행. 실제 수집·공표·수용 판정 아님.'));
 for(const r of p.items){
  const text=[r.label,next[r.next],'입력 '+r.inputRows+'행','관측 기준일'+range(r.observation),'보도판 날짜'+range(r.edition),
   '미분류 '+r.unclassifiedRows+'행','개별 근거 일치 '+r.reportMatches+' / 차이 '+r.reportDifferences+' / 충돌 '+r.reportConflicts+' / 기준차 '+r.reportBasisGaps,
   '장기 원천 대조 그룹 '+r.historyComparedGroups+'/'+r.historyGroups+' · 예외 '+r.historyExceptionGroups+'그룹'].join(' · ');
  d.append(el('p','muted',text));
 }
 return d;
}
