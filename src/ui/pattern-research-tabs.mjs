// Presentation-only grouping. No query, model, storage or network changes.
const ids=['explore','compare','follow','formation'];
const $=id=>document.getElementById(id);
const copy={explore:'유사구간 탐색 · 관측자료와 분석구간을 확인합니다.',compare:'패턴 비교 · 현재와 과거 유사사례의 중첩 및 차이를 연구합니다.',follow:'이후 흐름 · 같은 과거 사례의 후속 경로와 분포를 연구합니다. 미래 예측을 전제하지 않습니다.',formation:'형성 원인 · 형성 및 이탈 원인 후보를 자료와 대조합니다. 인과관계는 연구가설입니다.',all:'전체 보기 · 기존 연구 화면의 모든 영역을 확인합니다.',operations:'검증 및 운영 · 기존 연구 성과와 자료 관리 영역입니다.'};
let active='explore';
function syncEmpty(){ $('researchTabEmpty').hidden=!['compare','follow'].includes(active)||!$('result').hidden; }
function hide(id,off){$(id).toggleAttribute('data-research-inactive',off);}
function show(view,{focus=false}={}){if(!Object.hasOwn(copy,view))return;active=view;const all=view==='all';for(const id of ids){hide('researchPanel-'+id,!all&&view!==id);const tab=$('researchTab-'+id),chosen=view===id;tab.setAttribute('aria-selected',String(chosen));tab.tabIndex=chosen||(!ids.includes(view)&&id===ids[0])?0:-1;}hide('result',!all&&!['compare','follow'].includes(view));hide('researchOperations',!all&&view!=='operations');for(const id of ['researchPairDetails','researchMoreMaps','researchCaseDetails','researchHistoricOutcome'])$(id).open=all;$('researchTabPurpose').textContent=copy[view];$('researchAllView').setAttribute('aria-pressed',String(all));$('researchOpsView').setAttribute('aria-pressed',String(view==='operations'));syncEmpty();if(focus&&ids.includes(view))$('researchTab-'+view).focus();}
for(const id of ids)$('researchTab-'+id).addEventListener('click',()=>show(id));
$('researchTabList').addEventListener('keydown',e=>{const idx=ids.findIndex(id=>e.target.id==='researchTab-'+id);if(idx<0)return;const next={ArrowRight:(idx+1)%ids.length,ArrowLeft:(idx+ids.length-1)%ids.length,Home:0,End:ids.length-1}[e.key];if(next===undefined)return;e.preventDefault();show(ids[next],{focus:true});});
$('researchAllView').addEventListener('click',()=>show('all'));$('researchOpsView').addEventListener('click',()=>show('operations'));
function routeHash(){const target=$(location.hash.slice(1));if(!target)return false;const panel=target.closest('[role=tabpanel]');if(panel)show(panel.id.slice('researchPanel-'.length));else if(target.id==='result')show('compare');else if($('researchOperations').contains(target))show('operations');else return false;for(let node=target;node;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;return true;}
window.addEventListener('hashchange',routeHash);
function prepareCase(e){const target=e.target instanceof Element?e.target:null;if(!target||active==='all')return;if(target.closest('#longChart [data-case],#recentMap [data-case]')){show('compare');$('researchCaseDetails').open=true;}else if(target.closest('#topCases [data-detail-case],#partialCases [data-detail-case]'))$('researchCaseDetails').open=true;}
document.addEventListener('click',prepareCase,true);
document.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')prepareCase(e);},true);
// Explicit user analysis opens its results; automatic slider reanalysis stays on the chosen view.
$('analyze').addEventListener('click',e=>{if(e.isTrusted&&active==='explore'&&!$('result').hidden)show('compare');});
new MutationObserver(syncEmpty).observe($('result'),{attributes:true,attributeFilter:['hidden']});
if(!routeHash())show('explore');
