import {matchPolicyReference,readPolicyReference,POLICY_PATHS} from '../analysis/phase2-policy-contrast.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
let ref=null,epoch=0;
function render(){const root=$('psOutput');root.replaceChildren();if(!ref){$('psStatus').textContent='정책 환경 연구 참조 미연결';return;}
 try{const m=matchPolicyReference(ref,{asOf:new Date().toISOString(),consent:true,ticker:$('lsTicker').value,baseDate:$('lsDate').value});if(!m.matched){$('psStatus').textContent='참조 불일치: 지수·기준일을 확인하세요. 자동 변경하지 않습니다.';return;}
 const x=m.reference;$('psStatus').textContent='선언 지수·기준일 일치 · 실제 자료와 기준점 미검증';
 add(root,'p',x.researchId+' · 버전 '+x.dataVersion+' · '+x.ticker+' · '+x.baseDate+' · 비교시점 '+x.cutoff+' · 사례 '+x.caseIds.join(', '));
 for(const p of POLICY_PATHS){add(root,'h3',p.label);add(root,'p','검토 조건: '+p.condition+' · 반대 근거: '+p.counter);}
 add(root,'p','참조 정보만 연결합니다. 위 가정은 낙관·기준·비관 수익률과 자동 대응하지 않으며, 수익률·위험·현금 비율·주문을 자동 변경하지 않습니다.');
 }catch(e){$('psStatus').textContent='연결 보류: '+e.message;}}
function forget(){++epoch;ref=null;$('psFile').value='';render();}
$('psConsent').onchange=()=>{forget();$('psFile').disabled=!$('psConsent').checked;};$('psClear').onclick=()=>{forget();$('psConsent').checked=false;$('psFile').disabled=true;};
$('psFile').onchange=async()=>{const f=$('psFile').files[0];forget();const n=epoch;try{if(!f||f.size>65536||!$('psConsent').checked)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!$('psConsent').checked)return;ref=readPolicyReference(p,{asOf:new Date().toISOString(),consent:true});render();}catch(e){if(n===epoch)$('psStatus').textContent='등록 보류: '+e.message;}};
for(const id of ['lsTicker','lsDate'])for(const e of ['input','change'])$(id).addEventListener(e,render);
$('lsClear').addEventListener('click',()=>{forget();$('psConsent').checked=false;$('psFile').disabled=true;});
render();
