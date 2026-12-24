import {calendarRangeRows,mountEventRange} from './phase2-event-range-chart.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
import {boundedSessions} from '../analysis/phase2-bounded-sessions.mjs';
import {DROP_FORMAT,reviewInstitutionWarnings,reviewInstitutionPremises,reviewInstitutionDirections,DIRECTION_FORMAT,reviewInstitutionPublishedPaths,PUBLISHED_PATH_FORMAT,reviewInstitutionAvailability,AVAILABILITY_FORMAT} from '../analysis/phase2-evidence-crosschecks.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={rates:'금리',inflation:'물가',growth:'경기',earnings:'실적',credit:'신용',liquidity:'유동성',valuation:'밸류에이션',other:'기타',same:'동일 문구',changed:'문구 변경',unknown:'미확인'};
let records=null,epoch=0;
const disclosure=$('institutionPremises').querySelector('details'),section=$('institutionLocalReview');
const active=()=>disclosure.open&&!section.hidden&&$('institutionConsent').checked&&!['flows','collection'].includes($('institutionTab').value);
let reasons=new Map();
const missingReason='변경 사유: 이 목표 전망 자료에는 수정 사유가 제공되지 않음 · 별도 발표 근거 확인 필요';
function refreshReasons(){
 for(const el of document.querySelectorAll('[data-linked-revision-reason]')){
  const source=reasons.get(el.dataset.linkedRevisionReason);
  const allowed=active()&&$('ipConsent').checked&&source&&source.url===el.dataset.reasonUrl;
  el.textContent=allowed?'변경 사유 · 입력 근거 기준 · '+source.notes.join(' / '):missingReason;
 }
}
export function mountRevisionReason(root,r){
 const el=add(root,'p');
 el.dataset.linkedRevisionReason=r.id;el.dataset.reasonUrl=r.sourceUrl;
 refreshReasons();
}
function showReasons(rows){
 reasons=new Map();
 for(const pair of rows){
  const notes=pair.premises.filter(p=>p.after?.revisionReason).map(p=>
   labels[p.topic]+' · '+p.after.revisionReason+' · 입력 가용시각 '+p.after.availableAt);
  if(notes.length)reasons.set(pair.after.id,{url:pair.after.sourceUrl,notes});
 }
 refreshReasons();
}
function clear(){++epoch;reasons.clear();refreshReasons();$('ipFile').value='';$('ipOutput').replaceChildren();$('ipStatus').textContent=records?'발표자료 연결 · 전제 근거 선택':'발표자료 미연결';}
export function setPremiseStatements(next){records=next;clear();$('ipConsent').checked=false;$('ipConsent').disabled=!records;$('ipFile').disabled=true;}
let market=null;
export function setPremiseMarket(next){
 market=next;
 clear();
}
function drawPremiseOutcome(root,pair){
 const o=pair.outcome;
 const reasons={scope:'정확한 목표일의 지수 전망만 비교',unlinked:'해당 지수 종가 미연결',
  'target-not-completed':'목표일 미종료','not-prior-day-publication':'목표일 당일 또는 이후 발표',
  'target-close-missing':'목표일 종가 없음','closed-target':'휴장일','closed-date-conflict':'휴장일과 종가 충돌'};
 if(o.status!=='paired'){
  add(root,'p','사후 오차 비교 보류 · '+(reasons[o.status]??'비교 근거 미확인')).dataset.premiseOutcome=o.status;
  return;
 }
 const fmt=x=>x.toLocaleString('ko-KR',{maximumFractionDigits:4});
 const change=o.reduction>0?'감소':o.reduction<0?'증가':'동일';
 const text='사후 비교 · 목표일 종가 '+fmt(o.close)+' · 절대오차 '+fmt(o.before)+' → '+fmt(o.after)+'포인트 · '+change+' '+fmt(Math.abs(o.reduction))+'포인트';
 add(root,'p',text).dataset.premiseOutcome='paired';
 add(root,'p','종가 출처 '+market.source+' · 변경 이유와 오차 사이의 인과관계는 미확인입니다.');
}
function drawErrorReview(root,pair){
 const x=pair.diagnosis,box=add(root,'section');
 box.dataset.errorReview=pair.after.id;
 add(box,'h4','전망 오차와 수정 원인 검토');
 const signed=n=>n===0?'일치':(n>0?'과대 ':'과소 ')+Math.abs(n).toLocaleString('ko-KR',{maximumFractionDigits:4})+'포인트';
 add(box,'p',x.signed?'목표일 종가 대비 '+signed(x.signed[0])+' → '+signed(x.signed[1]):'목표일 오차 방향 미확인');
 const list=keys=>keys.map(k=>labels[k]).join(' / ')||'없음';
 add(box,'p','가정이 바뀌었는지 확인할 주제 · '+list(x.changed));
 add(box,'p','수정본에만 근거가 입력된 주제 · '+list(x.newEvidence));
 add(box,'p','직전 입력이 없어도 기관이 해당 위험을 빠뜨렸다고 단정할 수 없습니다. 출처 불일치와 뒤늦게 공개된 근거는 목록에서 제외합니다.');
 for(const r of x.statedReasons)add(box,'p',labels[r.topic]+' · 수정본에 기재된 이유 · '+r.text);
 if(!x.statedReasons.length)add(box,'p','수정본에 기재된 이유 미확인');
 if(x.moves){
  add(box,'p','수정 발표 전후 30일 · 두 관측 종가 사이 3% 이상 변동 · 목표일까지');
  const event=e=>e?e.baseDate+'~'+e.date+' ('+e.returnPct.toFixed(2)+'%)':'미관측';
  for(const m of x.moves)add(box,'p',(m.direction==='up'?'상승':'하락')+' · 수정 전 '+event(m.prior)+' / 발표일과 겹침 '+event(m.overlap)+' / 수정 후 '+event(m.next));
 }else add(box,'p','수정 전후 시장 변동 비교 보류');
 const label=add(box,'label','검토할 가설'),select=add(label,'select');
 const questions={earnings:'기업 실적 하향',rates:'금리 인하 지연',credit:'신용위험 확대',other:'기타 위험'};
 for(const [k,title] of Object.entries(questions))add(select,'option',title).value=k;
 const hint=add(box,'p'),drafts=new Map(),fields=[];
 let topic=select.value;
 select.onchange=()=>{
  drafts.set(topic,fields.map(f=>f.value));topic=select.value;
  fields.forEach((f,i)=>{f.value=drafts.get(topic)?.[i]??'';});
  const t=pair.premises.find(t=>t.topic===select.value);
  hint.textContent='직전 근거 · '+(t?.before?.premise??'미확인')+' / 수정 근거 · '+(t?.after?.premise??'미확인');
 };
 select.onchange();
 for(const title of ['잘못된 가정 또는 누락 의심 위험과 근거','반대 근거와 대안 설명']){
  const field=add(add(box,'label',title),'textarea');field.rows=2;field.maxLength=600;field.style.width='100%';
  field.autocomplete='off';field.style.boxSizing='border-box';fields.push(field);
 }
 add(box,'p','가설과 메모는 이 화면에서만 검토합니다. 원인으로 확정하지 않습니다. 개인자료 입력 금지. 자료를 바꾸거나 전제 검토를 닫으면 지워집니다.');
}
function drawPremiseTiming(root,pair){
 const panel=add(root,'section');
 panel.dataset.premiseTiming=pair.after.id;
 add(panel,'h4','수정본 근거의 가용 시점');
 const windows={'by-previous':'직전 발표까지 가용',between:'직전 발표 후 수정 발표까지 가용','after-revision':'수정 발표 뒤 가용 · 비교 제외',unknown:'확인 불가'};
 const changed=pair.timing.filter(t=>t.changed);
 add(panel,'p','문구 변경 '+changed.length+'개 중 수정 이유 기재 '+changed.filter(t=>t.reasonDeclared).length+'개');
 for(const t of pair.timing){
  if(t.window==='unknown'&&!t.delayedPrevious)continue;
  const reason=t.reasonDeclared?' · 수정 이유 기재':'';
  const delayed=t.delayedPrevious?' · 직전 근거는 뒤늦게 가용해 직전 비교에서 제외':'';
  add(panel,'p',labels[t.topic]+' · '+windows[t.window]+reason+delayed);
 }
 add(panel,'p','입력한 가용 시각 기준입니다. 당시 실제 반영 여부와 수정 원인은 확인되지 않았습니다.');
}
function drawPremiseTrails(root,trails){
 if(!trails.length)return;
 const section=add(root,'section');
 add(section,'h3','같은 목표에 대한 세 번 이상 발표');
 add(section,'p','목표일 전의 첫 입력 발표부터 마지막 발표까지 비교합니다. 한 시점이라도 근거가 빠진 주제는 되돌림을 판단하지 않습니다.');
 const states={same:'계속 동일',restored:'변경 후 최초 문구로 복귀',different:'최초와 다름',unknown:'연속 근거 부족'};
 for(const t of trails){
  const panel=add(section,'details');
  panel.dataset.premiseTrail=t.status;
  add(panel,'summary',[t.institution,t.groupId,t.ticker,t.target,t.scenario].join(' · '));
  if(t.status==='conflict'){add(panel,'p','동시 발표 충돌 · 연속 비교 보류');continue;}
  add(panel,'p','발표 순서 '+t.ids.join(' → '));
  add(panel,'p','최초와 마지막 발표의 비교');
  drawPremiseOutcome(panel,t);
  for(const item of t.changes){
   const changes=item.revisions?.length?' · 변경 발표 '+item.revisions.join(', '):'';
   add(panel,'p',labels[item.topic]+' · '+states[item.state]+changes);
  }
 }
}
function drawCitations(root,c){
 if(!c.mentions&&!c.reports.length)return;
 const box=add(root,'section');box.id='ipCitations';
 add(box,'h3','보고서 판본과 위험 인용 원자료');
 add(box,'p','입력 전체 위험 언급 '+c.mentions+'건 · 서로 다른 원자료 '+c.distinctOrigins+'개 · 반복 인용 '+c.repeatReferences+'건 · 원자료 미확인 '+c.unlinked+'건');
 add(box,'p','원자료 ID가 같으면 주제나 판본이 달라도 한 번만 셉니다. ID가 없는 언급은 원자료 수에서 제외합니다. 기관별 언급 빈도와 구분하며 독립 위험 점수로 사용하지 않습니다.');
 for(const report of c.reports){
  const item=add(box,'article');item.dataset.reportId=report.id;
  add(item,'h4',report.id+' · 입력 판본 '+report.versions.length+'개');
  for(const v of report.versions){
   add(item,'strong','판본 '+v.version+' · 발표 '+v.ids.length+'건');
   for(const x of v.refs)add(item,'p',x.group+' / '+x.division+' · 발표 '+x.id+' · '+labels[x.topic]+' · 원자료 '+x.origin+(x.mentioned?' · 위험 언급':' · 비언급'));
  }
 }
 for(const o of c.origins)if(o.refs.length>1)add(box,'p',o.id+' · 반복 포함 '+o.refs.length+'건 · '+o.refs.map(x=>x.reportId+' / '+x.version+' / '+x.id).join(', '));
}
function draw(r){showReasons(r.rows);const root=$('ipOutput');drawCitations(root,r.citations);add(root,'p','동일 목표·시나리오·단위의 연속 발표 '+r.rows.length+'쌍 · 연결되지 않은 메모 '+r.unlinkedNotes+'건');drawPremiseTrails(root,r.trails);for(const x of r.rows){const d=add(root,'details');add(d,'summary',x.after.institution+' · '+researchIndexLabel(x.after.ticker)+' · '+x.after.target+' · '+x.after.scenario);add(d,'p',x.before.id+' · '+x.before.publishedAt+' · '+x.before.value+' → '+x.after.id+' · '+x.after.publishedAt+' · '+x.after.value+' · 수치 차이 '+(x.change??'미확인')+' '+x.after.unit);if(!x.premises.length)add(d,'p','발표 당시 전제 근거 미확보');add(d,'p','8개 전제 주제 중 양쪽 비교 '+x.coverage.compared+'개 · 문구 변경 '+x.coverage.changed+'개 · 비교 불가 '+x.coverage.unknown+'개 (누락된 실제 위험으로 단정하지 않음)');drawPremiseOutcome(d,x);drawPremiseTiming(d,x);drawErrorReview(d,x);const reasons={missing:'근거 미입력','source-mismatch':'원문 주소 불일치',late:'발표 이후 가용',declared:'연결 선언'};for(const v of x.topicAudit.filter(t=>t.state==='unknown'))add(d,'p',labels[v.topic]+' · 직전 '+reasons[v.beforeStatus]+' / 변경 '+reasons[v.afterStatus]);for(const p of x.premises){add(d,'h4',labels[p.topic]+' · '+labels[p.state]);for(const [k,v] of [['직전',p.before],['변경',p.after]]){add(d,'p',k+': '+(v?v.premise+' · 변경 이유 '+(v.revisionReason??'미확인')+' · 가용 '+v.availableAt:'미확인'));if(v){const a=add(d,'a','선언 원문');a.href=v.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';}}}}
 const common=add(root,'section');common.dataset.commonPremiseWindows='true';
 add(common,'h3','월별 그룹 전제 문구 변경 비교');add(common,'p','같은 UTC월·목표·시나리오·단위별 입력 비교. 실제 공통 위험이나 동시 하향 신호로 해석하지 않습니다. 전체 '+r.commonTopicWindows.length+'개 비교창 · 최대 50개 표시.');
 for(const w of r.commonTopicWindows.slice(0,50)){
  const c=add(common,'article');c.className='claim';c.dataset.commonPremiseWindow=w.month;
  add(c,'h4',w.month+' · '+researchIndexLabel(w.ticker)+' · '+w.target+' ('+w.precision+') · '+w.scenario+' · '+w.unit+(w.unit==='return_pct'?' · 기준 '+(w.baseDate??'미확인')+' / '+(w.baseValue??'미확인'):''));
  add(c,'p','수치 수정 비교 '+w.comparableGroups+' / '+w.receivedGroups+'개 그룹 · 하향 '+w.downGroups+'개 · 제외 '+w.excluded.length+'개');
  if(w.revisions.length){
   const compare=add(c,'section');compare.dataset.reasonComparison=w.month;
   add(compare,'h5','직전 발표와 수정 사유 비교 · 하향 '+w.downGroups+'개 그룹');
   const amount=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:6});
   for(const x of w.revisions){
    const row=add(compare,'article');row.dataset.reasonGroup=x.group;
    add(row,'strong',x.institution+' · '+(x.change<0?'하향':x.change>0?'상향':'유지')+' · '+amount(x.before)+' → '+amount(x.after)+(w.unit==='return_pct'?'%':'포인트'));
    add(row,'p',x.previous+' ('+x.previousAt+') → '+x.id+' ('+x.publishedAt+')');
    if(!x.reasons.length)add(row,'p','변경 사유 미확인');
    for(const t of x.reasons)add(row,'p',labels[t.topic]+' · 직전 사유 '+(t.old??'미확인')+' → 이번 사유 '+(t.current??'미확인'));
   }
  }
  if(w.negative){
   const n=w.negative,fmt=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:2});
   add(c,'p','수익률 0% 미만 전망 · 같은 '+n.n+'개 그룹 중 직전 '+n.before+'개 → 수정 '+n.after+'개 · 비중 변화 '+fmt(n.changePP)+'%p · 건수 증가율 '+(n.growthPct===null?'직전 0건으로 미산출':fmt(n.growthPct)+'%')).dataset.negativeForecast=w.month;
   add(c,'p','하락 전망 진입 발표 '+(n.entrants.join(', ')||'없음')+' · 이탈 발표 '+(n.exits.join(', ')||'없음'));
  }else if(w.unit==='index_points')add(c,'p','목표지수 하향과 하락 전망은 별개입니다. 하락 전망 증가율은 같은 기준의 수익률 자료에서 계산합니다.');
  for(const x of w.excluded)add(c,'p','제외 '+x.groupId+' · '+(x.reason==='multiple-pairs'?'복수 수정쌍':'수치 수정 미확인')+' · '+x.statementIds.join(', '));
  for(const t of w.topics){
   if(t.risk.checked){
    const r=t.risk;
    add(c,'p',labels[t.topic]+' 위험 언급 '+r.mentioned+'/'+r.checked+'개 그룹 · 미확인 '+r.unknown+'개 · 언급과 동시 하향 '+r.down+'개 · 언급 발표 '+(r.ids.join(', ')||'없음')).dataset.riskMention=t.topic;
   }
   const e=add(c,'p',labels[t.topic]+' · 문구 변경 '+t.changed+' / 비교 '+t.compared+' · 미확인 '+t.unknown+' · 하향 중 문구 변경 '+t.downAndChanged+' / 비교 '+t.downCompared);e.dataset.commonPremiseTopic=t.topic;
  }
 }
 $('ipStatus').textContent='입력 전망 전제 비교 · 원문 및 인과관계 미검증 · 자동 전망 변경 없음';}
