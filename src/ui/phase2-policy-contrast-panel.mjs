import {researchIndexLabel} from './phase2-research-display.mjs';
import {dimensions,policyBackdrop} from '../analysis/phase2-policy-backdrop.mjs';
import {joinPolicyStudy,comparePolicyEnvironments,comparePolicyPricePaths,POLICY_REFERENCE_FORMAT} from '../analysis/phase2-policy-contrast.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const e=document.createElement(t);e.textContent=s;p.append(e);return e;};
const fmt=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확인';
const dir={increasing:'증가',decreasing:'감소',unchanged:'유지'};
let review=null,risk=null,result=null,epoch=0,priceRows=null;
function invalidate(){result=null;$('pcOutput').replaceChildren();$('pcExport').disabled=true;$('pcStatus').textContent='비교 조건 및 자료 연결 확인';}
function forget(){++epoch;risk=null;$('pcFile').value='';invalidate();}
export function setPolicyContrastReview(r,rows=null){review=r;priceRows=rows;forget();$('pcConsent').checked=false;$('pcFile').disabled=true;const root=$('pcChoose');root.replaceChildren();for(const c of r?.cases??[]){if(!/^[A-Za-z0-9._-]{1,80}$/.test(c.id))continue;const l=add(root,'label'),i=add(l,'input');i.type='checkbox';i.value=c.id;i.onchange=invalidate;l.append(document.createTextNode(' '+c.id+' · '+c.publishedAt));}}
function render(){invalidate();try{
 if(!review||!risk||!$('pcConsent').checked)throw Error('가격·정책 사건 및 위험자료 미연결');
 const reference={format:POLICY_REFERENCE_FORMAT,researchId:$('pcId').value,dataVersion:$('pcVersion').value,ticker:review.ticker,baseDate:$('pcDate').value,cutoff:$('pcCutoff').value,caseIds:[...$('pcChoose').querySelectorAll('input:checked')].map(x=>x.value)};
 const r=comparePolicyEnvironments(review,risk,reference,{consent:true,asOf:new Date().toISOString()});
 const root=$('pcOutput');add(root,'p',r.reference.researchId+' · '+researchIndexLabel(r.reference.ticker)+' · 기준일 '+r.reference.baseDate+' · 자료 버전 '+r.reference.dataVersion+' (사용자 선언, 기준점 미검증)');
 add(root,'p','기준일 전 근거는 뉴욕 기준일 시작 직전 '+r.priorThrough+'까지입니다. 조회 마감 시점의 값은 사후 대조용입니다.').dataset.policyPriorThrough=r.priorThrough;
 const cohort=add(root,'details');
 cohort.dataset.policyCohorts='true';
 add(cohort,'summary','2018년·2022년·기타 연도 반등과 낙폭 비교');
 add(cohort,'p','선택한 정책 사건을 뉴욕 공개 연도로 묶습니다. 기간별로 기준일 전에 끝난 사례 중 기준 종가가 앞선 구간부터 채택합니다. 시차는 각 기간 안에 반등을 확인한 사례만 계산합니다.');
 for(const w of r.cohorts){
  const section=add(cohort,'section');section.dataset.cohortWindow=w.observations;
  add(section,'h4',w.observations+'회 · 미확보 '+w.missing+'건 · 중첩 제외 '+w.excluded.length+'건');
  for(const g of w.groups){
   const label=g.cohort==='other'?'기타 연도':g.cohort+'년';
   add(section,'p',label+' · '+(g.ids.length?'반등 확인 '+g.confirmed+'/'+g.ids.length+'건 · 시차 중앙값 '+(g.confirmed?fmt(g.medianLag)+'회':'미산출')+
    ' · 수익률 중앙값 '+fmt(g.medianReturn)+'% · 최대 낙폭 중앙값 '+fmt(g.medianDrawdown)+'% · '+g.ids.join(', '):'비교 사례 없음'));
  }
  for(const x of w.excluded)add(section,'p',x.id+' · '+x.withId+'와 중첩');
 }
 add(root,'h3','동일 경과 관측 가격 비교');
 try{if(!priceRows)throw Error('가격 자료 미연결');const a=comparePolicyPricePaths(review,reference,priceRows,{consent:true,asOf:new Date().toISOString()});add(root,'p','기준 '+a.researchId+' / '+a.dataVersion+' · 현재 지정일 '+a.current.anchor+' → '+a.current.through+' · 동일 '+a.elapsed+' 제공 관측 간격 · 원문/거래일/정책 기준 미검증');
 add(root,'p',a.elapsed?'동일 경과 비중첩 '+a.accepted.length+'건 · 중복 제외 '+a.overlaps.length+'건 · 시작 종가가 앞선 사례부터 채택합니다.':'경과 관측이 없어 가격 비교 표본을 구성하지 않습니다.').dataset.policyDisjoint='true';
 for(const x of a.overlaps)add(root,'p',x.id+' · '+x.withId+'와 종가 구간 중복');
 const wrap=add(root,'div');wrap.className='wave-scroll';const t=add(wrap,'table');t.dataset.policyPrice='true';const head=add(add(t,'thead'),'tr');for(const x of ['구간','기준일','종료일','수익률 %','MDD %','상태'])add(head,'th',x);const body=add(t,'tbody');const tr=add(body,'tr');for(const v of ['현재 지정',a.current.anchor,a.current.through,fmt(a.current.returnPct),fmt(a.current.mddPct),'제공 관측'])add(tr,'td',v);
 for(const c of a.cases){const tr=add(body,'tr');for(const v of [c.id,c.from??'—',c.to??'—',fmt(c.returnPct),fmt(c.mddPct),({observed:'동일 경과',missing:'기준 연결 미확보',insufficient:'동일 기간 부족', 'not-prior':'현재 기준 이전 사례 아님'})[c.status]])add(tr,'td',v);}
 }catch(e){add(root,'p','동일 경과 가격 비교 보류: '+e.message);}
 for(const c of r.cases){add(root,'h3',c.id+' · '+(c.cohort==='other'?'기타 연도':c.cohort+'년')+' · '+c.kind);
 const boundary=add(root,'p',c.prior?'현재 기준일 전 종료 '+c.windows.length+'건 · 현재 기준일과 겹쳐 제외 '+c.excludedWindows+'건':'현재 기준일 당일 또는 이후 발표 · 과거 비교 제외');
 boundary.dataset.policyBoundary=c.id;
 if(!c.prior)continue;
 add(root,'p','회복 후보 확인 시차 '+fmt(c.lag)+' 관측일 · '+(c.overlap===null?'중첩 미확인':c.overlap?'중첩 기간 있음':'선택된 완료 구간 내 중첩 없음')+' · '+c.windows.map(w=>w.observations+'일 '+fmt(w.returnPct)+'% / MDD '+fmt(w.maxDrawdownPct)+'%').join(' · '));
 const relation={same:'같음',different:'다름',unknown:'미확인'};
 add(root,'p','과거와 방향 비교 가능 · 기준일 전 '+c.evidence.filter(e=>e.priorRelation!=='unknown').length+'개 · 조회 마감 '+c.evidence.filter(e=>e.relation!=='unknown').length+'개 · 양쪽 비교 중 일치 여부 변화 '+c.evidence.filter(e=>e.changedRelation).length+'개');
 const wrap=add(root,'div');wrap.className='wave-scroll';const t=add(wrap,'table'),h=add(add(t,'thead'),'tr');for(const x of ['지표','과거 D-1 값 / 방향','기준일 전 값 / 방향','과거와 비교 · 기준일 전','조회 마감 값 / 방향','과거와 비교 · 사후'])add(h,'th',x);
 for(const e of c.evidence){const tr=add(t,'tr');for(const x of [e.historical.label,fmt(e.historical.value)+' '+(e.historical.unit??'')+' / '+(dir[e.historical.direction]??'미확인')+' · '+(e.historical.observationDate??'—'),fmt(e.baseline.value)+' '+(e.baseline.unit??'')+' / '+(dir[e.baseline.direction]??'미확인')+' · '+(e.baseline.observationDate??'—'),relation[e.priorRelation],fmt(e.current.value)+' '+(e.current.unit??'')+' / '+(dir[e.current.direction]??'미확인')+' · '+(e.current.observationDate??'—'),{same:'같음',different:'다름',unknown:'미확인'}[e.relation]])add(tr,'td',x);}}
 for(const p of r.paths){add(root,'h3',p.label);add(root,'p','검토 조건: '+p.condition+' · 반대 근거: '+p.counter);}
 attachBackdrop(root,r);add(root,'p','기본 위험자료에서 미연결: '+r.missingDimensions.join(' · ')+' · 자동 분류·확률·목표지수 없음');
 if(r.nonPriorIds.length){
  $('pcStatus').textContent='참조 저장 보류 · 과거 비교에서 제외된 사례 선택을 해제하거나 기준일을 확인하세요. '+r.nonPriorIds.join(', ');
  return;
 }
 result=r;attachPolicyPattern(root,r);$("pcExport").disabled=false;$('pcStatus').textContent='입력 자료 비교 · 실제 출처 및 현재 기준점 미검증';
 }catch(e){$('pcStatus').textContent='연구 보류: '+e.message;}}
