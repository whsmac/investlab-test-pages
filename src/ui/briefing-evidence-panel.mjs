import {SOURCES,SIGNALS,CLAIMS,DIRECTIONS,activeEntries,sourceCandidate,annotate,recurringSignals,sharePreview,canDeclareOutcome,kstDay} from '../analysis/briefing-evidence.mjs';
import {outcomeHistory,emptyArchive,makeBatch,appendBatch,importArchive,exportArchive,comparePrior,MAX_ARCHIVE_BYTES} from '../analysis/briefing-review-archive.mjs';
import {lineageGroups} from '../analysis/briefing-source-lineage.mjs';
import {drawCompoundTimeline} from './briefing-compound-chart.mjs';
import {compoundSignals} from '../analysis/briefing-compound-signals.mjs';
import {setEventResearchSource} from './event-claim-context-panel.mjs';
const $=id=>document.getElementById('brief-'+id);
const labels={official_release:'공식 발표 후보',reported_fact:'언론 보도',expert_opinion:'전문가 의견',personal_claim:'개인 주장',ai_interpretation:'AI 해석',unknown:'미확인',risk_increase:'위험 증가 주장',risk_ease:'위험 완화 주장',mixed:'혼재',money_growth:'통화량 변화',funding_stress:'자금조달 압박',policy_tightening:'긴축',yield_pressure:'금리 압박',lending_standards:'대출 심사기준',delinquency:'연체',refinancing:'차환',profit_pressure:'기업이익 압박',capex_funding:'CAPEX 자금조달',valuation:'밸류에이션',volatility:'변동성',demand:'수요',capacity:'공급능력',other:'기타'};
let report=null,annotations={},archive=emptyArchive(),archiveRecords=null,epoch=0,busy=false;
function archiveControls(){const ready=!!report&&!!archiveRecords&&!busy;$('saveReview').disabled=!ready||!Object.keys(annotations).length;$('compareReview').disabled=!ready||!archive.batches.length||!Object.keys(annotations).length;$('reviewFile').disabled=!ready||!$('reviewImportConsent').checked;$('downloadReview').disabled=!ready||!archive.batches.length||!$('reviewExportConsent').checked;$('compoundRun').disabled=!ready||(!archive.batches.length&&!Object.keys(annotations).length);$('archiveCount').textContent='현재 탭 검토 묶음 '+archive.batches.length+'개';}
function clearCompound(){$('compoundResult').replaceChildren();$('compoundStatus').textContent='분석 전 · 자료 및 기간 조건을 확인하세요.';}
function clearComparison(){$('priorClaims').replaceChildren();clearCompound();}
export function setEvidenceArchiveSource(records){epoch++;busy=false;archiveRecords=records;archive=emptyArchive();setEventResearchSource(records,archive);$('reviewImportConsent').checked=false;$('reviewExportConsent').checked=false;$('reviewFile').value='';$('archiveStatus').textContent='검토기록 미연결';clearComparison();renderStoredOutcomes();archiveControls();}
function option(root,value,label){const o=document.createElement('option');o.value=value;o.textContent=label;root.append(o);}
for(const s of SOURCES){const li=document.createElement('li'),a=document.createElement('a');a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=s.name;li.append(a);$('sourceDirectory').append(li);}
for(const x of CLAIMS)option($('claimType'),x,labels[x]);for(const x of DIRECTIONS)option($('direction'),x,labels[x]);
function invalidatePreview(){$('shareResult').textContent='';$('shareConsent').checked=false;}
function selected(){return report?activeEntries(report).find(r=>r.id+'|'+r.version===$('reviewEntry').value):null;}
const relationLabels={same_url:'동일 문서 URL 후보',declared_origin:'사용자 지정 공통 원출처',ai_derivative:'AI 원본 연결',shared_ai_parent:'같은 버전의 AI 원자료 참조',same_record:'동일 자료의 다른 버전'};
function renderLineage(){const root=$('lineageGroups');root.replaceChildren();if(!report)return;const rows=activeEntries(report).filter(r=>annotations[r.id+'|'+r.version]).map(entry=>({entry,annotation:annotations[entry.id+'|'+entry.version]}));const x=lineageGroups(rows);for(const g of x.groups){const a=document.createElement('article'),h=document.createElement('h3');h.textContent=g.status==='related_candidate'?'관련 출처 후보 묶음 · '+g.members.length+'개':'원출처 관계 미확인 · 1개';a.append(h);for(const m of g.members){const p=document.createElement('p');p.textContent=m.title+' · '+labels[m.direction]+(m.derived?' · AI 파생 해석':'')+(m.originUrl?' · 지정 원출처: '+m.originUrl:'');a.append(p);drawReferences(a,m,g.members);}for(const l of g.links){const p=document.createElement('p');p.textContent=g.members.find(m=>m.key===l.from).title+' ↔ '+g.members.find(m=>m.key===l.to).title+' · '+l.reasons.map(r=>relationLabels[r]).join(' / ');a.append(p);}if(g.conflictingDirections){const p=document.createElement('p');p.textContent='상반된 해석 유지';a.append(p);}root.append(a);}if(rows.length){const p=document.createElement('p');p.textContent='독립 증거 수: 미확인 · 묶음 수는 독립 출처 수가 아님';root.append(p);}}
function renderStoredOutcomes(){
 const root=$('storedOutcomes');root.replaceChildren();const r=selected();if(!r)return;
 const source=archiveRecords?.find(v=>v.id===r.id&&v.version===r.version);
 if(!source)return;
 for(const o of outcomeHistory(archive,source)){
  const article=document.createElement('article');
  article.style.overflowWrap='anywhere';
  const line=text=>{const p=document.createElement('p');p.textContent=text;article.append(p);};
  const a=o.initial;
  line('v'+r.version+' · 관측 '+o.observedDate+' · 검토일 '+kstDay(o.times[0])+' · '+o.sourceUrl+' · '+o.summary+' · 사용자 입력 / 독립 검증 전');
  if(o.wordingCount>1)line('같은 출처·관측일에 서로 다른 결과 요약 '+o.wordingCount+'개 · 수정 여부와 대표 결과 판단 보류');
  line('동일 결과 기록 '+o.times.length+'건 · 관측 전 검토 '+o.priorCount+'건 · 당일 검토 '+o.sameDay+'건 (선후 미확인)');
  line('결과 기록 시각 · 최초 '+o.times[0]+' · 최근 '+o.times.at(-1));
  if(a){
   line('관측 전 최초 분류 · '+kstDay(a.at)+' · '+labels[a.claim]+' · '+labels[a.signal]+' · '+labels[a.direction]);
   line('근거 출처 · '+(a.originUrl||r.sourceUrl||'미확인'));
  }else line(o.conflict?'최초 검토 시각의 분류가 서로 달라 대조 보류':'관측 전 검토 기록 없음 · 사전 판단 대조 보류');
  root.append(article);
 }
}
function resetOutcome(r,prior){
 $('outcomeFields').hidden=!canDeclareOutcome(r);$('outcomeConsent').checked=!!prior?.outcome;
 $('outcomeDate').value=prior?.outcome?.observedDate??'';$('outcomeDate').max=kstDay();
 $('outcomeSource').value=prior?.outcome?.sourceUrl??'';$('outcomeSummary').value=prior?.outcome?.summary??'';
 $('outcomeInputs').disabled=!$('outcomeConsent').checked;renderStoredOutcomes();
}
$('outcomeConsent').onchange=()=>{$('outcomeInputs').disabled=!$('outcomeConsent').checked;if(!$('outcomeConsent').checked){$('outcomeDate').value='';$('outcomeSource').value='';$('outcomeSummary').value='';}};
function outcomeInput(){
 if(!$('outcomeConsent').checked||!canDeclareOutcome(selected()))return {};
 if($('outcomeDate').value>kstDay())throw Error('오늘 이후 사후 관측일은 입력할 수 없습니다.');
 return {outcome:{observedDate:$('outcomeDate').value,sourceUrl:$('outcomeSource').value,summary:$('outcomeSummary').value,verificationStatus:'unverified'}};
}
function refreshSelection(){const r=selected();$('signalType').replaceChildren();$('sourceCandidate').textContent='';$('originUrl').value='';$('annotate').disabled=!r;resetOutcome(r,annotations[$('reviewEntry').value]);if(!r)return;for(const s of SIGNALS[r.topic])option($('signalType'),s,labels[s]);const src=sourceCandidate(r.sourceUrl);$('sourceCandidate').textContent=(src.institution?'공식 기관 도메인 후보: '+src.institution:src.host?'출처 호스트: '+src.host:'출처 미입력')+' · 내용과 독립성 미검증';const prior=annotations[$('reviewEntry').value];$('claimType').value=prior?.claim??(r.kind==='ai_response'?'ai_interpretation':'unknown');$('direction').value=prior?.direction??'unknown';if(prior){$('signalType').value=prior.signal;$('originUrl').value=prior.originUrl??'';}}
export function setEvidenceReport(next){epoch++;busy=false;clearComparison();report=next;annotations={};$('reviewEntry').replaceChildren();$('signalGroups').replaceChildren();$('lineageGroups').replaceChildren();$('evidenceStatus').textContent='기간 또는 자료 변경 시 검토 분류 초기화';$('shareTitle').value='';$('shareSummary').value='';invalidatePreview();if(next)for(const r of activeEntries(next))option($('reviewEntry'),r.id+'|'+r.version,r.title+' · v'+r.version);refreshSelection();archiveControls();}
$('reviewEntry').onchange=refreshSelection;
$('annotate').onclick=()=>{try{annotations=annotate(report,annotations,{key:$('reviewEntry').value,signal:$('signalType').value,claim:$('claimType').value,direction:$('direction').value,originUrl:$('originUrl').value,...outcomeInput()});$('signalGroups').replaceChildren();for(const g of recurringSignals(report,annotations)){const p=document.createElement('p');p.textContent=labels[g.signal]+' · 자료 '+g.recordCount+'개 / 서로 다른 호스트 후보 '+g.distinctHostCandidates+'개 / 공식 기관 후보 '+g.officialInstitutionCandidates+'개 · 위험 증가 주장 '+g.riskIncreaseCount+' / 완화 주장 '+g.riskEaseCount+(g.conflictingDirections?' · 상반된 주장 있음':'')+' · 독립 증거 미검증';$('signalGroups').append(p);} renderLineage();epoch++;busy=false;clearComparison();archiveControls();$('evidenceStatus').textContent='현재 탭 검토 분류 저장 · 모델 반영 없음';}catch(e){$('evidenceStatus').textContent=e.message;}};
for(const id of ['shareTitle','shareSummary'])$(id).oninput=invalidatePreview;
$('previewShare').onclick=()=>{try{if(!report)throw Error('자료 미연결');const r=selected();if(!r)throw Error('검토할 자료 선택 필요');const p=sharePreview({title:$('shareTitle').value,summary:$('shareSummary').value,topic:r.topic,tickers:r.tickers,consent:$('shareConsent').checked});$('shareResult').textContent=JSON.stringify(p,null,2);}catch(e){$('shareResult').textContent=e.message;}};
$('reviewEntry').addEventListener('change',()=>{$('shareTitle').value='';$('shareSummary').value='';invalidatePreview();});$('shareConsent').onchange=()=>{$('shareResult').textContent='';};

