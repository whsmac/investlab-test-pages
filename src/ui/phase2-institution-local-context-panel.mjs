import {mountOfficialSepContext} from './phase2-official-sep-context-panel.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
import {reviewInstitutionLocalContext} from '../analysis/phase2-institution-local-context.mjs';
export function mountInstitutionLocalContext(root){
 if(!root)return {setContexts(){}};
 const official=mountOfficialSepContext(root);
 const add=(p,t,txt='')=>{const n=document.createElement(t);n.textContent=txt;p.append(n);return n;};
 const panel=add(root,'details'),summary=add(panel,'summary','기관 전망 연구 참조 (로컬)');panel.style.overflowWrap='anywhere';
 add(panel,'p','기관 전망 이력에서 내보낸 비공개 사례 파일만 연결합니다. 화면의 동일 지수와 기준일 UTC 시작 이전의 발표·보존 기록만 표시합니다. 실제 당시 최초 가용성·출처·권리 독립 검증 및 모델 반영은 하지 않습니다.');
 const label=add(panel,'label',' 자료 이용조건 확인'),consent=document.createElement('input');consent.type='checkbox';consent.dataset.icConsent='';label.prepend(consent);
 const fileLabel=add(panel,'label','기관 사례 JSON '),file=add(fileLabel,'input');file.type='file';file.accept='.json,application/json';file.disabled=true;file.style.maxWidth='100%';file.dataset.icFile='';
 const status=add(panel,'p','자료 미연결');status.setAttribute('role','status');status.dataset.icStatus='';const out=add(panel,'div');out.dataset.icOutput='';
 let packet=null,contexts=[],epoch=0;
 function render(){out.replaceChildren();if(!packet||!consent.checked){status.textContent='자료 미연결';return;}try{
  const r=reviewInstitutionLocalContext(packet,contexts,{consent:true,asOf:new Date().toISOString()});
  const labels={'no-context':'시세·시나리오 또는 사건 기준 없음','ticker-mismatch':'현재 지수와 다른 기관 사례 · 표시 보류','no-index-statement':'지수 전망 식별 없는 자료 · 표시 보류','after-cutoff':'기준일 이후 또는 같은 날 발표/보존 · 표시 보류','local-reference-only':'동일 지수 및 선언 기준일 이전 로컬 참조 · 실제 당시 가용성 미검증'};
  status.textContent=labels[r.status];if(!r.reference)return;const x=r.reference;
  add(out,'p',researchIndexLabel(x.ticker)+' · 기준 '+x.date+' · 기관 '+x.institution);add(out,'p','기관 기록 '+x.archiveId+' · 최초 '+x.rootId+' · 발표 '+x.publishedAt+' · 보존 '+x.recordedAt);add(out,'p','목표 '+x.target+' ('+x.precision+') · '+x.scenario+' · '+(x.value===null?'정성 원문 제외':x.value+' '+x.unit));add(out,'p','출처 선언 '+(x.sourceUrl||'미확보')+' · 예측, 위험점수 또는 경보에 사용하지 않음');
 }catch(e){status.textContent='기관 사례 검토 보류: '+e.message;}}
 consent.onchange=()=>{++epoch;packet=null;file.value='';file.disabled=!consent.checked;render();};
 file.onchange=async()=>{const n=++epoch;packet=null;render();try{const f=file.files[0];if(!consent.checked||!f||f.size>20000)throw Error('개인 사례 파일 및 이용조건 확인');const candidate=JSON.parse(await f.text());if(n!==epoch||!consent.checked)return;packet=candidate;render();}catch(e){if(n===epoch)status.textContent='기관 사례 검토 보류: '+e.message;}finally{if(n===epoch)file.value='';}};
 return {setContexts(next){contexts=next.map(x=>({...x}));official.setContexts(contexts);render();}};
}
