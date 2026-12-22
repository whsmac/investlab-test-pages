import {readTransitionEvidence,reviewTransitionEvidence} from '../analysis/phase2-policy-transition-evidence.mjs';
export function mountTransitionEvidence(root){
 const get=id=>root.querySelector('#'+id),consent=get('ptEvConsent'),file=get('ptEvFile'),status=get('ptEvStatus'),rows=get('ptEvRows'),details=get('ptEvDetail');
 let raw=null,event=null,epoch=0;
 const labels={statement:'FOMC 성명',minutes:'의사록',remarks:'발언',sep:'SEP', 'market-rate-path':'시장금리 경로',inflation:'물가',employment:'고용',credit:'신용'};
 const states={conflicting:'상충 선언', 'declared-support':'지지 선언','declared-counter':'반대 선언',neutral:'중립 선언',unavailable:'가용성 미확인',missing:'미확보'};
 const add=(p,t,s)=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
 const tr=(p,values)=>{const r=add(p,'tr','');for(const v of values)add(r,'td',String(v));};
 const flow=document.createElement('section');flow.id='ptEvFlow';status.after(flow);
 function showSequence(c){
  const s=c.sequence;
  if(!s.points.length)return;
  const box=add(flow,'details','');
  add(box,'summary',labels[c.category]+' · 가용 시점 '+s.points.length+'개 · 동시 상충 '+s.simultaneous+'회 · 연속 시점 방향 반전 '+s.reversals+'회');
  const prior=c.beforeDecision;
  if(c.sourceChanges===null)add(box,'p','결정 시각이 미확인 상태이거나 최초 공개보다 앞서지 않아 출처별 비교를 보류합니다.');
  else{
   const meaning={added:'결정 이후 새 출처','unchanged-input':'추가 자료 없음',ambiguous:'중립·상충 포함',same:'같은 방향',opposite:'두 시점 방향 반대'};
   const describe=p=>p?p.at+' '+({supports:'지지',counter:'반대',neutral:'중립',conflicting:'상충'})[p.state]:'없음';
   add(box,'p','출처별 마지막 가용 근거를 결정 직전과 최초 공개 직전 순으로 비교합니다.');
   for(const item of c.sourceChanges)add(box,'p',item.source+' · '+meaning[item.change]+' · '+describe(item.before)+' → '+describe(item.latest));
  }
  add(box,'p',prior?'최초 공개 전 자료 중 실제 결정 전 '+prior.points.length+'개 시점 · 반전 '+prior.reversals+'회':'실제 결정 시각 미확인 · 결정 전 여부 보류');
  add(box,'p','같은 시각은 한 묶음입니다. 중립과 상충을 건너뛰어 반전을 세지 않습니다. 서로 다른 출처가 포함될 수 있습니다.');
  const list=add(box,'ol','');
  for(const point of s.points){
   const phase={before:'결정 전','at-or-after':'결정 시각 또는 이후',unknown:'결정 시각 미확인'}[point.decisionPhase];
   const label={supports:'지지',counter:'반대',neutral:'중립',conflicting:'상충'}[point.state];
   add(list,'li',point.at+' · '+phase+' · '+label+(point.reversal?' · 방향 반전':''));
  }
 }
 function render(){flow.replaceChildren();rows.replaceChildren();details.replaceChildren();status.textContent='정책 근거 자료 미연결';if(!event){status.textContent='선택 사건 없음';return;}if(!raw)return;
 try{const r=reviewTransitionEvidence(raw,event,{consent:consent.checked,asOf:new Date().toISOString()});status.textContent='사건 '+r.eventId+' · 최초 공개 '+r.cutoff+' 이전 가용 선언 근거만 · 원문/시각 독립 검증 전';
 for(const c of r.categories){showSequence(c);tr(rows,[labels[c.category],states[c.status],c.supports,c.counter,c.neutral,c.excluded]);for(const v of c.eligible)tr(details,[labels[c.category],v.source,v.evidenceRef,v.publishedAt,v.availableAt,v.leadHours.toFixed(2),{supports:'지지',counter:'반대',neutral:'중립'}[v.assessment]]);}
 }catch(e){status.textContent='비교 보류: '+e.message;}}
 function reset(){++epoch;raw=null;consent.checked=false;file.disabled=true;file.value='';render();}
 consent.onchange=()=>{if(!consent.checked)reset();else file.disabled=false;};
 file.onchange=async()=>{const token=++epoch;raw=null;render();try{const f=file.files[0];if(!f||f.size>3000000||!consent.checked)throw Error('파일·이용조건 확인');const a=JSON.parse(await f.text());if(token!==epoch||!consent.checked)return;readTransitionEvidence(a,{consent:true});raw=a;render();}catch(e){if(token===epoch)status.textContent='등록 보류: '+e.message;}};
 get('ptEvClear').onclick=reset;
 return {select(e){event=e;render();},reset};
}
