import {validateResearchSummary} from '../analysis/research-dashboard.mjs';
import {buildPortfolioResearch} from '../analysis/portfolio-research.mjs';
let summary=null,lastAttempt=0,pending=null;
const $=id=>document.getElementById(id);
const day=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
const pct=x=>Number.isFinite(x)?x.toFixed(1)+'%':'—';
const signed=x=>Number.isFinite(x)?(x>0?'+':'')+x.toFixed(1)+'%':'—';
const labels={UNSUPPORTED:'미지원 종목',STALE:'자료 지연',UNALIGNED:'관측일 불일치',INSUFFICIENT:'표본 부족',RESEARCH_ONLY:'연구 전용'};
export function renderPortfolioResearch({allocation,holdings,asOf,redraw}){
 const panel=$('portfolioResearch');if(!panel)return;
 const body=$('portfolioResearchRows'),status=$('portfolioResearchStatus');
 body.replaceChildren();$('portfolioResearchCoverage').textContent='';
 panel.hidden=Boolean(asOf)||!holdings.length;
 if(panel.hidden)return;
 if(!pending&&Date.now()-lastAttempt>15*60*1000){
  lastAttempt=Date.now();
  // One fixed same-origin public asset, no ticker/account parameters or credentials.
  pending=(async()=>{try{
   const r=await fetch('./research/research-summary.json',{credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
   if(!r.ok)throw Error('research data unavailable');const raw=await r.text();if(raw.length>100000)throw Error('research data size');summary=validateResearchSummary(JSON.parse(raw));
  }catch{summary=null;}finally{pending=null;redraw?.();}})();
 }
 try{
  const m=buildPortfolioResearch({allocation,holdings,summary,today:day(),asOf});
  status.textContent=m.status==='UNAVAILABLE'?(pending?'공개 연구 자료 확인 중…':'공개 연구 자료 조회 실패 · 연구 점수 미표시'):'관측 종가 '+m.observedThrough+' · '+(m.status==='STALE'?'자료 지연 · 점수 미표시':'실제 알림 비활성 · 연구 전용');
  $('portfolioResearchCoverage').textContent=m.status==='UNAVAILABLE'?'':('분석 가능 '+m.count+'/'+m.rows.length+'종목 · 총자산 중 분석 가능 비중 '+pct(m.coverage)+' · 현금 비중 '+pct(m.cashWeight));
  for(const r of m.rows){const tr=document.createElement('tr');for(const v of [r.ticker,pct(r.weight),pct(r.v2),pct(r.v3),signed(r.median),r.p10===null?'—':signed(r.p10)+' ~ '+signed(r.p90),labels[r.status]]){const td=document.createElement('td');td.textContent=v;tr.append(td);}body.append(tr);}
 }catch{status.textContent='연구 자료 검증 실패 · 점수 미표시';}
}
