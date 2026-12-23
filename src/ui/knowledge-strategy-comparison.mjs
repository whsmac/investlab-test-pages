import {STRATEGIES,comparisonRequest,comparisonReport} from '../analysis/knowledge-strategy-comparison.mjs';

export function mountStrategyComparison(root,current,save){
 const box=document.createElement('details');box.id='strategyComparison';root.append(box);
 function add(tag,text=''){
  const el=document.createElement(tag);el.textContent=text;box.append(el);
  if(tag==='button')el.type='button';
  return el;
 }
 add('summary','두 전략 비교 · 외부 AI 대화 연결');
 add('p','질문에는 전략명과 비교 조건, 임시 번호만 포함됩니다. 내용을 직접 복사해 사용하세요. 원문·사진·개인정보는 자동 전송되지 않습니다.');
 const choices=['첫 번째 전략','두 번째 전략'].map((label,i)=>{
  const choice=add('select');choice.setAttribute('aria-label',label);
  for(const s of STRATEGIES)choice.add(new Option(s,s));
  choice.selectedIndex=i;return choice;
 });
 const build=add('button','선택한 원본에 비교 질문 만들기');
 const source=add('p'),prompt=add('textarea'),raw=add('textarea');
 source.className='kc-detail';
 prompt.readOnly=true;prompt.setAttribute('aria-label','전략 비교 질문');prompt.rows=6;
 raw.placeholder='외부 AI의 JSON 답변 붙여넣기';raw.setAttribute('aria-label','전략 비교 답변');raw.maxLength=12000;raw.rows=5;
 const review=add('button','시나리오별 비교 보기'),preview=add('p'),commit=add('button','검토한 비교를 원본에 등록'),reset=add('button','비교 입력 비우기'),status=add('p');
 preview.className='kc-detail';status.setAttribute('role','status');
 let request,parent;
 function invalidate(){preview.textContent='';commit.disabled=true;status.textContent='';}
 function clear(){
  request=parent=null;invalidate();source.textContent=prompt.value=raw.value='';
  choices.forEach((el,i)=>{el.disabled=false;el.selectedIndex=i;});
  build.disabled=false;review.disabled=raw.disabled=true;
 }
 clear();
 build.onclick=()=>{
  try{
   const r=current();
   if(!r)throw Error('원본을 먼저 선택하세요.');
   request=comparisonRequest(choices[0].value,choices[1].value,crypto.randomUUID());
   parent={id:r.id,version:r.version};
   source.textContent='연결 원본 고정 · '+r.title+' v'+r.version+' · 다른 원본이나 전략으로 변경하려면 비교 입력을 비우세요.';
   prompt.value=request.prompt;
   choices.forEach(el=>el.disabled=true);build.disabled=true;review.disabled=raw.disabled=false;status.textContent='';
  }catch(e){status.textContent=e.message;}
 };
 raw.oninput=invalidate;
 review.onclick=()=>{
  invalidate();
  try{preview.textContent=comparisonReport(raw.value,request);commit.disabled=false;}
  catch(e){status.textContent=e.message;}
 };
 commit.onclick=()=>{
  try{
   const report=comparisonReport(raw.value,request);
   if(report!==preview.textContent)throw Error('비교를 다시 확인하세요.');
   save(parent,report,request.token);clear();status.textContent='현재 탭에 등록했습니다. 원본 연결을 확인하세요.';
  }catch(e){status.textContent=e.message;}
 };
 reset.onclick=()=>{if(!raw.value||confirm('입력한 비교 답변을 지울까요?'))clear();};
 return {dirty:()=>!!raw.value,clear:()=>{clear();box.open=false;}};
}
