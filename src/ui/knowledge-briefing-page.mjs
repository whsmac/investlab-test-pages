import {mountPrivateReportMarketReferences} from './private-report-market-reference-panel.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
import {readVault,decryptKnowledge} from '../analysis/knowledge-vault.mjs';
import {restoreBackup,MAX_BACKUP_BYTES} from '../analysis/knowledge-backup.mjs';
import {TOPICS,TICKERS} from '../analysis/knowledge-drafts.mjs';
import {buildBriefing,exportBriefing} from '../analysis/knowledge-briefing.mjs';
import {setEvidenceReport,setEvidenceArchiveSource} from './briefing-evidence-panel.mjs';
const $=id=>document.getElementById('brief-'+id),names={liquidity:'통화량·유동성',rates:'금리',credit:'신용·부채',earnings:'기업실적·CAPEX',market:'시장',technology:'기술',other:'기타',news:'뉴스',video:'영상',post:'게시물',question:'질문',idea:'아이디어',ai_response:'AI 답변',research_note:'연구노트'};
const privateMarket=mountPrivateReportMarketReferences($('summary').parentElement);
let records=null,report=null,token=0,loading=false;
let source=null,currentSourceChanged=false;
const sourceLabels={backup:'본인 JSON 백업 기반',vault:'암호화 보관함 기반',current:'현재 탭 기록 연결본'};
function setRecords(next,kind=null){
 privateMarket.reset();records=next;source=kind;currentSourceChanged=false;
 setEvidenceArchiveSource(next);
}
function showSourceStatus(){
 $('status').textContent=report.start+' ~ '+report.end+' (한국시간) · '+sourceLabels[source]
  +(currentSourceChanged?' · 현재 탭 기록 변경됨 — 다시 조회하면 최신 기록을 연결합니다.':'')
  +' · 출처와 내용 미검증';
}
function controls(){const allowed=$('ownConsent').checked;$('backup').disabled=!allowed;$('briefVaultPass').disabled=!allowed||loading;$('briefVaultOpen').disabled=!allowed||loading;}
function revoke(){++token;loading=false;setRecords(null);$('briefVaultPass').value='';$('backup').value='';controls();render();}
function opt(id,k,label){const o=document.createElement('option');o.value=k;o.textContent=label;$(id).append(o);}
for(const t of TOPICS)opt('topic',t,names[t]);for(const t of TICKERS)opt('ticker',t,researchIndexLabel(t));
$('end').value=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
function clear(){setEvidenceReport(null);privateMarket.setReport(null);report=null;$('output').hidden=true;$('download').disabled=true;$('exportConsent').checked=false;for(const id of ['news','research','undated','expired','futurePublication','agenda','duplicates','topicCounts'])$(id).replaceChildren();}
function para(root,s){const p=document.createElement('p');p.textContent=s;root.append(p);}
function renderEntries(id,rows){const root=$(id);if(!rows.length){para(root,'선택 조건의 해당 자료 없음');return;}for(const r of rows){const a=document.createElement('article');a.className='claim';const h=document.createElement('h3');h.textContent=r.title;const d=document.createElement('details'),s=document.createElement('summary');s.textContent='원문·근거·반론 (비공개 미검증)';d.append(s);para(d,[r.body,'출처: '+(r.sourceUrl||'미입력'),'작성자: '+(r.author||'미입력'),'관측일: '+(r.observedDate||'미확인'),'근거: '+(r.evidence||'미입력'),'반론: '+(r.counterargument||'미입력'),r.relatedTitle?'관련 원본: '+r.relatedTitle:''].filter(Boolean).join('\n'));d.className='kc-detail';a.append(h);para(a,[names[r.kind],names[r.topic],r.tickers.map(researchIndexLabel).join(', '),'v'+r.version,'발표 '+(r.publishedDate||'미확인'),'등록/수정 '+r.registeredDate,'미검증'].filter(Boolean).join(' · '));a.append(d);root.append(a);}}
function render(){clear();if(records===null){$('status').textContent='개인 자료 미연결 · 실제 뉴스 검색 결과가 0건이라는 뜻이 아닙니다.';return;}
 try{report=buildBriefing(records,{end:$('end').value,period:$('period').value,basis:$('basis').value,topic:$('topic').value,ticker:$('ticker').value});
 showSourceStatus();$('summary').textContent='뉴스·영상·게시물 '+report.sections.news.length+'개 / 연구자료 '+report.sections.research.length+'개 / 기간 이후 버전 제외 '+report.futureVersionCount+'개';
 for(const [id,rows] of Object.entries(report.sections))renderEntries(id,rows);
 for(const r of report.topicCounts)para($('topicCounts'),names[r.topic]+' '+r.count+'개');
 for(const a of report.agenda)para($('agenda'),a.title+' · v'+a.version+'\n'+[a.question?'질문: '+a.question:'',a.verification?'검증과제: '+a.verification:'',a.counterargument?'반론: '+a.counterargument:''].filter(Boolean).join('\n'));if(!report.agenda.length)para($('agenda'),'선택 기간의 검증과제 없음');
 for(const d of report.duplicateSourceCandidates)para($('duplicates'),d.sourceUrl+' · '+d.items.length+'개 자료 (중복 후보, 삭제하지 않음)');if(!report.duplicateSourceCandidates.length)para($('duplicates'),'동일 URL 중복 후보 없음');
 setEvidenceReport(report);$('output').hidden=false;privateMarket.setReport(report);
 }catch(e){$('status').textContent=e.message;}
}
$('ownConsent').onchange=()=>{if(!$('ownConsent').checked)revoke();else controls();};
$('backup').onchange=async()=>{const current=++token;loading=false;$('briefVaultPass').value='';controls();setRecords(null);render();try{const f=$('backup').files[0];if(!$('ownConsent').checked||!f||f.size>MAX_BACKUP_BYTES)throw Error('본인 백업 및 파일 크기 확인 필요');const raw=await f.text();if(current!==token||!$('ownConsent').checked)return;setRecords(restoreBackup(raw,[],{consent:true}),'backup');render();}catch(e){if(current===token){setRecords(null);clear();$('status').textContent=e.message;}}finally{if(current===token)$('backup').value='';}};
$('briefVaultOpen').onclick=async()=>{
 if(loading||!$('ownConsent').checked)return;
 const current=++token,pass=$('briefVaultPass').value;$('briefVaultPass').value='';$('backup').value='';setRecords(null);render();
 loading=true;controls();$('status').textContent='개인 보관함 읽는 중 · 서버 전송 없음';
 try{const raw=readVault();if(!raw)throw Error('보관함 없음');const data=await decryptKnowledge(raw,pass);if(current!==token||!$('ownConsent').checked)return;
 if(readVault()!==raw)throw Error('보관함 변경');setRecords(data,'vault');render();
 }catch{if(current===token){setRecords(null);clear();$('status').textContent='보관함 없음·변경 또는 암호 확인 필요 · 다시 시도하세요.';}}
 finally{if(current===token){loading=false;controls();}}
};
for(const id of ['end','period','basis','topic','ticker'])$(id).onchange=render;
$('exportConsent').onchange=()=>{$('download').disabled=!report||!$('exportConsent').checked;};
$('download').onclick=()=>{try{const raw=exportBriefing(report,{consent:$('exportConsent').checked,marketReferences:privateMarket.exportSelection(),referenceConsent:true,asOf:new Date().toISOString()}),url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='INVESTLAB-private-briefing-'+report.end+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){$('status').textContent=e.message;}};
render();

// Explicitly connect current private draft records; no cross-page copy, network or storage.
export function connectCurrentBriefing(next){
 if(!Array.isArray(next))throw Error('연구자료 형식 오류');
 ++token;loading=false;$('backup').value='';$('briefVaultPass').value='';$('ownConsent').checked=false;controls();
 setRecords(next,'current');render();
}
// The knowledge editor uses immutable record arrays. A changed array does not
// silently replace an explicitly connected snapshot or erase its local review.
export function refreshCurrentBriefingSource(next){
 if(source!=='current'||records===next||currentSourceChanged)return;
 currentSourceChanged=true;
 if(report&&!$('output').hidden)showSourceStatus();
}
export function clearCurrentBriefing(){
 $('ownConsent').checked=false;revoke();
}
$('clearCurrent').onclick=clearCurrentBriefing;
// Expose controls only after module initialization and all handlers are attached.
$('ownConsent').checked=false;$('ownConsent').disabled=false;controls();
