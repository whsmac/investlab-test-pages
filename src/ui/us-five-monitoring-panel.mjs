// 843: display official repository planning/inventory metadata only. No live values,
// transport, timer, model, alert or report generation. No personal-file reads.
import {US_MONITOR_IDS,US_MONITOR_ROUTES} from '../analysis/phase2-us-five-monitoring.mjs';
const metrics=Object.freeze([
 ['미국 하이일드 스프레드','ICE/FRED BAMLH0A0HYM2','일별','신용 스트레스와 변화 속도','FRED/ICE 개발 목적 이용권 미확인'],
 ['미국 M2','Fed H.6 / ALFRED M2SL','월별','유동성 변화와 중장기 국면','기존 자료 확인 대기'],
 ['공포지수(VIX)','Cboe / 기존 FRED 등록 경로','일별','변동성 국면 (방향 예측 아님)','기존 개인 오프라인 범위만'],
 ['미국 신용잔고 (margin debt)','FINRA','월별','레버리지 축적·축소','자료·이용권 확인 대기'],
 ['미국 기관 매수도 현황','SEC 13F / CFTC TFF 후보','분기 / TFF 기존 주간·현재 주 2회','공시 보유변화와 선물 순포지션 분리','일별 실제 기관 순매수 미확보']
]);
const routesById=id=>Object.values(US_MONITOR_ROUTES).filter(r=>r.metric===id);
export function fiveMonitorReadiness(plan,inventory){
 const p=plan?.requirements;
 const planValid=plan?.format==='INVESTLAB_US_FIVE_MONITORING_PLAN_V1'&&Array.isArray(p)&&p.length===5&&p.every((r,i)=>r.id===US_MONITOR_IDS[i]&&r.country==='US'&&r.developmentComplete===false&&r.operationalAccepted===false)&&plan.hold?.A05==='hold'&&plan.hold?.A10==='hold'&&plan.hold?.morningReport===false;
 const m=inventory?.m2,v=inventory?.volatility,h=m?.directH6,fin=inventory?.finra,tff=inventory?.tff;
 const isCount=n=>Number.isSafeInteger(n)&&n>=0;
 const isDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d);
 const descriptive=x=>x?.descriptiveOnly===true&&x.actualReleaseTimeVerified===false&&x.firstAvailableVerified===false&&x.actualTimelineEligible===false&&x.modelEligible===false&&x.rawValuesExported===false&&x.actualCollection===false&&x.recurringCollection===false;
 const newer=inventory?.format==='INVESTLAB_US_FIVE_EXISTING_INVENTORY_V2'&&descriptive(h)&&h.seriesId==='H6/H6_M2/M2.M'&&h.actualNumericDataRead===true&&isCount(h.rows)&&isCount(h.recentRows)&&h.recentRows<=h.rows&&isDate(h.last)&&descriptive(tff)&&tff.actualNumericDataRead===true&&Array.isArray(tff.contracts)&&tff.contracts.length===2&&tff.contracts.every((x,i)=>x.contractCode===['13874A','209742'][i]&&x.scope==='futures-only'&&x.category==='asset-manager-institutional'&&isCount(x.rows)&&isCount(x.recentRows)&&x.recentRows<=x.rows&&x.postTransitionRows===0&&isDate(x.last))&&tff.schedule?.transitionObservation==='2026-12-14'&&tff.schedule.actualPostTransitionDataAvailable===false&&fin?.copies===2&&fin.byteIdentical===true&&fin.rightsVerified===false&&fin.firstAvailableVerified===false&&fin.actualValuesRead===false;
 const inventoryValid=newer&&m?.actualValuesRead===false&&m.rightsVerified===false&&m.firstAvailableVerified===false&&Array.isArray(m.files)&&m.files.length===2&&m.files.every(x=>Number.isSafeInteger(x.inScopeSince2000)&&x.inScopeSince2000>=0&&Number.isSafeInteger(x.recent3Years)&&x.recent3Years>=0&&x.recent3Years<=x.inScopeSince2000)&&m.countInScope===m.files.reduce((n,x)=>n+x.inScopeSince2000,0)&&m.recent3YearsDeclaredVintageCount===m.files.reduce((n,x)=>n+x.recent3Years,0)&&v?.readActualValues===false&&inventory.holds?.newCollection===false&&inventory.holds?.recurringCollection===false;
 const rows=metrics.map(([label,source,frequency,use,status],i)=>{
  const id=US_MONITOR_IDS[i];
  return {id,label,source,frequency,use,status:inventoryValid?(i===1?'직접 H.6 '+h.rows.toLocaleString('ko-KR')+'개월 기술검토 · 공표시점 미검증':i===3?'기존 동일 엑셀 2개 확인 · 이용권/공표 미검증':i===4?'기존 ES/NQ 기술검토 · 새 주기 자료 미확보':status):status,actualValue:null,observedAsOf:null,
   localRouteCount:routesById(id).length,
   detail:i===1&&inventoryValid?'직접 H.6 최근 '+h.recentRows+'개월 기술검토(실제 공개시각 미확인). 기존 ALFRED 아카이브 2개: README 명시 2000년 이후 빈티지 날짜 '+m.countInScope.toLocaleString('ko-KR')+'개 / 최근 3년 '+m.recent3YearsDeclaredVintageCount.toLocaleString('ko-KR')+'개. ALFRED 개발 입력 금지; 실제 수치 커버리지 및 최초 공개시각 증거 아님.':i===2?'원자료의 외부 저장·다른 지표 결합·모델·경보 금지.':i===3&&inventoryValid?'FINRA 2개 파일 바이트 동일·열 정의 확인. 이용조건 확인 전 숫자 처리 보류.':i===4?(inventoryValid?'ES '+tff.contracts[0].rows.toLocaleString('ko-KR')+'개('+tff.contracts[0].last+'까지) · NQ '+tff.contracts[1].rows.toLocaleString('ko-KR')+'개('+tff.contracts[1].last+'까지) 기술검토, 12-16부터 주 2회 공표. 최초 공개시각 미검증. ':'')+'13F 분기 보유 공시와 CFTC 선물 포지션은 현물 순매수액이나 일별 거래가 아닙니다.':null};
 });
 return {planValid,inventoryValid,rows,actualCollectionEnabled:false,recurringCollectionEnabled:false,morningReportEnabled:false,modelEligible:false,actualRiskState:null};
}
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==null)n.textContent=text;if(cls)n.className=cls;return n;};
export function renderFiveMonitor(root,status,model){
 const opens=new Set([...root.querySelectorAll('details[open]')].map(e=>e.dataset.metric));
 const nodes=model.rows.map(r=>{
  const d=el('details',null);d.dataset.metric=r.id;d.open=opens.has(r.id);
  const summary=el('summary',r.label);summary.append(el('span','수치 미연결 · '+r.status,'us-five-state'));d.append(summary);
  d.append(el('p','원천: '+r.source+' / 공표주기: '+r.frequency),el('p','활용: '+r.use));
  if(r.detail)d.append(el('p',r.detail,'muted'));
  return d;
 });
 root.replaceChildren(...nodes);
 status.textContent=model.planValid&&model.inventoryValid?'5개 지표 준비 현황 · 실제 수치/검증된 위험수준 미연결 · 신규·반복 수집 보류':'5개 지표 · 공식 준비 메타데이터 '+(model.planValid||model.inventoryValid?'일부 확인':'확인 불가')+' · 실제 수치 미연결';
}
const root=typeof document==='undefined'?null:document.getElementById('usFiveRows'),status=typeof document==='undefined'?null:document.getElementById('usFiveStatus');
if(root&&status){
 renderFiveMonitor(root,status,fiveMonitorReadiness(null,null));
 const read=async relative=>{try{
  const url=new URL(relative,document.baseURI);if(url.origin!==location.origin)return null;
  const response=await fetch(url,{credentials:'omit',redirect:'error'});if(!response.ok)return null;return await response.json();
 }catch{return null;}};
 Promise.all([read('docs/phase2/us-five-monitoring-requirements-20261220.json'),read('docs/phase2/us-five-existing-inventory-844-20261220.json')]).then(([p,i])=>renderFiveMonitor(root,status,fiveMonitorReadiness(p,i)));
}
