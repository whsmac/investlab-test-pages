import {readForecast,proposal} from '../analysis/phase25-market-forecast.mjs';
const view=document.querySelector('#view');
view.value=location.hash.slice(1)||'09';
if(!view.value)view.selectedIndex=0;
view.onchange=()=>location.hash=view.value;
window.onhashchange=()=>location.reload();
const title=view.selectedOptions[0].text;
document.title=title+' | InvestLab';
document.querySelector('h1').textContent=title;
const app=document.querySelector('#app'),status=document.querySelector('[role=status]');
status.textContent='자료 확인 중…';
try{
 const screen=await import('./'+view.value+'.mjs');
 const market=await readForecast({origin:location.href}).catch(()=>null);
 status.textContent=market?'':'게시 지수 확인 불가 · 지수 기반 분석 보류';
 if(+view.value<=12)app.append('제안 · '+proposal.name+' 모델');
 await screen.render(app,market);
}catch(e){status.textContent='화면을 열 수 없습니다. '+e.message;}
