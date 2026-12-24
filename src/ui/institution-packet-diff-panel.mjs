import {compareInstitutionPackets} from '../analysis/institution-packet-diff.mjs';

const labels={groupId:'금융그룹',institution:'기관',ticker:'지수',target:'목표',precision:'목표 단위',
 scenario:'시나리오',unit:'단위',publishedAt:'발표 시각',value:'전망값',targetLow:'하한',targetHigh:'상한',
 baseDate:'기준일',baseValue:'기준값',sourceUrl:'원문 주소',sourceTitle:'원문 제목',scenarioCondition:'전제'};
const stateLabel={added:'현재만',missing:'이전만',changed:'동일 ID 변경'};
function add(root,tag,text=''){
 const node=document.createElement(tag);
 node.textContent=text;root.append(node);return node;
}
function render(out,{changes,samples,unchanged,replacements,matched},unit){
 const counts=Object.keys(stateLabel).map(k=>stateLabel[k]+' '+changes.filter(x=>x.state===k).length+'건');
 add(out,'p',[...counts,'동일 '+unchanged+'건'].join(' · '));
 const panel=add(out,'details');
 add(panel,'summary','비교 대상 그룹 구성 변화 · '+samples.length+'개 조건');
 const reasons={'not-in-scope':'이 조건에 비교 자료 없음','range-history':'범위만 제시한 전망 이력',
  'multiple-divisions':'같은 그룹 복수 부문','same-time-conflict':'같은 시각 발표 충돌',
  'outside-window':'발표 조회기간 밖','missing-baseline':'기준값 미확인','baseline-not-prior':'기준일이 발표일 이전이 아님'};
 for(const s of samples){
  const basis=s.baseDate?' · 기준 '+s.baseDate+' / '+s.baseValue:'';
  add(panel,'p',s.target+' · '+s.scenario+basis+' · '+s.previous+' → '+s.current+'개 그룹 · 제외 '+(s.lost.join(', ')||'없음')+' · 추가 '+(s.gained.join(', ')||'없음'));
  for(const [label,items] of [['현재 제외 사유',s.lostReasons],['이전 미포함 사유',s.gainedReasons]]){
   for(const x of items)add(panel,'p',label+' · '+x.groupId+' · '+reasons[x.reason]+(x.ids.length?' · 발표 ID '+x.ids.join(', '):''));
  }
 }
 if(replacements.length){
  const labels={older:'이전보다 오래된 발표',newer:'더 최근 발표',desk:'발표 기관·부문 변경','same-time':'같은 시각의 ID 또는 수치 변경'};
  const older=replacements.filter(x=>x.reason==='older').length;
  if(older)add(out,'p','최신 비교값이 더 오래된 발표로 바뀐 조건 '+older+'건 · 최신 원문 누락 여부를 확인하세요.');
  const details=add(out,'details');
  add(details,'summary','같은 그룹의 비교 발표 변경 · '+replacements.length+'건');
  for(const x of replacements){
   const basis=x.baseDate?' · 기준 '+x.baseDate+' / '+x.baseValue:'';
   const row=add(details,'details');
   add(row,'summary',[x.target,x.scenario,x.groupId,labels[x.reason]].join(' · ')+basis);
   for(const [name,r] of [['이전',x.prev],['현재',x.next]]){
    add(row,'p',[name,r.institution,r.statementId,r.publishedAt,r.value+(unit==='return_pct'?'%':' 포인트')].join(' · '));
   }
  }
 }
 showMatched(out,matched,unit);
 if(!changes.length)return;
 const nav=add(out,'div'),prev=add(nav,'button','이전 차이'),next=add(nav,'button','다음 차이');
 prev.type=next.type='button';
 const list=add(out,'div');
 let offset=0;
 function draw(){
  list.replaceChildren();
  prev.disabled=offset===0;next.disabled=offset+10>=changes.length;
  add(list,'p',(offset+1)+'~'+Math.min(offset+10,changes.length)+' / '+changes.length+'건');
  for(const x of changes.slice(offset,offset+10)){
   const r=x.current??x.previous;
   const d=add(list,'details');
   add(d,'summary',[stateLabel[x.state],x.id,r.institution,r.target,r.scenario].join(' · '));
   if(x.changed.length){
    for(const k of x.changed)add(d,'p',labels[k]+' · '+(x.previous[k]??'미제공')+' → '+(x.current[k]??'미제공'));
   }else{
    add(d,'p',[r.groupId,r.publishedAt,r.value??(r.targetLow+' ~ '+r.targetHigh),r.sourceTitle].join(' · '));
   }
  }
 }
 prev.onclick=()=>{if(offset>=10){offset-=10;draw();}};
 next.onclick=()=>{if(offset+10<changes.length){offset+=10;draw();}};
 draw();
}

