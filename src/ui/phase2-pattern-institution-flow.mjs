import {FLOW_FORMAT,POSITION_FORMAT,ratios,readPatternFlow} from '../analysis/phase2-pattern-institution-flow.mjs';
export function mountPatternFlow(choices,invalidate,position=false){
 const check=choices.querySelector(position?'input[value="derivatives"]':'input[value="institution-flow"]');
 const prefix=position?'patternPosition':'patternFlow';
 const add=(parent,tag,label='')=>{const n=document.createElement(tag);n.textContent=label;parent.append(n);return n;};
 const box=document.createElement('fieldset');choices.after(box);box.id=prefix;box.hidden=true;box.style.minWidth='0';box.style.overflowWrap='anywhere';
 add(box,'legend',position?'파생상품 비교 기준':'기관 투자동향 비교');
 const measure=add(box,'select');measure.hidden=!position;measure.id=prefix+'Measure';
 measure.setAttribute('aria-label','파생상품 비교 기준');
 measure.add(new Option('CFTC ES·NQ 자산운용사 선물',''));
 for(const [k,v] of Object.entries(ratios))measure.add(new Option(v,k));
 const inputs=add(box,'div');inputs.hidden=position;
 add(inputs,'p',position?'같은 상품·만기 기준의 옵션 풋/콜 미결제약정 비율 또는 동일 산식의 레버리지 배율만 입력하세요. 선물 자료와 합산하지 않습니다.':'같은 기관·자산의 보유 수량 또는 같은 기준에서 이어지는 누적 순유입액의 증감 방향을 비교합니다. 보유 수량 차이로 매매를 추정하지 않습니다. 개인 원장·13F 자료는 입력하지 마세요.');
 const guide=add(inputs,'details');add(guide,'summary','파일 형식과 합성 예시');
 add(guide,'p',position?'제공 자료 구분은 user-supplied-unverified입니다. group은 제공기관, asset은 상품, basis는 만기 범위와 산정 기준입니다. 단위는 배입니다.':'사용자 제공 자료는 classification을 user-supplied-unverified로, 누적 순유입액은 measure를 cumulative-net-flow로 지정합니다. 단위나 누적 기준이 바뀌면 한 파일에 섞지 마세요. 최초 가용시각을 확인한 관측만 사용합니다.');
 const example=add(guide,'pre');example.style.whiteSpace='pre-wrap';
 function showExample(){example.textContent=JSON.stringify({format:position?POSITION_FORMAT:FLOW_FORMAT,ticker:'NDX',classification:'synthetic',group:'예시 기관',asset:'가상 종목',measure:position?measure.value:'holding',unit:position?'배':'주',sourceId:'sample',basis:position?'동일 상품·기준':'분할 조정 수량',maxAgeDays:30,records:[1,8].map((d,i)=>{
  const date='2024-01-0'+d;
  return {observationDate:date,publishedAt:date+'T12:00:00Z',availableAt:date+'T13:00:00Z',firstAvailableVerified:true,versionId:'v1',evidenceRef:'sample-'+i,value:100+i};
 })},null,2);}showExample();
 const consent=add(add(inputs,'label','이용조건과 선택 지수 확인 '),'input');consent.type='checkbox';consent.id=prefix+'Consent';
 const file=add(add(inputs,'label',position?'비율 자료 JSON ':'기관 집계 JSON '),'input');file.type='file';file.accept='.json';file.id=prefix+'File';file.disabled=true;file.style.maxWidth='100%';
 const reuse=add(add(inputs,'label','같은 시세에서 구간 변경 시 다시 비교 '),'input');reuse.type='checkbox';reuse.id=prefix+'Reuse';reuse.disabled=true;
 const status=add(inputs,'p');status.setAttribute('role','status');
 const symbol=document.getElementById('symbol');
 let packet=null,epoch=0;
 function clear(){
  epoch++;packet=null;file.value='';file.disabled=!consent.checked;reuse.checked=false;reuse.disabled=true;
  status.textContent=position?'비율 자료 미연결':'기관 자료 미연결';invalidate();
 }
 function reset(){consent.checked=false;clear();}
 measure.onchange=()=>{reset();inputs.hidden=!measure.value;showExample();};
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
   const v=readPatternFlow(raw,{ticker,consent:true,ratio:measure.value||null});
   packet=raw;reuse.disabled=false;
   status.textContent=(raw.classification==='synthetic'?'합성':'사용자 제공 미검증')+' · '+v.label+' · '+v.source+' · 유효기간 '+v.maxAgeDays+'일';
  }catch(e){if(epoch===token)status.textContent=e instanceof SyntaxError?'JSON 형식 확인':e.message;}
 };
 return {ratio:()=>measure.value||null,input(reanalysis){return consent.checked&&check.checked&&(!reanalysis||reuse.checked)?packet:null;},reset};
}
