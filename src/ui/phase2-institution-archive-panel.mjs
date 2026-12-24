import {ARCHIVE_FORMAT,reviewInstitutionArchive,appendInstitutionArchive} from '../analysis/phase2-institution-archive.mjs';
import {makeInstitutionCase} from '../analysis/institution-knowledge-case.mjs';
const $=id=>document.getElementById(id);
const section=$('institutionArchivePanel'),panel=section.querySelector(':scope > details');
const active=()=>!section.hidden&&panel.open;
const readJson=async f=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));
const empty=()=>({format:ARCHIVE_FORMAT,entries:[]});
const opts=()=>({consent:active()&&$('iaConsent').checked,asOf:new Date().toISOString()});
let packet=empty(),epoch=0,busy=false,notice='',page=0;
const pageSize=20;
const labels={'initial-supplied':'최초 확보 전망','declared-revision':'수정 전망 (입력 선언)','original-supplied':'최초 확보 13F','restatement-declared':'대체 개정 (입력 선언)','additional-declared':'추가 개정 (입력 선언)','unknown-amendment':'개정 유형 미확인'};
const line=(root,tag,text)=>{const e=document.createElement(tag);e.textContent=text;root.append(e);return e;};
const sizeLimit=8000000;
function show({focusPage=false}={}){
 const root=$('iaResults');root.replaceChildren();
 $('iaFile').disabled=busy||!opts().consent;$('iaExport').disabled=busy||!opts().consent||!packet.entries.length;
 $('iaStatus').textContent=(packet.entries.length?'보존 이력 '+packet.entries.length+'건 · 서버 저장 없음 · 독립 검증 없음':'보존자료 미연결')+notice;
 if(!opts().consent||!packet.entries.length)return;
 const r=reviewInstitutionArchive(packet,opts()),map=new Map(r.packet.entries.map(e=>[e.id,e]));
 const q=$('iaSearch').value.trim().toLowerCase(),kind=$('iaKind').value;
 const matches=e=>!q||[e.id,e.payload.id,e.payload.institution,e.payload.groupId,e.payload.cik,e.payload.accession].some(v=>String(v??'').toLowerCase().includes(q));
 const selected=r.roots.filter(g=>(!kind||kind===g.kind)&&g.versionIds.some(id=>matches(map.get(id))));
 const pages=Math.max(1,Math.ceil(selected.length/pageSize));
 page=Math.max(0,Math.min(page,pages-1));
 const start=page*pageSize,end=Math.min(start+pageSize,selected.length);
 const status=line(root,'p','조회 계보 '+selected.length+'개 · '+(selected.length?(start+1)+'~'+end+'번째 계보 전체 이력 표시':'일치 계보 없음'));
 status.dataset.archivePage='true';status.setAttribute('role','status');status.tabIndex=-1;
 if(pages>1){
  const nav=line(root,'div','');nav.className='buttons';
  for(const [text,delta,disabled] of [['이전 계보 20개',-1,page===0],['다음 계보 20개',1,page===pages-1]]){
   const button=line(nav,'button',text);button.type='button';button.disabled=disabled;button.style.minHeight='48px';
   button.onclick=()=>{page+=delta;show({focusPage:true});};
  }
 }
 for(const g of selected.slice(start,end)){
  const a=line(root,'article','');a.className='claim';
  const first=map.get(g.rootId);
  line(a,'h3',(g.kind==='statement'?first.payload.institution+' · '+first.payload.ticker:'13F · CIK '+first.payload.cik)+' · '+g.versionIds.length+'개 이력');
  line(a,'p','최초 확보 ID '+g.rootId+' · 최신 확보 ID '+g.latestSuppliedId+' · 완전한 발표/개정 이력 미확인');
  const linkage=r.statementLineageReview.find(x=>x.rootIds.includes(g.rootId));
  if(linkage){
   const status=line(a,'p','동일 비교 범위의 별도 계보 '+linkage.rootIds.length+'개 · '+linkage.rootIds.join(', ')+' · 동일 발표시각 중복 '+linkage.sameTimeSlots.length+'건 · 원문 연결 미확인, 자동 병합 없음');status.dataset.archiveLineage=g.rootId;
   for(const slot of linkage.sameTimeSlots)line(a,'p',slot.publishedAt+' · '+slot.entries.map(x=>x.archiveId+' (발표 '+x.statementId+')').join(', ')).dataset.archiveLineageSlot=slot.publishedAt;
  }
  for(const id of g.versionIds){
   const e=map.get(id),p=e.payload,d=line(a,'details','');
   line(d,'summary',labels[e.revisionType]+' · '+e.id);
   line(d,'p','선행 ID '+(e.previousId??'없음')+' · 기록 '+e.recordedAt+' · 연결 근거 '+e.reference);
   if(e.kind==='statement')line(d,'p','보존 기록 시각 (입력 선언) '+e.recordedAt+' · 최초 이용가능 시각 미확인 · 기록 시각과 발표 시각은 최초 가용성의 독립 증거가 아님').dataset.archiveAvailability='unknown';
   const preview=line(d,'details','');line(preview,'summary','비공개 연구 사례 내보내기 범위 확인');const c=makeInstitutionCase(packet,{...opts(),entryId:e.id}).packet.case;line(preview,'p','선택 ID '+c.archiveId+' · 최초 확보 ID '+c.rootId+' · 선행 ID '+(c.previousId??'없음')+' · 독립 원본 및 이용권한 미검증');line(preview,'p',c.kind==='statement'?'기관·지수·발표일·목표기간·수치 메타데이터만 포함 · 정성 원문, 원제목 및 자유텍스트 연결근거 제외':'CIK·공시번호·기준일·접수일·보고항목 수만 포함 · 개별 보유항목, 수량 및 평가액 제외');line(preview,'p','안전한 출처 주소 '+(c.sourceUrl?'포함':'제외')+' · 실제 공동 서버 전송 없음');
   const button=line(d,'button','비공개 연구 사례 파일 내보내기');button.type='button';button.dataset.caseEntry=e.id;button.disabled=busy;
   button.onclick=()=>{try{
    if(busy||!opts().consent)throw Error('자료 이용권한 확인 필요');
    const c=makeInstitutionCase(packet,{...opts(),entryId:e.id});
    const url=URL.createObjectURL(new Blob([JSON.stringify(c.packet)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='investlab-institution-case.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    notice=' · 연구 사례 파일 내보내기 요청 · 원본 보유항목 및 정성 원문 제외 · 지식센터에서 직접 등록';show();
   }catch(err){notice=' · 사례 내보내기 보류: '+err.message;show();}};

   if(e.kind==='statement'){
    line(d,'p','발표 '+p.publishedAt+' · 목표 '+p.target+' ('+p.precision+') · '+p.scenario+' · '+(p.value===null?'단일 목표 미제공':p.value)+(p.targetLow===undefined?'':' (원발표 범위 '+p.targetLow+' ~ '+p.targetHigh+')')+(p.unit==='return_pct'?'%':p.unit==='index_points'?' 포인트':''));
    line(d,'p','원본 후보 '+p.sourceUrl+' · '+p.sourceTitle);
   }else{
    line(d,'p',p.form+' · 기준 '+p.period+' · 접수 '+p.acceptedAt+' · 공시번호 '+p.accession);
    line(d,'p','원본 후보 '+p.sourceIndexUrl+' · 보고항목 '+p.holdings.length+'건 · 자동 병합 없음');
    const sub=line(d,'details','');line(sub,'summary','보고항목 조회 (최대 50개)');
    for(const row of p.holdings.slice(0,50))line(sub,'p',row.issuer+' · '+row.key[0]+' · 수량 '+row.quantity+' · USD '+row.valueUsd);
   }
  }
 }
 if(focusPage)status.focus();
}
function clear(){++epoch;packet=empty();busy=false;notice='';page=0;$('iaFile').value='';$('iaSearch').value='';$('iaKind').value='';show();}
$('iaConsent').onchange=clear;
function reset(){$('iaConsent').checked=false;clear();}
$('iaClear').onclick=reset;
function resetPage(){page=0;show();}
$('iaSearch').oninput=resetPage;$('iaKind').onchange=resetPage;
$('iaFile').onchange=async()=>{
 const token=++epoch;busy=true;notice='';show();
 try{
  const files=[...$('iaFile').files];if(!opts().consent||files.length!==1||!files[0].size||files[0].size>sizeLimit)throw Error('동의 및 8MB 이하 JSON 1개 필요');
  const raw=await readJson(files[0]);if(token!==epoch||!opts().consent)return;
  if(!raw||Object.keys(raw).length!==2||raw.format!==ARCHIVE_FORMAT||!Array.isArray(raw.entries))throw Error('보존 JSON 형식 오류');
  const candidate=appendInstitutionArchive(packet,raw.entries,opts());
  if(new Blob([JSON.stringify(candidate.packet)]).size>sizeLimit)throw Error('합친 자료 8MB 초과');
  packet=candidate.packet;notice=' · 추가 완료 (동일 재등록 '+candidate.duplicates+'건 제외)';
 }catch(e){if(token===epoch)notice=' · 추가 보류: '+e.message+' · 기존 이력 유지';}
 finally{if(token===epoch){busy=false;$('iaFile').value='';show();}}
};
$('iaExport').onclick=()=>{
 if(busy||!opts().consent||!packet.entries.length)return;
 const r=reviewInstitutionArchive(packet,opts()),url=URL.createObjectURL(new Blob([JSON.stringify(r.packet)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='investlab-institution-archive.json';document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
 notice=' · 내보내기 요청 (실제 파일 보관 여부는 PC에서 확인)';show();
};
function tab(){section.hidden=!['comparison','flows','collection'].includes($('institutionTab').value);if(section.hidden)reset();else show();}
$('institutionTab').addEventListener('change',tab);
new MutationObserver(records=>{if(!panel.open||records.some(r=>r.oldValue!==null))reset();else show();}).observe(panel,{attributes:true,attributeFilter:['open'],attributeOldValue:true});
new MutationObserver(records=>{if(section.hidden||records.some(r=>r.oldValue===null))reset();else show();}).observe(section,{attributes:true,attributeFilter:['hidden'],attributeOldValue:true});
window.addEventListener('pagehide',reset);tab();