const guide=add(disclosure,'p','전제 JSON의 각 메모에 riskMentioned를 선택 입력합니다. 해당 위험을 명시했으면 true, 검토 결과 언급이 없으면 false입니다. 생략하거나 발표 이후에 확인된 근거는 미확인으로 둡니다. 문구 변경만으로 위험을 추정하지 않습니다.');
disclosure.querySelector('summary').after(guide);
function reset(){clear();$('ipConsent').checked=false;$('ipFile').disabled=true;}
$('ipConsent').onchange=()=>{clear();$('ipFile').disabled=!active()||!records||!$('ipConsent').checked;};
$('ipClear').onclick=reset;
$('ipFile').onchange=async()=>{const f=$('ipFile').files[0];clear();const n=epoch;try{if(!active()||!f||!f.size||f.size>1000000||!records||!$('ipConsent').checked)throw Error('자료 및 이용조건 확인');const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));if(n!==epoch||!active()||!records||!$('ipConsent').checked)return;const opts={consent:true,asOf:new Date().toISOString()};if(p.format===DROP_FORMAT)drawWarnings(reviewInstitutionWarnings(p,records,{...opts,calendar:boundedSessions,market:$('institutionActualConsent').checked&&market?.ticker===$('institutionTicker').value?market:null}));else if(p.format===DIRECTION_FORMAT)drawDirections(reviewInstitutionDirections(p,records,opts));else if(p.format===PUBLISHED_PATH_FORMAT)drawPublishedPaths(reviewInstitutionPublishedPaths(p,records,opts));else if(p.format===AVAILABILITY_FORMAT)drawAvailability(reviewInstitutionAvailability(p,records,opts));else draw(reviewInstitutionPremises(p,records,{...opts,calendar:boundedSessions,market:$('institutionActualConsent').checked&&market?.ticker===$('institutionTicker').value?market:null}));}catch(e){if(n===epoch&&active())$('ipStatus').textContent='검토 보류: '+e.message;}finally{if(n===epoch)$('ipFile').value='';}};
new MutationObserver(changes=>{if(!disclosure.open||changes.some(x=>x.oldValue!==null))reset();}).observe(disclosure,{attributes:true,attributeFilter:['open'],attributeOldValue:true});
window.addEventListener('pagehide',reset);
setPremiseStatements(null);

