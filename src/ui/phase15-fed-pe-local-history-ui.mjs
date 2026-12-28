import {FED_PE_REPORT_URL,FED_PE_REPORT_RECEIPT,FED_PE_LOCAL_DEF} from '../market/phase15-fed-pe-local-history.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const month=d=>d.slice(0,7),fmt=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:2});
export function renderFedPeLocalHistory(reader,period,expanded=false){
 const s=reader.view(period),root=el('details','phase15-detail');root.dataset.detailKey='fed-pe-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','연준 선행 P/E 월별 보고서 개인 파일'),el('p','muted','B148 확인 원판 · '+FED_PE_REPORT_RECEIPT.count+'개월 · 1990-01~2026-10 · 2026년 11월 FSR 그림 1.4, LSEG IBES 12개월 예상 이익 기준. 실제 월말 자료 및 마지막 달 보고서 마감값으로, 일별 최신 P/E 아님.'));
 const a=el('a','muted','연준 원천 접근성 표 (그림 1.4) 직접 열기');a.href=FED_PE_REPORT_URL;a.target='_blank';a.rel='noopener noreferrer';root.append(a);
 const label=el('label','',' 직접 저장한 원본 HTML '),input=el('input');input.type='file';input.accept='.html,.htm,text/html';input.id='phase15-fed-pe-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 HTML 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p','muted','예상이익 기반 배수(추정) · 연준 보고서/LSEG 원천 표기 · 개인 장치 열람만, 서버 전송/DB/공유 없음.'),el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  const a=s.summary,v=s.view,n=Object.values(a.periods).filter(Boolean).length;
  root.append(el('p','muted',a.count+'월 · '+month(a.first)+'~'+month(a.last)+' · '+n+'/4 월별 지원기간 · 1일/1주 미지원'),
   el('p','muted','최근 보고 월 '+month(a.last)+(a.dataClose?' · 보고서 자료 마감 '+a.dataClose:' · 정확한 마지막 관측일 미확인')+' · 보고서 중앙값 '+fmt(a.declaredMedian)+'배 · 현재 시장값 아님'),
   el('p','muted',v.change?'선택 기간 변화 '+(v.change.value>0?'+':'')+fmt(v.change.value)+'배 · '+month(v.baseline)+' → '+month(v.latest.date):v.status));
  root.append(renderScalarChart({...FED_PE_LOCAL_DEF,label:'S&P 500 선행 P/E · 월별 보고판',references:[{value:a.declaredMedian}]},v));
  root.append(el('p','muted',(a.verified?'확인 원판 입수 '+FED_PE_REPORT_RECEIPT.retrievedAt+' · ':'원판 입수시각 미확인 · ')+'장치 읽기 '+s.readAt+' · 전체 원천 재배포 불가'));
 }
 return root;
}
