// 843: display official repository planning/inventory metadata only. No live values,
// transport, timer, model, alert or report generation. No personal-file reads.
import {US_MONITOR_IDS,US_MONITOR_ROUTES,INSTITUTION_SOURCE_SELECTION} from '../analysis/phase2-us-five-monitoring.mjs';
const metrics=Object.freeze([
 ['미국 하이일드 스프레드','ICE/FRED BAMLH0A0HYM2','일별','신용 스트레스와 변화 속도','FRED/ICE 복제 제한 · 허용 원본 없음'],
 ['미국 M2','Fed H.6 / ALFRED M2SL','월별','유동성 변화와 중장기 국면','기존 자료 확인 대기'],
 ['공포지수(VIX)','Cboe / 기존 FRED 등록 경로','일별','변동성 국면 (방향 예측 아님)','기존 개인 오프라인 범위만'],
 ['미국 신용잔고 (margin debt)','FINRA','월별','레버리지 축적·축소','FINRA 자동 수집·DB 구축 금지 · 허용 경로 필요'],
 ['미국 기관 매수도 현황','CFTC TFF ES·NQ (Futures Only)','기존 주간·현재 주 2회','자산운용사/기관 선물 순포지션 변화 (현물 순매수 아님)','일별 실제 기관 순매수 미확보']
]);
const routesById=id=>Object.values(US_MONITOR_ROUTES).filter(r=>r.metric===id);
// Dated display copy of the 2026-12-21 approval scope with Muse 24 source limits.
// It grants no runtime permissions.
// Keep the private approval document out of the browser.
export const monitoringScope=Object.freeze({
 date:'2026-12-21',
 sources:Object.freeze([
  'US HY OAS','M2 direct Federal Reserve H.6','VIX subject to existing offline and source terms limits',
  'FINRA margin debt','CFTC TFF Futures Only ES 13874A / NQ 209742 asset-manager/institutional'
 ]),
 notes:Object.freeze([
  '하이일드 스프레드 · FRED/ICE 이용권: 내부 사용 한정 및 복제 제한 · 서면 허가 또는 허용 원본 필요 · 수집·저장 보류',
  '연준 H.6 직접 발표만 대상 · 원발표와 수정본 구분 · 매월 넷째 화요일 13:00 ET 예정 · ALFRED 제외',
  '개인 비상업 오프라인 연구에 한정 · 외부 저장 금지',
  'FINRA 이용조건 · 자동 수집·DB 구축 금지 · 서면 허가 또는 허용 경로 확보 전 수집·Supabase 저장 보류',
  'ES·NQ 선물 전용 · 기존 반복 수집은 자산운용사 경로 유지, 분담 25차 인접 관측 5개 분류 별도 보완 · 13F 제외 · 월요일 관측→수요일, 수요일 관측→금요일 15:30 ET 발표 예정 · 실제 최초 공개 시각과 구분'
 ])
});

// Muse-24 supplies a planned availability time for two already-stored release receipts.
// Accept only the exact dated schedule evidence. It cannot establish actual publication,
// verified availability, historical eligibility or a model input.
function scheduledNote(receipt,expected,display){
 const x=receipt.scheduledAvailability;
 if(x==null)return '';
 if(x.at!==expected||x.timezone!=='America/New_York'||x.basis!=='scheduled-not-observed'||x.evidence!=='Muse-24-20261224')return '예정 시각 근거 확인 불가 · ';
 return '예정 발표·가용 시각 '+display+' (Muse 24차 일정 근거, 실측 아님) · ';
}
// This specific release receipt is aggregate evidence, not a time series.
// Only recognized fields are rendered. Never forward input values or URLs.
export function tffReceiptText(receipt){
 const c=receipt?.counts;
 if(receipt?.checkedOn!=='2026-12-24'||receipt.source!=='CFTC'||
    receipt.report!=='Traders in Financial Futures - Futures Only'||
    receipt.category!=='Asset Manager/Institutional'||receipt.unit!=='contracts'||
    receipt.sourceUrl!=='https://www.cftc.gov/dea/futures/financial_lf.htm'||
    receipt.changesFrom!=='2026-12-16'||receipt.observationDate!=='2026-12-21'||
    receipt.archiveLastListedObservation!=='2026-12-16'||receipt.publishedAt!==null||
    receipt.verifiedAvailableAt!==null||receipt.historicalPointInTimeEligible!==false||
    receipt.modelEligible!==false||c?.reports!==1||c.rows!==2||c.verifiedChanges!==8||
    c.inserted!==1||c.exactMatches!==1)return null;
 return '2026-12-24 저장 대조 기록 · 12월 21일 기준 ES·NQ 2행 · 12월 16일 대비 증감 8항목 확인 · 저장 문서 1건 일치. 확인 당시 보관 목록의 마지막 기준일은 12월 16일입니다. '+scheduledNote(receipt,'2026-12-23T15:30:00-05:00','2026-12-23 15:30 ET')+'실제 발표 시각과 최초 이용 가능 시각 미확인 · 과거 예측 및 모델 입력 제외.';
}