function drawDirections(r){
 const root=$('ipOutput'),direction={up:'상승',neutral:'중립',down:'하락',unclassified:'미분류'},reasons={missing:'연결 근거 미확보','source-mismatch':'원문 주소 불일치',late:'발표 이후 가용 근거','not-explicit':'방향 명시 근거 부족',declared:'입력 원문 방향 선언'};
 add(root,'h3','발표별 방향·판단 근거');add(root,'p','상승 '+r.counts.up+' · 중립 '+r.counts.neutral+' · 하락 '+r.counts.down+' · 미분류 '+r.counts.unclassified+'건 · 연결되지 않은 메모 '+r.unlinkedNotes+'건 · 미래 발표 제외 '+r.futureStatements+'건');
 add(root,'p','입력 발표 건수이며 기관별 컨센서스 또는 실제 전망 확률이 아닙니다. 방향을 수치나 문장으로 자동 추정하지 않습니다.');
 for(const x of r.rows){
  const d=x.record,e=x.evidence,a=add(root,'article');a.className='claim';a.dataset.directionStatement=d.id;
  add(a,'h4',d.institution+' · '+researchIndexLabel(d.ticker)+' · '+d.target+' · '+d.scenario);
  add(a,'p','발표 '+d.publishedAt+' · 방향 '+direction[x.direction]+' · '+reasons[x.status]);
  add(a,'p','방향 원문: '+(e?.directionQuote??'미확인'));add(a,'p','판단 근거: '+(e?.basis??'미확인'));add(a,'p','조건: '+(e?.conditions??'미확인'));add(a,'p','불확실성: '+(e?.uncertainty??'미확인'));
  add(a,'p','투자비중 원문: '+(e?.allocationOutlook??'미확인')).dataset.qualitativeAllocation=d.id;
  add(a,'p','산업전망 원문: '+(e?.industryOutlook??'미확인')).dataset.qualitativeIndustry=d.id;
  add(a,'p','정성 근거는 목표지수·예상수익률·수치 범위 통계로 환산하지 않습니다.');
  if(e)add(a,'p','선언 가용 시각 '+e.availableAt+' · 독립 검증 전');
  const link=add(a,'a','발표 원문: '+d.sourceTitle);link.href=d.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';
 }
 $('ipStatus').textContent='입력 방향·근거 조회 · 원문 독립 검증 전 · 자동 전망 변경 없음';
}

