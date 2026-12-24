import {SEP_METRICS,SEP_TARGETS} from '../analysis/phase2-official-sep-table1.mjs';
import {existingReleaseClient,AUTH_STORAGE,CONFIG_STORAGE} from './phase2-stored-release-server-read.mjs';
import {readApprovedSepArchive} from './phase2-sep-revision-server-read.mjs';
const add=(p,t,v='')=>{const n=document.createElement(t);n.textContent=v;p.append(n);return n;};
const fmt=v=>v===null?'미제공':v.toFixed(1)+'%';
export function mountSepRevisionHistory(panel,tab,cutoff,{scope=window,loadClient=()=>existingReleaseClient(scope),read=readApprovedSepArchive}={}){
 const box=add(panel,'details');box.id='officialSepRevisionArchive';
 add(box,'summary','본인 TEST 보존 판본 · 변경 이력 조회');
 add(box,'p','기존 본인 TEST 보관함만 읽습니다. 원문은 위에서 확인할 수 있고, 조회는 기존 로그인과 선택한 기준시각이 필요합니다. 예측 성과나 실제 최초 게시 시각 검증이 아닙니다.');
 const label=add(box,'label',''),consent=add(label,'input');consent.type='checkbox';label.append(' 본인 TEST 보존 판본 조회 동의');
 const button=add(box,'button','보존 판본 대조');button.type='button';button.disabled=true;
 const status=add(box,'p','개인 보존함 미연결');status.setAttribute('role','status');
 const out=add(box,'div');out.id='officialSepRevisionResult';
 let epoch=0,subscription;
 function clear(message,{withdraw=false}={}){
  ++epoch;subscription?.unsubscribe();subscription=undefined;out.replaceChildren();
  if(withdraw)consent.checked=false;
  button.disabled=!consent.checked;status.textContent=message;
 }
 function show(result){
  const title=add(out,'p','원문 일치 판본 '+result.storedCount+'개 · 기준시각 내 '+result.releases.length+'개');
  title.dataset.sepVerified='true';
  if(!result.releases.length){add(out,'p','기준시각 내 보존 발표 없음');return;}
  const metricLabel=add(out,'label','지표 '),metric=add(metricLabel,'select');
  for(const [v,name] of Object.entries(SEP_METRICS)){const o=add(metric,'option',name);o.value=v;}metric.value='federal_funds';
  const targetLabel=add(out,'label','목표기간 '),target=add(targetLabel,'select');
  for(const v of SEP_TARGETS){const o=add(target,'option',v==='longer-run'?'장기':v);o.value=v;}target.value='2027';
  const history=add(out,'div');history.setAttribute('aria-live','polite');
  function draw(){
   history.replaceChildren();
   for(const r of result.releases){
    const t=r.targets.find(v=>v.metric===metric.value&&v.target===target.value);
    const line=add(history,'p',r.releaseDate+' · 중앙값 '+fmt(t.median)+' · 직전 발표 대비 '+(t.change===null?'비교 불가':(t.change>0?'+':'')+t.change.toFixed(1)+'%p'));
    line.dataset.sepStoredRelease=r.releaseDate;
   }
  }
  metric.onchange=target.onchange=draw;draw();
 }
 consent.onchange=()=>clear(consent.checked?'보존 판본 대조를 누르세요.':'개인 보존함 연결 해제');
 button.onclick=async()=>{
  if(!consent.checked||!box.open||panel.hidden)return;
  clear('보존 판본 조회 중');const token=epoch,asOf=cutoff.value.trim();button.disabled=true;
  const isCurrent=()=>token===epoch&&consent.checked&&box.open&&!panel.hidden&&!scope.document.hidden&&cutoff.value.trim()===asOf;
  let owner=null;
  try{
   const client=await loadClient();if(!isCurrent())return;
   subscription=client.auth.onAuthStateChange((event,session)=>{
    if(token===epoch&&(event==='SIGNED_OUT'||(owner&&session?.user?.id!==owner)))clear('계정 변경 · 보존함 연결 해제',{withdraw:true});
   }).data.subscription;
   const result=await read(client,{asOf,isCurrent,onOwner:id=>{owner=id;}});
   if(!isCurrent())return;
   show(result);status.textContent='본인 TEST 보존 원문 대조 완료 · 모형·실제 성과·최초 게시 시각 검증 없음';
  }catch{
   if(token===epoch)clear('보존 판본 확인 실패 · 기존 TEST 로그인 및 원문 계보 확인 필요');
  }finally{if(token===epoch)button.disabled=!consent.checked;}
 };
 cutoff.addEventListener('input',()=>clear('기준시각 변경 · 다시 조회하세요.'));
 tab.addEventListener('change',()=>clear('화면 변경 · 보존함 연결 해제',{withdraw:true}));
 box.addEventListener('toggle',()=>{if(!box.open)clear('개인 보존함 미연결',{withdraw:true});});
 scope.addEventListener('pagehide',()=>clear('개인 보존함 미연결',{withdraw:true}));
 scope.addEventListener('storage',e=>{if(e.key===null||[AUTH_STORAGE,CONFIG_STORAGE].includes(e.key))clear('계정·연결 변경 · 보존함 연결 해제',{withdraw:true});});
 scope.document.addEventListener('visibilitychange',()=>{if(scope.document.hidden)clear('화면 전환 · 보존함 연결 해제',{withdraw:true});});
}
