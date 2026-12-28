import {CTA_ADDITIONAL_RECEIPT as R,CTA_ADDITIONAL_SOURCES as S} from '../market/phase15-cta-additional-local-report.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const scenario={flat:'횡보',up:'상승',down:'하락'};
export function renderCtaAdditional(reader,expanded=false){
 const s=reader.view(),root=el('details','phase15-detail');root.dataset.detailKey='cta-additional-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','CTA 미국 1주·1개월 추가 보도'),el('p','muted','Goldman Sachs 모델 추정·조건부 전망(보고), 미국 주식 전체, 십억 USD. 원메모 발행일·모델 실제 관측일 미확인. 글로벌·S&P500 선물 및 실제 매수와 구분.'));
 const input=el('input'),label=el('label','',' 개인 CTA 추가 보도 JSON ');input.type='file';input.accept='.json,application/json';input.id='phase15-cta-additional';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready')root.append(el('p','muted','입수일 '+R.retrievedOn+' · 파일 기록 '+R.recordedAt+' · 장치 읽기 '+s.readAt));
 for(const f of S){const p=el('p','muted',f.publisher+' · 보도일 '+f.publishedOn+' · ');p.append(link('보도 원문',f.url),el('span','',' · '),link('관련 보도 그림',f.evidenceUrl));
  if(f.reportedReferenceDate)p.append(el('span','',' · 보도상 '+f.reportedReferenceDate+' 종가 (미국 전체 수치는 기사 본문, 그림은 글로벌/S&P500)'));
  root.append(p);
  if(s.status==='ready'){const table=el('table','phase15-table'),head=el('tr');for(const x of ['전망 기간','조건','보고 수치(십억 USD)','가정'])head.append(el('th','',x));table.append(head);
   for(const r of s.rows.filter(v=>v.sourceId===f.id)){const tr=el('tr');tr.append(el('td','',r.horizon==='1w'?'1주':'1개월'),el('td','',scenario[r.scenario]),el('td','',(r.valueUsdBillion>0?'+':'')+r.valueUsdBillion.toFixed(r.reportedDecimalPlaces)),el('td','',r.condition==='price-flat'?'가격 횡보':'가정 폭 미기재 · 비교 보류'));table.append(tr);}root.append(table);}
 }
 root.append(el('p','warning','이전 CTA 보도판과 병합하지 않음 · 횡보 외 미확인 가정은 수치 비교 보류 · 실측/정식 갱신/수용 아님.'));
 return root;
}