function drawPublishedPaths(r){
 const root=$('ipOutput'),svg=(tag,attrs={},text)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;};
 const reasons={'unlinked':'연결 발표 없음','future-publication':'미래 발표 제외','unit-mismatch':'원발표 단위 불일치','source-mismatch':'원문 주소 불일치','late-evidence':'발표 이후 가용 근거','outside-target':'발표일~목표기간 밖','target-value-mismatch':'원발표 목표 수치 불일치'};
 add(root,'h3','기관 원문 발표 경로 및 수치 범위');add(root,'p','원문에 명시된 날짜별 점과 수치 범위만 별도 표시합니다. 점 사이의 가격 경로를 보간하지 않습니다. 원문 독립 검증 전이며 기존 통계와 모델에 반영하지 않습니다.');
 for(const x of r.rows){
 const a=add(root,'article');a.className='claim';a.dataset.publishedPathId=x.statementId;const d=x.record,e=x.evidence;
 add(a,'h4',d?d.institution+' · '+researchIndexLabel(d.ticker)+' · '+d.target+' · '+d.scenario:x.statementId);
 if(!e){add(a,'p','표시 보류 · '+reasons[x.status]);continue;}
 add(a,'p','발표 '+d.publishedAt+' · 원문 가용 '+e.availableAt);add(a,'p','원문 발췌: '+e.sourceQuote);
 const dates=[...new Set([...e.points.map(p=>p.date),...e.ranges.flatMap(p=>[p.start,p.end])])].sort();
 const vs=[...e.points.map(p=>p.value),...e.ranges.flatMap(p=>[p.low,p.high])],lo=Math.min(...vs),hi=Math.max(...vs);
 const start=dates[0],end=dates.at(-1);
 const sparse=Date.parse(end)-Date.parse(start)>=12000*86400000;
 const host=add(a,'div');
 mountEventRange(host,sparse?dates.map(date=>({date})):calendarRangeRows(start,end),[],{},{
  coordinateLabel:sparse?'원문 경계일':'달력 일수',
  description:'그래프만 선택 기간에 맞춥니다. 아래 원문 수치와 기간은 그대로이며 점 사이 값을 추정하지 않습니다.',
  renderChart(surface,visible){
   surface.replaceChildren();
   const from=visible[0].date,to=visible.at(-1).date,loT=Date.parse(from),hiT=Date.parse(to);
   const xx=t=>loT===hiT?240:55+365*(Date.parse(t)-loT)/(hiT-loT),yy=v=>lo===hi?100:165-125*((v-lo)/(hi-lo));
   const chart=add(surface,'div');chart.className='institution-history-chart institution-revision-chart';chart.tabIndex=0;chart.setAttribute('role','region');chart.setAttribute('aria-label','원문 발표 점 및 수치 범위 그래프');
   const g=svg('svg',{viewBox:'0 0 480 205',role:'img','aria-label':'원문 발표 수치만 표시, 연결선 없음'});
   for(const [v,i] of [[lo,0],[hi,1]]){if(i&&lo===hi)continue;g.append(svg('text',{x:50,y:yy(v)+4,'text-anchor':'end',fill:'#bac8df','font-size':12},v));}
   let count=0;
   for(const p of e.ranges){
    if(p.start>to||p.end<from)continue;
    const left=p.start<from?from:p.start,right=p.end>to?to:p.end;
    const x1=xx(left),x2=xx(right),y1=yy(p.high),y2=yy(p.low);
    const node=svg('g',{'data-published-range':p.start,'data-visible-start':left,'data-visible-end':right});
    node.append(svg('rect',{x:x1,y:y1,width:Math.max(2,x2-x1),height:Math.max(2,y2-y1),fill:'#74d5b4','fill-opacity':.24,stroke:'#74d5b4'}),
     svg('title',{},'원문 '+p.start+' ~ '+p.end+' · '+p.low+' ~ '+p.high+' 포인트'));
    g.append(node);count++;
   }
   for(const p of e.points){
    if(p.date<from||p.date>to)continue;
    const node=svg('circle',{cx:xx(p.date),cy:yy(p.value),r:5,fill:'#80b6ff','data-published-point':p.date});
    node.append(svg('title',{},p.date+' · '+p.value+' 포인트'));g.append(node);count++;
   }
   if(!count){chart.textContent='표시 구간에 원문 발표 점이나 수치 범위가 없습니다.';return;}
   for(const [date,anchor,xv] of [[from,'start',55],[to,'end',420]]){
    if(from===to&&anchor==='end')continue;
    g.append(svg('text',{x:xv,y:190,'text-anchor':anchor,fill:'#bac8df','font-size':12},date));
   }
   chart.append(g);
  }
 });
 for(const p of e.ranges)add(a,'p','원문 범위 '+p.start+' ~ '+p.end+' · '+p.low+' ~ '+p.high+' 포인트');
 for(const p of e.points)add(a,'p','원문 점 '+p.date+' · '+p.value+' 포인트');
 const link=add(a,'a','발표 원문: '+d.sourceTitle);link.href=e.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';
 }
 $('ipStatus').textContent='입력 원문 경로·범위 조회 · 독립 검증 전 · 자동 전망 변경 없음';
}

