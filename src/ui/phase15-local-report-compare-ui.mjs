const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const status={same:'동일 보도판 수치 일치',different:'동일 보도판 수치 차이',conflict:'동일 좌표 충돌',invalid:'숫자 미확인',basisGap:'같은 보도일·동일 기준 미확인',localOnly:'개인 보도판만 확인',withheld:'가정 미확인·대조 보류'};
export function renderLocalReportCompare(result){
 if(!result)return null;
 const panel=el('details','phase15-detail');panel.append(el('summary','','개인 보도판 별도 대조 ('+result.sourceRows+'건 / 조건 확인 가능 '+result.eligibleRows+'건)'),el('p','muted','보도일·출처 링크·대상·기간·조건이 모두 동일한 보도 수치 또는 보고 범위만 대조. 이 별도 결과는 상단 기본 대조와 합산하지 않습니다. 모델 원본 기준일, 실제 매매, 계약 원표 또는 공식 354칸의 검증 결과가 아닙니다.'));
 for(const g of result.groups){
  const section=el('section');section.append(el('strong','',g.label+' · '+g.sourceRows+'건'));
  if(g.reason)section.append(el('p','warning',g.reason));
  else{
   section.append(el('p','muted',Object.entries(g.counts).map(([k,v])=>status[k]+' '+v+'건').join(' · ')));
   for(const v of g.coordinates)section.append(el('p',['different','conflict','invalid','withheld'].includes(v.status)?'warning':'muted',v.date+' · '+v.label+' · '+status[v.status]+(v.reason?' ('+v.reason+')':'')));
  }
  panel.append(section);
 }
 return panel;
}