$('pcConsent').onchange=()=>{forget();$('pcFile').disabled=!$('pcConsent').checked;};$('pcClear').onclick=()=>{forget();$('pcConsent').checked=false;$('pcFile').disabled=true;for(const id of ['pcId','pcVersion','pcDate','pcCutoff'])$(id).value='';for(const i of $('pcChoose').querySelectorAll('input'))i.checked=false;};
$('pcFile').onchange=async()=>{const f=$('pcFile').files[0];forget();const n=epoch;try{if(!f||f.size>2000000||!$('pcConsent').checked)throw Error('자료 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!$('pcConsent').checked)return;risk=p;$('pcStatus').textContent='파일 선택 · 비교 실행 시 형식 검증';}catch(e){if(n===epoch)$('pcStatus').textContent='등록 보류: '+e.message;}};
for(const id of ['pcId','pcVersion','pcDate','pcCutoff'])$(id).oninput=invalidate;$('pcRun').onclick=render;
$('pcExport').onclick=()=>{if(!result)return;const u=URL.createObjectURL(new Blob([JSON.stringify(result.reference,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='INVESTLAB-policy-contrast-reference.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};

function attachPolicyPattern(root,r){
 const panel=add(root,'details');panel.id='pcPatternLink';panel.style.overflowWrap='anywhere';
 add(panel,'summary','09번 유사사례를 연결해 10번에서 보기');
 add(panel,'p','연결 파일에 선택한 유사사례 요약, 사건의 발표시각과 유형, 기준일 전 지표 방향 비교를 담습니다. 원시 시세와 지표 값은 제외합니다.');
 const input=add(add(panel,'label','09번 정책 연구용 JSON '),'input');input.type='file';input.accept='.json';input.style.maxWidth='100%';
 const status=add(panel,'p');status.setAttribute('role','status');
 const save=add(panel,'button','10번 연결 파일 저장');save.type='button';save.disabled=true;
 let bundle=null,sequence=0;
 const active=()=>panel.isConnected&&result===r&&$('pcConsent').checked;
 input.onchange=async()=>{
  const file=input.files[0],seq=++sequence;
  bundle=null;save.disabled=true;status.textContent='';
  try{
   if(!active()||!file?.size||file.size>32000)throw Error('파일 크기와 동의를 확인하세요.');
   const text=await file.text();
   if(!active()||seq!==sequence)return;
   bundle=joinPolicyStudy(r,JSON.parse(text),{consent:true,asOf:new Date().toISOString()});
   const c=bundle.link.pattern.case;
   status.textContent='일치 · '+bundle.link.eventId+' · '+c.selected.start+' ~ '+c.selected.end+' · 비교 기준 '+c.queryEnd+' · 원자료 미검증';
   save.disabled=false;
  }catch(e){if(active()&&seq===sequence)status.textContent=e instanceof SyntaxError?'JSON 형식 오류':e.message;}
 };
 save.onclick=()=>{
  if(!active()||!bundle)return;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(bundle)],{type:'application/json'}));
  a.download='policy-study-'+bundle.reference.baseDate+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
}

function attachBackdrop(root,r){
 const panel=add(root,'details');panel.id='pcBackdrop';panel.style.overflowWrap='anywhere';
 add(panel,'summary','물가·경기·밸류에이션과 정책 제약 추가 대조');
 add(panel,'p','종류, 관측일, 값 또는 근거 문장, 발표시각, 가용시각, 출처, 판본 순으로 표에서 7열을 복사하세요. 제목 행은 제외하고 시각에는 시간대를 포함하세요.');
 add(panel,'p',Object.entries(dimensions).map(([k,v])=>k+' '+v).join(' · '));
 add(panel,'p','형식 예시 · CPI / 2022-10-31 / 3.2 / 2022-11-10T13:30:00Z / 2022-11-10T13:31:00Z / 예시 / v1');
 add(panel,'p','발표 24시간 전과 뉴욕 기준일 직전까지 입력한 자료 중 가장 최근 관측일을 사용합니다. 자료의 경과 기간을 확인하세요. 이 화면에서만 대조하며 저장·전송하지 않습니다.');
 const input=add(add(panel,'label','탭으로 구분한 자료'),'textarea');input.rows=5;input.style.cssText='display:block;box-sizing:border-box;width:100%;font-size:16px';
 const run=add(panel,'button','추가 자료 대조'),clear=add(panel,'button','입력과 결과 지우기');
 run.type=clear.type='button';
 const out=add(panel,'div');out.setAttribute('role','status');
 input.oninput=()=>out.replaceChildren();
 clear.onclick=()=>{input.value='';out.replaceChildren();};
 const describe=x=>x.status==='missing'?'가용 자료 없음':x.status==='conflict'?x.date+' 출처·판본 충돌':x.date+' · '+x.value+' · '+x.source+' '+x.version+' · 발표 '+x.published+' · 가용 '+x.available;
 run.onclick=()=>{
  out.replaceChildren();
  try{
   const result=policyBackdrop(input.value,r,{consent:$('pcConsent').checked});
   if(!result.length)add(out,'p','기준일 전 비교 대상이 없습니다.');
   for(const c of result){
    add(out,'h4',c.id+' · '+c.through+' / '+r.priorThrough);
    for(const row of c.comparisons){
     const d=add(out,'details');
     const diff=row.reused?'같은 관측·판본 재사용':row.difference!==null?'기준일 전 − 과거 '+fmt(row.difference)+(row.kind==='PE'?'배':'%p'):
      row.kind==='LIMIT'?'문구 대조 · 자동 판정 없음':row.past.status==='available'&&row.current.status==='available'?'출처 다름':'수치 비교 보류';
     add(d,'summary',dimensions[row.kind]+' · '+diff);
     add(d,'p','과거 '+describe(row.past));add(d,'p','기준일 전 '+describe(row.current));
    }
   }
  }catch(e){out.textContent=e.message;}
 };
}
