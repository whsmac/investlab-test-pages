import {DDR5_RECEIPT,DDR5_SOURCE} from '../market/phase15-server-ddr5-contract-local-report.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const kinds={reported:'보고 (분기 종료)',estimate:'추정(E)',forecast:'전망(F)'};
export function renderServerDdr5Report(reader,{band=false}={}){
 const s=reader.view(),root=el('details','phase15-detail');root.dataset.detailKey='ddr5-public-'+(band?'band':'table');root.open=s.status==='ready';
 root.append(el('summary','','서버 DDR5 계약가격 공개 범위 (별도 규격)'),el('p','muted','TrendForce 2026년 8월 공개 원표 · 기사 발표 '+DDR5_SOURCE.articlePublishedOn+' · 전 분기 대비 변화율(% QoQ) · 정확한 체결일/원표 공표시각 미확인.'));
 const sources=el('p','muted');sources.append(link('TrendForce 기사',DDR5_SOURCE.articleUrl),el('span','',' · '),link('공개 원표',DDR5_SOURCE.tableUrl));root.append(sources);
 if(!band){
  const input=el('input'),label=el('label','',' 개인 공개표 JSON ');input.type='file';input.accept='.json,application/json';input.id='phase15-ddr5-public-file';label.htmlFor=input.id;label.append(input);root.append(label);
  const open=el('button','','개인 파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();root.append(open,clear);
 }
 root.append(el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  root.append(el('p','muted','입수일 '+DDR5_RECEIPT.retrievedOn+' · 파일 기록 '+DDR5_RECEIPT.recordedAt+' · 장치 읽기 '+s.readAt));
  const table=el('table','phase15-detail'),head=el('thead'),header=el('tr');for(const t of ['분기 원표','판본','변화 범위'])header.append(el('th','',t));head.append(header);table.append(head);
  const body=el('tbody');
  for(const f of s.rows){const tr=el('tr');for(const t of [f.label,kinds[f.kind],'+'+f.lowPct+'~+'+f.highPct+'%'])tr.append(el('td','',t));body.append(tr);}
  table.append(body);root.append(table);
 }else if(band)root.append(el('p','muted','계약가격 표의 개인 파일 열기에서 선택하면 이 곳에서도 구분 표시합니다.'));
 root.append(el('p','warning','서버 DDR5만 해당 · 혼합 서버 DRAM 및 기존 11칸과 대체/합산 금지 · 분기 말 실제 거래일·정식 원표 수용·정기 갱신 아님.'));
 return root;
}
