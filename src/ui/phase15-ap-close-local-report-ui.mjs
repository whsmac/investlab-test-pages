import {AP_CLOSE_BASIS,AP_CLOSE_RECEIPT,AP_CLOSE_SPECS} from '../market/phase15-ap-close-local-report.mjs';
const el=(t,c,v)=>{const n=document.createElement(t);if(c)n.className=c;if(v!==undefined)n.textContent=v;return n;};
const link=(v,url)=>{const a=el('a','muted',v);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
export function renderApCloseReport(id,reader,expanded=false){
 const spec=AP_CLOSE_SPECS.find(x=>x.id===id),s=reader.view(),b=AP_CLOSE_BASIS;if(!spec)return null;
 const root=el('details','phase15-detail');root.dataset.detailKey='ap-close-local';root.open=expanded||s.status==='ready';
 root.append(el('summary','','12/28 AP 장 마감 종가 보도 · 개인 파일'),el('p','muted','보도 종가 · 공식 원시 EOD 파일 및 현재값과 별도'));
 const label=el('label','',' 개인 파일 선택 '),input=el('input');input.type='file';input.accept='.json,application/json';input.id='phase15-ap-close-'+id;label.htmlFor=input.id;label.append(input);
 const open=el('button','','열기'),clear=el('button','','해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=reader.clear;
 root.append(label,open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  const v=s.rows.find(r=>r.id===id);root.append(el('p','',spec.label+' · '+v.close.toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+spec.unit),el('p','muted','거래 기준일 '+b.observedOn+' · AP 보도 '+b.reportedAt+' · 입수 '+AP_CLOSE_RECEIPT.recordedAt+' · 장치 읽기 '+s.readAt));
 }
 root.append(link('AP 장 마감 보도',b.sourceUrl),el('span','',' · '),link('장 마감 후 별도 화면(시각 표기)',b.corroborationUrl),el('p','warning','공식 원표·과거 그래프·현재값·실제 갱신/수용에 합산하지 않음.'));
 return root;
}
