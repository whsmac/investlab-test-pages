import {CTA_PRIOR_RECEIPT,CTA_PRIOR_SOURCES} from '../market/phase15-cta-prior-editions-local-report.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const scenarioName={flat:'횡보',up:'상승',down:'하락'};
const amount=v=>(v.valueUsdBillion>0?'+':'')+v.valueUsdBillion.toFixed(v.reportedDecimalPlaces)+' 십억 USD';
export function renderCtaPriorReport(reader,expanded=false){
 const s=reader.view(),root=el('details','phase15-detail');root.dataset.detailKey='cta-prior-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','CTA 이전 미국 1주 조건부 전망(보도 참고)'),el('p','muted','Goldman Sachs 모델 추정·조건부 전망(보고) · Tickmill / Patrick Munnelly · 미국 주식 전체, 1주 · 글로벌·S&P 500 선물·1개월 전망과 구분. 실제 순매수·실측 관측일·원본 메모 발행일 미확인.'));
 const input=el('input'),label=el('label','',' 개인 CTA 이전 보고 JSON ');input.type='file';input.accept='.json,application/json';input.id='phase15-cta-prior-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  root.append(el('p','muted','입수일 '+CTA_PRIOR_RECEIPT.retrievedOn+' · 파일 기록시각 '+CTA_PRIOR_RECEIPT.recordedAt+' · 장치 읽기 '+s.readAt));
  for(const f of s.rows){
   const p=el('p','phase15-detail','보도일 '+f.publishedOn+' · '+f.scenarios.map(v=>scenarioName[v.scenario]+' '+amount(v)).join(' / ')+' · '+(f.shockPct===null?'상승·하락 가정 폭 미기재':'상승·하락 가정 ±'+f.shockPct+'% (1 표준편차)')+' · 원메모/기준 관측일 미확인 · ');p.append(link('보도 원문',f.url));root.append(p);
  }
 }else for(const f of CTA_PRIOR_SOURCES){const p=el('p','muted',f.publishedOn+' 보도 · ');p.append(link('보도 원문',f.url));root.append(p);}
 root.append(el('p','warning','기존 B142 1주 및 B155 1개월 판본 보존 · 가정 폭 미확인은 동일 조건으로 단정하지 않음 · 보도일 순서만, 연속선/실제 순매수/공식 갱신/수용 반영 없음.'));
 return root;
}
