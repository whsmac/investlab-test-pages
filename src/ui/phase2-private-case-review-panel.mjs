// Local case review, independent of shared research and report export.
import {reviewPrivateCaseHistory} from '../analysis/phase2-private-case-history.mjs';
const $=id=>document.getElementById(id),root=$('privateCaseLocalReview'),detail=root.querySelector('details'),consent=$('pcrConsent'),scope=$('pcrScope'),file=$('pcrFile'),run=$('pcrRun'),status=$('pcrStatus'),output=$('pcrOutput');
let epoch=0;
const add=(p,t,s)=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n};
const valid=()=>/^[A-Za-z0-9._-]{1,100}$/.test(scope.value);
function sync(){scope.disabled=!consent.checked;file.disabled=!consent.checked||!valid();run.disabled=file.disabled||!file.files.length;}
function clear(message='자료 미연결'){++epoch;output.replaceChildren();status.textContent=message;sync()}
function reset(){consent.checked=false;scope.value='';file.value='';clear()}
const current=g=>g===epoch&&consent.checked&&detail.open&&$('evtTab4').getAttribute('aria-selected')==='true';
const states={'pending-target':'목표일 미도래','baseline-unconfirmed':'기준가격 미확인','local-target-comparison':'로컬 성과 비교 (미검증)','missing-target-observation':'목표일 관측값 미확보'};
const alertState=a=>a.length?a.map(x=>'v'+x.version+' '+(x.status==='resolved'?'해소':'활성')).join(' · '):'연결 경보 없음';
const forecastState=f=>f?(states[f.status]??'검토 필요')+' · v'+f.version+(Number.isFinite(f.finalErrorPoints)?' · 오차 '+f.finalErrorPoints.toFixed(2)+'포인트':' · 오차 미확인'):'연결 예측 없음';
consent.onchange=()=>{scope.value='';file.value='';clear()};
scope.oninput=()=>{file.value='';clear('자료 구분 변경 · 파일 다시 선택')};
file.onchange=()=>clear('파일 선택 · 검토 실행 필요');
$('pcrClear').onclick=reset;
detail.addEventListener('toggle',()=>{if(!detail.open)reset()});
const tabObserver=new MutationObserver(()=>{if($('evtTab4').getAttribute('aria-selected')!=='true')reset()});
tabObserver.observe($('evtTab4'),{attributes:true,attributeFilter:['aria-selected']});
window.addEventListener('pagehide',reset);
$('nbClear')?.addEventListener('click',reset);
run.onclick=async()=>{clear();const g=epoch,f=file.files[0],localScopeId=scope.value;try{
 if(!current(g)||!valid()||!f||!f.size||f.size>2000000)throw Error('file');
 run.disabled=true;status.textContent='기기 내 검토 중';const p=JSON.parse(await f.text());if(!current(g))return;
 const r=reviewPrivateCaseHistory(p,{consent:true,asOf:new Date().toISOString(),localScopeId});
 if(!current(g))return;
 status.textContent=(r.classification==='synthetic'?'합성자료 (기능 검증용)':'사용자 선언 미검증 자료')+' · 개인 사례 '+r.rows.length+'건 · 실제 경보 아님';
 for(const x of r.rows.slice(0,50)){const a=add(output,'article','');add(a,'h4',x.caseTicker+' · 사례 등록 '+x.recordedAt.slice(0,10));add(a,'p','연구 버전 '+x.notebookVersion+' · 현재 '+x.currentNotebookVersion);add(a,'p','등록 당시 예측: '+forecastState(x.forecastAtRegistration));add(a,'p','현재 예측성과: '+forecastState(x.forecast));add(a,'p','등록 당시 경보: '+alertState(x.noticeStatesAtRegistration));add(a,'p','현재 경보 상태: '+alertState(x.latestNoticeStates)+' · 등록 이후 이력 '+x.laterNoticeHistory.length+'건');if(x.auxiliaryOnly)add(a,'p','TQQQ 보조 연구 · 핵심 예측성과 제외');}
 if(r.rows.length>50)add(output,'p','미표시 '+(r.rows.length-50)+'건');
 add(output,'p','실제 원본·최초 가용시각·계정 인증 미검증 · 공동 공유 및 자동 반영 금지');
 }catch{if(current(g)){output.replaceChildren();status.textContent='검토 보류 · 자료 구분 ID, 파일 형식 및 기록 시점 확인';}}finally{if(current(g))sync();}};
reset();
