import {byId} from '../market/phase15-registry.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const statusLabels={'reference-unavailable':'공개 발표표 보관분 미복원/충돌','tracker-missing':'트래커 해당 좌표 미확인','basis-difference':'판본·정의 차이 또는 숫자 미확인','conflict':'동일 판본 충돌','same-value':'동일 공개 발표판 값 일치','different-value':'동일 공개 발표판 값 차이'};
const historyLabel=x=>x.count?x.count+'개 날짜 ('+x.first+' ~ '+x.last+')':'비교 가능한 날짜 없음';
const views=new WeakMap(),pageSize=15;
export function renderCumulativeCoverage(target,coverage){
 if(!coverage){views.delete(target);return null;}
 let v=views.get(target);
 if(!v||v.coverage!==coverage){v={coverage,id:coverage.priority.find(s=>s.groups.length)?.id||coverage.priority[0].id,page:0,open:false,contractOpen:false};views.set(target,v);}
 const root=el('details','phase15-detail');root.open=v.open;root.ontoggle=()=>{v.open=root.open;};
 root.append(el('summary','','우선 15개 이력 기간·계약가격 11개 판본 대조'),el('p','muted','다점 기록 보유: 트래커 '+coverage.trackerMultiIds+'/15 · InvestLab '+coverage.investlabMultiIds+'/15 · 동일 분류/출처의 양쪽 다점 '+coverage.bothMultiIds+'/15. 다점은 연속 장기 이력 또는 수용 기준 통과가 아닙니다.'));
 root.append(el('p','muted','최초~최종은 실제 기록 날짜의 범위입니다. 빈 날짜를 채우지 않고, 동일 날짜 충돌은 제외하며, 공통 날짜 좌표 수는 값 일치 수가 아닙니다.'));
 const label=el('label','','지표별 이력 확인 '),select=el('select');
 for(const s of coverage.priority){
  const name=byId.get(s.id)?.label||s.id,opt=el('option','',name+' · 트래커 다점 '+s.trackerMulti+' / InvestLab '+s.investlabMulti+'묶음');opt.value=s.id;select.append(opt);
 }
 select.value=v.id;select.onchange=()=>{v.id=select.value;v.page=0;draw();};label.append(select);root.append(label);
 const summary=el('p','muted'),body=el('div'),pager=el('div');root.append(summary,body,pager);
 function draw(){
  const s=coverage.priority.find(x=>x.id===v.id)||coverage.priority[0];
  summary.textContent='동일 분류/출처 양쪽 다점 '+s.bothMulti+'묶음 · 공통 날짜 좌표 '+s.commonDateCoordinates+' · 제외된 충돌 (트래커 '+s.trackerConflicts+' / InvestLab '+s.investlabConflicts+')';
  const pages=Math.max(1,Math.ceil(s.groups.length/pageSize));v.page=Math.min(v.page,pages-1);
  body.replaceChildren(...s.groups.slice(v.page*pageSize,(v.page+1)*pageSize).map(g=>{
   const row=el('div');row.append(el('p','muted',[g.label,g.target,g.source,g.unit,g.kind,g.axis==='report-edition'?'발표판 날짜 ('+g.dateKind+')':'원천 기준일'].filter(Boolean).join(' · ')),el('p','muted','트래커 '+historyLabel(g.tracker)+' · InvestLab '+historyLabel(g.investlab)+' · 공통 '+g.commonDateCoordinates+'좌표'));return row;
  }));
  if(!s.groups.length)body.append(el('p','muted','양쪽에서 비교 가능한 수치 기록 없음'));
  const prev=el('button','','이전 이력'),next=el('button','','다음 이력');prev.type=next.type='button';prev.disabled=v.page===0;next.disabled=v.page===pages-1;prev.onclick=()=>{v.page--;draw();};next.onclick=()=>{v.page++;draw();};
  pager.replaceChildren(prev,el('span','muted',' '+(v.page+1)+' / '+pages+'쪽 · '+s.groups.length+'묶음 '),next);
 }
 draw();
 const contracts=el('details');contracts.open=v.contractOpen;contracts.ontoggle=()=>{v.contractOpen=contracts.open;};
 contracts.append(el('summary','','공개 계약가격 발표표 판본별 대조 (11개)'),el('p','muted','공개 발표판 한 좌표씩 비교합니다. 일치하더라도 실제 계약 원표/동일 트래커 판본 수용은 별도입니다.'));
 const exact=coverage.contracts.filter(x=>x.status==='same-value').length;
 contracts.append(el('p','muted','동일 공개 발표판 값 일치 '+exact+'/11 · 정식 수용 자동 판정 없음'));
 for(const c of coverage.contracts)contracts.append(el('p',c.status==='same-value'?'muted':'warning',[c.quarter,c.label,c.sourceDate+' 발표',c.printed,statusLabels[c.status]].join(' · ')));
 root.append(contracts);return root;
}
