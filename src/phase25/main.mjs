import {readForecast,chosenModel,models} from '../analysis/phase25-market-forecast.mjs';
const view=document.querySelector('#view');
view.value=location.hash.slice(1)||'09';
if(!view.value)view.selectedIndex=0;
if(view.value==='10'&&location.search){
 const query=new URLSearchParams(location.search);
 if(Object.hasOwn(models,query.get('model'))&&['TQQQ','QLD'].includes(query.get('symbol'))){
  sessionStorage.setItem('phase25.model',query.get('model'));
  sessionStorage.setItem('phase25.tradeSymbol',query.get('symbol'));
  history.replaceState(null,'',location.pathname+location.hash);
 }
}
view.onchange=()=>location.hash=view.value;
window.onhashchange=()=>location.reload();
const title=view.selectedOptions[0].text;
document.title=title+' | InvestLab';
document.querySelector('h1').textContent=title;
const app=document.querySelector('#app'),status=document.querySelector('[role=status]');
app.dataset.screen=view.value;
status.textContent='자료 확인 중…';
try{
 const [screen,market]=await Promise.all([
  import('./'+view.value+'.mjs'),
  readForecast({origin:location.href,context:+view.value<=11||view.value==='13'}).catch(()=>null)
 ]);
 status.textContent=market?'':'게시 지수 확인 불가 · 지수 기반 분석 보류';
 if(market&&view.value==='13')market.model=chosenModel(sessionStorage.getItem('phase25.model'));
 if(market&&+view.value<=11){
  const label=document.createElement('label');
  label.textContent='예측 모델 · 제안 ';
  const picker=document.createElement('select');
  for(const [id,name] of Object.entries(models))picker.add(new Option(name,id));
  picker.value=chosenModel(sessionStorage.getItem('phase25.model'));
  market.model=picker.value;
  picker.onchange=()=>{sessionStorage.setItem('phase25.model',picker.value);location.reload();};
  label.append(picker);app.before(label);
 }
 await screen.render(app,market);
}catch(e){status.textContent='화면을 열 수 없습니다. '+e.message;}
