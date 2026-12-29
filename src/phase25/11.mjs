import {publishedNews} from './news.mjs';
import {library} from './library.mjs';
import {proposal,forecast} from '../analysis/phase25-market-forecast.mjs';
import {analyzeHistoricalPatterns} from '../analysis/historical-patterns.mjs';
import {el,select,indices,plot,fold,fmt} from './ui.mjs';

// Measure the selected index after each independent indicator match, never the
// indicator's own return as a proxy for the index.
export function evidence(history,rows,asOf){
 const {matches}=analyzeHistoricalPatterns(history,{asOf,window:proposal.window,horizon:proposal.horizon,priceBasis:'index_close'});
 const byDate=new Map(rows.map((r,i)=>[r.date,i]));
 const cutoff=rows.at(-proposal.window).date;
 return matches.flatMap(m=>{
  const i=byDate.get(m.end),end=rows[i+proposal.horizon];
  if(!end||end.date>=cutoff)return [];
  return [{date:m.end,change:100*(end.close/rows[i].close-1)}];
 });
}
export async function render(root,market){
 const studies=library().filter(r=>r.kind==="study");
 const notes=el(root,"div");
 for(const r of studies)el(fold(notes,r.title+" · "+r.source+" · "+r.date+" · 개인 자료"),"p",r.body);
 if(!market)return;
 const ticker=select(root,'지수',indices);
 const items=market.items;
 const area=el(root,'section');
 function show(){
  area.replaceChildren();
  const rows=market.indices.get(ticker.value),last=rows.at(-1),{estimates:path,coverage}=forecast(rows,market.model,items);
  if(path.length){

  plot(area,{'실제':[last.close],'모델 추정':[last.close,...path.map(p=>p.close)]},[last.date,...path.map(p=>'+'+p.session+'일')]);
  el(area,'small',last.date+' · Yahoo Finance 보고 · '+proposal.horizon+'거래일 전망 '+fmt(path.at(-1).close)+' 추정');
  }
  if(coverage){
   const inputs=fold(area,'트래커 입력 '+coverage.used.length+'/47 · 1.5 자료');
   if(coverage.balanced)el(inputs,'p','제안 · '+coverage.groups+'개 축 동일 비중 · 환율은 연준 H.10만 사용');
   for(const v of coverage.used)el(inputs,'p',v.label+' · '+v.fields.map(fmt).join(' / ')+' '+v.unit+' · '+v.previousDate+' → '+v.date+' · '+v.source+' · '+(v.estimated?'추정':'보고')+' · 비교 '+v.comparable+'건');
   const reasons=new Map();
   for(const {reason} of coverage.excluded)reasons.set(reason,(reasons.get(reason)||0)+1);
   for(const [reason,n] of reasons)el(inputs,'p',reason+' '+n+'개');
  }
  if(!path.length)return el(area,'p','전망 근거가 부족합니다.');
  const direction=Math.sign(path.at(-1).close-last.close);
  const own=evidence(rows,rows,last.date);
  const downs=own.filter(m=>m.change<0);
  const event=publishedNews.find(r=>r.marketDay===last.date);
  if(event){
   const link=el(area,'a',event.source+' · '+event.title+' (관련 보도) →');
   link.href='#14';
  }
  el(area,'h2','하락 사례 '+downs.length+' / '+own.length);
  el(area,'p','위험 수준(제안) · 하락 사례 비율 '+fmt(100*downs.length/own.length)+'% · 과거 관측 빈도');
  el(area,'p','주요 위험 · 유사 구간 이후 최저 수익률 '+fmt(Math.min(...own.map(v=>v.change)))+'%');
  function group(title,cases){
   const against=cases.filter(m=>Math.sign(m.change)===-direction&&direction!==0);
   const same=cases.filter(m=>Math.sign(m.change)===direction);
   const box=fold(area,title+' · 일치 '+same.length+' · 반대 '+against.length);
   for(const m of cases)el(box,'p',m.date+' → '+fmt(m.change)+'% · '+(against.includes(m)?'반대 신호':same.includes(m)?'일치':'중립'));
  }
  group('지수 움직임 · 모델 입력',own);
  el(area,'h2','지표 움직임 · 보조 근거(제안)');
  el(area,'small','1.5 트래커 유사 구간 이후 같은 지수의 수익률입니다. 아래 사례 비교는 별도 보조 분석입니다.');
  let count=0;
  for(const item of items.values()){
   if(item.binding.route!=='market-trends'||item.status!=='정상')continue;
   const history=item.rows.filter(r=>r.date<=last.date).map(r=>({date:r.date,close:r.value}));
   if(history.length<50||history.some(r=>!(r.close>0))||history.at(-1).date!==last.date)continue;
   const cases=evidence(history,rows,last.date);
   if(!cases.length)continue;
   count++;
   group(item.label+' '+fmt(history.at(-1).close)+' '+item.unit,cases);
  }
  if(!count)el(area,'p','동일 기준일의 지표 유사 사례 확인 대기');
  el(area,'a','이벤트·알림 근거 →').href='phase25.html#14';
 }
 ticker.onchange=show;show();root.append(notes);
}
