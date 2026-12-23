import {researchIndexLabel} from './phase2-research-display.mjs';
import {eventSessionContext,readLocalSessionPacket,reviewLocalSessions,SESSION_PACKET_FORMAT,MAX_SESSION_FILE_BYTES} from '../analysis/phase2-forecast-local-sessions.mjs';
import {reviewDeclaredSessionDurations} from '../analysis/phase2-forecast-session-durations.mjs';
import {buildLocalSessionDeclaration} from '../analysis/phase2-session-date-list.mjs';
const el=(root,tag,text='')=>{const e=document.createElement(tag);e.textContent=text;root.append(e);return e;};
const labels={'checkpoint-conflict':'기존 거래소 기록과 충돌 · 대조 보류','not-completed':'종료일 기준 미도달','outside-coverage':'선언 범위 밖','session-observed':'선언 거래일·관측 일치','session-missing':'선언 거래일·관측 누락','declared-closed-observed':'선언 비거래일에 관측 있음','declared-closed':'선언 비거래일'};
export function mountForecastSessionPanel(root,{getContext,canRead,selectTarget}){
 const panel=el(root,'details');panel.id='fvSessions';el(panel,'summary','거래일 목록과 관측일 대조 (로컬)');
 el(panel,'p','직접 확보한 거래일 목록의 선언 범위와 선택 조회기간을 비교합니다. 나스닥100은 NASDAQ, S&P500은 NYSE를 거래소 대조 대상으로 사용합니다. 지수 발행기관 거래일의 독립 검증은 아닙니다. 날짜는 UTC 전일까지 비교하며 현재일·미래일은 판정하지 않습니다.');
 const cl=el(panel,'label',' 거래일 파일 이용조건 및 선언 범위 확인');const consent=document.createElement('input');consent.type='checkbox';consent.id='fvSessionsConsent';cl.prepend(consent);
 const l=el(panel,'label','거래일 목록 JSON');const file=el(l,'input');file.id='fvSessionsFile';file.type='file';file.accept='.json,application/json';file.disabled=true;
 el(panel,'p','지원 형식: '+SESSION_PACKET_FORMAT+' · 출처·확보시각·완전하다고 선언한 날짜 범위·정렬된 거래일 목록. 범위 밖 날짜나 현재일·미래일은 휴장·누락으로 간주하지 않습니다.');
 const manual=el(panel,'details');manual.id='fvSessionManual';el(manual,'summary','엑셀 날짜 열 직접 붙여넣기');
 el(manual,'p','JSON 파일이 없어도 이미 확보한 거래일 날짜 열을 붙여넣어 같은 로컬 대조를 할 수 있습니다. 날짜는 YYYY-MM-DD 단일 열이며 여러 열이나 중복 날짜는 허용하지 않습니다. 원래 목록의 전체 확보 범위를 직접 확인하세요.');
 const field=(title,id,type)=>{const label=el(manual,'label',title),n=el(label,'input');n.id=id;n.type=type;n.style.maxWidth='100%';n.style.width='100%';n.style.minHeight='44px';n.style.fontSize='16px';return n;};
 const exchangeLabel=el(manual,'label','자료 거래소'),exchange=el(exchangeLabel,'select');exchange.id='fvSessionManualExchange';exchange.append(new Option('NASDAQ','NASDAQ'),new Option('NYSE','NYSE'));
 const source=field('자료 출처 (직접 확인한 원본 식별자)','fvSessionManualSource','text');source.maxLength=300;
 const captured=field('자료 확보 일시 (한국시간)','fvSessionManualCaptured','datetime-local');
 const from=field('전체 확보 범위 시작일','fvSessionManualFrom','date'),through=field('전체 확보 범위 종료일','fvSessionManualThrough','date');
 const dates=el(el(manual,'label','거래일 날짜 목록'),'textarea');dates.id='fvSessionManualDates';dates.rows=6;dates.maxLength=MAX_SESSION_FILE_BYTES;dates.placeholder='날짜\n2025-01-08\n2025-01-10';dates.style.width='100%';dates.style.maxWidth='100%';dates.style.fontSize='16px';dates.style.boxSizing='border-box';
 const confirmLabel=el(manual,'label',' 입력 범위의 전체 거래일 목록임을 확인합니다');const complete=document.createElement('input');complete.type='checkbox';complete.id='fvSessionManualComplete';confirmLabel.prepend(complete);
 const apply=el(manual,'button','목록 대조 실행');apply.type='button';apply.id='fvSessionManualApply';
 const resetManual=()=>{manual.open=false;exchange.value='NASDAQ';for(const n of [source,captured,from,through,dates])n.value='';complete.checked=false;};
 const inputs=[exchange,source,captured,from,through,dates,complete,apply];
 const clear=el(panel,'button','거래일 자료 지우기');clear.type='button';clear.id='fvSessionsClear';const status=el(panel,'p','거래일 자료 미연결');status.id='fvSessionsStatus';status.setAttribute('role','status');
 const result=el(panel,'div');result.id='fvSessionsResult';let local=null,generation=0,warning='';
 const groups=[['missing','선언 거래일 · 관측 누락'],['nonSession','선언 비거래일 · 관측 입력 있음'],['outside','선언 범위 밖 관측'],['notCompleted','현재일·미래일 관측']];
 const list=(k,title,items)=>{const d=el(result,'details');d.dataset.sessionGroup=k;el(d,'summary',title+' '+items.length+'건');if(!items.length){el(d,'p','해당 없음');return;}const ul=el(d,'ul');for(const date of items.slice(0,30))el(ul,'li',date);if(items.length>30)el(d,'p','처음 30건 표시 · 나머지는 위 조회기간을 좁혀 확인하세요.');};
 // A render clears the old view before constructing its replacement. Keep only
 // disclosure preferences across that transient empty state, never file contents.
 let durationWasOpen=false,pairsWereOpen=false,openGroups=new Set();
 let review=null;
 function describeEvent(node,date,through){
  const r=eventSessionContext(review,date,through,node.dataset.from);
  node.textContent='';node.hidden=!r;
  if(!r)return;
  const parts=['사건일 '+date+' · '+labels[r.state]];
  for(const [key,label] of [['prior','직전'],['next','다음']]){
   if(!Object.hasOwn(r,key))continue;
   const x=r[key];
   parts.push(label+' 거래일 '+(x?x.date+' ('+labels[x.state]+')':'범위 내 미확인'));
  }
  node.textContent=parts.join(' · ')+' · 입력 목록 기준이며 사건일과 평가값은 변경하지 않습니다.';
 }
 function sync(){
  review=null;
  try{refresh();}
  finally{
   const node=document.getElementById('feSessionContext');
   if(node)describeEvent(node,node.dataset.date,node.dataset.through);
   for(const item of document.querySelectorAll('#fvChart [data-policy-session]')){
    describeEvent(item,item.dataset.policySession,item.dataset.through);
   }
  }
 }
 function refresh(){
  file.disabled=!consent.checked||!canRead();
  for(const input of inputs)input.disabled=file.disabled;
  if(!local||warning||file.disabled){
   durationWasOpen=pairsWereOpen=false;
   openGroups.clear();
  }else if(result.childElementCount){
   durationWasOpen=result.querySelector('#fvSessionDurations')?.open??false;
   pairsWereOpen=result.querySelector('#fvSessionPairDetails')?.open??false;
   openGroups=new Set([...result.querySelectorAll('details[data-session-group][open]')].map(d=>d.dataset.sessionGroup));
  }
  result.replaceChildren();
  if(warning||!local){status.textContent=warning||'거래일 자료 미연결';return;}
  const c=getContext();if(!c||!canRead()){status.textContent='유효한 예측 조회기간을 먼저 선택하세요';return;}
  try{
   const r=reviewLocalSessions(local,c.observations,{...c,consent:true});
   const conflicts=r.checkpoints.filter(x=>!x.consistent).length;
   status.textContent='로컬 목록 대조 · 일치 '+r.matches.length+'건 · 관측 누락 '+r.missing.length+'건 · 비거래일 관측 '+r.nonSession.length+'건 · 독립 검증 0건';
   el(result,'p','선택 지수 '+researchIndexLabel(r.ticker)+' / '+r.exchange+' · 출처 입력: '+r.sourceRef+' · 확보시각 입력: '+r.capturedAt);
   el(result,'p','선언 범위 '+r.coverageFrom+' ~ '+r.coverageThrough+' · 조회 '+r.from+' ~ '+r.to+' · 비교 기준일 '+r.cutoff);
   el(result,'p','조회 달력일 중 대조 범위 '+r.coveredDays+'일 · 범위 밖 종료일 '+r.uncoveredCompletedDays+'일 · 현재일·미래일 '+r.uncompletedDays+'일');
   el(result,'p','조회 시작일: '+labels[r.fromStatus]+' / 종료일: '+labels[r.toStatus]);
   if(r.checkpoints.length){el(result,'p','기존 저장 확인점 '+r.checkpoints.length+'건 · 불일치 '+conflicts+'건 (전체 거래일 검증 아님)');for(const x of r.checkpoints)el(result,'p',x.date+' · '+(x.consistent?'기존 확인점 일치':'기존 확인점 불일치 · 자료 재확인 필요')+' · '+x.sourceUrl);}
   else el(result,'p','선언 범위 내 기존 저장 확인점 없음 · 원본 진위 미확인');
   for(const [k,title] of groups)list(k,title,r[k]);for(const d of result.querySelectorAll('details[data-session-group]'))d.open=openGroups.has(d.dataset.sessionGroup);
   const durations=reviewDeclaredSessionDurations(local,{...c,displayFrom:c.from,displayTo:c.to,consent:true});
   const duration=el(result,'details');duration.id='fvSessionDurations';duration.open=durationWasOpen;el(duration,'summary','예측기간·조회기간·성과 평가기간 (독립 대조)');
   el(duration,'p','예측기간은 기준일 제외·목표일 포함, 조회 및 성과 평가기간은 시작일과 종료일 포함입니다. 기존 달력일 기준 성과표는 그대로 유지합니다.');
   const durationLabels={'declared-completed':'로컬 선언 거래일','declared-schedule':'현재일·미래일 포함 선언 일정 (확정 거래일 아님)','checkpoint-conflict':'저장 확인점 불일치 · 기간 분류 보류','coverage-incomplete':'전체 기간 미확보','endpoint-not-session':'기준일 또는 목표일이 선언 거래일 아님','invalid-range':'기간 선택 확인'};
   const textFor=d=>d.declaredSessions===null?durationLabels[d.status]:durationLabels[d.status]+' '+d.declaredSessions+'일'+(d.periodLabel?' · '+d.periodLabel:d.type==='horizon'?' · 18번 고정 명칭 없음':'');
   for(const [k,name] of [['horizon','예측기간'],['display','그래프 조회기간'],['evaluation','성과 평가기간']]){const d=durations[k],n=el(duration,'p',name+' '+(d.from||'미선택')+' ~ '+(d.to||'미선택')+' · '+(d.calendarDays===null?'':d.calendarDays+' 달력일 · ')+textFor(d));n.dataset.sessionDuration=k;}
   if(selectTarget){
    const box=el(duration,'div');
    el(box,'strong','예측기간으로 이동');
    el(box,'p','1주·2주·1개월·3개월·6개월·1년은 선언 거래일 수, 2년·3년은 달력상 같은 월·일을 사용합니다. 현재 기준일의 입력 예측 중 정확히 일치하는 기간만 표시합니다.');
    if(!durations.choices.length)el(box,'p','이동 가능한 기간이 없습니다. 목표일은 직접 선택할 수 있습니다.');
    for(const d of durations.choices){
     const title=[d.periodLabel,d.anniversaryYears&&d.anniversaryYears+'년(달력)'].filter(Boolean).join(' / ');
     const b=el(box,'button',title+' · '+d.to+' · '+d.declaredSessions+'거래일'+(d.status==='declared-schedule'?' · 예정':''));
     b.type='button';b.dataset.horizonTarget=d.to;b.disabled=d.to===c.target;
     b.style.minHeight='44px';b.style.maxWidth='100%';b.style.whiteSpace='normal';
     b.onclick=()=>{if(result.contains(b)&&consent.checked&&canRead())selectTarget(d.to);};
    }
    el(box,'p','목표일을 바꾸면 해당 기간의 그래프와 모델 목록, 비교 결과를 갱신합니다. 성과 조회 시작일과 종료일은 유지합니다.');
   }
   if(durations.common){const g=durations.common,n=el(duration,'p','기존 동일 달력일 표본 '+g.total+'건 · 동일 선언 거래일 수 '+g.same+'건 · 다른 거래일 수 '+g.different+'건 · 보류 '+g.withheld+'건');n.id='fvSessionPairCounts';const d=el(duration,'details');d.id='fvSessionPairDetails';d.open=pairsWereOpen;el(d,'summary','기존 공통 표본별 기간 비교');for(const x of g.items.slice(0,30)){const n=el(d,'p',x.from+' ~ '+x.to+' · '+textFor(x)+' · '+({same:'같음',different:'다름',withheld:'비교 보류'}[x.comparison]));n.dataset.sessionPair=x.comparison;}if(g.items.length>30)el(d,'p','처음 30건 표시 · 평가기간을 좁혀 확인하세요.');}
   else el(duration,'p','기존 동일 표본 평가 결과 미확보 (2개 이상 모델 및 최초/최신 선택 필요)');
   el(duration,'p','5/10/20/60/120/240 선언 거래일에만 기존 18번 명칭을 적용하며, 2년·3년 고정 거래일 수를 임의 정의하지 않습니다. 실제 성과 표본이나 오차를 변경하지 않습니다.');
   el(result,'p','목록 대조만으로는 예측값·그래프·오차·성과 집계를 바꾸지 않습니다. 실제 원문·자료 권한 및 거래일 정확성은 독립 검증 전입니다.');
   review=r;
  }catch(e){status.textContent='거래일 대조 보류: '+e.message;}
 }
 function invalidate(){++generation;local=null;warning='';file.value='';resetManual();sync();}
 consent.onchange=invalidate;clear.onclick=()=>{consent.checked=false;invalidate();};
 file.onchange=async()=>{const f=file.files[0],token=++generation;local=null;resetManual();warning='거래일 목록 읽는 중…';sync();try{
  if(!canRead()||!consent.checked||!f||!f.size||f.size>MAX_SESSION_FILE_BYTES)throw Error('이용조건 및 512KB 이하 파일 확인');
  const raw=JSON.parse(await f.text());if(token!==generation||!consent.checked||!canRead())return;
  const c=getContext();if(!c)throw Error('유효한 예측 조회기간 확인');
  local=readLocalSessionPacket(raw,{consent:true,asOf:c.asOf});warning='';sync();
 }catch(e){if(token===generation){warning='거래일 자료 보류: '+e.message;sync();}}};
 apply.onclick=()=>{++generation;local=null;file.value='';warning='';
  try{if(!canRead()||!consent.checked)throw Error('예측 입력자료 및 이용조건 확인');const c=getContext();if(!c)throw Error('유효한 예측 조회기간 확인');
   local=buildLocalSessionDeclaration({exchange:exchange.value,sourceRef:source.value,capturedKst:captured.value,from:from.value,through:through.value,dateList:dates.value,complete:complete.checked},{consent:true,asOf:c.asOf});
  }catch(e){warning='직접 입력 대조 보류: '+e.message;}sync();
 };
 // Draft changes invalidate a previous applied declaration rather than silently retaining stale results.
 for(const input of inputs.filter(x=>x!==apply))input.addEventListener('input',()=>{if(!canRead()||!consent.checked)return;++generation;local=null;file.value='';warning='직접 입력 변경 · 목록 대조 실행을 눌러 다시 확인하세요';sync();});
 return {sync,describeEvent,clear(){consent.checked=false;invalidate();}};
}
