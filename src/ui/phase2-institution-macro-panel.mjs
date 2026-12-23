import {OUTLOOK_FORMAT} from '../analysis/phase2-outlook-comparison.mjs';
import {renderOutlooks,outlookInput} from './phase2-outlook-comparison.mjs';
import {reviewMacroWithBlsMetadata} from '../analysis/phase2-institution-bls-release-reconciliation.mjs';
import {BLS_LOCAL_METADATA} from '../analysis/phase2-institution-bls-local-catalog.mjs';
import {reviewInstitutionMacro,compareMacroCommonWindows} from '../analysis/phase2-institution-macro-review.mjs';
import {parseResearchInstant} from '../analysis/phase2-common-contracts.mjs';
const $=id=>document.getElementById(id);
const consent=$('imConsent'),asOf=$('imAsOf'),file=$('imFile'),status=$('imStatus'),root=$('imResult');
const section=$('institutionMacroReview'),panel=section.querySelector(':scope > details');
const active=()=>!section.hidden&&panel.open;
let epoch=0;
const labels={'no-release':'발표본 없음','first-edition-missing':'최초 발표본 누락','ambiguous-or-incomplete-editions':'발표본 중복·누락·순서 오류','cutoff-not-before-first-release':'최초 발표 이전 비교창 아님','first-release-unavailable':'최초 발표값 또는 가용시각 미확인','forecast-availability-unknown':'전망 가용시각 미확인','no-prior-forecast':'기준시각 이전 적격 전망 없음','ambiguous-forecast':'동일 시각 전망 상충','paired-first':'최초 발표 비교 가능'};
const units={'percent':'%','index-points':'지수 포인트','count':'개수','currency':'통화 단위(입력 정의)','annualized-percent':'연율 %'};
const fmt=x=>x===null?'비교 불가':new Intl.NumberFormat('ko-KR',{maximumFractionDigits:6}).format(x);
function add(parent,tag,text){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;}
function validCut(){const t=parseResearchInstant(asOf.value);return t!==null&&t<=Date.now();}
function clear(message='자료 미연결'){++epoch;root.replaceChildren();file.value='';status.textContent=message;}
const editor=outlookInput(panel,value=>{
 clear();
 try{
  if(!active()||!validCut()||!consent.checked)throw Error('이용조건과 시각 확인');
  renderOutlooks(root,status,JSON.parse(value),{asOf:asOf.value,consent:true});
  root.scrollIntoView({block:'nearest'});
 }catch(e){root.replaceChildren();status.textContent=e instanceof SyntaxError?'전망 JSON 형식 확인':e.message;}
},()=>clear('편집 중 · 전망 비교하기를 눌러 확인하세요.'));
function controls(){asOf.disabled=!active()||!consent.checked;file.disabled=!active()||!consent.checked||!validCut();editor.sync(!file.disabled);}
function reset(){consent.checked=false;asOf.value='';clear();controls();}
const blsLabels={'definition-mismatch':'지표 정의 불일치','revision-not-established':'수정 발표 계보 미확인','no-reviewed-release-sample':'기존 검토 표본 없음','release-metadata-mismatch':'발표 메타데이터 불일치','release-metadata-match':'발표 메타데이터 일치','not-reviewed':'대조 미실시'};
function renderBls(x){
 const section=add(root,'section','');section.id='imBlsMetadata';
 add(section,'h3','BLS 실업률 발표 메타데이터 대조');
 add(section,'p','기존 검토 기록만 대조 · 원본 수치 인증 및 최초 가용시점 검증 아님 · 독립 실증 0건');
 add(section,'p','기준시각까지의 검토 대상 월: '+(x.reviewedCatalogPeriods.join(' · ')||'없음')+' · 입력 발표본 '+x.declaredReleases+'건');
 add(section,'p',Object.entries(blsLabels).filter(([k])=>k!=='not-reviewed').map(([k,v])=>v+' '+(x.counts[k]??0)+'건').join(' · '));
 const d=add(section,'details','');add(d,'summary','발표본별 대조 근거');
 for(const row of x.rows){const item=add(d,'article','');add(item,'h4',row.period+' · '+row.releaseId+' · '+row.edition+'판 · '+blsLabels[row.status]);
  add(item,'p','입력 발표 '+row.declaredPublishedAt+' · 기존 발표 제한 해제 시각 '+(row.reviewedEmbargoAt??'미확인'));
  add(item,'p','기존 출처 '+(row.reviewedSourceUrl??'미확인')+' · 자료 ID '+(row.metadataId??'미확인'));
  if(row.archiveReissuedDate)add(item,'p','기존 아카이브 재발행일 '+row.archiveReissuedDate+' · 수정판 계보 인증 아님');
  if(row.urlMatches!==null)add(item,'p','출처 주소 '+(row.urlMatches?'일치':'불일치')+' · 발표 시각 '+(row.timeMatches?'일치':'불일치'));
  add(item,'p','입력 가용시각 '+(row.declaredAvailabilityAt??'기준시각까지 미확인')+' · 실제 최초 가용시점 미검증');
 }
 for(const row of x.paired)add(d,'p','비교창 '+row.windowId+' · 최초 '+blsLabels[row.firstMetadataStatus]+' · 최신 '+(row.latestMetadataStatus?blsLabels[row.latestMetadataStatus]:'비교 불가'));
 if(x.correctionNotice)add(section,'p','정정 공지 '+x.correctionNotice.dateLabel+' · '+x.correctionNotice.sourceUrl+' · 영향 기간 및 정확한 발표시각 미검증');
}
function render(result,series,digest){
 const label=result.classification==='synthetic'?'합성자료 (기능 검증용)':'사용자 제공 미검증 자료';
 status.textContent=label+' · 독립 검증 0건 · 자동 모델 반영 없음';
 add(root,'p','비교 기준 '+result.asOf+' · 계획 '+result.planned+'건 · 최초 비교 '+result.pairedFirst+'건 · 최초·최신 비교 '+result.pairedBoth+'건 · 제외 '+(result.planned-result.pairedFirst)+'건');
 add(root,'p','입력 파일 SHA-256 (내용 동일성만 확인): '+digest);
 const defs=new Map(series.map(s=>[s.id,s]));
 for(const g of result.summaries){
  const s=defs.get(g.seriesId),a=add(root,'article','');a.className='claim';
  add(a,'h3',g.institution+' · '+s.metric+' · '+g.scenario);
  add(a,'p',s.id+' · '+s.provider+' · '+s.frequency+' · '+s.basis+' · '+s.seasonalAdjustment+' · '+units[g.unit]);
  add(a,'p','계획 '+g.planned+' · 최초 비교 '+g.pairedFirst+' · 동일 표본 '+g.pairedBoth+' · 고유 기간 '+g.uniquePeriods+' · 반복 기간 창 '+g.repeatedPeriodWindows);
  add(a,'p','최초본만 '+g.firstOnly+' · 수정 발표 비교 '+g.revised+' · 최신 비교 불가 '+g.latestUnavailable+' (입력된 발표본 기준)');
  add(a,'p','전망 재발표 '+g.reissued+'개 창 · 첫 공표 기준 평균 절대오차 감소 '+fmt(g.firstGain)+' (입력 최초 전망 대비 마감 전망, 양수는 개선)');
  if(g.reissued)add(a,'p','통계 개정본이 있는 동일 '+g.matchedReissued+'개 창 · 평균 절대오차 감소 비교 · 첫 공표 '+fmt(g.matchedFirstGain)+' → 개정본 '+fmt(g.matchedRevisedGain));
  add(a,'p','최초 평균절대오차 '+fmt(g.firstMae)+' · 동일 표본 최초 오차 '+fmt(g.matchedFirstMae)+' · 최신 오차 '+fmt(g.matchedLatestMae)+' · 평균 수정폭 '+fmt(g.matchedMeanRevision)+' (원자료 단위)');
 }
 renderCommon(result,defs);
 const detail=add(root,'details','');add(detail,'summary','개별 비교 및 제외 사유 '+result.audit.length+'건');
 for(const x of result.audit){
  const a=add(detail,'article','');add(a,'h4',x.institution+' · '+x.seriesId+' · '+x.period+' · '+x.scenario);
  add(a,'p','비교창 '+x.id+' · '+x.cutoffAt+' · '+labels[x.status]);
  if(x.first){add(a,'p','전망 '+x.forecastId+' · '+fmt(x.forecastValue)+' · 발표 '+x.forecastPublishedAt+' · 가용 '+x.forecastAvailableAt);
   add(a,'p','전망 출처 선언 '+x.forecastSourceVersion+' · '+x.forecastSourceUrl);
   for(const [name,y] of [['최초',x.first],['최신',x.latest]]){add(a,'p',y?name+' 발표 '+y.edition+'판 · '+y.releaseId+' · 값 '+fmt(y.value)+' · 오차 '+fmt(y.signedError)+' · 발표 '+y.publishedAt+' · 가용 '+y.availableAt:name+' 발표 비교 불가');if(y)add(a,'p',name+' 출처 선언 '+y.sourceVersion+' · '+y.sourceUrl);}
   if(x.releaseVersionIssue)add(a,'p',x.releaseVersionIssue==='conflict'?'동일 원문·버전의 실측값 상충 · 수정본 비교 보류':'동일 원문·버전 반복 · 별도 수정본 확인 필요');
   add(a,'p',x.latestStatus==='first-only'?'입력 기준 최초본만 확인됨 (수정 이력 완전성 미검증)':x.latestStatus==='revised'?'입력 기준 수정 발표 비교':'최신 선언 발표본 이용 불가');
   add(a,'p','통계 수정폭 '+fmt(x.revisionDelta));
   const c=x.change;
   if(c){
    add(a,'p','입력 최초 전망 '+c.id+' · '+fmt(c.value)+' · 발표 '+c.publishedAt+' · 가용 '+c.availableAt+' · 출처 '+c.sourceVersion+' · '+c.sourceUrl);
    drawEditionTrail(a,x.editionTrail);
    add(a,'p','전망 변동 '+fmt(c.delta)+' · 절대오차 감소 · 첫 공표 '+fmt(c.firstGain)+' · 개정본 '+fmt(c.revisedGain));
   }else add(a,'p',{'single-issue':'마감까지 전망 한 건','ambiguous-initial':'최초 전망 동시 발표로 변경 비교 보류','initial-unavailable':'최초 전망이 마감 후 가용해 변경 비교 보류'}[x.changeStatus]);}
 }
}
function renderCommon(result,defs){
 const names=[...new Set(result.audit.map(x=>x.institution))].sort((a,b)=>a.localeCompare(b));
 if(names.length<2)return;
 const area=add(root,'section','');area.id='imCommonCompare';add(area,'h3','동일 경제지표 · 동일 표본 비교');
 add(area,'p','입력 참여자 두 곳을 직접 선택합니다. 자체 예측 명칭도 입력 선언일 뿐 실제 모델 발행 인증이 아닙니다. 동일 지표·기간·시나리오·비교 기준시각과 동일 발표본만 비교하며 다른 단위는 합산하지 않습니다.');
 const selects=['A','B'].map(which=>{const label=add(add(area,'p',''),'label','비교 참여자 '+which+' '),select=add(label,'select','');select.id='imCommon'+which;add(select,'option','선택 안 함').value='';for(const name of names)add(select,'option',name).value=name;return select;});
 const out=add(area,'div','');out.id='imCommonOutput';
 const reasons={'missing-planned-window':'계획 비교창 누락','unpaired-first':'최초 발표 비교 불가','release-mismatch':'동일 발표본 불일치','paired-first':'최초 발표 비교 가능'};
 const draw=()=>{out.replaceChildren();const chosen=selects.map(x=>x.value);if(!chosen.every(Boolean)||chosen[0]===chosen[1]){add(out,'p','서로 다른 두 참여자를 선택하세요.');return;}
  const comparison=compareMacroCommonWindows(result,chosen);
  for(const g of comparison.summaries){
   const a=add(out,'article',''),d=defs.get(g.seriesId);a.dataset.macroCommonSeries=g.seriesId;
   add(a,'h4',d.metric+' · '+g.scenario+' · '+d.basis+' · '+units[g.unit]);
   add(a,'p','계획 합집합 '+g.planned+'건 · 공통 최초 '+g.pairedFirst+'건 · 공통 최초·최신 '+g.pairedBoth+'건 · 고유 기간 '+g.uniquePeriods+'개 · 반복 기간 창 '+g.repeatedPeriodWindows+'개');
   for(const m of g.metrics)add(a,'p',m.name+' · 공통 최초 평균절대오차 '+fmt(m.firstMae)+' · 동일 최초·최신 표본 최초 오차 '+fmt(m.matchedFirstMae)+' · 최신 오차 '+fmt(m.matchedLatestMae)+' (원자료 단위)');
   add(a,'p','기간별 동일 가중 · 최초 '+g.uniquePeriods+'개 기간 / 최초와 최신 모두 있는 '+g.matchedPeriods+'개 기간. 같은 대상 기간에 여러 전망이 있으면 먼저 절대오차를 평균합니다.');
   for(const m of g.metrics){
    const row=add(a,'p',m.name+' · 기간별 최초 평균절대오차 '+fmt(m.periodFirstMae)+' · 동일 표본 최초 '+fmt(m.periodMatchedFirstMae)+' → 최신 '+fmt(m.periodMatchedLatestMae)+' (원자료 단위)');
    row.dataset.periodWeighted='true';
   }
   const v=g.sensitivity;
   const recap=add(a,'p','공통 수정 발표 '+v.periods.length+'개 기간 · 오차 차이 부호 반전 '+v.reversed+'개 · 동률 포함 '+v.tied+'개');
   recap.dataset.macroRevisionGap='true';
   if(v.periods.length){
    add(a,'p','평균절대오차 차이 (A − B) · 최초 '+fmt(v.firstGap)+' → 수정 '+fmt(v.revisedGap)+' · 음수면 A, 양수면 B의 오차가 작습니다.');
    add(a,'p','같은 전망을 고정하고 실제 수정 발표가 있는 기간만 동일 가중합니다. 기관 순위로 사용하지 않습니다.');
   }
   const detail=add(a,'details','');add(detail,'summary','공통 비교창 및 제외 근거');
   for(const p of v.periods.slice(0,100)){
    const label={reversed:'부호 반전',stable:'부호 유지',tie:'동률 포함'}[p.change];
    add(detail,'p',p.period+' · '+p.windows+'개 창 · 오차 차이 '+fmt(p.first)+' → '+fmt(p.revised)+' · '+label);
   }
   if(v.periods.length>100)add(detail,'p','기간별 차이는 처음 100개 기간만 표시합니다.');
   for(const x of g.rows.slice(0,100)){add(detail,'p',x.period+' · '+x.cutoffAt+' · '+reasons[x.status]+' · '+(x.latestStatus==='paired-latest'?'최신 발표 비교 가능':'최신 비교 불가'));for(const [i,m] of x.participants.entries())add(detail,'p',m.name+' · '+(labels[x.sideStatuses[i]]??reasons[x.sideStatuses[i]])+' · 최초 오차 '+fmt(m.firstError)+' · 최신 오차 '+fmt(m.latestError));}
   if(g.rows.length>100)add(detail,'p','최초 100개 비교창 표시');
  }
  add(out,'p','입력 비교 결과이며 독립 검증 0건, 실제 성과·순위·모델 반영 없음.');
 };for(const select of selects)select.onchange=draw;draw();
}
consent.addEventListener('change',()=>{if(!consent.checked)reset();else controls();});
asOf.addEventListener('input',()=>{clear(validCut()?'비교 JSON을 선택하세요':'유효한 과거 또는 현재 기준시각을 입력하세요');controls();});
$('imClear').addEventListener('click',reset);
file.addEventListener('change',async()=>{
 editor.erase();
 const token=++epoch,f=file.files[0],cut=asOf.value;root.replaceChildren();status.textContent='자료 검토 중';
 try{
  if(!active()||!consent.checked||!validCut()||!f||!f.size||f.size>2000000)throw Error('invalid');
  const bytes=await f.arrayBuffer();
  const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(token!==epoch||!active()||!consent.checked||cut!==asOf.value)return;
  const options={consent:true,asOf:cut};
  if(raw?.format===OUTLOOK_FORMAT){renderOutlooks(root,status,raw,options);return;}
  const {comparison:result,metadata}=raw.series?.some(s=>s.id==='LNS14000000')
   ?reviewMacroWithBlsMetadata(raw,{...options,...BLS_LOCAL_METADATA})
   :{comparison:reviewInstitutionMacro(raw,options)};
  render(result,raw.series,digest);
  if(metadata)renderBls(metadata);
 }catch{if(token===epoch){root.replaceChildren();file.value='';status.textContent='자료 읽기 실패 · 형식, 이용 확인, 비교 기준시각 또는 파일 크기를 확인하세요.';}}
});
function tab(){const hidden=!['comparison','monetary','performance'].includes($('institutionTab').value);section.hidden=hidden;reset();}
$('institutionTab').addEventListener('change',tab);
new MutationObserver(records=>{if(!panel.open||records.some(r=>r.oldValue!==null))reset();else controls();}).observe(panel,{attributes:true,attributeFilter:['open'],attributeOldValue:true});
window.addEventListener('pagehide',reset);reset();tab();



