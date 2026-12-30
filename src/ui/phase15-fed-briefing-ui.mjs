import {SEP_METRICS,SEP_HORIZONS} from '../market/phase15-sep-reuse.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const link=(url,label)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const button=(label,fn)=>{const b=el('button','',label);b.type='button';b.onclick=fn;return b;};
const labels={'fomc-minutes':'FOMC 의사록 (과거 회의)', 'policy-speech':'정책 관련 연설 (발언자 개인 견해)','policy-statement':'FOMC 정책 결정','policy-release':'연준 정책 보도자료'};
export function renderBoardBriefing(root,reader,existingPolicy,{periodStart,periodEnd}={}){
 const panel=el('div','phase15-detail');panel.append(el('h4','','연준 공식 자료 기반 브리핑 (대안)'));
 const prior=existingPolicy?.rows?.at(-1);
 if(prior?.sourceUrl&&prior?.value&&Number.isFinite(prior.value.lower)&&Number.isFinite(prior.value.upper)){
  const stored=existingPolicy.private===true&&existingPolicy.binding?.route==='private-research-reference-existing';
  if(stored){
   const partial=existingPolicy.archiveCoverage?.complete!==true||existingPolicy.effectiveCoverage?.complete!==true;
   panel.append(el('p','muted','본인 정책금리 보관본 재사용 · 효력일 '+(prior.effectiveDate||prior.date)+(partial?' · 일부 복원':'')+(existingPolicy.collectedAt?' · 수집 '+existingPolicy.collectedAt:'')),el('p','','목표금리 범위 '+prior.value.lower+'~'+prior.value.upper+'% · 마지막 복원 변경일 기준, 이후 적용 여부 별도 확인 필요'),link(prior.sourceUrl,'Federal Reserve 공식 정책금리 원천'));
  }else if(!existingPolicy.private){
   panel.append(el('p','muted','기존 선별 FOMC 정책 표본 재사용 · 발표 '+prior.date+(prior.effectiveDate?' · 효력 '+prior.effectiveDate:'')),el('p','','목표금리 범위 '+prior.value.lower+'~'+prior.value.upper+'% · 최신 정책 확인이 아닌 기존 표본'),link(prior.sourceUrl,'Federal Reserve FOMC 원문'));
  }
 }
 panel.append(el('p','muted','Board 정책 발표·의사록·정책 연설/보도자료 · 공식 원문 링크 및 한국어 요약 · 실제 발송 없음'),link('https://www.federalreserve.gov/feeds/feeds.htm','공식 연준 발표 목록'));
 const v=reader.view();panel.append(el('p',v.status==='ready'?'muted':'warning',v.message));
 if(v.status==='inactive')panel.append(button('본인 인증 후 연준 브리핑 읽기',()=>void reader.open({consent:true})));
 else if(v.status==='checking')panel.append(button('조회 취소',()=>reader.clear()));
 else{
  const archive=el('details','phase15-detail');archive.append(el('summary','','선택 기간 밖 보관 발표'));
  const selected=periodStart&&periodEnd?v.items.filter(b=>b.publishedAt.slice(0,10)>periodStart&&b.publishedAt.slice(0,10)<=periodEnd):v.items;
  if(periodStart&&periodEnd)panel.append(el('p','muted','선택 기간 '+periodStart+'~'+periodEnd+' · 확인된 보관 발표 '+selected.length+'건 · 전체 발표 목록 아님'));
  for(const b of v.items){const detail=el('details','phase15-detail');detail.append(el('summary','',labels[b.category]+' · '+b.publishedAt.slice(0,10)),el('p','muted',b.title+' · 원천 발표 '+b.publishedAt+' · 요약 판본 '+b.version.slice(0,12)+' · 원문 검토 '+b.collectedAt),el('p','phase15-original',b.summary),link(b.sourceUrl,'Federal Reserve Board 공식 원문'));if(selected.includes(b)){detail.open=!!(periodStart&&periodEnd);panel.append(detail);}else archive.append(detail);}
  if(archive.children.length>1)panel.append(archive);
  if(['ready','partial'].includes(v.status)){
   panel.append(el('p',v.sep?'muted':'warning',v.sepStatus||'기존 SEP 미조회'));
   if(v.sep){
    const d=el('details','phase15-detail');d.append(el('summary','','FOMC 경제전망(SEP) · '+v.sep.releaseDate+' · 기존 보관판 재사용'),el('p','muted','참가자 전망 중앙값(%) · 12월 / 직전 9월 · 실제 실적·위원회 결정 또는 InvestLab 예측 아님'),el('p','muted','공식 발표 '+v.sep.publishedAt+' · 최초 확인 시각 미확인. GDP/PCE는 4분기 전년 대비, 실업률은 연말 분기 평균, 금리는 연말 적정 목표범위 중간값.'),link(v.sep.sourceUrl,'Federal Reserve Table 1 원문'),link(v.sep.pdfUrl,'공식 PDF'));
    const table=el('table','phase15-table'),head=el('thead'),header=el('tr');header.append(el('th','','지표'));for(const h of SEP_HORIZONS)header.append(el('th','',h));head.append(header);table.append(head);
    const body=el('tbody');for(const r of v.sep.rows){const tr=el('tr');tr.append(el('th','',SEP_METRICS[r.metric]));for(let i=0;i<5;i++)tr.append(el('td','',r.current[i]===null?'—':r.current[i]+' / '+r.prior[i]));body.append(tr);}table.append(body);const scroll=el('div','phase15-table-scroll');scroll.append(table);d.append(scroll);panel.append(d);
   }
  }
  panel.append(button('본인 브리핑 해제',()=>reader.clear()));
 }
 root.append(panel);
}