// This is a receipt for one historical release, not a source of observations.
export function m2ReceiptText(r){
 const months=r?.observationMonths;
 if(r?.checkedOnKST!=='2026-12-23'||r.releaseDate!=='2026-12-22'||
    r.source!=='Federal Reserve Board H.6 Table 1'||
    r.sourceUrl!=='https://www.federalreserve.gov/releases/h6/20261222/'||
    r.measure!=='M2 seasonally adjusted monthly average'||r.unit!=='USD billions'||
    !Array.isArray(months)||months.length!==2||months[0]!=='2025-07'||months[1]!=='2026-11'||
    r.rowCount!==17||r.priorReleasesChecked!==36||r.priorDocumentsUnchanged!==true||
    r.inserted!==1||r.exactMatches!==1||r.preflight!=='new-content'||
    r.publishedAt!==null||r.verifiedAvailableAt!==null||
    r.historicalPointInTimeEligible!==false||r.modelEligible!==false)return null;
 return '2026-12-23 저장 대조 기록 · 연준 H.6 2026-12-22 발표본 · 계절조정 M2 월평균 2025년 7월~2026년 11월 17행 · 저장 문서 1건 일치. 이전 발표본 36건 변경 없음. '+scheduledNote(r,'2026-12-22T13:00:00-05:00','2026-12-22 13:00 ET')+'실제 발표 시각과 최초 이용 가능 시각 미확인 · 과거 예측 및 모델 입력 제외.';
}

