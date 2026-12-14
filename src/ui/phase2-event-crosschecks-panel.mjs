import {reviewRelease,reviewRiskPaths,RISK_PATHS} from '../analysis/phase2-evidence-crosschecks.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:4}):'미확인';
const state=x=>x===null?'미확인':x?'충족':'미충족';
function table(root,headers){const w=add(root,'div');w.className='wave-scroll';const t=add(w,'table'),h=add(add(t,'thead'),'tr');for(const x of headers)add(h,'th',x);return add(t,'tbody');}
function row(t,values){const tr=add(t,'tr');for(const x of values)add(tr,'td',String(x));}
function drawRelease(root,r){const a=r.plan;add(root,'p',a.id+' · '+a.metric+' · '+a.seriesId+' · '+a.period+' · '+a.unit+' · 등록 '+a.registeredAt+' · 예정 '+a.scheduledAt);add(root,'p','사전 가설: '+a.hypothesis+' · 조건 '+a.operator+' '+a.threshold+' · 사전 예상 '+fmt(a.expected)+' · 발표 전 컨센서스 '+fmt(r.consensus?.value));
 const t=table(root,['발표 버전','값','사전 예상 차이','컨센서스 차이','사전 조건','가용시각']);
 if(r.initial)row(t,['최초 발표 v1',fmt(r.initial.value),fmt(r.initial.vsExpected),fmt(r.initial.vsConsensus),state(r.initial.condition),r.initial.availableAt]);else row(t,['최초 발표 미확보','—','—','—','—','—']);
 for(const x of r.revisions)row(t,['사후 개정 v'+x.version,fmt(x.value),fmt(x.vsExpected),fmt(x.vsConsensus),state(x.condition),x.availableAt]);
 add(root,'p','최초 발표와 사후 개정치는 분리하며 사전 기록의 예상값을 변경하지 않습니다.');
 const q=table(root,['관측 지표','발표 전 시각·값','발표 후 시각·값','변화','가용시각']);for(const x of r.reactions)row(q,[x.kind,x.beforeAt+' · '+fmt(x.before),x.afterAt+' · '+fmt(x.after),fmt(x.delta)+' '+x.deltaUnit,x.availableAt]);
 for(const x of r.forecastChanges)add(root,'p','사후 전망 수정 참조 '+x.id+' · '+x.recordedAt+' · '+x.reason);
 add(root,'p','공식 발표·시각·전망 수정 및 실제 인과 미검증. 관측 구간 반응이며 사건의 독립 효과가 아닙니다.');
}
function drawRisk(root,r){add(root,'p','비교 기준 '+r.cutoff+' · 입력 위험 경로 '+r.paths.length+'건 · 중복 제거한 선언 근거 '+r.uniqueEvidenceCount+'건');for(const k of RISK_PATHS){const x=r.paths.find(p=>p.id===k[0]),d=add(root,'details');d.open=!!x;add(d,'summary',k[1]+' · '+(x?'연구 가설 입력':'미연결')+' · '+k[2].join('/'));if(!x){add(d,'p','연구 후보 지표 '+k[3].join(', ')+' · 자료 미확보');continue;}for(const [l,v] of [['가설',x.hypothesis],['전이경로',x.transmission],['완화조건',x.mitigation],['긍정 시나리오',x.positive]])add(d,'p',l+': '+v);const t=table(d,['지표','역할','원수치 조건','판정','가용시각','출처/근거']);for(const c of x.conditions)row(t,[c.label,c.role,c.direction,{match:'일치',different:'불일치',unknown:'미확인'}[c.state],c.evidence?.availableAt??'미확인',c.evidence?c.evidence.sourceId+' / '+c.evidence.evidenceRef:'미확인']);}
 add(root,'p','여러 경로에 중복 연결된 선언 근거 '+r.sharedEvidence.length+'건 · 합산 위험점수 없음');for(const x of r.sharedEvidence)add(root,'p','중복 경로: '+x.paths.join(' / ')+' · '+x.key);
}
function mount(prefix,review,draw){let epoch=0;const consent=$(prefix+'Consent'),file=$(prefix+'File'),root=$(prefix+'Output'),status=$(prefix+'Status');function clear(){++epoch;file.value='';root.replaceChildren();status.textContent='자료 미연결';}consent.onchange=()=>{clear();file.disabled=!consent.checked;};$(prefix+'Clear').onclick=()=>{clear();consent.checked=false;file.disabled=true;};file.onchange=async()=>{const f=file.files[0];clear();const n=epoch;try{if(!f||f.size>4000000||!consent.checked)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!consent.checked)return;draw(root,review(p,{consent:true,asOf:new Date().toISOString()}));status.textContent='로컬 연구 검토 · 공식 원자료 및 인과 미검증 · 자동 모델 반영 없음';}catch(e){if(n===epoch)status.textContent='검토 보류: '+e.message;}};consent.checked=false;file.disabled=true;clear();}
mount('relCheck',reviewRelease,drawRelease);mount('riskPath',reviewRiskPaths,drawRisk);
