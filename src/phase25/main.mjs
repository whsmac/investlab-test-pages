import {selection} from './selection.mjs';
import {readForecast,candidates,models} from '../analysis/phase25-market-forecast.mjs';
const view=document.querySelector('#view');
view.value=location.hash.slice(1)||'09';
if(!view.value)view.selectedIndex=0;
if(view.value==='10'&&location.search){
 const query=new URLSearchParams(location.search);
 if(Object.hasOwn(models,query.get('model'))&&['TQQQ','QLD'].includes(query.get('symbol'))){
  if(candidates.includes(query.get('model')))sessionStorage.setItem('phase25.candidate',query.get('model'));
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
  readForecast({origin:location.href,context:+view.value<=13}).catch(()=>null)
 ]);
 status.textContent=market?'':'게시 지수 확인 불가 · 지수 기반 분석 보류';
 if(market&&+view.value<=12)selection(market,app,undefined,view.value==='09',false,view.value==='12'?screen.reviewOptions():undefined);
 await screen.render(app,market);
}catch(e){status.textContent='화면을 열 수 없습니다. '+e.message;}
