import {reviewInstitutionPremises,reviewInstitutionDirections,DIRECTION_FORMAT} from '../analysis/phase2-evidence-crosschecks.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={rates:'금리',inflation:'물가',growth:'경기',earnings:'실적',credit:'신용',liquidity:'유동성',valuation:'밸류에이션',other:'기타',same:'동일 문구',changed:'문구 변경',unknown:'미확인'};
let records=null,epoch=0;
const disclosure=$('institutionPremises').querySelector('details'),section=$('institutionLocalReview');
const active=()=>disclosure.open&&!section.hidden&&$('institutionConsent').checked&&!['flows','collection'].includes($('institutionTab').value);
function clear(){++epoch;$('ipFile').value='';$('ipOutput').replaceChildren();$('ipStatus').textContent=records?'발표자료 연결 · 전제 근거 선택':'발표자료 미연결';}
export function setPremiseStatements(next){records=next;clear();$('ipConsent').checked=false;$('ipConsent').disabled=!records;$('ipFile').disabled=true;}
function draw(r){const root=$('ipOutput');add(root,'p','동일 목표·시나리오·단위의 연속 발표 '+r.rows.length+'쌍 · 연결되지 않은 메모 '+r.unlinkedNotes+'건');for(const x of r.rows){const d=add(root,'details');add(d,'summary',x.after.institution+' · '+x.after.ticker+' · '+x.after.target+' · '+x.after.scenario);add(d,'p',x.before.id+' · '+x.before.publishedAt+' · '+x.before.value+' → '+x.after.id+' · '+x.after.publishedAt+' · '+x.after.value+' · 수치 차이 '+(x.change??'미확인')+' '+x.after.unit);if(!x.premises.length)add(d,'p','발표 당시 전제 근거 미확보');for(const p of x.premises){add(d,'h4',labels[p.topic]+' · '+labels[p.state]);for(const [k,v] of [['직전',p.before],['변경',p.after]]){add(d,'p',k+': '+(v?v.premise+' · 변경 이유 '+(v.revisionReason??'미확인')+' · 가용 '+v.availableAt:'미확인'));if(v){const a=add(d,'a','선언 원문');a.href=v.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';}}}}
 $('ipStatus').textContent='입력 전망 전제 비교 · 원문 및 인과관계 미검증 · 자동 전망 변경 없음';}
function reset(){clear();$('ipConsent').checked=false;$('ipFile').disabled=true;}
$('ipConsent').onchange=()=>{clear();$('ipFile').disabled=!active()||!records||!$('ipConsent').checked;};
$('ipClear').onclick=reset;
$('ipFile').onchange=async()=>{const f=$('ipFile').files[0];clear();const n=epoch;try{if(!active()||!f||!f.size||f.size>1000000||!records||!$('ipConsent').checked)throw Error('자료 및 이용조건 확인');const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));if(n!==epoch||!active()||!records||!$('ipConsent').checked)return;const opts={consent:true,asOf:new Date().toISOString()};if(p.format===DIRECTION_FORMAT)drawDirections(reviewInstitutionDirections(p,records,opts));else draw(reviewInstitutionPremises(p,records,opts));}catch(e){if(n===epoch&&active())$('ipStatus').textContent='검토 보류: '+e.message;}finally{if(n===epoch)$('ipFile').value='';}};
new MutationObserver(changes=>{if(!disclosure.open||changes.some(x=>x.oldValue!==null))reset();}).observe(disclosure,{attributes:true,attributeFilter:['open'],attributeOldValue:true});
window.addEventListener('pagehide',reset);
setPremiseStatements(null);

function drawDirections(r){
 const root=$('ipOutput'),direction={up:'상승',neutral:'중립',down:'하락',unclassified:'미분류'},reasons={missing:'연결 근거 미확보','source-mismatch':'원문 주소 불일치',late:'발표 이후 가용 근거','not-explicit':'방향 명시 근거 부족',declared:'입력 원문 방향 선언'};
 add(root,'h3','발표별 방향·판단 근거');add(root,'p','상승 '+r.counts.up+' · 중립 '+r.counts.neutral+' · 하락 '+r.counts.down+' · 미분류 '+r.counts.unclassified+'건 · 연결되지 않은 메모 '+r.unlinkedNotes+'건 · 미래 발표 제외 '+r.futureStatements+'건');
 add(root,'p','입력 발표 건수이며 기관별 컨센서스 또는 실제 전망 확률이 아닙니다. 방향을 수치나 문장으로 자동 추정하지 않습니다.');
 for(const x of r.rows){
  const d=x.record,e=x.evidence,a=add(root,'article');a.className='claim';a.dataset.directionStatement=d.id;
  add(a,'h4',d.institution+' · '+d.ticker+' · '+d.target+' · '+d.scenario);
  add(a,'p','발표 '+d.publishedAt+' · 방향 '+direction[x.direction]+' · '+reasons[x.status]);
  add(a,'p','방향 원문: '+(e?.directionQuote??'미확인'));add(a,'p','판단 근거: '+(e?.basis??'미확인'));add(a,'p','조건: '+(e?.conditions??'미확인'));add(a,'p','불확실성: '+(e?.uncertainty??'미확인'));
  if(e)add(a,'p','선언 가용 시각 '+e.availableAt+' · 독립 검증 전');
  const link=add(a,'a','발표 원문: '+d.sourceTitle);link.href=d.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';
 }
 $('ipStatus').textContent='입력 방향·근거 조회 · 원문 독립 검증 전 · 자동 전망 변경 없음';
}
