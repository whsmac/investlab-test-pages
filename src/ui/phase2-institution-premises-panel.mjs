import {reviewInstitutionPremises} from '../analysis/phase2-evidence-crosschecks.mjs';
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
$('ipFile').onchange=async()=>{const f=$('ipFile').files[0];clear();const n=epoch;try{if(!active()||!f||!f.size||f.size>1000000||!records||!$('ipConsent').checked)throw Error('자료 및 이용조건 확인');const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));if(n!==epoch||!active()||!records||!$('ipConsent').checked)return;draw(reviewInstitutionPremises(p,records,{consent:true,asOf:new Date().toISOString()}));}catch(e){if(n===epoch&&active())$('ipStatus').textContent='검토 보류: '+e.message;}finally{if(n===epoch)$('ipFile').value='';}};
new MutationObserver(changes=>{if(!disclosure.open||changes.some(x=>x.oldValue!==null))reset();}).observe(disclosure,{attributes:true,attributeFilter:['open'],attributeOldValue:true});
window.addEventListener('pagehide',reset);
setPremiseStatements(null);
