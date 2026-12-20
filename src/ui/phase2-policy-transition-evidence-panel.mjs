import {readTransitionEvidence,reviewTransitionEvidence} from '../analysis/phase2-policy-transition-evidence.mjs';
export function mountTransitionEvidence(root){
 const get=id=>root.querySelector('#'+id),consent=get('ptEvConsent'),file=get('ptEvFile'),status=get('ptEvStatus'),rows=get('ptEvRows'),details=get('ptEvDetail');
 let raw=null,event=null,epoch=0;
 const labels={statement:'FOMC 성명',minutes:'의사록',remarks:'발언',sep:'SEP', 'market-rate-path':'시장금리 경로',inflation:'물가',employment:'고용',credit:'신용'};
 const states={conflicting:'상충 선언', 'declared-support':'지지 선언','declared-counter':'반대 선언',neutral:'중립 선언',unavailable:'가용성 미확인',missing:'미확보'};
 const add=(p,t,s)=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
 const tr=(p,values)=>{const r=add(p,'tr','');for(const v of values)add(r,'td',String(v));};
 function render(){rows.replaceChildren();details.replaceChildren();status.textContent='정책 근거 자료 미연결';if(!event){status.textContent='선택 사건 없음';return;}if(!raw)return;
 try{const r=reviewTransitionEvidence(raw,event,{consent:consent.checked,asOf:new Date().toISOString()});status.textContent='사건 '+r.eventId+' · 최초 공개 '+r.cutoff+' 이전 가용 선언 근거만 · 원문/시각 독립 검증 전';
 for(const c of r.categories){tr(rows,[labels[c.category],states[c.status],c.supports,c.counter,c.neutral,c.excluded]);for(const v of c.eligible)tr(details,[labels[c.category],v.source,v.evidenceRef,v.publishedAt,v.availableAt,v.leadHours.toFixed(2),{supports:'지지',counter:'반대',neutral:'중립'}[v.assessment]]);}
 }catch(e){status.textContent='비교 보류: '+e.message;}}
 function reset(){++epoch;raw=null;consent.checked=false;file.disabled=true;file.value='';render();}
 consent.onchange=()=>{if(!consent.checked)reset();else file.disabled=false;};
 file.onchange=async()=>{const token=++epoch;raw=null;render();try{const f=file.files[0];if(!f||f.size>3000000||!consent.checked)throw Error('파일·이용조건 확인');const a=JSON.parse(await f.text());if(token!==epoch||!consent.checked)return;readTransitionEvidence(a,{consent:true});raw=a;render();}catch(e){if(token===epoch)status.textContent='등록 보류: '+e.message;}};
 get('ptEvClear').onclick=reset;
 return {select(e){event=e;render();},reset};
}