export function fiveMonitorReadiness(plan,inventory,approval=null,receipt=null,m2Receipt=null){
 const releaseNote=tffReceiptText(receipt);
 const p=plan?.requirements,d=plan?.institutionSourceDecision;
 const institutionDecisionValid=d?.choice===INSTITUTION_SOURCE_SELECTION.choice&&d.routeIds?.join('|')===INSTITUTION_SOURCE_SELECTION.routeIds.join('|')&&d.excluded13F===true&&d.newCollectionAuthorized===false&&d.recurringCollectionAuthorized===false;
 const planValid=institutionDecisionValid&&plan?.format==='INVESTLAB_US_FIVE_MONITORING_PLAN_V1'&&Array.isArray(p)&&p.length===5&&p.every((r,i)=>r.id===US_MONITOR_IDS[i]&&r.country==='US'&&r.developmentComplete===false&&r.operationalAccepted===false)&&plan.hold?.A05==='hold'&&plan.hold?.A10==='hold'&&plan.hold?.morningReport===false;
 const m=inventory?.m2,v=inventory?.volatility,h=m?.directH6,fin=inventory?.finra,tff=inventory?.tff;
 const isCount=n=>Number.isSafeInteger(n)&&n>=0;
 const isDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d);
 const descriptive=x=>x?.descriptiveOnly===true&&x.actualReleaseTimeVerified===false&&x.firstAvailableVerified===false&&x.actualTimelineEligible===false&&x.modelEligible===false&&x.rawValuesExported===false&&x.actualCollection===false&&x.recurringCollection===false;
 const newer=inventory?.format==='INVESTLAB_US_FIVE_EXISTING_INVENTORY_V2'&&descriptive(h)&&h.seriesId==='H6/H6_M2/M2.M'&&h.actualNumericDataRead===true&&isCount(h.rows)&&isCount(h.recentRows)&&h.recentRows<=h.rows&&isDate(h.last)&&descriptive(tff)&&tff.actualNumericDataRead===true&&Array.isArray(tff.contracts)&&tff.contracts.length===2&&tff.contracts.every((x,i)=>x.contractCode===['13874A','209742'][i]&&x.scope==='futures-only'&&x.category==='asset-manager-institutional'&&isCount(x.rows)&&isCount(x.recentRows)&&x.recentRows<=x.rows&&x.postTransitionRows===0&&isDate(x.last))&&tff.schedule?.transitionObservation==='2026-12-14'&&tff.schedule.actualPostTransitionDataAvailable===false&&fin?.copies===2&&fin.byteIdentical===true&&fin.rightsVerified===false&&fin.firstAvailableVerified===false&&fin.actualValuesRead===false;
 const inventoryValid=newer&&m?.actualValuesRead===false&&m.rightsVerified===false&&m.firstAvailableVerified===false&&Array.isArray(m.files)&&m.files.length===2&&m.files.every(x=>Number.isSafeInteger(x.inScopeSince2000)&&x.inScopeSince2000>=0&&Number.isSafeInteger(x.recent3Years)&&x.recent3Years>=0&&x.recent3Years<=x.inScopeSince2000)&&m.countInScope===m.files.reduce((n,x)=>n+x.inScopeSince2000,0)&&m.recent3YearsDeclaredVintageCount===m.files.reduce((n,x)=>n+x.recent3Years,0)&&v?.readActualValues===false&&inventory.holds?.newCollection===false&&inventory.holds?.recurringCollection===false;
 const a=approval?.scope,closed=approval?.format==='INVESTLAB_US_FIVE_ONE_TIME_APPROVAL_V1'&&approval.asOf==='2026-12-20'&&approval.oneTimeOnly===true&&approval.state==='consumed-closed-no-reuse'&&approval.futureCollectionAuthorized===false&&approval.rawFinancialValuesInGitHub===false&&approval.actualPointInTimeResearch===false&&approval.hold?.recurringCollection===false&&approval.hold?.actualModel===false&&Array.isArray(a)&&a.length===5&&a.map(x=>x.id).join('|')==='A05-845-H6|A05-845-CFTC|A05-845-HY|A05-845-FINRA|A05-845-13F'&&a.every(x=>x.modelEligible===false)&&a[0].documentCount===36&&Array.isArray(a[0].documentReleaseDates)&&a[0].documentReleaseDates.length===36&&new Set(a[0].documentReleaseDates).size===36&&a[0].documentReleaseDates.every(isDate)&&a[0].actualNumericRows===0&&a[0].actualFirstAvailableVerified===false&&a[0].actualReleaseTimeVerified===false&&a[1].newRowCount===4&&a[1].actualNumericRows===4&&a[1].contractCodes?.join('|')==='13874A|209742'&&a[1].observationDates?.join('|')==='2026-12-14|2026-12-16'&&a[1].actualFirstAvailableVerified===false&&a[1].actualReleaseTimeVerified===false&&a.slice(2).every(x=>x.actualNumericRows===0);
 const rows=metrics.map(([label,source,frequency,use,status],i)=>{
  const id=US_MONITOR_IDS[i];
  const approvalDetail=closed?(i===0?' 1회 승인 소진, 제공자 권리 확인 전 수치 수집 없음.':i===1?' 845: 월별 발표 문서 36개 및 연례 수정 공지 3개 확인. 실제 최초 공개 및 완전한 수정 연쇄 미입증.':i===3?' 1회 승인 소진, 이용조건 미입증으로 수치 미수집.':i===4?' 845: 12월 14일·16일 ES/NQ 관측 4건 개인 확보, 신규 수치 미연결 및 최근 3년 공개 증빙 불완전. B안: 13F 수집 제외. 이 일회성 승인은 소진됐습니다.':''):'';
  const policy=monitoringScope.notes[i];
  const evidence=i===1?(m2ReceiptText(m2Receipt)??'2026-12-23 M2 저장 대조 기록 확인 불가 · 발표본 상태 판단 보류'):i===4?(releaseNote??'2026-12-24 저장 대조 기록 확인 불가 · 추가 확보 여부 판단 보류'):null;
  return {id,label,source,frequency,use,policy,evidence,status:inventoryValid?(i===1?'직접 H.6 '+h.rows.toLocaleString('ko-KR')+'개월 기술검토 · 공표시점 미검증':i===3?'기존 동일 엑셀 2개 확인 · 자동 수집·DB 저장 보류':i===4?(releaseNote?'12월 21일 기준 ES·NQ 2행 저장 대조 · 공표시점 미검증':closed?'845차 ES/NQ 신규 4건 개인 확보 · 공표시점 미검증':plan?.progress?.round>=845?'845차 최신 승인기록 확인 불가':'기존 ES/NQ 기술검토 · 새 주기 자료 미확보'):status):status,actualValue:null,observedAsOf:null,
   localRouteCount:routesById(id).length,
   detail:(i===1&&inventoryValid?'직접 H.6 최근 '+h.recentRows+'개월 기술검토(실제 공개시각 미확인). 기존 ALFRED 아카이브 2개: README 명시 2000년 이후 빈티지 날짜 '+m.countInScope.toLocaleString('ko-KR')+'개 / 최근 3년 '+m.recent3YearsDeclaredVintageCount.toLocaleString('ko-KR')+'개. ALFRED 개발 입력 금지; 실제 수치 커버리지 및 최초 공개시각 증거 아님.':i===2?'원자료의 외부 저장·다른 지표 결합·모델·경보 금지.':i===3&&inventoryValid?'FINRA 2개 파일 바이트 동일·열 정의 확인. 자동 수집·DB 구축 금지에 따라 숫자 처리 보류.':i===4?(inventoryValid?'ES '+tff.contracts[0].rows.toLocaleString('ko-KR')+'개('+tff.contracts[0].last+'까지) · NQ '+tff.contracts[1].rows.toLocaleString('ko-KR')+'개('+tff.contracts[1].last+'까지) 기술검토, 12-16부터 주 2회 공표. 최초 공개시각 미검증. ':'')+'CFTC 선물 포지션은 현물 순매수액이나 일별 거래가 아닙니다. 13F 수집 제외.':'')+approvalDetail};
 });
 return {planValid,inventoryValid,institutionDecisionValid,approvalValid:closed,rows,actualCollectionEnabled:false,recurringCollectionEnabled:false,morningReportEnabled:false,modelEligible:false,actualRiskState:null};
}
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==null)n.textContent=text;if(cls)n.className=cls;return n;};
export function renderFiveMonitor(root,status,model){
 const opens=new Set([...root.querySelectorAll('details[open]')].map(e=>e.dataset.metric));
 const nodes=model.rows.map(r=>{
  const d=el('details',null);d.dataset.metric=r.id;d.open=opens.has(r.id);
  const summary=el('summary',r.label);summary.append(el('span','수치 미연결 · '+r.status,'us-five-state'));d.append(summary);
  d.append(el('p','원천: '+r.source+' / 공표주기: '+r.frequency),el('p','활용: '+r.use));
  d.append(el('p',r.policy,'us-five-policy'));
  if(r.evidence)d.append(el('p',r.evidence,'us-five-receipt'));
  if(r.detail)d.append(el('p','이전 조사 기록 · '+r.detail,'muted'));
  return d;
 });
 root.replaceChildren(...nodes);
 status.textContent=model.planValid&&model.inventoryValid?'5개 지표 준비 현황 · 실제 수치/검증된 위험수준 미연결':'5개 지표 · 공식 준비 메타데이터 '+(model.planValid||model.inventoryValid?'일부 확인':'확인 불가')+' · 실제 수치 미연결';
 status.textContent+=' · '+monitoringScope.date+' 반복 수집 승인 범위 · 출처별 이용조건과 공표 시점 적용 · 이 화면에서 수집 실행 안 함';
}
const root=typeof document==='undefined'?null:document.getElementById('usFiveRows'),status=typeof document==='undefined'?null:document.getElementById('usFiveStatus');
if(root&&status){
 renderFiveMonitor(root,status,fiveMonitorReadiness(null,null));
 const read=async relative=>{try{
  const url=new URL(relative,document.baseURI);if(url.origin!==location.origin)return null;
  const response=await fetch(url,{credentials:'omit',redirect:'error'});if(!response.ok)return null;return await response.json();
 }catch{return null;}};
 Promise.all([read('docs/phase2/us-five-monitoring-requirements-20261220.json'),read('docs/phase2/us-five-existing-inventory-844-20261220.json'),read('docs/phase2/us-five-one-time-approval-845-20261220.json'),read('docs/phase2/private-release-tff-20261224.json'),
  read('docs/phase2/research/board-h6-m2-release-20261222-verified-20261223.json')
 ]).then(([p,i,a,t,h6])=>renderFiveMonitor(root,status,fiveMonitorReadiness(p,i,a,t,h6)));
}
