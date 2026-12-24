import {eventPeriodStart} from '../analysis/phase2-event-discovery.mjs';
import {emptyRollingMoveRegistry,readRollingMoveRegistry,refreshRollingMoveRegistry,rollingKstDay,ROLLING_MOVE_MAX_BYTES} from '../analysis/phase2-rolling-move-registry.mjs';
// The timer recomputes the date of the already-connected data only. No fetch,
// browser persistence, external permission or research notebook auto-write.
export function mountRollingMoveRegistry(anchor,{today=()=>rollingKstDay(),interval=60000}={}){
 const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
 const button=text=>{const n=el('button',text);n.type='button';return n;};
 const box=el('details');box.id='edRollingRegistry';box.style.minWidth='0';box.style.overflowWrap='anywhere';
 const status=el('p','1단계 게시 이력 연결 대기');status.id='edRollingStatus';status.setAttribute('role','status');
 const range=el('p');range.id='edRollingRange';
 const summary=el('p');summary.id='edRollingSummary';const list=el('div');list.id='edRollingRows';
 const select=el('select');select.id='edRollingFilter';select.setAttribute('aria-label','자동 등록 후보 조회');
 for(const [v,label] of [['current','현재 3년 후보'],['outside','기간 이탈 보존'],['unconfirmed','현재 입력 미확인'],['all','등록 전체']])select.add(new Option(label,v));
 const prev=button('이전 30건'),next=button('다음 30건'),pageInfo=el('span');
 const save=button('자동 등록본 기기에 저장');save.id='edRollingSave';const clear=button('이 탭 등록본 비우기');clear.id='edRollingClear';
 const load=el('input');load.type='file';load.id='edRollingLoad';load.accept='.json,application/json';load.setAttribute('aria-label','자동 등록본 복원');load.style.maxWidth='100%';
 const restore=el('label',' 기존 탭 등록본 대신 개인 JSON 복원 ');restore.append(load);
 box.append(el('summary','오늘 기준 3년 자동 연구후보 등록'),el('p','오늘(KST)부터 36개월. 기존 1단계 게시 종가만 사용하며 실제 최신 관측일까지 평가합니다. 자동 등록은 최초 확인한 가격 조건의 묶음입니다. 최초 가용 시각·실제 사건/원인·투자 신호가 아닙니다.'),el('p','이 화면이 열려 있는 동안 날짜 변경과 기존 게시 자료 연결 때 자동 계산합니다. 기존 수동 연구 조건과 별도입니다. 기간이 지나도 등록본은 이 탭에서 유지되며, 기기에 저장한 JSON으로 다시 연결할 수 있습니다. 서버 저장·브라우저 종료 중 실행 없음.'),status,range,summary,select,list,prev,pageInfo,next,save,restore,clear);
 anchor.after(box);
 let state=emptyRollingMoveRegistry(),report=null,source=null,offset=0,epoch=0,stopped=false,checkpointDay=null,timer=null;
 function renderList(){
  list.replaceChildren();const all=report?.records??state.records.map(r=>({id:r.id,ticker:r.ticker,direction:r.direction,firstRegisteredOn:r.firstRegisteredOn,firstDate:r.hits[0].date,lastDate:r.hits.reduce((a,h)=>h.date>a?h.date:a,r.hits[0].date),hitCount:r.hits.length,currentHits:0,status:r.hits.every(h=>h.date<eventPeriodStart(today(),36))?'outside':'unconfirmed'}));
  const records=(select.value==='all'?all:all.filter(r=>r.status===select.value)).slice().sort((a,b)=>b.lastDate.localeCompare(a.lastDate)||a.id.localeCompare(b.id));
  offset=Math.min(offset,Math.max(0,Math.floor((records.length-1)/30)*30));for(const r of records.slice(offset,offset+30)){
   const p=el('p',(r.ticker==='NDX'?'나스닥100':'S&P500')+' · '+(r.direction==='up'?'상승':'하락')+' · '+r.firstDate+' ~ '+r.lastDate+' · 등록 '+r.firstRegisteredOn+' · 조건 '+r.hitCount+'개 / 현재 '+r.currentHits+'개 · '+({current:'현재 관측',outside:'기간 이탈 보존',unconfirmed:'현재 입력 미확인'}[r.status]));p.dataset.rollingRegistryId=r.id;p.append(el('small',' · 등록번호 '+r.id));list.append(p);
  }
  pageInfo.textContent=records.length?' '+(offset+1)+'~'+Math.min(offset+30,records.length)+' / '+records.length+' ':' 0건 ';
  prev.disabled=offset===0;next.disabled=offset+30>=records.length;save.disabled=state.records.length===0;clear.disabled=state.records.length===0&&!source;
 }
 function paint(){
  if(!report){range.textContent=source?'게시 자료 연결됨 · 현재 자동 평가 결과 없음':'현재 게시 자료 미연결 · 이전 등록본은 유지됩니다.';summary.textContent='보존 등록 '+state.records.length+'건';delete summary.dataset.rollingAdded;delete summary.dataset.rollingTotal;delete summary.dataset.rollingOutside;renderList();return;}
  range.textContent='KST 오늘 '+report.today+' · 요청 '+report.from+' ~ '+report.today+' · '+report.coverage.map(c=>c.ticker+' '+(c.first?c.first+' ~ '+c.last+' ('+c.observations+'관측)':'기간 내 미확보')+(c.through&&c.through<report.today?' · 현재일까지 미확보 기간 있음':'')).join(' / ');
  const counts={current:0,outside:0,unconfirmed:0};for(const r of report.records)counts[r.status]++;
  summary.textContent=(report.baseline?'최초 일괄 등록 ':'이번 새 등록 ')+report.addedRecords+'건 · 새 조건 '+report.addedHits+'개 · 현재 가격 묶음 '+report.current.length+'개 · 등록 전체 '+state.records.length+'건 · 현재 '+counts.current+' · 기간 이탈 '+counts.outside+' · 미확인 '+counts.unconfirmed+' · 이전 조건과 수치 차이 '+report.changedHits+'개 · 복수 등록 연결 '+report.linkedGroups+'묶음';
  summary.dataset.rollingAdded=String(report.addedRecords);summary.dataset.rollingTotal=String(state.records.length);summary.dataset.rollingOutside=String(counts.outside);
  renderList();
 }
 function update(force=false){
  if(!source||stopped)return;const day=today();if(!force&&checkpointDay===day)return;
  try{const r=refreshRollingMoveRegistry(state,source,day);state=r.state;report=r;checkpointDay=day;status.textContent='자동 등록 완료 · 기존 게시 자료만 · 후보 미검증';paint();}
  catch(e){report=null;status.textContent='자동 등록 보류: '+e.message+' · 기존 등록 유지';paint();}
 }
 function wake(){update();}
 function start(){if(timer===null)timer=setInterval(wake,interval);}
 function stop(){if(timer!==null){clearInterval(timer);timer=null;}}
 select.onchange=()=>{offset=0;renderList();};prev.onclick=()=>{offset=Math.max(0,offset-30);renderList();};next.onclick=()=>{offset+=30;renderList();};
 save.onclick=()=>{if(!state.records.length)return;const raw=JSON.stringify(state);if(new TextEncoder().encode(raw).length>ROLLING_MOVE_MAX_BYTES){status.textContent='등록본 파일 한도 초과';return;}const a=el('a'),u=URL.createObjectURL(new Blob([raw],{type:'application/json'}));a.href=u;a.download='INVESTLAB-rolling-move-registry.json';box.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);};
 load.onchange=async()=>{const f=load.files[0],t=++epoch;load.value='';if(!f)return;try{if(f.size>ROLLING_MOVE_MAX_BYTES)throw Error('파일 한도 초과');if(state.records.length&&!confirm('현재 탭 등록본 대신 선택한 파일로 복원할까요? 기존 파일은 기기에 그대로 있습니다.'))return;const p=readRollingMoveRegistry(JSON.parse(await f.text()),today());if(t!==epoch)return;const r=source?refreshRollingMoveRegistry(p,source,today()):null;state=r?.state??p;report=r;checkpointDay=r?.today??null;offset=0;stopped=false;status.textContent='개인 등록본 복원 · 선언 자료 · 현재 입력 재대조';paint();if(source)start();}catch(e){if(t===epoch)status.textContent='복원 보류: '+e.message+' · 기존 등록 유지';}};
 clear.onclick=()=>{if(!confirm('이 탭의 자동 등록을 비울까요? 기기에 저장한 파일은 유지됩니다.'))return;epoch++;state=emptyRollingMoveRegistry();report=null;stopped=true;checkpointDay=null;offset=0;stop();status.textContent='등록본 비움 · 게시 자료를 다시 연결하면 자동 등록을 재개합니다.';paint();};
 window.addEventListener('focus',wake);document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake();});window.addEventListener('pagehide',stop);window.addEventListener('pageshow',()=>{if(source&&!stopped){start();wake();}});
 paint();
 return {setPublished(s){epoch++;source=s;report=null;checkpointDay=null;offset=0;stop();if(s){stopped=false;start();update(true);}else{status.textContent='1단계 게시 이력 미연결 · 다른 입력에는 자동 등록하지 않음';paint();}},refresh:update};
}
