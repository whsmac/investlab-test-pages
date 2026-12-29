import {GIW_RECEIPTS,GIW_B195_RECEIPTS,GIW_COMP_TRADER_AUDIT} from '../market/phase15-giw-local-history.mjs';
import {byId} from '../market/phase15-registry.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
export function renderGiwLocalHistory(id,reader,period){
 const r=GIW_RECEIPTS[id],latest=GIW_B195_RECEIPTS[id],s=reader.view(period),root=el('details','phase15-detail');root.dataset.detailKey='giw-local-'+id;root.open=s.status!=='idle';
 root.append(el('summary','','Nasdaq GIW · '+r.symbol+' 장마감(EOD) 원본 그래프'),el('p','muted','2026-12-29 입수 · '+r.first+'~'+r.last+' · '+r.count+'거래일 · 공식 과거 종가(보고). 현재 시세 또는 실제 갱신 성공 아님.'));
 const sources=el('p','muted');sources.append(link('Nasdaq 공식 기간 조회',r.sourceUrl),el('span','',' · '),link('이용 조건','https://www.nasdaq.com/legal'));sources.append(el('span','',' · '),link('12/28 확인 원본 직접 받기',latest.downloadUrl));root.append(sources);
 if(id==='nasdaq')root.append(el('p','muted','기존 Nasdaq Trader '+GIW_COMP_TRADER_AUDIT.common+'일 종가와 소수 둘째 자리 표기 기준 일치 '+GIW_COMP_TRADER_AUDIT.matchingAtTwoDecimals+'일 · 원시 정밀도 동일 아님. B194 FRED/GIW 759일 소수 둘째 자리 일치. 2026년 이전 직접 조회 '+GIW_COMP_TRADER_AUDIT.directEarlier+'거래일.'));
 else root.append(el('p','muted','PHLX SOX 가격지수 · SOXX ETF/NDX/총수익지수 아님 · B194 FRED/GIW 759일 소수 둘째 자리 일치.'));
 const label=el('label','',' 개인 GIW 원본 XLSX '),input=el('input');input.type='file';input.accept='.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';input.id='phase15-giw-local-'+id;label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','원본 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  const v=s.view;root.append(el('p','muted',s.summary.periods+'/6 기간 비교 가능 · 관측 기준 '+v.latest?.date+' · 원본 입수 '+r.retrievedAt+' · 장치 읽기 '+s.readAt),
   el('p','muted','선택 기간 '+(v.change?(v.change.value>0?'+':'')+v.change.value.toLocaleString('ko-KR',{maximumFractionDigits:2})+' '+v.change.unit+' · '+v.baseline+' → '+v.latest.date:v.status)),
   renderScalarChart({...byId.get(id),label:r.symbol+' · GIW 장마감 원본',binding:{}},v));
 }
 if(s.status==='ready'&&s.newer){
  const n=s.newer,label=el('label','','새 '+r.symbol+' EOD 개인 XLSX (별도 참고) '),file=el('input');file.type='file';file.accept=input.accept;file.id='phase15-giw-next-'+id;label.htmlFor=file.id;label.append(file);
  const add=el('button','','새 판본 열기'),remove=el('button','','새 판본만 해제');add.type=remove.type='button';add.disabled=n.status==='loading';remove.disabled=n.status==='idle';add.onclick=()=>void reader.openNext(file.files?.[0]);remove.onclick=()=>reader.clearNext();
  root.append(el('p','muted','기존 원본과 공통 20거래일 이상 원시 종가·날짜 전부 일치하고 이후 유효 관측이 있을 때만 별도 그래프를 표시합니다. 최신 날짜 모든 수치가 0인 행은 확정 종가 미확보로 표시하며 수치로 사용하지 않습니다. 원천/발표시각 확인 전에는 기존 판본이나 정식 비교를 대체하지 않습니다.'),label,add,remove,el('p',['error','pending'].includes(n.status)?'warning':'muted',n.message));
  if(n.pendingDate)root.append(el('p','warning','미확정 파일 날짜 '+n.pendingDate+' · 가격 관측 제외 · 원천 공표·갱신 성공 아님 · 장치 읽기 '+n.readAt));
  if(n.status==='ready'&&n.selectedProof){const p=n.selectedProof;root.append(el('p','muted','선택 파일 SHA256 '+p.selectedSha.slice(0,16)+'… · '+p.selectedBytes+' bytes · '+(p.kind==='exact-receipt'?'원파일·시트 일치':p.kind==='giw-sheet'?'공식 History 시트 일치 · B195 원파일 SHA 별도':'원천 미대조')));}
  if(n.status==='pending'&&n.overlap)root.append(el('p','muted','공통 '+n.overlap.common+'일 일치 · 신규 유효 관측 0행 · 기존 원본 종료 '+s.summary.last));
  if(n.status==='ready')root.append(el('p','muted','공통 '+n.overlap.common+'일 ('+n.overlap.first+'~'+n.overlap.last+') · 신규 '+n.overlap.newRows+'행 · 파일 관측 종료 '+n.view.latest?.date+' · 장치 읽기 '+n.readAt),renderScalarChart({...byId.get(id),label:r.symbol+(n.verified?' · 확인된 EOD 이력':' · 선택 새 판본 (원천 미대조)'),binding:{}},n.view));
 }
 root.append(el('p','warning','개인 비상업 원본 열람만 · 기존 원본은 고정 SHA 판본만 읽음 · 신규 원파일 또는 공식 이력 시트와 기존 759일 대조 · 미확인 판본은 별도 참고 · 원천 정밀도 보존, 장중·다른 원천 병합/현재값 대체·서버 저장/전송·수용 없음.'));
 return root;
}
