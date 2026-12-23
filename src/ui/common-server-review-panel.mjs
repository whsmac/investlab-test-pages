import {appendNoticeLink,renderWarningSummary,renderGeneralHeadlines} from './common-warning-summary.mjs';
// D9 candidate UI: explicitly mounted with an existing authenticated client.
// No automatic connection, no demo fallback, no storage, mail or delivery scheduler.
import {createCommonReviewSession} from '../sync/common-review-session.mjs';
export function mountCommonServerReview(root,{client,enabled=false,expectedUserId,isCurrent}={}){
 if(enabled!==true)throw Error('서버 화면 연결 승인 필요');
 if(!root||typeof isCurrent!=='function')throw Error('화면 또는 세션 확인 필요');
 const doc=root.ownerDocument,el=(tag,t)=>{const n=doc.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
 let closed=false,busy=false,session=null,revision=0;
 const heading=el('h2','공동 서비스 · 서버 검토'),note=el('p','검토용 연결 · 시장 전망 검증 및 실제 이메일 발송은 비활성입니다.');
 const status=el('p','서버 연결 확인 필요');status.setAttribute('role','status');
 const general=el('section');general.hidden=true;
 const active=el('section');active.hidden=true;
 const output=el('section'),controls=el('div'),buttons=[];
 function clear(){if(closed)return;closed=true;revision++;root.replaceChildren(el('p','연결 종료 · 표시 자료 삭제 · 다시 로그인 및 연결 확인 필요'));}
 function close(){clear();session?.close();}
 function button(label,fn,parent=controls){const b=el('button',label);b.type='button';b.onclick=fn;parent.append(b);buttons.push(b);return b;}
 function row(title,body,meta){const a=el('article');a.append(el('h3',title),el('p',body),el('p',meta));output.append(a);return a;}
 async function run(work,render){
  if(closed||busy)return;
  if(!isCurrent()){close();return;}
  busy=true;const g=++revision;output.replaceChildren();for(let i=buttons.length-1;i>=0;i--){if(!controls.contains?.(buttons[i])&&typeof controls.contains==='function')buttons.splice(i,1);}status.textContent='서버 확인 중';for(const b of buttons)b.disabled=true;
  try{const data=await work();if(closed||g!==revision)return;if(!isCurrent()){close();return;}render(data);status.textContent='서버 검토 응답 확인 · 실제 발송 없음';}
  catch{close();}
  finally{busy=false;if(!closed)for(const b of buttons)b.disabled=false;}
 }
 const kind=el('select');kind.setAttribute('aria-label','보고서 종류');
 for(const [v,t] of [['','전체'],['daily','일간'],['weekly','주간'],['monthly','월간'],['custom','직접 기간']]){const o=el('option',t);o.value=v;kind.append(o);}
 const from=el('input'),to=el('input'),query=el('input');from.type=to.type='date';query.type='search';query.maxLength=200;
 from.setAttribute('aria-label','시작일');to.setAttribute('aria-label','종료일');query.setAttribute('aria-label','검색어');
 controls.append(kind,from,to,query);
 function showAlerts(v){
  renderWarningSummary(active,v);renderGeneralHeadlines(general,v);
  output.append(el('p','미확인 '+v.unreadCount+'건 · 자동 팝업 비활성'));
  for(const n of v.latest){
   const a=row(n.title,n.body,n.publishedAt+' · v'+n.version+' · '+(n.status==='active'?'활성':'해소'));
   appendNoticeLink(a,n);
   button('개별 열람 확인',()=>run(async()=>{
    await session.authority.read(expectedUserId,n.id,n.version);
    if(closed||!isCurrent())throw Error('알림 연결 종료');
    return session.previewAlerts();
   },showAlerts),a);
  }
  if(!v.latest.length)output.append(el('p','조회된 알림 없음'));
 }
 function alerts(){return run(()=>session.previewAlerts(),showAlerts);}
 button('알림 조회',alerts);
 button('보고서 조회',()=>run(()=>session.reports({kind:kind.value||null,from:from.value||null,to:to.value||null,query:query.value,limit:20}),rows=>{for(const r of rows)row(r.title,r.body,r.period_start+' ~ '+r.period_end+' · v'+r.version+' · '+r.reviewed_at+' · 최신 전망 자료 부족');if(!rows.length)output.append(el('p','조회된 보고서 없음'));}));
 // Personal state is fetched only for the current bounded search result, never inferred.
 const stateFilter=el('select');stateFilter.setAttribute('aria-label','공동자료 표시 범위');
 for(const [v,t] of [['all','전체 자료'],['saved','관심자료'],['unread','미열람 자료']]){const o=el('option',t);o.value=v;stateFilter.append(o);}stateFilter.value='all';controls.append(stateFilter);
 const PAGE_SIZE=20;
 async function sharedResults(q,mode,offset=0){
  const fetched=await session.filteredShared({query:q,mode,limit:PAGE_SIZE+1,offset});
  const rows=fetched.slice(0,PAGE_SIZE);
  if(!rows.length&&offset>0)return sharedResults(q,mode,Math.max(0,offset-PAGE_SIZE));
  const states=rows.length?await session.personalStates(rows.map(r=>r.id)):[];
  return {rows,states,q,mode,offset,hasNext:fetched.length>PAGE_SIZE&&offset<100000};
 }
 function showShared({rows,states,q,mode,offset,hasNext}){
  const byId=new Map(states.map(s=>[s.entry_id,s]));
  output.append(el('p','전체 공동자료 검색 · '+(Math.floor(offset/PAGE_SIZE)+1)+'페이지 · '+rows.length+'건'));
  const visible=rows.filter(r=>mode==='saved'?byId.get(r.id).saved:mode==='unread'?!byId.get(r.id).has_read:true);
  for(const r of visible){
   const s=byId.get(r.id),a=row(r.title||'제목 없음',r.body,r.created_at+' · 원본 연결 '+r.parent_ids.length+'건 · '+(s.has_read?'열람 완료':'미열람')+' · '+(s.saved?'관심자료':'관심 미등록'));
   button(s.saved?'관심자료 해제':'관심자료 등록',()=>run(async()=>{await session.setInterest(r.id,!s.saved);return sharedResults(q,mode,offset);},showShared),a);
   if(!s.has_read)button('열람 확인',()=>run(async()=>{await session.markSharedRead(r.id);return sharedResults(q,mode,offset);},showShared),a);
   button('자료 열람',()=>run(async()=>{const requestId=globalThis.crypto.randomUUID();await session.recordSharedView(r.id,requestId);return session.sharedActivity(r.id);},m=>showActivity(r,m,q,mode,offset)),a);
   button('연구활동 통계',()=>run(()=>session.sharedActivity(r.id),m=>showActivity(r,m,q,mode,offset)),a);
  }
  if(!visible.length)output.append(el('p',mode==='all'?'조회된 공동자료 없음':'현재 검색 범위에 해당 자료 없음'));
  const nav=el('div');output.append(nav);
  if(offset>0)button('이전 페이지',()=>run(()=>sharedResults(q,mode,offset-PAGE_SIZE),showShared),nav);
  if(hasNext)button('다음 페이지',()=>run(()=>sharedResults(q,mode,offset+PAGE_SIZE),showShared),nav);
 }
 function showActivity(r,m,q,mode,offset){
  const a=row(r.title||'제목 없음',r.body,'공동 연구활동 집계 · 투자 중요도와 별개');
  a.append(el('p','조회수 '+m.viewCount+'회 · 고유 열람자 '+m.uniqueReaders+'명'),el('p','피드백 '+m.feedbackCount+'건 · 토론 참여자 '+m.discussionParticipants+'명'),el('p','파생 연구자료 '+m.derivedCount+'건 · 연구 중요도 미평가'),el('p','소규모 회원 집단에서는 합계로 열람 여부를 추정할 수 있습니다. 검토용 통계이며 시장예측에 자동 반영하지 않습니다.'));
  button('원본 자료 조회',()=>openLinks(r,'parents',0,q,mode,offset),a);
  button('후속 연구 조회',()=>openLinks(r,'children',0,q,mode,offset),a);
  button('목록으로 돌아가기',()=>run(()=>sharedResults(q,mode,offset),showShared),a);
 }
 const linkKinds={research:'연구자료',feedback:'의견·답글',derived:'파생 연구자료',ai_answer:'AI 답변'};
 function openLinks(r,direction,pageOffset,q,mode,offset){
  return run(()=>session.linkedShared(r,{direction,limit:PAGE_SIZE+1,offset:pageOffset}),items=>{
   row(r.title||'제목 없음','',direction==='parents'?'직접 원본 자료':'직접 후속 연구자료');
   output.append(el('p',(Math.floor(pageOffset/PAGE_SIZE)+1)+'페이지 · 직접 연결만 표시'));
   for(const item of items.slice(0,PAGE_SIZE)){
    const a=row(item.title||'제목 없음',item.body.slice(0,200),linkKinds[item.entry_kind]+' · '+item.created_at);
    button('연결자료 열람',()=>run(async()=>{await session.recordSharedView(item.id,globalThis.crypto.randomUUID());return session.sharedActivity(item.id);},m=>showActivity(item,m,q,mode,offset)),a);
   }
   if(!items.length)output.append(el('p','직접 연결된 자료 없음'));
   if(pageOffset>0)button('이전 연결 페이지',()=>openLinks(r,direction,pageOffset-PAGE_SIZE,q,mode,offset),output);
   if(items.length>PAGE_SIZE&&pageOffset<100000)button('다음 연결 페이지',()=>openLinks(r,direction,pageOffset+PAGE_SIZE,q,mode,offset),output);
   button('선택 자료로 돌아가기',()=>run(()=>session.sharedActivity(r.id),m=>showActivity(r,m,q,mode,offset)),output);
   button('목록으로 돌아가기',()=>run(()=>sharedResults(q,mode,offset),showShared),output);
  });
 }
 function searchShared(){const q=query.value,mode=stateFilter.value;return run(()=>sharedResults(q,mode,0),showShared);}
 button('공동자료 조회',searchShared);

 function preference(p){output.append(el('p',p.optedIn?'주간 수신 동의 기록 있음 · 실제 발송 비활성':'주간 수신 미동의 · 실제 발송 비활성'));const choice=el('input');choice.type='checkbox';const label=el('label','변경 내용을 확인했습니다 ');label.append(choice);output.append(label);button(p.optedIn?'수신 동의 해지 저장':'수신 동의 저장',()=>{if(!choice.checked){status.textContent='변경 확인을 선택해 주세요';return;}return run(()=>session.setPreference(!p.optedIn,{confirmed:true}),preference);},output);}
 button('본인 수신 설정 조회',()=>run(()=>session.getPreference(),preference));
 button('연결 종료',close);
 root.replaceChildren(heading,note,status,active,general,controls,output);
 try{session=createCommonReviewSession(client,{enabled:true,expectedUserId,isCurrent:()=>!closed&&isCurrent()===true,onInvalidate:clear});if(closed)session.close();}catch(e){clear();throw e;}
 return Object.freeze({close});
}
