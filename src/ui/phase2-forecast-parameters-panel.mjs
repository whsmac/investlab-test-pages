import {researchModelLabel} from './phase2-research-display.mjs';
import {readLocalForecastParameters,matchLocalForecastParameters,MAX_PARAMETER_BYTES,MAX_PARAMETER_FILES,MODEL_PARAMETER_FORMAT} from '../analysis/phase2-forecast-local-parameters.mjs';
const labels={technical:'기술적 분석',macro:'거시경제',wave:'파동 분석',derivatives:'파생상품 수급'};
const el=(root,tag,text='')=>{const e=document.createElement(tag);e.textContent=text;root.append(e);return e;};
const fmt=x=>x.toLocaleString('ko-KR',{maximumFractionDigits:8});
export function mountForecastParametersPanel(root,{recordRoot,canRead}){
 const panel=el(root,'details');panel.id='fvParameters';el(panel,'summary','예측 기록별 원본 분석 설정 대조 (로컬)');
 el(panel,'p','기존 예측 기록의 설정 SHA-256과 직접 선택한 원본 파일의 바이트 지문, 모델 ID 및 버전이 모두 맞으면 분석방법·활용지표·가중치를 표시합니다. 초기 연구 설정과는 별개입니다. 실제 발행 당시 설정의 진위와 이용 시점은 미검증이며 예측값을 바꾸지 않습니다.');
 const cl=el(panel,'label',' 설정 파일의 이용조건 확인');const consent=document.createElement('input');consent.type='checkbox';consent.id='fvParametersConsent';cl.prepend(consent);
 const label=el(panel,'label','원본 설정 JSON (최대 8개, 각 256KB)');const file=el(label,'input');file.type='file';file.accept='.json,application/json';file.multiple=true;file.id='fvParametersFile';file.disabled=true;
 el(panel,'p','지원 형식: '+MODEL_PARAMETER_FORMAT+' · 원본에 있는 경우 characteristics(모델 특징), availableAt(설정 가용시각 ISO)를 포함할 수 있습니다. 원래 저장된 바이트가 다른 경우 임의 변환하거나 기록 해시를 변경하지 않습니다.');
 const clearButton=el(panel,'button','설정 자료 지우기');clearButton.type='button';const status=el(panel,'p','설정 자료 미연결');status.id='fvParametersStatus';status.setAttribute('role','status');
 let manifests=[],records=[],generation=0,warning='';
 function renderRecord(node,r){
  node.replaceChildren();const m=matchLocalForecastParameters(manifests,r);node.dataset.fvParameterState=m.status;
  if(m.status!=='byte-match'){
   const reasons={'unverified-input':'원본 파일을 다시 선택하세요','not-supplied':'해당 원본 설정 미확보','hash-mismatch':'동일 모델 버전의 파일과 기록 설정 해시 불일치','identity-mismatch':'설정 해시는 일치하나 모델 ID 또는 버전 불일치','duplicate':'동일 설정 지문 중복','post-issue':'선언 설정 가용시각이 예측 발행 이후 · 당시 설정 표시 보류','issue-time-unavailable':'예측 발행시각 확인 불가 · 당시 설정 표시 보류'};
   el(node,'p',reasons[m.status]+' · 당시 실제 지표 목록·가중치 원문 미확보 · 기록 해시만으로 내용 일치 판정 불가');return 0;
  }
  const d=el(node,'details');el(d,'summary','기록 설정 해시 일치 · 입력 분석 설정 보기');
  el(d,'p','모델 '+researchModelLabel(m.manifest.modelId)+' · 버전 '+m.manifest.modelVersion+' · 원본 파일 SHA-256 '+m.manifest.byteHash);
  el(d,'p','입력 파일 바이트와 기록 해시 일치 · 실제 발행 당시 사용 여부·원본 진위·성과는 미검증');
  el(d,'p',m.timeStatus==='declared-preissue'?'설정 가용시각 입력: '+m.manifest.availableAt+' · 발행 입력 '+r.issuedAt+' 이전 또는 동일 · 독립 검증 전':'설정 가용시각 미제공 · 발행 당시 가용 여부 추정하지 않음');
  const feature=el(d,'p','모델 특징 (원본): '+(m.manifest.characteristics??'미제공 · 초기 설정으로 대체하지 않음'));feature.dataset.parameterCharacteristics='true';feature.style.whiteSpace='pre-wrap';feature.style.overflowWrap='anywhere';
  for(const c of m.manifest.components){const e=el(d,'section');e.dataset.parameterKind=c.kind;el(e,'h4',labels[c.kind]+' '+fmt(c.weightPct)+'%');el(e,'p','분석방법: '+c.method);el(e,'p','활용지표: '+c.indicators.join(' · '));}
  return 1;
 }
 function sync(next=records){
  if(manifests.length&&(!canRead()||!consent.checked)){
   ++generation;manifests=[];warning='';consent.checked=false;file.disabled=true;file.value='';
  }
  records=next??[];const map=new Map(records.map(r=>[r.seriesId+'|'+r.version,r]));let matched=0;
  for(const node of recordRoot.querySelectorAll('[data-fv-parameter-record]')){const r=map.get(node.dataset.fvParameterRecord);if(r)matched+=renderRecord(node,r);else{node.replaceChildren();delete node.dataset.fvParameterState;}}
  status.textContent=warning||(!manifests.length?'설정 자료 미연결':'입력 설정 파일 '+manifests.length+'개 · 선택 예측 '+matched+'/'+records.length+'건 바이트·모델 식별 일치 · 실제 검증 0건');
 }
 function invalidate(){++generation;manifests=[];warning='';file.value='';file.disabled=!consent.checked||!canRead();sync();}
 consent.onchange=invalidate;clearButton.onclick=()=>{consent.checked=false;invalidate();};
 file.onchange=async()=>{
  const token=++generation,files=[...file.files];manifests=[];warning='설정 파일 지문 확인 중…';sync();
  try{
   if(!canRead()||!consent.checked||!files.length||files.length>MAX_PARAMETER_FILES||files.some(f=>!f.size||f.size>MAX_PARAMETER_BYTES))throw Error('예측자료 및 설정 이용조건, 파일 수·용량 확인');
   const next=await Promise.all(files.map(async f=>readLocalForecastParameters(await f.arrayBuffer(),{consent:true})));
   if(token!==generation)return;
   if(!canRead()||!consent.checked){consent.checked=false;invalidate();return;}
   if(new Set(next.map(m=>m.byteHash)).size!==next.length)throw Error('동일 설정 파일 중복 · 한 파일만 선택하세요');
   manifests=next;warning='';sync();
  }catch(e){if(token===generation){warning='설정 대조 보류: '+e.message;sync();}}
 };
 return {sync,clear(){consent.checked=false;records=[];invalidate();}};
}