function drawEditionTrail(parent,trail){
 if(trail.status==='missing-intermediate'){
  add(parent,'p','중간 발표값 누락 · 연속 판정 비교 보류');return;
 }
 if(trail.status!=='compared')return;
 const box=add(parent,'details','');box.dataset.editionTrail='local';
 box.style.overflowWrap='anywhere';
 add(box,'summary','통계 '+trail.steps.length+'개 판 · 인접 판 개선 방향 반전 '+trail.reversals+'회 · 동률 '+trail.ties+'회');
 add(box,'p','전망 두 건을 고정하고 각 통계 발표값과의 절대오차를 비교합니다. 동률을 사이에 둔 변화는 반전에 포함하지 않습니다.');
 box.ontoggle=()=>{
  if(!box.open||box.childElementCount>2)return;
  for(const x of trail.steps){
   const state=x.gain===0?'동률':x.gain>0?'개선':'악화';
   add(box,'p',x.edition+'판 · '+x.releaseId+' · 버전 '+x.sourceVersion+' · 가용 '+x.availableAt+' · 실측 '+fmt(x.actual));
   add(box,'p','절대오차 '+fmt(x.initialError)+' → '+fmt(x.selectedError)+' · '+state+(x.reversal?' · 직전 판과 반전':''));
  }
 };
}
