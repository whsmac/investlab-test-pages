// Only the public chart selection is carried over. Never read account fields,
// uploaded materials, the query string or storage.
const button=document.createElement('button');
button.type='button';
button.className='feedback-open';
button.textContent='피드백';
button.setAttribute('aria-haspopup','dialog');
document.querySelector('main>header').append(button);

const dialog=document.createElement('dialog');
dialog.className='feedback';
dialog.setAttribute('aria-labelledby','feedback-title');
dialog.innerHTML=`
 <div class="feedback-title"><h2 id="feedback-title">실사용 피드백</h2><button type="button" aria-label="닫기">×</button></div>
 <p class="feedback-context"></p>
 <label>어디가 불편했나요?
  <textarea autofocus rows="3" maxlength="1000" placeholder="예) 휴대폰에서 실제 흐름과 전망의 경계가 잘 안 보여요."></textarea>
 </label>
 <label>어떻게 보이면 좋을까요? (선택)
  <textarea rows="2" maxlength="1000" placeholder="예) 기준일 선을 더 진하게 표시해 주세요."></textarea>
 </label>
 <small>개인정보는 빼 주세요. 복사만 하며 저장하거나 전송하지 않습니다.</small>
 <button class="feedback-copy" type="button">피드백 복사</button>
 <p class="feedback-message" aria-live="polite"></p>
 <textarea aria-label="직접 복사할 피드백" rows="5" readonly hidden></textarea>`;
document.body.append(dialog);
const [problem,wish,preview]=dialog.querySelectorAll('textarea');
const context=dialog.querySelector('.feedback-context');
const message=dialog.querySelector('.feedback-message');
const [close,copy]=dialog.querySelectorAll('button');
function clearResult(){
 message.textContent='';
 preview.value='';
 preview.hidden=true;
}
button.onclick=()=>{
 const parts=[document.title.split('|')[0].trim(),innerWidth+' × '+innerHeight+' px'];
 if(document.querySelector('#panel:not([hidden]) #chart')){
  const ticker=document.querySelector('#ticker');
  const period=document.querySelector('#historyPeriod [aria-pressed=true]');
  parts.push(ticker.value,period?.textContent,document.querySelector('#source').textContent,document.querySelector('#reading').textContent);
 }
 const index=document.querySelector('#app select[data-public-index]')?.value;
 if(index==='NDX'||index==='SPX')parts.push(index);
 context.textContent=parts.filter(Boolean).join(' · ');
 clearResult();
 dialog.showModal();
};
close.onclick=()=>dialog.close();
dialog.oninput=clearResult;
copy.onclick=async()=>{
 if(!problem.value.trim()){
  problem.focus();
  message.textContent='불편했던 점을 적어 주세요.';
  return;
 }
 const text=['[InvestLab] '+context.textContent,'불편한 점 — '+problem.value.trim(),
  wish.value.trim()&&'개선 제안 — '+wish.value.trim()].filter(Boolean).join('\n');
 try{
  await navigator.clipboard.writeText(text);
  message.textContent='복사했습니다. 원하는 곳에 붙여넣으세요.';
 }catch{
  preview.value=text;
  preview.hidden=false;
  preview.select();
  message.textContent='아래 내용을 직접 복사해 주세요.';
 }
};
