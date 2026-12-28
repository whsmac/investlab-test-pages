import {GPU_PUBLIC_RECEIPT,GPU_PUBLIC_SOURCES,CCIR_B176,ccirRecentWindow,gpuPublicWindow} from '../market/phase15-gpu-public-reports.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const usd=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:2})+' USD';
export function renderGpuPublicReports(reader,period,expanded=false){
 const s=reader.view(),root=el('details','phase15-detail');root.dataset.detailKey='gpu-public-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','H100 PCIe 80GB 과거 소매가격·중고 거래 집계'),el('p','muted','Glass It의 Newegg 신품 표기 상품 단일 목록 · 2023~2026 공개 설명 6점. 전체 474개 기록은 제공자 집계, 원표는 열리지 않았으며 추적 중단. CCIR 중고 거래 집계는 별도. 그리고 GPUDojo 판매처 최저 호가와 합성하지 않음.'),link('Glass It 공개 자료',GPU_PUBLIC_SOURCES.retail),link('Newegg 대상 상품',GPU_PUBLIC_SOURCES.product),link('CCIR 공개 집계 및 방법',GPU_PUBLIC_SOURCES.executed));
 const label=el('label','','개인 GPU 공개 참고 JSON '),input=el('input');input.type='file';input.accept='.json,application/json';input.id='phase15-gpu-public-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  const {retail:r,executed:e}=s.data,v=gpuPublicWindow(r,period);
  root.append(el('p','muted','공개 설명 기준일 '+r.first+'~'+r.last+' · 공표일 미확인 · USD 표시가격(보고) · '+v.status),renderScalarChart({label:'Glass It Newegg H100 공개 설명',kind:'points',cadence:'비정기',unit:'USD',references:[],binding:{}},v));
  for(const x of r.points)root.append(el('p','muted',x.date+' · '+usd(x.value)+' (보고)'));
  root.append(el('p','muted','최저가 별도 보고일 '+r.reportedLowDate+' · '+usd(r.reportedLow)+' · 원표 행 재확인 불가'),el('p','warning','헤더 표시 '+r.displayHeader.date+' · '+usd(r.displayHeader.value)+' · 모니터링 중단 → 신규 관측/현재가격 아님'),el('h4','','CCIR 중고 실제 거래·게시 호가 집계(보고)'),el('p','muted','자료판 '+e.asOf+' · 중고 거래 중앙값 '+usd(e.executedMedianUsd)+' (n='+e.executedSample+') · 게시 호가 중앙값 '+usd(e.postedAskMedianUsd)+' (n='+e.postedAskSample+', 출처 '+e.postedAskSources+') · 표의 3년 판매 수량 '+e.threeYearUnits+'개'),el('p','muted','개별 거래 가격/날짜 비공개 · 전체 대상 거래 기록 '+e.recordSalesThrough+'까지(이 SKU 최신 체결일 아님) · '+(ccirRecentWindow(e)===180?'최근 180일 집계(동일 판본 표기 재확인)':'최근 집계 기간 정확 미확인')),el('p','muted','입수일 '+GPU_PUBLIC_RECEIPT.retrievedOn+' · 장치 읽기 '+s.readAt));
 }
 root.append(el('p','muted','CCIR '+CCIR_B176.asOf+' 판본 H100 PCIe 80GB · '+CCIR_B176.firstMonth+'~'+CCIR_B176.lastMonth+' 월별 툴팁: 판매 있는 달 '+CCIR_B176.saleMonths+'개(총 '+CCIR_B176.monthlySaleCount+'건) · 무거래 이동중앙값 표시 '+CCIR_B176.noSaleTrailingMonths+'개월 · 월 표기 없음 '+CCIR_B176.absentMonths+'개월. 30일 집계는 표본 부족으로 미표시. 그래프는 90/180일 이동중앙값·완화 및 출시가 대비 CPI 조정, 월 툴팁의 명목 USD와 구분. 이용조건상 시계열 저장·복제하지 않고 출처에서 조회.'),link('CCIR 자료 이용조건',CCIR_B176.terms));
 root.append(el('p','warning','동일 SKU 개별 체결·연속 이력·임대료·계약가격·현재가·정기 갱신·수용 판정으로 승격하지 않음.'));return root;
}