export function mountPacketDiff(parent,records,options,readText,consented){
 const box=add(parent,'details');box.id='institutionPacketDiff';box.style.overflowWrap='anywhere';
 add(box,'summary','이전 전망 파일과 비교');
 add(box,'p','현재 지수·단위·목표·발표기간에 해당하는 발표 이력을 ID로 대조합니다. 목표 기간 이후 발표는 제외합니다. 한쪽에만 있는 ID는 조회 조건 변경 때문일 수도 있습니다. 원문 삭제나 실제 전망 수정 여부는 별도 확인이 필요합니다.');
 add(box,'p','이전 파일은 이 화면에서만 읽습니다. 현재 통계·그래프에 합치거나 저장하지 않습니다.');
 const input=add(add(box,'label','이전 전망 JSON '),'input');
 input.type='file';input.accept='.json,application/json';input.style.maxWidth='100%';
 const reset=add(box,'button','대조 결과 지우기');reset.type='button';
 const out=add(box,'div');out.setAttribute('aria-live','polite');
 let version=0;
 reset.onclick=()=>{version++;input.value='';out.replaceChildren();};
 input.onchange=async()=>{
  const file=input.files[0],token=++version;
  input.value='';out.replaceChildren();
  const active=()=>token===version&&box.isConnected&&consented();
  if(!active()||!file)return;
  try{
   if(!file.size||file.size>1000000)throw Error();
   const text=await readText(file);
   if(!active())return;
   const current={format:'INVESTLAB_INSTITUTION_LOCAL_V1',records};
   render(out,compareInstitutionPackets(JSON.parse(text),current,{...options,consent:true}),options.unit);
  }catch{
   if(active())out.textContent='대조 보류 · 이전 전망 파일 형식과 발표 ID를 확인하세요.';
  }
 };
}

function showMatched(out,matched,unit){
 if(!matched.length)return;
 const box=add(out,'details');box.id='institutionMatchedGroups';box.style.overflowWrap='anywhere';
 add(box,'summary','두 파일의 공통 기관·부문 비교 · '+matched.length+'개 조건');
 add(box,'p','목표·시나리오와 수익률 기준이 같은 조건끼리 비교합니다. 부문 변경, 과거 발표로 복귀, 동시 발표 교체, 같은 ID의 발표 시각 변경은 공통 표본에서 뺍니다. 중앙값은 각각 2개 그룹 이상일 때만 표시합니다.');
 add(box,'p','파일에 담긴 값의 차이입니다. 실제 전망 수정이나 시장 합의를 뜻하지 않습니다.');
 const reasons={desk:'기관·부문 변경',older:'과거 발표로 복귀','same-time':'동시 발표 교체',redated:'같은 ID의 발표 시각 변경'};
 const value=x=>x===null?'산출 보류':x.toLocaleString('ko-KR',{maximumFractionDigits:4})+(unit==='return_pct'?'%':' 포인트');
 for(const s of matched){
  const panel=add(box,'details');panel.dataset.matchedTarget=s.target;
  const basis=s.baseDate?' · 기준 '+s.baseDate+' / '+s.baseValue:'';
  add(panel,'summary',s.target+' · '+s.scenario+basis+' · 공통 표본 '+s.members.length+'개 그룹');
  add(panel,'p','전체 중앙값 '+value(s.fullPrevious)+' → '+value(s.fullCurrent));
  add(panel,'p','공통 표본 중앙값 '+value(s.previous)+' → '+value(s.current));
  const w=s.wording;
  add(panel,'p','공통 표본 내 전제 문구 · 일치 '+w.same+'개 · 다름 '+w.different+'개 · 미입력 포함 '+w.missing+'개');
  add(panel,'p','전제 문구 일치 표본 중앙값 '+value(w.previous)+' → '+value(w.current));
  add(panel,'p','각 기관의 이전·현재 문구를 그대로 비교합니다. 기관 간 전제가 같거나 원문이 검증됐다는 의미는 아닙니다.');
  for(const {prev,next,reasons:held,evidence} of [...s.members,...s.excluded]){
   const row=add(panel,'details');
   add(row,'summary',next.groupId+' · '+(held?'제외 · '+held.map(k=>reasons[k]).join(' · '):'포함'));
   for(const [label,x] of [['이전',prev],['현재',next]])add(row,'p',[label,x.institution,x.statementId,x.publishedAt,value(x.value)].join(' · '));
   add(row,'p','전제 문구 · '+({same:'일치',different:'다름',missing:'미입력 포함'})[evidence.wording]);
   for(const [label,text] of [['이전',evidence.previousText],['현재',evidence.currentText]]){
    add(row,'p',label+' 전제 · '+(text??'미입력')).style.whiteSpace='pre-wrap';
   }
   add(row,'p','원문 제목 '+(evidence.titleChanged?'변경':'동일')+' · 원문 주소 '+(evidence.urlChanged?'변경':'동일'));
  }
 }
}
