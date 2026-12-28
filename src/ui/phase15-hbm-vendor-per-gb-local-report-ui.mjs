import {HBM_VENDOR_RECEIPT} from '../market/phase15-hbm-vendor-per-gb-local-report.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
export function renderHbmVendorReport(reader,expanded=false){
 const s=reader.view(),root=el('details','phase15-detail');root.dataset.detailKey='hbm-vendor-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','HBM3E 공급사별·Gb 단위 보도 범위'),el('p','muted','VLSI 정규화 범위·언론 보도 참고(보고). 공급사·용량/스택·계약조건의 동일성 미확인. USD/stack과 USD/Gb 간 환산·연결하지 않음.'));
 const input=el('input'),label=el('label','','개인 HBM 보고 JSON ');input.type='file';input.accept='.json,application/json';input.id='phase15-hbm-vendor-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  root.append(el('p','muted','입수일 '+HBM_VENDOR_RECEIPT.retrievedOn+' · 장치 읽기 '+s.readAt+' · 실제 계약일 미확인'));
  for(const unit of ['USD/stack','USD/Gb']){
   root.append(el('h4','',unit+' · 별도 보고'));
   for(const r of s.data.filter(x=>x.unit===unit)){
    const p=el('p','phase15-detail',r.reportedOn+' 보고 기준일 · '+(r.vendor||'공급사 미기재')+' · '+r.low.toLocaleString('ko-KR')+'~'+r.high.toLocaleString('ko-KR')+' '+unit+' (보고) · '+r.classification+' · '+r.sourceConfiguration+' · '+r.sourceLabel+' · ');
    p.append(link('확인한 보고 출처',r.source),link(r.originalSourceRead?'관련 원문(근사 표현만 확인)':'관련 원문(미확인)',r.originalUrl));
    root.append(p,el('p','muted',r.publisherRangeDirect?'발행사 영문판의 범위 직접 확인 · 국문 원문 미확인':r.originalSourceRead?'VLSI 범위 수치·용량의 원문 일치 미확인 · 선행 유료 기사 '+r.originalPriorPublishedOn+' 표기 · '+r.originalConfiguration:'2차 보고 범위 · 원문 미확인'));
   }
  }
  root.append(el('p','warning','동일 계약 가격·공식 실측·연속 그래프·갱신 상태·정식 수용으로 승격하지 않음.'));
 }
 return root;
}