for(const id of ['reviewImportConsent','reviewExportConsent'])$(id).onchange=()=>{epoch++;busy=false;archiveControls();};
async function archiveAction(action){const t=++epoch;busy=true;archiveControls();try{const result=await action();if(t!==epoch)return;result();}catch(e){if(t===epoch)$('archiveStatus').textContent=e.message;}finally{if(t===epoch){busy=false;archiveControls();}}}
$('saveReview').onclick=()=>archiveAction(async()=>{const r=report,a=annotations,rows=archiveRecords,prior=archive;const next=await appendBatch(prior,await makeBatch(r,a,new Date().toISOString()),rows);return ()=>{archive=next;setEventResearchSource(archiveRecords,archive);clearComparison();renderStoredOutcomes();$('archiveStatus').textContent='원본 버전 및 해시 대조 완료 · 현재 탭에 검토 묶음 추가 · 파일 저장 필요';};});
$('reviewFile').onchange=()=>{const f=$('reviewFile').files[0];$('reviewFile').value='';if(!f)return;archiveAction(async()=>{if(f.size>MAX_ARCHIVE_BYTES||!$('reviewImportConsent').checked)throw Error('본인 검토기록 및 파일 크기 확인 필요');const rows=archiveRecords,next=await importArchive(await f.text(),rows,{consent:true});if(next.batches.some(b=>b.items.some(i=>i.outcome&&i.outcome.observedDate>kstDay())))throw Error('오늘 이후 사후 관측일이 포함된 파일은 연결하지 않습니다.');return ()=>{archive=next;setEventResearchSource(archiveRecords,archive);clearComparison();$('archiveStatus').textContent='검토기록 '+next.batches.length+'개 묶음 복원 · 원본 버전 및 해시 일치 · 기존 탭 기록 대체';};});};
$('downloadReview').onclick=()=>{try{const raw=exportArchive(archive,{consent:$('reviewExportConsent').checked}),url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='INVESTLAB-private-review-archive.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$('archiveStatus').textContent='개인 검토기록 파일 생성 · 원본 지식 백업도 함께 보관하세요.';}catch(e){$('archiveStatus').textContent=e.message;}};
$('compareReview').onclick=()=>archiveAction(async()=>{const result=await comparePrior(archive,archiveRecords,report,annotations);return ()=>{clearComparison();for(const r of result){const a=document.createElement('article'),h=document.createElement('h3');h.textContent=r.title+' · '+labels[r.signal];a.append(h);const p=document.createElement('p');p.textContent='관련 과거 자료 버전 '+r.prior.length+'개 · 현재 '+labels[r.direction]+' · 독립성/최초 가용성 미검증';a.append(p);for(const e of r.prior)drawPriorTiming(a,e); $('priorClaims').append(a);} $('archiveStatus').textContent='과거 비중첩 기간의 동일 징후 검토 완료 · 사후 연구이며 예측 입력 아님';};});

const domainLabels={liquidity:'통화량·유동성',rates:'금리',credit:'신용·부채',earnings:'기업실적',market:'시장',technology:'기술·산업',other:'기타'};
$('compoundDays').onchange=()=>{epoch++;busy=false;clearCompound();archiveControls();};
function compoundText(root,tag,s){const e=document.createElement(tag);e.textContent=s;root.append(e);return e;}
$('compoundRun').onclick=()=>archiveAction(async()=>{
 const x=await compoundSignals(archive,archiveRecords,report,annotations,{days:Number($('compoundDays').value),compareCutoff:true});
 return ()=>{const root=$('compoundResult');root.replaceChildren();
 $('compoundStatus').textContent=x.start+' ~ '+x.end+' · '+(x.basis==='registered'?'등록/수정일':'사용자 입력 발표일')+' 기준 · '+(x.topic?domainLabels[x.topic]+'만 선택됨 (다른 분야 제외)':'전체 분야')+' · '+(x.ticker||'전체 종목')+' · 사후 연구 전용';
 drawCompoundCutoff(root,x.atCutoff);
 compoundText(root,'h3','사후 검토 포함');
 compoundText(root,'p','검토 자료 버전 '+x.recordVersions+'개 / 관련 출처 후보 묶음 '+x.sourceGroupCandidates+'개 / 독립 증거 수 미확인');
 compoundText(root,'p','기간 밖 자료 버전 '+x.excludedOutside+'개 · 날짜 미입력 '+x.excludedUndated+'개 · 이후 기준일 묶음 '+x.excludedLaterScope+'개 제외 · 기준일 이후 검토 기록 포함 버전 '+x.reviewAfterCutoffCount+'개 (사후 검토)');
 compoundText(root,'h3','분야별 기록일과 주장 방향');drawCompoundTimeline(root,x,domainLabels);
 for(const d of x.domains){compoundText(root,'p',domainLabels[d.topic]+' · '+(d.recordVersions?d.recordVersions+'개 버전 / '+d.distinctDates+'개 기록일 / '+d.firstDate+' ~ '+d.lastDate+' / 기록일 간격 '+d.observedSpanDays+'일 · 위험 증가 '+d.riskIncreaseVersions+' / 완화 '+d.riskEaseVersions+' / 혼재 '+d.mixedVersions+' / 미확인 '+d.unknownVersions:'검토자료 없음'));}
 compoundText(root,'h3','분야 간 동시기 기록');
 for(const p of x.pairs)compoundText(root,'p',p.topics.map(t=>domainLabels[t]).join(' ↔ ')+' · 가장 가까운 기록일 간격 '+p.closestDatesApart+'일 · 공통 출처 후보 묶음 '+p.sharedSourceGroupCandidates+'개 · 최초 기록 '+(p.firstRecordedTopic?domainLabels[p.firstRecordedTopic]:'같은 날짜')+' · 인과관계 미검증');
 if(!x.pairs.length)compoundText(root,'p','비교 가능한 두 분야의 검토자료 없음');
 compoundText(root,'h3','기록일 순서');
 for(const r of x.rows)compoundText(root,'p',r.date+' · '+domainLabels[r.topic]+' · '+r.title+' · '+r.key.split('|').at(-1)+'번 버전 · 출처 후보 묶음 '+r.sourceGroup+' · '+r.labels.map(l=>labels[l.signal]+' / '+labels[l.direction]).join(' ; ')+(r.expiredAtCutoff?' · 유효기간 경과 (과거 맥락)':'')+(r.aiDerived?' · AI 파생':'')+(r.reviewAfterCutoff?' · 사후 검토 포함':'')+(r.currentReview?' · 현재 탭 검토':''));
 compoundText(root,'p','자료 버전 수는 실제 사건 수가 아니며, 방향별 수는 같은 자료에서 중복될 수 있습니다. 기록일 간격은 지속기간이 아니며, 공통 출처가 확인되지 않아도 독립성은 미확인입니다. 위험 점수·예측·경보 없음.');
 };});

function drawReferences(parent,member,members){
 const labels={missing:'검토 목록에 원자료 없음',candidate:'직접 연결 후보',ambiguous:'원자료 후보 여러 건 · 선택 보류',cycle:'순환 참조 · 원자료 판정 보류','same-document':'자체 문서 주소 · 별도 근거 미확인'};
 for(const ref of member.references){
  const line=document.createElement('p');
  line.dataset.referenceState=ref.status;line.style.overflowWrap='anywhere';
  const tag=ref.kind==='ai-parent'?'AI 원자료 '+ref.parent:'인용 원문';
  line.textContent=tag+' · '+labels[ref.status];
  if(ref.candidates.length){
   const names=ref.candidates.map(id=>members.find(x=>x.key===id)?.title+' ('+id+')');
   line.textContent+=' · '+names.join(', ');
  }
  parent.append(line);
 }
}

function drawPriorTiming(parent,entry){
 const box=document.createElement('section');box.style.overflowWrap='anywhere';
 const line=text=>{const p=document.createElement('p');p.textContent=text;box.append(p);return p;};
 line(entry.title+' · v'+entry.version+' · 발표 '+(entry.publishedDate||'미확인')+' · 등록 '+entry.registeredDate);
 line('검토 시각 기준(KST) · 자료 날짜와 검토일을 구분합니다.');
 if(!entry.reviewTiming.before.length)line('기간 전 검토 없음');
 const phases={before:'기간 전 기록',during:'기간 중 검토',after:'기간 종료 후 검토',inconsistent:'등록·발표보다 이른 검토 · 시점 보류'};
 for(const [phase,title] of Object.entries(phases)){
  for(const row of entry.reviewTiming[phase]){
   const date=t=>new Date(Date.parse(t)+9*3600000).toISOString().slice(0,19).replace('T',' ');
   const times=date(row.firstReviewedAt)+(row.occurrences>1?' ~ '+date(row.lastReviewedAt)+' · 같은 해석 '+row.occurrences+'회':'');
   const reasons=row.relationshipCandidates.map(x=>relationLabels[x]).join(' / ')||'공통 원출처 미확인';
   line(title+' · '+times+' · '+labels[row.claim]+' / '+labels[row.direction]+
    (row.originUrl?' · 지정 원출처 '+row.originUrl:'')+' · '+reasons).dataset.reviewTiming=phase;
  }
 }
 parent.append(box);
}

function drawCompoundCutoff(root,x){
 const box=compoundText(root,'details','');box.dataset.compoundCutoff=x.end;
 box.style.overflowWrap='anywhere';
 compoundText(box,'summary','기준일 당시 저장된 검토만 · '+x.recordVersions+'개 버전');
 compoundText(box,'p',x.end+' 한국시간 기준입니다. 현재 탭의 미저장 분류, 이후 검토 및 등록·발표보다 이른 검토는 제외합니다. 검토 시각은 입력 기록이며 독립 검증 전입니다.');
 if(!x.recordVersions){
  compoundText(box,'p','기준일까지 확인 가능한 검토 기록 없음 · 위험 부재로 해석할 수 없습니다.');
  return;
 }
 compoundText(box,'p','관련 출처 후보 묶음 '+x.sourceGroupCandidates+'개 · 독립성 미확인');
 for(const d of x.domains.filter(d=>d.recordVersions)){
  compoundText(box,'p',domainLabels[d.topic]+' · '+d.recordVersions+'개 버전 · 위험 증가 '+d.riskIncreaseVersions+' / 완화 '+d.riskEaseVersions+' / 혼재 '+d.mixedVersions+' / 미확인 '+d.unknownVersions);
 }
 for(const pair of x.pairs)compoundText(box,'p',pair.topics.map(t=>domainLabels[t]).join(' ↔ ')+' · 공통 출처 후보 '+pair.sharedSourceGroupCandidates+'개');
 for(const r of x.rows)compoundText(box,'p',r.title+' · 검토일 '+r.reviewDates.join(', ')+' · 출처 묶음 '+r.sourceGroup);
}
