import {readInstitutionPacket,inspectInstitutionStatements} from '../analysis/phase2-institution-outlook.mjs';
// Initial navigation surface; real institution collection/comparison remains D6.
const messages={
 comparison:'확보된 검증 기관 전망 없음 · 목표일 및 수치 비교 준비 중. 미확보는 미발표를 의미하지 않습니다.',
 monetary:'연준 공식 발표·위원 발언·선물시장 기대 자료 미연결. 서로 다른 자료 유형을 구분할 예정입니다.',
 flows:'기관 공시·투자 행동 자료 미연결. 공시일과 실제 보유 기준일을 구분합니다.',
 performance:'검증된 기관 전망 및 실제 결과 비교자료 없음. 적중률·오차 미표시.',
 collection:'수집대상 목록 원문 대조 및 이용조건 확인 필요. 자동 수집 미연결 · 수동 연구자료 등록 가능.'
};
const select=document.getElementById('institutionTab'),panel=document.getElementById('institutionPanel');
const render=()=>{panel.textContent=messages[select.value]??'조회 영역 미확인';};
select.addEventListener('change',render);render();

const $=id=>document.getElementById(id);let records=[],loaded=false,epoch=0;
function line(root,tag,t){const x=document.createElement(tag);x.textContent=t;root.append(x);return x;}
function show(resetTarget=false){
 const root=$('institutionReviewRows');root.replaceChildren();
 if(!loaded){$('institutionReviewStatus').textContent='자료 미연결';$('institutionTarget').replaceChildren(new Option('전체',''));return;}
 const opts={asOf:new Date().toISOString(),ticker:$('institutionTicker').value,unit:$('institutionUnit').value};
 const all=inspectInstitutionStatements(records,opts),prior=resetTarget?'':$('institutionTarget').value;
 $('institutionTarget').replaceChildren(new Option('전체',''),...all.targets.map(t=>new Option(t,t)));
 if(all.targets.includes(prior))$('institutionTarget').value=prior;
 const r=inspectInstitutionStatements(records,{...opts,target:$('institutionTarget').value});
 $('institutionReviewStatus').textContent='사용자 입력 자료 · 입력 금융그룹 '+r.receivedGroupCount+'개 · 독립 원문 검증 0개 · 모델 반영 없음';
 if(!r.latest.length)line(root,'p','선택 조건의 확보자료 없음 · 미발표를 의미하지 않음');
 for(const x of r.latest){const v=x.record,a=document.createElement('article');a.className='claim';line(a,'h3',v.institution+' · '+v.target+' ('+v.precision+')');line(a,'p','발표 '+v.publishedAt+' · '+v.scenario+' · '+v.value+(v.unit==='return_pct'?'%':v.unit==='index_points'?' 포인트':''));line(a,'p','직전 비교 '+(x.change===null?'미확인':String(x.change)+(x.changeUnit==='percentage-points'?'%p':' 포인트'))+' · 원문 확인 필요');if(x.comparisonStatus==='same-time-review')line(a,'p','동시 발표 중복 후보 · 비교 보류');line(a,'p','원본 제목: '+v.sourceTitle);line(a,'p','원본 주소: '+v.sourceUrl);root.append(a);}
}
$('institutionConsent').onchange=()=>{++epoch;records=[];loaded=false;$('institutionFile').value='';$('institutionFile').disabled=!$('institutionConsent').checked;show();};
$('institutionFile').onchange=async()=>{const token=++epoch;records=[];loaded=false;show();try{const f=$('institutionFile').files[0];if(!f||f.size>1000000||!$('institutionConsent').checked)throw Error('자료 확인 필요');const raw=JSON.parse(await f.text());if(token!==epoch)return;records=readInstitutionPacket(raw,{consent:true});loaded=true;show(true);}catch(e){if(token===epoch)$('institutionReviewStatus').textContent='자료 읽기 실패 · 형식 및 출처 확인 필요';}finally{if(token===epoch)$('institutionFile').value='';}};
for(const id of ['institutionTicker','institutionUnit','institutionTarget'])$(id).onchange=()=>show(id!=='institutionTarget');
