import {researchIndexLabel} from './phase2-research-display.mjs';
import {sharedLineageTimeline} from '../analysis/shared-lineage-timeline.mjs';
import {readSharedDemoPacket,lookupSharedDemo,MAX_SHARED_DEMO_BYTES} from '../analysis/shared-knowledge-lookup.mjs';
import {TOPICS} from '../analysis/knowledge-drafts.mjs';
import {parseResearchInstant as instant} from '../analysis/phase2-common-contracts.mjs';
import {RISK_DOMAINS} from '../analysis/phase2-core-indicators.mjs';
import {CONTRIBUTION_HISTORY_FORMAT,readContributionReferenceArchive,lookupContributionReference} from '../analysis/shared-hypothesis-contribution.mjs';
import {CONTEXT_REVIEW_FORMAT,readSharedContextReview,lookupSharedContext} from '../analysis/shared-knowledge-context-review.mjs';
import {PRIORITY_TRANSFER_FORMAT,readPriorityTransfer} from '../analysis/shared-priority-transfer-review.mjs';
import {PUBLIC_INDEX_SELECTORS,SHARED_MODULES} from '../analysis/shared-compose-context.mjs';
const labels={liquidity:'유동성',rates:'금리',credit:'신용',earnings:'기업실적',market:'시장',technology:'기술',other:'기타'};
const kind={research:'연구자료',feedback:'의견·답글',derived:'파생 연구',ai_answer:'AI 답변'};
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
function labeled(root,text,control){const label=el('label',text+' ');label.append(control);root.append(label);return control;}
// Existing shared topic taxonomy is broader than the 16 risk domains; this is a search preset, not evidence.
const riskTopics=Object.freeze({R01:'liquidity',R02:'rates',R03:'market',R04:'credit',R05:'earnings',R06:'market',R07:'market',R08:'market',R09:'market',R10:'market',R11:'rates',R12:'credit',R13:'liquidity',R14:'rates',R15:'market',R16:'market'});
export function attachSharedLookup(a,module,{ticker:initialTicker='',cutoff='',triggerId='sharedLookupOpen',riskDomainId=null,riskAsOf=null}={}){
 const domain=riskDomainId===null?null:RISK_DOMAINS.find(d=>d.id===riskDomainId);
 const cap=riskAsOf===null?null:instant(riskAsOf);
 if(riskDomainId!==null&&(!domain||module!=='08'||!['NDX','SPX'].includes(initialTicker)||cap===null||cap>Date.now()))throw Error('위험분야 검색 기준 오류');
 if(!['08','09','10','11','12','14'].includes(module))return;
 const trigger=el('button','관련 공동 연구자료 보기 (체험)');trigger.id=triggerId;trigger.type='button';trigger.className='kc-popup-trigger';a.after(trigger);
 trigger.onclick=()=>{
  const dialog=el('dialog');dialog.id='sharedLookupDialog';dialog.className='kc-context-popup';dialog.setAttribute('aria-label','관련 공동 연구자료');
  const title=el('h2','관련 공동 연구자료 · 합성 체험');
  const scope=el('p',module+' '+SHARED_MODULES[module]+' · 공동 서버 미연결'+(domain?' · '+domain.label+' · 기준 '+riskAsOf+' 이전 등록/발표 기록만':' '));
  const note=el('p','13번 화면에서 저장한 합성 체험·주요 연구·유효기간 및 반론 검토·가설 기여도 검토이력 JSON을 선택하세요. 현재 연구조건으로 자동 검색합니다. 실제 출처·당시 이용가능 시점·예측 기여도는 검증하지 않습니다.');
  const close=el('button','닫기');close.type='button';const consent=el('input');consent.type='checkbox';consent.id='slConsent';
  const file=el('input');file.type='file';file.accept='.json,application/json';file.disabled=true;file.id='slFile';
  const topic=el('select');topic.id='slTopic';topic.append(new Option('전체 분야',''));for(const t of TOPICS)topic.append(new Option(labels[t],t));if(domain)topic.value=riskTopics[domain.id];
  const ticker=el('select');ticker.id='slTicker';for(const [t,l] of [['','전체 지수'],['NDX','나스닥100'],['SPX','S&P500']])ticker.append(new Option(l,t));
  const selector=document.getElementById(PUBLIC_INDEX_SELECTORS[module]??'');
  if(['NDX','SPX'].includes(initialTicker))ticker.value=initialTicker;else if(selector&&!selector.disabled&&['NDX','SPX'].includes(selector.value))ticker.value=selector.value;if(domain)ticker.disabled=true;
  const query=el('input');query.type='search';query.maxLength=200;query.id='slQuery';
  const date=el('input');date.type='date';date.id='slDate';date.value=/^\d{4}-\d{2}-\d{2}$/.test(cutoff)?cutoff:new Date().toISOString().slice(0,10);
  if(domain){date.value=new Date(cap).toISOString().slice(0,10);date.max=date.value;}
  const validity=el('select');validity.id='slValidity';for(const [v,l] of [['all','전체 (유효기간순)'],['current','유효기간 내'],['expired','유효기간 경과'],['unknown','유효기간 미확인']])validity.append(new Option(l,v));
  validity.disabled=true;
  const status=el('p','합성 파일 미선택');status.id='slStatus';status.setAttribute('role','status');
  const results=el('div');results.id='slResults';
  const clear=el('button','선택 파일 지우기');clear.type='button';clear.id='slClear';
  dialog.append(title,scope,note);if(domain)dialog.append(el('p','기본 검색 대분류: '+labels[riskTopics[domain.id]]+' · 분류 일치는 위험분야 직접 근거가 아닙니다. 분야/키워드는 조정할 수 있으며 지수와 기준시점 상한은 고정합니다.'));dialog.append(close);labeled(dialog,'합성 자료이며 공유 제한 원문이 없음을 확인합니다.',consent);labeled(dialog,'체험 JSON',file);labeled(dialog,'분야',topic);labeled(dialog,'지수',ticker);labeled(dialog,'키워드',query);labeled(dialog,'등록·발표일 기준 (UTC)',date);labeled(dialog,'유효기간 (검토 이력 파일 전용)',validity);dialog.append(clear,status,results);document.body.append(dialog);
  let generation=0,records=null,priorityRaw=null,contextRaw=null,contributionArchive=null;
  function wipe(){generation++;records=null;priorityRaw=null;contextRaw=null;contributionArchive=null;validity.value='all';validity.disabled=true;file.value='';results.replaceChildren();status.textContent='합성 파일 미선택';}
  function cleanup(){wipe();consent.checked=false;dialog.remove();}
  function render(){
   results.replaceChildren();if(!records&&!contributionArchive)return;
   try{
    const cutoff=date.value+'T23:59:59.999Z',asOf=new Date(Math.min(Date.parse(cutoff),Date.now(),...(domain?[cap]:[]))).toISOString();
    if(contributionArchive){
     const referenceAsOf=new Date(Math.min(Date.parse(asOf),Date.parse(contributionArchive.validatedAt))).toISOString();
     const r=lookupContributionReference(contributionArchive,{asOf:referenceAsOf,ticker:ticker.value,topic:topic.value,query:query.value});
     status.textContent='관련 가설 '+r.matched+'건 · 미래 검토 '+r.futureReviewsExcluded+'건 제외 · 다른 지수 검토 '+r.otherIndexExcluded+'건 제외 · 합성 미검증';
     if(!r.record){results.append(el('p','해당 조건의 가설 원본 없음'));return;}
     const a=el('article'),v=r.review,latest=v.latest,labels={'unreviewed':'기준시점 검토 없음','conflicting':'결과 상충','insufficient':'표본·기간 부족','scope-changed':'비교 범위 변경','inputs-changed':'입력 변경 확인','follow-up':'추가 검토 후보','deteriorated':'악화 관측','unchanged':'변화 없음','mixed':'지표별 혼재'};
     a.append(el('h3',r.record.title||r.record.body.slice(0,70)),el('p',r.record.body),el('p','검토 상태: '+labels[v.status]+' · 검토 '+v.reviewCount+'회'));
     if(latest){const fmt=n=>n===null?'미산정':n.toFixed(2)+'%p';a.append(el('p','최근 v'+latest.version+' · '+latest.asOf+' · '+researchIndexLabel(latest.ticker)+' · '+(latest.mode==='declared-issued'?'발행 선언':'사후 모의')+' · '+latest.horizonDays+'일 · 동일 표본 '+latest.n+'/'+latest.plannedCount+'건'),el('p','평균 절대오차 감소 '+fmt(latest.maeImprovement)+' · 방향 적중률 변화 '+fmt(latest.directionChangePctPoints)));}
     for(const parent of r.parents){const d=el('details');d.append(el('summary','직접 원본: '+(parent.title||parent.body.slice(0,70))),el('p',parent.body));a.append(d);}
     a.append(el('p','현재 조회조건의 합성 검토 참고자료 · 당시 실제 이용가능성 및 독립 검증 없음 · 모델·경보 반영 불가'));results.append(a);return;
    }
    const priority=priorityRaw?readPriorityTransfer(priorityRaw,{asOf,consent:true}):null;
    const usable=priority&&priority.freshForConsumer&&(!ticker.value||ticker.value===priority.ticker);
    const ranks=new Map(usable?priority.selection.candidates.map((x,i)=>[x.entryId,{row:x,i}]):[]);
    const options={topic:topic.value,ticker:ticker.value,query:query.value,asOf};
    const r=contextRaw?lookupSharedContext(contextRaw,{...options,consent:true,validity:validity.value}):lookupSharedDemo(records,{...options,...(priority?{limit:50}:{})});
    if(usable)r.hits.sort((a,b)=>(ranks.get(a.record.id)?.i??999)-(ranks.get(b.record.id)?.i??999));
    status.textContent='관련 '+r.matched+'건 · 표시 '+r.hits.length+'건 · 시점 제외 '+r.excluded+'건 · 고유 최초 원본 '+r.rootCount+'개 · 미검증'+(priority?(usable?' · 주요 연구 검토 순서 적용':' · 과거 분석 또는 지수 불일치: 우선순위 적용 보류'):'');
    if(contextRaw)status.textContent+=' · 전체 조건 '+r.totalMatched+'건 · 기간 내 '+r.validityCounts.current+'건 / 경과 '+r.validityCounts.expired+'건 / 미확인 '+r.validityCounts.unknown+'건 · 미래 검토 '+r.futureReviewsExcluded+'건 제외';
    const show=(root,x)=>{const d=el('details');d.append(el('summary',(x.title||x.body.slice(0,70))+' · '+kind[x.entry_kind]+' · '+x.author_id),el('p',x.body),el('p','등록 '+x.created_at+' · 발표 '+(x.published_date??'미지정')+' · 화면 '+(x.source_module??'미지정')+' · 합성 미검증'));root.append(d);};
    for(const h of r.hits){const article=el('article');article.append(el('h3',h.record.title||h.record.body.slice(0,70)),el('p',h.reasons.join(' · ')));if(ranks.has(h.record.id)){const p=ranks.get(h.record.id).row;article.append(el('p','검토 우선순위: '+({'urgent-review':'긴급 검토','priority-review':'우선 검토','needs-context':'추가 확인','routine-review':'일반 검토'}[p.priority])+' · '+p.reasons.join(' / ')+' · 모델 반영 불가'));}if(contextRaw){article.append(el('p','유효성: '+({current:'유효기간 내',expired:'유효기간 경과',unknown:'유효기간 미확인'}[h.validity])+' · 선언 기한 '+(h.validThrough??'미확인')+' · 검토 기록 '+(h.reviewRecordedAt??'미확인')+' · 독립 검증 없음'));if(h.reviewNote)article.append(el('p','검토 의견: '+h.reviewNote));article.append(el('p',h.counterCandidates.length?'반론 후보 '+h.counterCandidates.length+'건 (검토자 선언)':'반론 미검토 또는 미등록 · 반론 없음으로 단정 금지'));for(const c of h.counterCandidates)show(article,c);}
    show(article,h.record);article.append(el('p','직접 원본 '+h.parents.length+'건 / 후속 의견·연구 '+h.children.length+'건'));for(const x of [...h.parents,...h.children])show(article,x);const timeline=sharedLineageTimeline(records,h.record.id,{asOf,limit:50});const group=el('details');group.dataset.lookupTimeline='';group.append(el('summary','원본·의견·파생 연구 시간순 이력 '+timeline.total+'건'),el('p','최초 원본 계보 '+timeline.rootIds.length+'개 · 독립 증거 아님 · 최대 50건'));for(const row of timeline.rows){const label={selected:'선택 자료',ancestor:'상위 원본',descendant:'후속 연구','shared-root':'공통 원본 계보'}[row.relation];const item=el('div');item.dataset.lookupLineageId=row.record.id;item.append(el('p',label+' · '+row.record.created_at));show(item,row.record);group.append(item);}article.append(group);results.append(article);}
    if(!r.matched)results.append(el('p','해당 조건의 합성 자료 없음. 실제 공동 자료가 없다는 의미는 아닙니다.'));
   }catch(e){status.textContent='검색 보류 · '+e.message;}
  }
  consent.onchange=()=>{wipe();file.disabled=!consent.checked;};
  clear.onclick=()=>{wipe();consent.checked=false;file.disabled=true;};
  file.onchange=async()=>{const f=file.files[0];wipe();const token=generation;try{if(!consent.checked||!f||f.size>8100000)throw Error('file');const raw=JSON.parse(await f.text());if(token!==generation||!dialog.open||!consent.checked)return;if(raw?.format===CONTRIBUTION_HISTORY_FORMAT){contributionArchive=readContributionReferenceArchive(raw,{asOf:new Date().toISOString(),consent:true});render();return;}if(f.size>MAX_SHARED_DEMO_BYTES)throw Error('file');if(raw?.format===PRIORITY_TRANSFER_FORMAT){const p=readPriorityTransfer(raw,{asOf:new Date().toISOString(),consent:true});priorityRaw=p.packet;records=p.records;}else if(raw?.format===CONTEXT_REVIEW_FORMAT){const p=readSharedContextReview(raw,{consent:true});contextRaw=p.packet;records=p.records;validity.disabled=false;}else records=readSharedDemoPacket(raw,{consent:true});render();}catch{if(token===generation)status.textContent='파일 불러오기 보류 · 합성 자료 규격 또는 크기 확인';}};
  for(const c of [topic,ticker,date,validity])c.onchange=render;query.oninput=render;
  const sync=()=>{if(!domain&&selector&&!selector.disabled&&['NDX','SPX'].includes(selector.value)){ticker.value=selector.value;render();}};
  selector?.addEventListener('change',sync);
  dialog.addEventListener('close',()=>{selector?.removeEventListener('change',sync);cleanup();},{once:true});close.onclick=()=>dialog.close();
  dialog.showModal();close.focus();
 };
}
