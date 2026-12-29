import {outcomePanel} from './release-outcomes.mjs';
import {releasePanel} from './release-panel.mjs';
import {models} from '../analysis/phase25-market-forecast.mjs';
import {archiveKey,evaluate,readIssues} from './records.mjs';
import {el,fold,fmt,plot,select,indices} from './ui.mjs';
const sign=n=>['하락','보합','상승'][n+1];
export function render(root,market){
 if(!market)return;
 const {records,rejected}=readIssues(localStorage.getItem(archiveKey));
 const archive=records.reverse();
 if(rejected)el(root,'p','발행 기록 일부를 확인할 수 없어 성과 집계에서 제외했습니다.');
 if(!archive.length){
  el(root,'p','이 브라우저에 저장된 실제 전망이 없습니다. 08에서 전망을 확인한 뒤 이후 종가가 게시되면 검증합니다.');
  el(root,'a','08 시장 예측 →').href='market-forecast.html';return;
 }
 const model=select(root,'모델',Object.fromEntries(archive.map(r=>[r.model,r.model])));
 const ticker=select(root,'지수',indices);
 const area=el(root,'section');
 function refresh(){
  area.replaceChildren();
  const records=archive.filter(r=>r.model===model.value&&r.symbol===ticker.value);
  if(!records.length)return el(area,'p','저장된 전망 없음');
  const date=select(area,'전망 기준일',Object.fromEntries(records.map(r=>[r.date,r.date])));
  const box=el(area,'div');
  function show(){
   box.replaceChildren();
   const r=records.find(r=>r.date===date.value);
   const history=market.indices.get(r.symbol);
   const base=history.find(row=>row.date===r.date);
   const results=evaluate(r,history);
   const actual=base?[base.close]:[];
   for(const v of results)actual[v.i]=v.close;
   plot(box,{'실제 보고':actual,'발행 전망(추정)':r.values},r.values.map((_,i)=>i?'+'+i+'거래일':r.date));
   el(box,'small','Yahoo Finance · 이 기기의 전망 저장 시각 '+new Date(r.created).toLocaleString('ko-KR'));
   outcomePanel(box,r,history);
   if(r.evidence?.length){
    const evidence=fold(box,'발행 당시 입력 근거 '+r.evidence.length+'개');
    if(r.events)releasePanel(evidence,r.events.sessions,r.events.factors?.at?.(-1));
    if(r.rolling)el(evidence,'p',r.rolling==='history'?'발행 당시 게시 이력만 사용':'게시 이력과 해당 검토판 신호 사용');
    if(r.reviewed)el(evidence,'p',r.reviewed+' 검토판 · 현재 신호는 전망 폭 조정에만 사용');
    for(const v of r.evidence)el(evidence,'p',v.label+' · '+(v.description?v.description+' · ':'')+v.source+' · '+(v.reportEstimate||v.mix?'보도일 '+v.date:v.scenario?(v.date?.length===7?'발표월 ':'발표일 ')+v.date:v.previousDate?v.previousDate+' → '+v.date:'기준일 '+v.date)+' · '+(v.estimated?'추정':'보고'));
   }
   if(!base)return el(box,'p','기준일 종가가 게시 이력 범위에 없어 비교를 보류합니다.');
   if(base.close!==r.values[0])return el(box,'p','발행 당시와 현재 게시 기준 종가가 달라 성과 집계에서 제외했습니다.');
   if(!results.length)return el(box,'p','발행 이후 비교 가능한 실제 종가 대기');
   el(box,'h2','방향 적중 '+results.filter(v=>v.correct).length+' / '+results.length);
   const table=fold(box,'거래일별 방향과 오차');
   for(const v of results)el(table,'p',v.date+' · '+(v.correct?'적중':'불일치')+' · 오차 '+fmt(v.error)+'%\n전망 '+fmt(v.predicted)+' '+sign(v.direction)+' / 실제 '+fmt(v.close)+' '+sign(v.actual));
  }
  date.onchange=show;show();
  const totals=fold(area,'실제 발행 누적 성과 · 거래일별');
  const bins=new Map(),seen=new Set();
  for(const r of records){
   if(seen.has(r.date))continue;
   seen.add(r.date);
   for(const v of evaluate(r,market.indices.get(r.symbol))){
    const b=bins.get(v.i)??{count:0,hits:0,error:0};
    b.count++;b.hits+=Number(v.correct);b.error+=Math.abs(v.error);
    bins.set(v.i,b);
   }
  }
  if(!bins.size)el(totals,'p','발행 후 실제 종가 대기');
  for(const [i,b] of [...bins].sort(([a],[b])=>a-b))
   el(totals,'p','+'+i+'거래일 · 방향 적중 '+b.hits+'/'+b.count+' ('+fmt(100*b.hits/b.count)+'%) · 평균 절대 오차 '+fmt(b.error/b.count)+'%');
 }
 const preferred=models[sessionStorage.getItem('phase25.model')];
 if(archive.some(r=>r.model===preferred))model.value=preferred;
 ticker.value=archive.find(r=>r.model===model.value).symbol;
 model.onchange=()=>{
  const id=Object.keys(models).find(k=>models[k]===model.value);
  if(id)sessionStorage.setItem('phase25.model',id);
  if(!archive.some(r=>r.model===model.value&&r.symbol===ticker.value))ticker.value=archive.find(r=>r.model===model.value).symbol;
  refresh();
 };
 ticker.onchange=refresh;refresh();
}
