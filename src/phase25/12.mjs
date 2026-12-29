import {crossPanel} from './cross-panel.mjs';
import {outcomePanel} from './release-outcomes.mjs';
import {releasePanel} from './release-panel.mjs';
import {models} from '../analysis/phase25-market-forecast.mjs';
import {archiveKey,evaluate,readIssues,issuedBins} from './records.mjs';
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
 function refresh(selectedPeer='',selectedTrend='all',selectedScope='all'){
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
   outcomePanel(box,r,history,market.indices.get(r.symbol==='NDX'?'SPX':'NDX'));
   if(r.evidence?.length){
    const evidence=fold(box,'발행 당시 입력 근거 '+r.evidence.length+'개');
    crossPanel(evidence,r.cross);
    if(r.events)releasePanel(evidence,r.events.sessions,r.events.factors?.at?.(-1),'',r.events.policy,r.events.other,r.events.omitted,r.events.buffer);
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
  el(totals,'small','제안 · 현재 게시 이력에서 기준일까지 20거래일의 지수 등락으로 구분합니다. 두 모델의 공통 표본은 기준일과 검증일이 모두 같은 실제 발행분입니다. 발행 시각은 다를 수 있습니다.');
  const trend=select(totals,'기준일까지 시장 흐름',{all:'전체',1:'상승',0:'보합','-1':'하락'});
  const peers=[...new Set(archive.filter(r=>r.symbol===ticker.value&&r.model!==model.value).map(r=>r.model))];
  const peer=select(totals,'공통 표본 기준',{'':'선택 모델 전체',...Object.fromEntries(peers.map(m=>[m,m]))});
  const scope=select(totals,'제안 v71 · 발행 입력 대조',{all:'공통 기준일·검증일',same:'지표·출처·기준일·보고/추정 구분도 동일'});
  const note=el(totals,'small','저장된 입력 목록과 판본 표기를 비교합니다. 입력 근거가 없는 기록은 동일 조건 대조에서 제외하며 수치 일치까지 확인하지 않습니다.');
  const swap=el(totals,'button','같은 표본으로 상대 모델 보기');
  const list=el(totals,'div');
  function summarize(){
   swap.hidden=scope.parentElement.hidden=note.hidden=!peer.value;
   list.replaceChildren();
   const bins=issuedBins(archive,market.indices.get(ticker.value),{symbol:ticker.value,model:model.value,peer:peer.value,trend:trend.value,paired:true,sameInputs:scope.value==='same'});
   if(!bins.length)el(list,'p',peer.value||trend.value!=='all'?'조건에 맞는 실제 발행·검증 표본이 없습니다.':'발행 후 실제 종가 대기');
   for(const [i,b] of bins)
    el(list,'p','+'+i+'거래일 · 방향 적중 '+b.hits+'/'+b.count+' ('+fmt(100*b.hits/b.count)+'%) · 평균 절대 오차 '+fmt(b.error/b.count)+'%');
   if(peer.value&&bins.length){
    const paired=fold(list,'제안 v69 · 공통 표본에서 두 모델의 오차 비교');
    el(paired,'small','기준일·검증일·거래일 차수가 같은 발행분만 비교합니다. 오차 차이는 선택 모델의 평균 절대 오차에서 상대 모델의 값을 뺀 수치입니다. 음수이면 선택 모델의 오차가 작습니다.');
    for(const [i,b] of bins){
     const c=b.comparison;
     el(paired,'p','+'+i+'거래일 · 선택 모델 오차가 작은 경우 '+c.wins+'건 · 큰 경우 '+c.losses+'건 · 동률 '+c.ties+'건 · 평균 차이 '+fmt((b.error-c.peerError)/b.count)+'%p · 방향 적중 '+b.hits+' 대 '+c.peerHits+' (각 '+b.count+'건)');
    }
   }
  }
  swap.onclick=()=>{
   if(!peer.value)return;
   const previous=model.value,flow=trend.value;
   model.value=peer.value;
   remember();
   refresh(previous,flow,scope.value);
  };
  peer.value=selectedPeer;
  trend.value=selectedTrend;
  scope.value=selectedScope;
  if(selectedPeer)totals.open=true;
  peer.onchange=trend.onchange=scope.onchange=summarize;
  summarize();
 }
 const preferred=models[sessionStorage.getItem('phase25.model')];
 if(archive.some(r=>r.model===preferred))model.value=preferred;
 ticker.value=archive.find(r=>r.model===model.value).symbol;
 function remember(){
  const id=Object.keys(models).find(k=>models[k]===model.value);
  if(id)sessionStorage.setItem('phase25.model',id);
 }
 model.onchange=()=>{
  remember();
  if(!archive.some(r=>r.model===model.value&&r.symbol===ticker.value))ticker.value=archive.find(r=>r.model===model.value).symbol;
  refresh();
 };
 ticker.onchange=()=>refresh();refresh();
}
