import {researchIndexLabel,researchModelLabel,researchObservationPeriod} from './phase2-research-labels.mjs';
import {reportDiscussionSummary} from './shared-report-discussion-summary.mjs';
// Explicit local export of one validated synthetic report; no private workspace, AI call or network.
import {readSharedReport,readReportContributions,REPORT_CONTRIBUTION_LABELS} from './shared-report-demo.mjs';
import {readReportOverviewReference} from './shared-report-overview-reference.mjs';
import {readReportMarketContext} from './shared-report-market-context.mjs';
const names={support:'지지 근거',counter:'반대 근거',uncertain:'중립·미확인'};
const fmt=n=>Number.isFinite(n)?n.toFixed(2):'미확인';
export function reportCopyText(raw,{consent=false}={}){
 const r=readSharedReport(raw,{consent}),lines=['INVESTLAB · 합성 연구자료 (실제 시장·검증된 예측 아님)',r.label+' · '+r.start+' ~ '+r.end+' · v'+r.version,'작성 기준 '+r.asOf,'최신 급등·급락 전망: 자료 부족 · 실제 경보 아님',''];
 if(r.overview){
  const o=readReportOverviewReference(r.overview,{asOf:r.asOf,end:r.end,consent:true});
  lines.push('08. 기존 시장전망 참고 · '+researchIndexLabel(o.packet.snapshot.ticker)+' · 기준 '+o.packet.snapshot.asOf+' · 기록 '+o.packet.recordedAt);
  for(const p of o.paths){lines.push(researchObservationPeriod(p.horizon)+' 후보 · 기준 종가 '+fmt(p.baseClose));for(const m of p.profiles)lines.push(m.label+' ('+m.id+') · 사례 '+(m.count??'미확인')+' · '+(m.available?'종료 중앙값 '+fmt(m.terminal)+'% · 환산 지수 '+fmt(m.endIndex):m.reason));}
  lines.push('과거 유사사례 중앙 경로이며 검증된 미래 예측 또는 목표가가 아님','');
 }
 for(const f of r.references)lines.push('기존 합성 전망 참고: '+researchIndexLabel(f.ticker)+' · '+f.asOf+' · '+researchObservationPeriod(f.horizon)+' 후보 · '+(/^[A-F]$/.test(f.model)?researchModelLabel(f.model):f.model)+' · '+fmt(f.historicalMedianPct)+'% · 사례 '+f.matchCount);
 if(r.marketContext){
  const m=readReportMarketContext(r.marketContext,{start:r.start,end:r.end,asOf:r.asOf,consent:true});
  if(m.longScenarios.length){
   lines.push('10. 보존 가상 전망 참조 · 실제 전망 아님');
   for(const x of m.longScenarios){const c=x.context;lines.push(researchIndexLabel(c.ticker)+' · '+c.id+' · '+c.baseDate+' · '+c.months+'개월 · UTC 기준 '+c.cutoff,'당시 지수 가정: 낙관 '+fmt(c.indexAssumptions.optimistic)+'% · 기준 '+fmt(c.indexAssumptions.base)+'% · 비관 '+fmt(c.indexAssumptions.pessimistic)+'%');for(const r of x.rows)lines.push('연구 '+r.researchId+' v'+r.version+' · '+(r.disposition==='used'?'활용 선언':'미활용 선언')+' · 당시 선언 근거 '+r.evidenceCount+'건');}
   lines.push('최신 연구기록 미연결 · 실제 발행·원문 미검증 · 자동 전망 수정 없음','');
  }
  lines.push('11/12. 이벤트 및 예측성과 · 전체 표본·독립 검증 미확인');
  for(const c of m.coverage)lines.push('입력 범위: '+researchIndexLabel(c.ticker)+' '+c.mode+' '+c.from+' ~ '+c.to);
  for(const e of m.events)lines.push(researchIndexLabel(e.ticker)+' '+e.id+' '+e.kind+' · 관측 '+e.date+' · 확인 '+e.confirmationDate);
  for(const c of m.cases)lines.push(researchIndexLabel(c.ticker)+' '+researchModelLabel(c.modelId)+' '+c.modelVersion+' v'+c.version+' · '+c.mode+' · 목표 '+c.targetDate+' · 예측 '+fmt(c.predictedReturnPct)+'% / 관측 '+fmt(c.actualReturnPct)+'% · 오차 '+fmt(c.errorPctPoints)+'%p · 방향 '+(c.directionMatch?'일치':'불일치')+' · 관련 '+(c.nearbyEvents.map(e=>e.key+(e.confirmationAfterTarget?' (목표일 이후 확인)':'')).join(', ')||'후보 없음'));
  lines.push('시간상 관련성만 표시 · 인과관계 미확인','');
 }
 if(r.contributions){
  const h=readReportContributions(r.contributions,{start:r.start,end:r.end,asOf:r.asOf,consent:true});
  lines.push('13. 공동 연구가설 검토성과 (합성 참고)');
  for(const x of h.items){const v=x.review,l=v.latest;lines.push(x.title+' · '+REPORT_CONTRIBUTION_LABELS[v.status]+' · 기간 내 검토 '+x.inPeriodCount+'회 / 전체 '+v.reviewCount+'회','원본 ID '+x.entryId+' · v'+l.version+' · '+l.asOf+' · '+researchIndexLabel(l.ticker)+' · '+l.mode+' · '+l.horizonDays+'일 · 동일 표본 '+l.n+'/'+l.plannedCount+'건','절대오차 감소 '+fmt(l.maeImprovement)+'%p · 방향 적중률 변화 '+fmt(l.directionChangePctPoints)+'%p');}
  lines.push('독립 검증·인과관계 미확인 · 모델·경보 반영 금지','');
 }
 const by=new Map(r.records.map(x=>[x.id,x])),selected=new Set(r.selectedIds);
 lines.push('선택 자료 및 토의 순서 · 고유 원본 '+r.rootCount+'개 (독립 증거 아님)');
 for(const [i,id] of r.selectedIds.entries()){const x=by.get(id);lines.push((i+1)+'. '+(x.title||'제목 미지정')+' · '+names[r.stances[id]],'원본 ID '+x.id+' · '+x.created_at+' · 작성자 '+x.author_id,'연결 원본 '+(x.parent_ids.join(', ')||'없음'),x.body,'');}
 const others=r.records.filter(x=>!selected.has(x.id));if(others.length){lines.push(r.includeDiscussion?'연결 원본·당시 의견 및 AI 답변 (선택 외 맥락)':'연결 원본 (선택 외 계보)');for(const x of others)lines.push(x.id+' · '+x.created_at+' · '+(x.title||'제목 미지정'),'연결 원본 '+(x.parent_ids.join(', ')||'없음'),x.body,'');}
 if(r.notices.length){lines.push('합성 알림 기록');for(const n of r.notices)lines.push(n.title+' · v'+n.version+' · '+n.status,n.body);}
 const summary=reportDiscussionSummary(r);
 lines.push('찬반·미확인 쟁점 요약 (수동 분류 · 독립 근거 수 아님)');
 for(const g of summary.groups)lines.push(names[g.stance]+' '+g.rows.length+'건: '+(g.rows.map(x=>x.title+' ['+x.id+']').join(' / ')||'없음'));
 lines.push('미분류 연결 의견·AI 답변 '+summary.unclassified.length+'건: '+(summary.unclassified.map(x=>x.title+' ['+x.id+']').join(' / ')||'없음'),'연결 의견의 찬반은 추정하지 않음');
 lines.push('핵심 토의 안건',r.agenda||'추가 검토 필요','실제 자료 연결 미완료 · 모델 반영·경보·자동 전송 없음');
 return lines.join('\n');
}
