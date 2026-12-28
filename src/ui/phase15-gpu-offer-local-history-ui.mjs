import {GPU_OFFER_URL,GPU_OFFER_RECEIPT} from '../market/phase15-gpu-offer-local-history.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const fmt=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:2});
export function renderGpuOfferLocalHistory(reader,p,expanded=false){
 const s=reader.view(p),root=el('details','phase15-detail');root.dataset.detailKey='gpu-offer-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','H100 PCIe 80GB 판매처별 호가 참고 이력'),el('p','muted','B149 원판 17관측일 · 2026-08-21~12-28 · eBay 14 / Newegg 8 호가 · US USD · 판매처/매물 조건 분리. 계약가·실제 체결가·임대료 아님.'));
 const a=el('a','muted','GPUDojo 원천 공개표');a.href=GPU_OFFER_URL;a.target='_blank';a.rel='noopener noreferrer';root.append(a);
 const label=el('label','',' 개인 HTML / JSON '),input=el('input');input.type='file';input.accept='.html,.htm,.json,text/html,application/json';input.id='phase15-gpu-offer-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();root.append(open,clear,el('p','muted','신품·중고·조건 미기재 혼재 가능, 배송·세금 별도. 미기재는 결측, 0/이전 가격 승계 없이 실제 호가 점만 표시.'),el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  const a=s.summary;root.append(el('p','muted',a.first+'~'+a.last+' · '+a.dates+'관측일 · 원천 업데이트 '+a.updatedAt+' · '+(a.verified?'확인 원판 입수 '+GPU_OFFER_RECEIPT.retrievedAt:'원판 입수시각 미확인')+' · 장치 읽기 '+s.readAt));
  for(const v of s.views){root.append(el('h4','',v.retailer),el('p','muted',v.latest?'마지막 호가 '+v.latest.date+' · '+fmt(v.latest.value)+' USD'+(v.stale?' · 최신 표 날짜 호가 없음':''):'호가 없음'),el('p','muted',v.points.length+'관측점 · 미기재 '+v.missing+'행 · '+v.status),renderScalarChart({label:v.retailer+' H100 PCIe 80GB 매물 호가',kind:'points',cadence:'비정기',unit:'USD',references:[],binding:{}},v));}
 }
 return root;
}
