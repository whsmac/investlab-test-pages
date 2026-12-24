import {attachExactKnowledgeLookup} from './knowledge-exact-lookup.mjs';
import {appendEventOpinionLink} from './phase2-event-opinion-link.mjs';
import {marketEventResearchLink,eventResearchNumber} from '../analysis/phase2-event-research-identity.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
// Read-only popup for validated local event anchors. No invented causal event, storage or acquisition.
import {buildEventAnchorLineage} from '../analysis/phase2-event-anchor-lineage.mjs';
const names={decline:'급락 후보',surge:'급등 후보',weekly_below:'주봉 하향 교차',weekly_above:'주봉 상향 교차'};
const add=(parent,tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n;};
export function showEventReferencePopup(ticker,events,packets=[],onChoose=null){
 if(!['NDX','SPX'].includes(ticker)||!Array.isArray(events)||!events.length)return;
 const old=document.getElementById('linkedEventPopup');if(old){if(old.open)old.close();old.remove();}
 const d=document.createElement('dialog');d.id='linkedEventPopup';d.setAttribute('aria-labelledby','linkedEventPopupTitle');d.style.cssText='width:min(92vw,560px);max-width:92vw;max-height:85vh;overflow:auto;box-sizing:border-box;background:#101b30;color:#edf3ff;border:1px solid #50617d;border-radius:10px;padding:14px;overflow-wrap:anywhere';
 const h=add(d,'h2',researchIndexLabel(ticker)+' · 연결 사건 후보 '+events.length+'건');h.id='linkedEventPopupTitle';h.style.cssText='font-size:1.15rem;margin:0 0 10px';
 add(d,'p','입력 연구자료의 관측 후보 · 실제 원인·최초 가용성·영구 사건 ID 미확인');
 const lineageNodes=new Map();for(const e of events){
  const article=add(d,'article');article.dataset.popupEventKey=e.key;article.style.cssText='border-top:1px solid #50617d;padding:8px 0';
  add(article,'h3',e.date+' · '+(names[e.kind]??'미분류 후보'));add(article,'p','확인일 '+e.confirmationDate+' · 입력 지수 '+(Number.isFinite(e.observed)?e.observed.toLocaleString('en-US',{maximumFractionDigits:2}):'미확보'));
  add(article,'p','사건 참조 '+e.key+' · 자료 기준 '+e.sourceAsOf);add(article,'p','사건 연구번호 (로컬): '+eventResearchNumber({ticker,id:e.id,date:e.date}));add(article,'p','출처 '+e.source);const evidence=add(article,'details');add(evidence,'summary','자료 버전 지문 (로컬 검토)');const state=add(evidence,'p','자료 버전 지문 확인 중');state.dataset.popupLineageKey=e.key;state.dataset.lineageState='pending';lineageNodes.set(e.key,state);
  if(events.length>1&&typeof onChoose==='function'){
   const choose=add(article,'button',e.number+'번 사건 상세 보기');
   choose.type='button';choose.dataset.chooseEvent=e.key;
   choose.style.cssText='display:block;min-height:44px;max-width:100%;margin:8px 0;font-size:17px';
   choose.onclick=()=>{
    if(!d.isConnected||!d.open)return;
    d.close();d.remove();onChoose(e.key);
   };
  }
  const link=add(article,'a','11번 상세 연구 조회');link.dataset.popupEventLink=e.key;link.href=marketEventResearchLink(ticker,e);link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';link.style.cssText='display:inline-flex;align-items:center;min-height:44px;color:#9bc9ff';attachExactKnowledgeLookup(appendEventOpinionLink(article,ticker,e));
 }
 const footer=add(d,'div');footer.style.cssText='position:sticky;bottom:0;background:#101b30;padding:6px 0;display:flex;justify-content:flex-end';const close=add(footer,'button','닫기');close.type='button';close.style.cssText='min-height:44px;min-width:70px';close.onclick=()=>{d.close();d.remove();};
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();close.focus({preventScroll:true});
 const latestDate=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
 buildEventAnchorLineage(packets,{latestDate,candidateKeys:[...lineageNodes.keys()]}).then(result=>{if(!d.open||!d.isConnected)return;const byKey=new Map(result.rows.map(r=>[r.candidateKey,r]));for(const [key,n] of lineageNodes){const r=byKey.get(key);if(!r){n.dataset.lineageState='unavailable';n.textContent='정확히 대응하는 입력 자료 미확보 · 영구 ID 미확인';continue;}n.dataset.lineageState='available';n.dataset.packetHash=r.packetHash;n.dataset.eventHash=r.eventHash;n.textContent='입력 자료 정규화 SHA-256 '+r.packetHash+' · 사건 내용 SHA-256 '+r.eventHash+' · 원자료 검증·영구 ID 아님';}}).catch(()=>{if(d.open&&d.isConnected)for(const n of lineageNodes.values()){n.dataset.lineageState='unavailable';n.textContent='자료 지문 확인 보류 · 영구 ID 미확인';}});
}
