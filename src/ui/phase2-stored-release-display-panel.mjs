import {reviewStoredReleaseDisplay} from '../analysis/phase2-stored-release-display.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const field=(label,value)=>el('p',label+': '+value);
const absent='보관 이력 없음';
// Render private values only inside the separate, consented local review; no shared state.
export function renderStoredReleaseDisplay(root,model){
 const nodes=[];
 if(model.m2){
  const m=model.m2,section=el('section');
  const title=el('h3','M2 · H.6 '+m.releaseDate+' 발표본');
  const comparison=r=>r.comparison==='new-to-stored-history'?'보관 이력에 처음 등장':r.comparison==='revised'?'값 변경':'동일';
  const option=(value,text=value)=>{const n=el('option',text);n.value=value;return n;};
  const editionLabel=el('label','보관 발표일 선택 '),edition=el('select');
  edition.id='storedM2Edition';editionLabel.append(edition);editionLabel.htmlFor=edition.id;
  for(const e of [...m.editions].reverse())edition.append(option(e.releaseDate));
  edition.value=m.releaseDate;
  const monthLabel=el('label','수정 이력 관측월 선택 '),month=el('select');
  month.id='storedM2HistoryMonth';monthLabel.htmlFor=month.id;monthLabel.append(month);
  const history=el('div');history.id='storedM2History';
  const rows=el('div');rows.id='storedM2EditionRows';
  const visibleMonths=()=>m.monthHistories.filter(x=>x.entries[0].releaseDate<=edition.value);
  function drawHistory(){
   const selected=m.monthHistories.find(x=>x.month===month.value);
   const entries=selected?.entries.filter(x=>x.releaseDate<=edition.value)??[];
   const children=[el('h4',(selected?.month??'')+' · 수정 이력 '+entries.length+'회'),el('p','선택한 보관 발표일까지의 기록만 표시합니다. 보관 이력의 첫 값은 실제 최초 발표값으로 인증되지 않았습니다.')];
   for(const r of entries){
    const row=el('div');row.className='stored-release-row';row.dataset.m2HistoryRelease=r.releaseDate;
    row.append(el('h4',r.releaseDate),field('보관값',r.value),field('보관 이력 비교',comparison(r)));
    children.push(row);
   }
   history.replaceChildren(...children);
  }
  function drawEdition(){
   const selected=m.editions.find(e=>e.releaseDate===edition.value);
   if(!selected){rows.replaceChildren();month.replaceChildren();history.replaceChildren();return;}
   title.textContent='M2 · H.6 '+selected.releaseDate+' 발표본';
   const oldMonth=month.value,available=visibleMonths();
   month.replaceChildren(...[...available].reverse().map(x=>option(x.month)));
   month.value=available.some(x=>x.month===oldMonth)?oldMonth:selected.rows.at(-1).month;
   rows.replaceChildren(...selected.rows.map(r=>{
    const row=el('div');row.className='stored-release-row';row.dataset.m2Month=r.month;
    row.append(el('h4',r.month),field('이번 보관값',r.value),field('직전 보관값',r.priorValue===null?absent:r.priorValue+' ('+r.priorRelease+')'),
     field('보관 이력 비교',comparison(r)));
    return row;
   }));
   drawHistory();
  }
  edition.onchange=drawEdition;month.onchange=drawHistory;
  section.append(title,el('p','계절조정 월평균 · 단위: USD billions (10억 달러) · 보관 발표 '+m.storedReleases+'회. 실제 최초 발표 시각 미확인.'),
   editionLabel,monthLabel,history,el('h4','선택 발표본의 관측값'),rows);
  drawEdition();
  nodes.push(section);
 }
 if(model.tff){
  const t=model.tff,section=el('section');
  section.append(el('h3','CFTC · '+t.observationDate+' 관측'),el('p',t.priorDate+' 보관본 대비 · 단위: 계약 · 보관값 차분(실제 거래량이나 원문 증감표의 독립 대조 아님).'));
  for(const r of t.rows){
   const row=el('div');row.className='stored-release-row';row.dataset.tffContract=r.contract;
   row.append(el('h4',r.contract+' · '+r.field),field('직전 보관값',String(r.previous)),field('이번 보관값',String(r.value)),field('차분',(r.change>0?'+':'')+r.change));
   section.append(row);
  }
  if(t.categories){
   const c=t.categories;
   section.append(el('h3','ES·NQ 투자주체별 포지션 (5개 분류)'),el('p','예정 가용 시각: 2026-12-23 15:30 ET · 실제 게시·최초 가용 시각 미확인. 과거 시점 예측·모델 입력에 사용할 수 없습니다.'),el('p','CFTC 분류는 시장 역할 기준이며 실제 헤지·투기 의도를 확정하지 않습니다. 선물 포지션과 현물 순매수는 다릅니다.'));
   const labels={long:'롱',short:'숏',spread:'스프레드',net:'순포지션(롱−숏)'};
   for(const r of c.rows){
    const row=el('div');row.className='stored-release-row';row.dataset.tffCategory=r.contract+' · '+r.category;
    row.append(el('h4',row.dataset.tffCategory),el('p',r.roleNote));
    for(const [k,label] of Object.entries(labels)){
     const a=r.previous[k],b=r.current[k],d=b-a;
     row.append(field(label,a===null||b===null?'공표되지 않음':a+' → '+b+' (변화 '+(d>0?'+':'')+d+')'));
    }
    section.append(row);
   }
  }else section.append(el('p','추가 4개 주체 보관값 미연결 · 자산운용사 자료만 표시'));
  nodes.push(section);
 }
 root.replaceChildren(...nodes);
}
export function mountStoredReleaseDisplay(root,{scope=typeof window==='undefined'?null:window,family="all",isActive=()=>true,loadClient=async()=>{const api=await import('./phase2-stored-release-server-read.mjs');return api.existingReleaseClient(scope);},readServer=async(client,options)=>{const api=await import('./phase2-stored-release-server-read.mjs');return api.readStoredReleaseDocuments(client,options);}}={}){
 const consent=root.querySelector('#storedReleaseConsent'),file=root.querySelector('#storedReleaseFile'),clear=root.querySelector('#storedReleaseClear'),
  status=root.querySelector('#storedReleaseStatus'),out=root.querySelector('#storedReleaseResult');
 const server=root.querySelector('#storedReleaseServer');
 let epoch=0,subscription;
 const active=()=>isActive()&&root.open!==false&&!scope?.document?.hidden;
 const scoped=model=>{if(family==='tff'&&(!model.tff||model.m2))throw Error('scope');return model;};
 function cancel(){++epoch;subscription?.unsubscribe();subscription=undefined;out.replaceChildren();if(server)server.disabled=!consent.checked;}
 function reset(message){
  cancel();file.value='';file.disabled=!consent.checked;status.textContent=message;
 }
 consent.onchange=()=>reset(consent.checked?'이미 보관된 발표 문서 JSON을 선택하세요.':'개인 자료 연결 해제');
 clear.onclick=()=>reset('자료를 지웠습니다.');
 file.onchange=async()=>{
  cancel();const sequence=epoch;
  if(!consent.checked||!active()){reset('개인 자료 연결 해제');return;}
  const selected=file.files?.[0];
  if(!selected){status.textContent='자료 없음';return;}
  status.textContent='보관 문서 확인 중';
  try{
   if(selected.size<=0||selected.size>1000000)throw Error('size');
   const docs=JSON.parse(await selected.text());
   const model=scoped(await reviewStoredReleaseDisplay(docs,{family}));
   if(sequence!==epoch||!consent.checked||!active())return;
   renderStoredReleaseDisplay(out,model);
   status.textContent='로컬 보관값 대조 · 인증 및 원문 진위·최초 공개 시각 미확인 · 위험판단·예측·모델 연결 없음';
  }catch{
   if(sequence!==epoch)return;
   out.replaceChildren();status.textContent='자료를 표시할 수 없습니다. 승인된 '+(family==='tff'?'ES·NQ':'M2 및 ES·NQ')+' 보관 발표본 JSON의 범위와 형식을 확인하세요.';
  }
 };
 if(server)server.onclick=async()=>{
  if(!consent.checked||!active())return;
  reset('현재 TEST 계정의 보관 발표본 조회 중');
  const sequence=epoch;
  server.disabled=true;
  let owner=null;
  const isCurrent=()=>sequence===epoch&&consent.checked&&active();
  try{
   const client=await loadClient();
   if(!isCurrent())return;
   subscription=client.auth.onAuthStateChange((event,session)=>{
    if(sequence===epoch&&(event==='SIGNED_OUT'||(owner&&session?.user?.id!==owner)))reset('계정 변경 · 개인 자료 연결 해제');
   }).data.subscription;
   const model=scoped(await readServer(client,{family,isCurrent,onOwner:id=>{owner=id;}}));
   if(!isCurrent())return;
   renderStoredReleaseDisplay(out,model);
   status.textContent='본인 TEST 계정 보관값 대조 · 실제 최초 공개 시각 및 원문 진위 미확인 · 위험판단·예측·모델 연결 없음';
  }catch{
   if(sequence!==epoch)return;
   reset('기존 TEST 로그인 및 본인 보관 발표본을 확인할 수 없습니다. 새 로그인은 홈에서 직접 확인하거나 로컬 JSON을 사용하세요.');
  }finally{
   if(sequence===epoch)server.disabled=!consent.checked;
  }
 };
 if(scope){
  scope.addEventListener('pagehide',()=>{consent.checked=false;reset('개인 보관 자료 미연결');});
  scope.addEventListener('storage',event=>{if(event.key===null||['investlab_shared_data_auth_v1','investlab_shared_data_connection_v1'].includes(event.key))reset('계정·연결 변경 · 개인 자료 연결 해제');});
  scope.document.addEventListener('visibilitychange',()=>{if(scope.document.hidden)reset('화면 전환 · 개인 자료 연결 해제');});
  root.addEventListener('toggle',()=>{if(!root.open)reset('개인 보관 자료 미연결');});
 }
 reset('개인 보관 자료 미연결');
 return {deactivate(){consent.checked=false;reset('개인 보관 자료 미연결');}};
}
const root=typeof document==='undefined'?null:document.getElementById('storedReleaseReview');
if(root)mountStoredReleaseDisplay(root);
