const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const proofLabels={'phase-one':'1단계 게시 원본','account-day':'본인 계정 · 후속 일별 관측','published-yahoo':'Yahoo 공개 이력','giw-sheet':'공식 이력 시트·기존 759일 일치','exact-receipt':'확정 해시','direct-api':'기존 명시 조회 API 응답','paired-unverified':'보관 CSV 쌍 · 고정 SHA 없음','unverified':'원천 미대조'};
const exceptionLabels={'source-revision':'원천 정정 후보 · 기존판 및 후속판 수치 대조 제외',different:'동일 기준 수치 차이',conflict:'트래커 동일 날짜 충돌',invalid:'동일 기준 숫자 미확인','source-unconfirmed':'원천 개별 ETF 칸 전부 공란 · 0 관측 대조 제외'};
export function renderLocalHistoryCompare(r){
 if(!r)return null;
 const root=el('details');root.append(el('summary','','개인 장기 이력 별도 대조 ('+r.sourceGroups+'개 원천 판본)'),
  el('p','muted','기존 보도/계약 판본 대조 및 공식 354칸과 별도입니다. 원천·정의·단위·보고 구분·관측일·출처 링크 등 모두 같은 경우만 수치를 비교합니다. 출처가 다른 자료를 합치지 않으며, 동일 관측값이라도 실제 동일 수집판을 확정하지 않습니다.'));
 if(!r.groups.length){root.append(el('p','muted','열려 있는 지원 장기 자료 없음'));return root;}
 for(const g of r.groups){
  const card=el('section');card.append(el('strong','',g.label+' · '+g.edition),el('p','muted',g.sourceRows+'개 관측일 · '+(g.first||'미확인')+'~'+(g.last||'미확인')+' · '+(proofLabels[g.proof]||'확인 필요')),
   el('p','muted',(g.numericEligible?'출처 ':'후보 정의 (수치 대조 제외) ')+g.source+' · '+g.unit+' · '+g.kind));
  if(g.numericEligible){
   const c=g.counts;
   card.append(el('p',c.different||c.conflict||c.invalid?'warning':'muted','동일 기준 일치 '+c.same+' · 차이 '+c.different+' · 충돌 '+c.conflict+' · 숫자 미확인 '+c.invalid),
    el('p','muted','같은 날짜 다른 기준 '+c.basisGap+' · 이 판본에만 '+c.localOnly+' · 트래커 동일 기준만 '+c.trackerOnly+' · '+(g.numericCompared?'수치 대조 근거 있음':'공통 수치 대조 근거 없음')));
   const sentimentHeld=g.key==='cnn-b188'||g.key==='cnn-b152';
   if(g.revisions)card.append(el('p','warning','정정 확인 전 수치 대조 제외 '+g.revisions+'일 · 원판 유지'));
   if(g.sourceHeld>(g.revisions||0))card.append(el('p','warning',(sentimentHeld?'마감 미확인으로 수치 대조 보류 ':'원천 공란으로 수치 대조 보류 ')+(g.sourceHeld-(g.revisions||0))+'일 · 원본 행 보존'));
   if(g.exceptions.length){const details=el('details');details.append(el('summary','','차이·충돌·수치/원천 미확인 날짜 ('+g.exceptions.length+'/'+g.exceptionTotal+')'));for(const e of g.exceptions)details.append(el('p','warning',e.date+' · '+(sentimentHeld&&e.status==='source-unconfirmed'?'제공자 마지막 행 마감 미확인 · 수치 대조 제외':exceptionLabels[e.status])));card.append(details);}
  }else card.append(el('p','warning',g.reason));
  root.append(card);
 }
 return root;
}
