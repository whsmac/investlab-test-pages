import {HBM_RANGE_RECEIPT,HBM_RANGE_SOURCES} from '../market/phase15-hbm-range-local-report.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
export function renderHbmRangeReport(reader,expanded=false){
 const s=reader.view(),root=el('details','phase15-detail');root.dataset.detailKey='hbm-range-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','HBM3E 원통화 보도 범위 참고'),el('p','muted','실제 계약 원표 아님 · 공개 보도 근사 범위 2건 · 12단(용량 미기재) USD, 36GB(적층 수 미기재) KRW. 서로 다른 규격·통화는 환산/평균/연결 그래프 미산출.'));
 const input=el('input'),label=el('label','',' 개인 보도 사실 JSON ');input.type='file';input.accept='.json,application/json';input.id='phase15-hbm-range-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 for(const f of HBM_RANGE_SOURCES)root.append(el('p','muted',f.publishedOn+' 보도 · '+f.product+' · '),link(f.source,f.url));
 if(s.status==='ready'){
  root.append(el('p','muted','입수일 '+HBM_RANGE_RECEIPT.retrievedOn+' · 파일 기록시각 '+HBM_RANGE_RECEIPT.recordedAt+' · 장치 읽기 '+s.readAt+' · 실제 계약일 미확인'));
  for(const f of s.rows){const line=el('p','phase15-detail');line.append(el('strong','',f.publishedOn+' · '+f.product+' · 약 '+f.lower.toLocaleString('ko-KR')+'~'+f.upper.toLocaleString('ko-KR')+' '+f.currency),el('span','',' · '+f.basis+' · '),link(f.source,f.url));root.append(line);}
 }
 return root;
}
