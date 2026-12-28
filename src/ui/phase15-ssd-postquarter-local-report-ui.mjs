import {SSD_POSTQUARTER_RECEIPT,SSD_POSTQUARTER_SOURCES} from '../market/phase15-ssd-postquarter-local-report.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
export function renderSsdPostquarterReport(reader){
 const s=reader.view(),root=el('details','phase15-detail');root.dataset.detailKey='ssd-postquarter-local';root.open=s.status!=='idle';
 root.append(el('summary','','기업용 SSD 분기 종료 후 공개 보고(참고)'),el('p','muted','TrendForce 기업용 SSD 계약가격 상승에 관한 사후 보고 · Q1은 동일 품목 근사 보고, Q2·Q3는 기존 NAND 전체 항목과 품목 불일치. 거래 원표·정확 범위·실측 체결일 미확인.'));
 const input=el('input'),label=el('label','',' 개인 사후 보고 JSON ');input.type='file';input.accept='.json,application/json';input.id='phase15-ssd-postquarter-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  root.append(el('p','muted','입수일 '+SSD_POSTQUARTER_RECEIPT.retrievedOn+' · 파일 기록시각 '+SSD_POSTQUARTER_RECEIPT.recordedAt+' · 장치 읽기 '+s.readAt));
  for(const f of s.rows){
   const value=f.precision==='direction-only'?'상승 방향 보고 · 수치 미공개':f.precision==='nearly'?'거의 '+f.reportedChangePct+'% 상승 (QoQ, 근사)':'약 '+f.reportedChangePct+'% 상승 (분기 중, 비교 기준 명시 없음)';
   const p=el('p','phase15-detail',f.quarter+' · 기업용 SSD · '+value+' · 발표일 '+f.publishedOn+' · 실제 관측일 미확인 · ');p.append(link('TrendForce 원문',f.url));root.append(p);
  }
 }else for(const f of SSD_POSTQUARTER_SOURCES){const p=el('p','muted',f.quarter+' · '+f.publishedOn+' 발표 · ');p.append(link('TrendForce 원문',f.url));root.append(p);}
 root.append(el('p','warning','기존 전망판 보존 · 근사를 양끝 범위로 만들지 않음 · NAND 전체로 대체하지 않음 · 계약 원표/밴드/수용/정기 갱신 반영 없음.'));
 return root;
}
