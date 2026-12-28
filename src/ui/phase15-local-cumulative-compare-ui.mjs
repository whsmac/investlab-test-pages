const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const labels={'same-value':'동일 기준값 일치','different-value':'동일 기준값 차이','same-date-conflict':'동일 날짜 충돌','tracker-only':'트래커만','investlab-only':'InvestLab만'};
export function renderLocalCumulativeCompare(target,reader,{ready=false}={}){
 const state=reader.view(),prior=target.querySelector?.('details[open][data-detail-key]'),details=el('details','phase15-detail');
 details.dataset.detailKey='cumulative-compare';details.open=!!prior||state.status!=='idle';
 details.append(el('summary','','누적 기록 일괄 대조 (실환경 검증용)'),el('p','muted','본인 보관 지표를 먼저 열고 형님 트래커의 정규화된 누적 JSON을 선택합니다. 장치 안에서만 비교하며 원값을 저장/전송하거나 공식 검증 결과로 바꾸지 않습니다.'));
 const label=el('label','','누적 JSON 파일 '),input=el('input');input.type='file';input.accept='.json,application/json';input.id='phase15-cumulative-local-file';label.htmlFor=input.id;label.append(input);
 const open=el('button','','일괄 대조'),clear=el('button','','대조 파일 해제');open.type=clear.type='button';open.disabled=!ready||state.status==='loading';clear.disabled=state.status==='idle';
 open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 details.append(label,open,clear,el('p',state.status==='error'?'warning':'muted',ready?state.message:'본인 보관 지표를 열면 대조할 수 있습니다.'));
 if(state.status==='ready'&&state.result){
  const r=state.result;details.append(el('p','muted','트래커 입력 '+r.trackerTotal+'건 · InvestLab 개별 근거 '+r.existingTotal+'건'));
  for(const [key,label] of Object.entries(labels))details.append(el('p',key==='different-value'||key==='same-date-conflict'?'warning':'muted',label+' '+r.counts[key]+'좌표'));
  details.append(el('p','muted','날짜/정의/판본 또는 숫자 미확인 '+r.uncomparable.length+'건 · 공식 354칸과 별도'));
  // Compact per-ID dispositions instead of rendering thousands of daily rows.
  const byId=new Map();
  for(const row of r.results){const group=byId.get(row.id)||{};group[row.status]=(group[row.status]||0)+1;byId.set(row.id,group);}
  for(const row of r.uncomparable){const id=row.id||'미확인',group=byId.get(id)||{};group.unknown=(group.unknown||0)+1;byId.set(id,group);}
  const table=el('details');table.append(el('summary','','지표별 대조 상태'));
  for(const [id,g] of byId)table.append(el('p','muted',id+' · '+Object.entries(g).map(([key,count])=>(labels[key]||'미확인')+' '+count).join(' / ')));
  details.append(table);
 }
 target.replaceChildren(details);
}
