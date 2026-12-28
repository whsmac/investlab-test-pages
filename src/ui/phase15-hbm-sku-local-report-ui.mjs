import {HBM_SKU_RECEIPT,HBM_SKU_PAGE,HBM_SKU} from '../market/phase15-hbm-sku-local-report.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
export function renderHbmSkuAudit(reader,expanded=false){
 const s=reader.view(),root=el('details','phase15-detail');root.dataset.detailKey='hbm-sku-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','HBM3E 개별 제품 표시가격·갱신 참고'),el('p','muted','SEMIXClub Samsung '+HBM_SKU+' · 현물 세션 평균이라고 표시된 자료(보고) · 정확 단위·실제 호가/체결일·계약·12단 동일 규격 미확인. 일반 HBM3E 일일 보고는 SKU 미기재로 별도 표시.'),link('개별 제품 출처',HBM_SKU_PAGE));
 const input=el('input'),label=el('label','',' 개인 표시가격·갱신 JSON ');input.type='file';input.accept='.json,application/json';input.id='phase15-hbm-sku-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  root.append(el('p','muted','입수일 '+HBM_SKU_RECEIPT.retrievedOn+' · 파일 기록시각 '+HBM_SKU_RECEIPT.recordedAt+' · 장치 읽기 '+s.readAt));
  for(const f of s.data.displayedRows)root.append(el('p','phase15-detail',f.displayDate+' 표시 기준일 · '+f.displayedPrice.toLocaleString('ko-KR')+' USD · 실제 관측일 미확인'));
  root.append(el('p','warning','같은 표시가격 2건 · 새 실측 관측으로 확인되지 않음 · 일반 HBM3E 일일 보고와 명목 범위·갱신 차이.'));
  for(const f of s.data.dailyStatus){const p=el('p','muted',f.reportDate+' 보고 기준일 · 신규 가격 미확인 '+f.daysWithoutNewPrice+'일 · 보고상 마지막 신규 기록 '+f.lastReportedNewPriceDate+' · ');p.append(link('일일 보고 출처',f.url));root.append(p);}
  root.append(el('p','muted','정식 계약 원표·일별 장기 그래프·현재값 및 공식 갱신 상태와 합산하지 않음.'));
 }
 return root;
}
