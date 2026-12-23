import {FLOW_FORMAT,readPatternFlow} from '../analysis/phase2-pattern-institution-flow.mjs';
export function mountPatternFlow(choices,invalidate){
 const check=choices.querySelector('input[value="institution-flow"]');
 const add=(parent,tag,label='')=>{const n=document.createElement(tag);n.textContent=label;parent.append(n);return n;};
 const box=document.createElement('fieldset');choices.after(box);box.id='patternFlow';box.hidden=true;box.style.minWidth='0';box.style.overflowWrap='anywhere';
 add(box,'legend','기관 투자동향 비교');
 add(box,'p','같은 기관·자산의 보유 수량 또는 같은 기준에서 이어지는 누적 순유입액의 증감 방향을 비교합니다. 보유 수량 차이로 매매를 추정하지 않습니다. 개인 원장·13F 자료는 입력하지 마세요.');
 const guide=add(box,'details');add(guide,'summary','파일 형식과 합성 예시');
 add(guide,'p','사용자 제공 자료는 classification을 user-supplied-unverified로, 누적 순유입액은 measure를 cumulative-net-flow로 지정합니다. 단위나 누적 기준이 바뀌면 한 파일에 섞지 마세요. 최초 가용시각을 확인한 관측만 사용합니다.');
 const example=add(guide,'pre',JSON.stringify({format:FLOW_FORMAT,ticker:'NDX',classification:'synthetic',group:'예시 기관',asset:'가상 종목',measure:'holding',unit:'주',sourceId:'sample',basis:'분할 조정 수량',maxAgeDays:30,records:[1,8].map((d,i)=>{
  const date='2024-01-0'+d;
  return {observationDate:date,publishedAt:date+'T12:00:00Z',availableAt:date+'T13:00:00Z',firstAvailableVerified:true,versionId:'v1',evidenceRef:'sample-'+i,value:100+i};
 })},null,2));example.style.whiteSpace='pre-wrap';
 const consent=add(add(box,'label','이용조건과 선택 지수 확인 '),'input');consent.type='checkbox';consent.id='patternFlowConsent';
 const file=add(add(box,'label','기관 집계 JSON '),'input');file.type='file';file.accept='.json';file.id='patternFlowFile';file.disabled=true;file.style.maxWidth='100%';
 const reuse=add(add(box,'label','같은 시세에서 구간 변경 시 다시 비교 '),'input');reuse.type='checkbox';reuse.id='patternFlowReuse';reuse.disabled=true;
 const status=add(box,'p');status.setAttribute('role','status');
 const symbol=document.getElementById('symbol');
 let packet=null,epoch=0;
 function clear(){
  epoch++;packet=null;file.value='';file.disabled=!consent.checked;reuse.checked=false;reuse.disabled=true;
  status.textContent='기관 자료 미연결';invalidate();
 }
 function reset(){consent.checked=false;clear();}
 consent.onchange=clear;check.onchange=()=>{box.hidden=!check.checked;if(box.hidden)reset();};
 symbol.addEventListener('change',reset);document.getElementById('file').addEventListener('change',reset);
 window.addEventListener('pagehide',reset);
 file.onchange=async()=>{
  const f=file.files[0],ticker=symbol.value;clear();const token=epoch;
  if(!f||!consent.checked)return;
  status.textContent='확인 중';
  try{
   if(f.size>5000000)throw Error('5MB 이하 파일 필요');
   const raw=JSON.parse(await f.text());
   if(epoch!==token||ticker!==symbol.value||!consent.checked)return;
   const v=readPatternFlow(raw,{ticker,consent:true});
   packet=raw;reuse.disabled=false;
   status.textContent=(raw.classification==='synthetic'?'합성':'사용자 제공 미검증')+' · '+v.label+' · '+v.source+' · 유효기간 '+v.maxAgeDays+'일';
  }catch(e){if(epoch===token)status.textContent=e instanceof SyntaxError?'JSON 형식 확인':e.message;}
 };
 return {input(reanalysis){return consent.checked&&check.checked&&(!reanalysis||reuse.checked)?packet:null;},reset};
}