function drawAvailability(r){
 const root=$('ipOutput'),labels={missing:'가용시각 근거 미확보','source-mismatch':'발표 원문 주소 불일치','publication-mismatch':'발표 시각 불일치','before-publication':'공개 발표 이전 가용 선언 보류','after-cutoff':'조회 기준시각 이후 가용 선언 제외','declared-local':'입력 선언 · 독립 검증 전'};
 add(root,'h3','발표별 최초 이용가능 시각 검토');add(root,'p','발표 시각과 최초 공개 이용가능 시각은 별개입니다. 선언된 근거만 표시하며 실제 과거 가용성·예측성과·모델 반영을 입증하지 않습니다. 연결되지 않은 근거 '+r.unlinkedNotes+'건 · 미래 발표 제외 '+r.futureStatements+'건');
 for(const x of r.rows){const d=x.record,a=add(root,'article');a.className='claim';a.dataset.availabilityStatement=d.id;add(a,'h4',d.institution+' · '+researchIndexLabel(d.ticker)+' · '+d.target+' ('+d.precision+')');add(a,'p','발표 '+d.publishedAt);add(a,'p','최초 이용가능 시각 '+(x.evidence?x.evidence.availableAt:'미확인')+' · '+labels[x.status]);if(x.evidence)add(a,'p','입력 근거 '+x.evidence.evidenceRef);const link=add(a,'a','발표 원문: '+d.sourceTitle);link.href=d.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';}
 $('ipStatus').textContent='가용시각 입력 근거 검토 · 실제 최초 가용성 독립 검증 0건 · 모델 반영 없음';
}


const warnHelp=add(disclosure,'p','급락 경고 검토용 JSON은 format에 INVESTLAB_INSTITUTION_DROP_LOCAL_V1, ticker에 지수, threshold에 3 또는 5를 입력합니다. statements 배열에 발표별 id, sourceUrl, publishedAt, availableAt, warning(경고 명시 true, 확인한 비경고 false), basis(근거)를 넣습니다. 같은 지수의 종가 파일이 필요합니다.');
guide.after(warnHelp);
const citationGuide=add(disclosure,'p','위험 언급을 확인한 메모에 citation을 선택 입력할 수 있습니다. 예시 {"reportId":"report-A","version":"v2","originId":"release-1"}. 개정판은 보고서 ID를 유지하고 판본만 바꿉니다. 같은 원자료를 인용하면 기관이 달라도 동일한 원자료 ID를 쓰세요.');
warnHelp.after(citationGuide);
function drawWarnings(result){
 const root=$('ipOutput');
 add(root,'h3',researchIndexLabel(result.ticker)+' · '+result.threshold+'% 이상 급락 전 명시 경고 검토');
 add(root,'p','발표 전후 각 30일 이내의 연속 입력 종가를 사용하며 목표일까지 비교합니다. 앞선 하락이 있거나 발표일과 하락 구간이 겹치면 적중에서 제외합니다.');
 add(root,'p','분모는 후속 급락이 관측되고 경고 여부를 확인한 발표 수입니다. 같은 급락이 여러 발표와 연결될 수 있습니다. 미관측을 오경보로 간주하지 않습니다. 표본 수와 자료 누락의 한계로 신뢰도 등급은 보류합니다.');
 const labels={advance:'사전 경고 일치',miss:'경고 없음 · 이후 급락',unknown:'경고 여부 미확인',mismatch:'발표 원문 불일치',late:'발표 후 근거',overlap:'발표일 중첩', 'after-drop':'급락 이후 발표',pending:'비교 기간 미종료','no-followup':'후속 관측 부족',unobserved:'후속 급락 미관측'};
 const role=k=>k==='revision'?'수정':'확보 최초';
 if(!result.groups.length)add(root,'p','비교 가능한 정확한 목표일의 지수 전망 없음');
 for(const g of result.groups){
  const box=add(root,'article');box.dataset.warningGroup=g.groupId;
  add(box,'h4',g.institution+' · '+g.scenario+' · 비교 제외 '+g.excluded.length+'건');
  for(const x of g.parts)add(box,'p',role(x.role)+' · 발표 '+x.total+'건 · 사전 경고 '+(x.n?x.hits+'/'+x.n+'건 ('+(100*x.rate).toFixed(1)+'%)':'비교 보류')+' · 서로 다른 급락일 '+x.dates+'개');
  for(const r of g.rows){
   const row=add(box,'section');row.dataset.warningRecord=r.id;
   add(row,'strong',role(r.role)+' · '+r.id+' · '+labels[r.status]);
   add(row,'p',r.publishedAt+' → 목표 '+r.target+' · 후속 관측 '+r.intervals+'구간');
   if(r.basis)add(row,'p',(r.warning?'경고 명시':'비경고 확인')+' · '+r.basis);
   if(r.prior)add(row,'p','이전 급락 '+r.prior);
   if(r.overlap)add(row,'p','중첩 급락 '+r.overlap);
   if(r.next)add(row,'p','이후 급락 '+r.next+(r.lead===null?'':' · '+r.lead+'달력일 선행'));
  }
 }
 $('ipStatus').textContent='급락 경고 검토 · 입력 발표 기준 · 실제 성과 미검증';
}
