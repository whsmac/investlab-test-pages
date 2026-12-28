import {NDX_MEMBER_RECEIPT,NDX_MEMBER_URL} from '../market/phase15-ndx-member-local-history.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const fmt=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:2})+'%';
export function renderNdxMemberLocalHistory(reader,period,expanded=false){
 const s=reader.view(period),root=el('details','phase15-detail');root.dataset.detailKey='ndx-member-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','Nasdaq-100 현재 구성종목 분기 공시 참고 이력'),el('p','muted','B153 2009-Q3~2026-Q3 · 69개 분기 · 2026-12-23 현재 구성 기준 99개 회사 중 확보 90개. SEC 공시 기반 제공자 집계(보고 기반 대체 실적). 과거 편입종목이나 공식 지수 실적, CY2027 전망이 아님.'));
 const link=el('a','muted','Filings Report 공개 원천 차트');link.href=NDX_MEMBER_URL;link.target='_blank';link.rel='noopener noreferrer';root.append(link);
 const label=el('label','',' 개인 분기 사실 JSON '),input=el('input');input.type='file';input.accept='.json,application/json';input.id='phase15-ndx-member-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  const r=NDX_MEMBER_RECEIPT,last=s.rows.at(-1);
  root.append(el('p','muted','공시 추출 기준 '+r.statementExtractAsOf+' · 발표일 미확인 · 원판 입수 '+r.retrievedAt+' · 장치 읽기 '+s.readAt),
   el('p','muted',last.quarter+' · 순이익률 '+fmt(last.netMarginPct)+' (88/90개) · 매출 전년 대비 성장률 '+fmt(last.revenueGrowthPct)+' (87/90개) · 분기별 포함 기업 수 상이 가능'),
   el('p','muted','현재 구성 소급 집계에 따른 생존편향·과거 판본 변경 가능. 달력분기 말은 그래프 좌표일 뿐 공시/수집일 아님. 원천 차트 표기 정밀도 · 전망 이력/기간 등락 미산출.'));
  const renderPair=selected=>{
   for(const [label,v] of [['순이익률',selected.margin],['매출 전년 대비 성장률',selected.revenue]]){
    root.append(el('h4','',label),renderScalarChart({label:'분기 공시 참고 '+label,kind:'points',cadence:'분기',unit:'%',references:[],binding:{}},v));
   }
  };
  if(s.period.supported){root.append(el('p','muted','선택 기간 '+s.period.rows[0].quarter+'~'+last.quarter+' · '+s.period.rows.length+'분기'));renderPair(s.period);}
  else root.append(el('p','muted','1일·1주·1개월은 분기 자료 미지원 · 6개월/1년/3년 선택 가능.'));
  const all=el('details','phase15-detail');all.append(el('summary','','전체 69분기 표'));
  const table=el('table','phase15-table'),head=el('tr');for(const x of ['달력분기','순이익률(%)','매출 YoY(%)'])head.append(el('th','',x));table.append(head);
  for(const row of s.rows){const tr=el('tr');for(const x of [row.quarter,fmt(row.netMarginPct),fmt(row.revenueGrowthPct)])tr.append(el('td','',x));table.append(tr);}all.append(table);root.append(all);
 }
 return root;
}
