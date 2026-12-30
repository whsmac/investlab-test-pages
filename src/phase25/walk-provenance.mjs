import {archiveWitness} from './walk-snapshots.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {el,fold} from './ui.mjs';

const fixed=['us10y','usdkrw','wti','sp500','nasdaq100'];
const ny='Federal Reserve Bank of New York';
const daily=new Map([
 ['on_rrp',ny],['srf',ny],['sofr',ny],['us2y','미 재무부'],['btc','Coin Metrics'],
 ['cdx_ig','Open-Sourced Rates Observatory, irates.today · 대안 DTCC 중앙값'],['cdx_hy','Open-Sourced Rates Observatory, irates.today · 대안 DTCC 등가 스프레드'],
 ['nasdaq','Nasdaq GIW B195'],['sox','Nasdaq GIW B195'],['dow','FRED B194'],
 ['hy_spread','FRED B194'],['cnn_fear_greed','Feargreedflow B188'],
 ['nasdaq100_futures','Yahoo NQ=F · Chief-rich 2차 B160'],['btc_etf','CoinBoss B147'],['fear_greed','Alternative.me']
]);

// A publication is not a retrieval timestamp. Leave the five historical
// public inputs intact so the only difference is the owner vote filter.
export function provenance(w,used){
 const {weekly,m2,edition}=w.extension;
 if((!w.rolling&&(!weekly||!m2))||!edition||(!edition.cta&&!w.rolling)||!used||used.length!==5)return null;
 const evidence=new Map(edition.evidence);
 for(const [id,source] of daily)evidence.set(id,{source,received:w.extension.received?.[id],published:w.extension.published?.[id],basis:id==='btc_etf'?w.end:w.start+' → '+w.end,
  kind:id==='cdx_hy'?'추정':'보고'});
 const nq=evidence.get('nasdaq100_futures');
 nq.witness=archiveWitness(nq.received);
 for(const [id] of weekly?.votes??[])evidence.set(id,{source:'Federal Reserve Board H.4.1',
  basis:weekly.start+' → '+weekly.end,kind:id==='fed_assets'?'보고값 차감':'보고',published:weekly.published?.[id]});
 evidence.set('fed_target_range',{source:'FRED · DFEDTARL / DFEDTARU',received:w.extension.received?.fed_target_range,basis:w.end+'까지 28일 효력 기록',kind:'보고'});
 if(m2)evidence.set('m2',{source:'연준 H.6',basis:m2.month+' 월간 변화',published:m2.date,kind:'보고'});
 const cta=edition.cta;
 if(cta)evidence.set('algo_buying',{source:cta.source,basis:'보도판 기준 1개월 조건부',published:cta.date,kind:'추정'});
 for(const r of used){
  if(!fixed.includes(r.id)||!r.source||!validDay(r.date)||r.date>w.origin)return null;
  evidence.set(r.id,{source:r.source,basis:r.previousDate+' → '+r.date,kind:r.estimated?'추정':'보고',fixed:true});
 }
 if(!fixed.every(id=>evidence.get(id)?.fixed))return null;
 return evidence;
}

// Keep the headline/core pair of each release together. The empty
// combination is the reference, never fit a winning combination.
function ranges(rows,inputs,error){
 const optional=new Map();
 for(const {id,uncertain} of rows){
  if(!uncertain)continue;
  if(!/^(gpu_price|(cpi|ppi|pce)_(headline|core))$/.test(id))return null;
  optional.set(id,id.split('_')[0]);
 }
 const groups=[...new Set(optional.values())];
 if(!groups.length)return null;
 const values=Array.from({length:2**groups.length},(_,mask)=>
  error(inputs.filter(([id])=>!optional.has(id)||(mask & (1<<groups.indexOf(optional.get(id)))))));
 const base=values[0],others=values.slice(1);
 const better=others.filter(v=>v<base-1e-10).length;
 const worse=others.filter(v=>v>base+1e-10).length;
 return {groups,base,min:Math.min(...values),max:Math.max(...values),better,worse,ties:others.length-better-worse};
}

export function comparison({apply,actual,close},inputs){
 if(!Number.isFinite(close)||close<=0||!actual?.length||!actual.every(n=>Number.isFinite(n)&&n>0))return null;
 const direction=value=>value>close?'상승':value<close?'하락':'보합';
 const hold=actual.reduce((sum,n)=>sum+100*Math.abs(close/n-1),0)/actual.length;
 const last=actual.length-1;
 const paths=[apply([]),apply(inputs)];
 if(paths.some(path=>!Number.isFinite(path[last])||path[last]<=0))return null;
 return {hold,actual:direction(actual[last]),publicOnly:direction(paths[0][last]),all:direction(paths[1][last])};
}

export function evidenceRows(origin,evidence,inputs){
 if(!evidence||!validDay(origin)||new Set(inputs.map(([id])=>id)).size!==inputs.length)return null;
 const ids=new Set([...fixed,...inputs.map(([id])=>id)]);
 if(ids.size!==inputs.length+5||!Array.from(ids).every(id=>evidence.get(id)?.source&&evidence.get(id)?.basis&&evidence.get(id)?.kind))return null;
 const rows=trackerDefinitions.filter(r=>ids.has(r.id)).map(({id,label})=>{
  const e=evidence.get(id);
  const dated=!!e.source&&validDay(e.published)&&e.published<origin&&!e.uncertain;
  const status=e.fixed?'공개 유지':e.uncertain?'판본 미확인':!dated?'이전 발표일 미확인':e.kind==='추정'?'발표 추정':'발표 보고';
  return {id,label,...e,status};
 });
 return rows.length===ids.size?rows:null;
}

export function filterStudy(origin,evidence,inputs,error,context){
 const rows=evidenceRows(origin,evidence,inputs);
 if(!rows)return null;
 const report=new Set(rows.filter(r=>r.status==='발표 보고').map(r=>r.id));
 const prior=new Set(rows.filter(r=>r.status==='발표 추정'||report.has(r.id)).map(r=>r.id));
 const score=set=>error(inputs.filter(([id])=>set.has(id)));
 const observed=new Set(rows.filter(r=>!r.fixed&&!r.uncertain).map(r=>r.id));
 return {rows,comparison:context&&comparison(context,inputs),observed:score(observed),observedCount:5+observed.size,range:ranges(rows,inputs,error),publicOnly:error([]),reported:score(report),dated:score(prior),all:error(inputs),
  reportedCount:5+report.size,datedCount:5+prior.size};
}

export function provenancePanel(view,results){
 const studies=results.map(r=>r.extension.edition.filters);
 if(studies.some(s=>!s?.length||s.some(x=>!x)))return;
 const sample=studies[0][0];
 const shared=studies.every(list=>JSON.stringify(list[0].rows)===JSON.stringify(sample.rows));
 for(const [index,list] of studies.entries()){
 if(shared&&index)break;
 const sample=list[0];
 const box=fold(view,(shared?'':results[index].symbol+' · ')+'제안 v275 · '+sample.rows.length+'개 지표별 출처·기준일과 발표일');
 el(box,'small','공개 5개는 기존 계산을 유지합니다. 추가 자료는 추정 시작일 전까지 발표일이 확인된 것만 따로 비교합니다. 발표일은 당시 실제 입수 시각을 보장하지 않습니다.');
 const grid=el(box,'div');grid.className='risk-grid';
 for(const status of ['공개 유지','발표 보고','발표 추정','이전 발표일 미확인','판본 미확인']){
  const rows=sample.rows.filter(r=>r.status===status);
  if(!rows.length)continue;
  const section=fold(grid,status+' · '+rows.length+'개');
  for(const r of rows){
   el(section,'p',r.label+' · '+r.kind+' · '+r.source);
   el(section,'small','기준 '+r.basis+(r.fixed?'':' · 발표/보도 '+(r.published??'미확인')));
  }
 }
 }
 const comparison=fold(view,'제안 v276 · 발표일 확인 범위별 오차');
 el(comparison,'small','평균 절대백분율오차 · CTA 횡보 / 상승 / 하락 순서입니다. 발표판 미확인 물가와 호가 등은 전체에만 포함됩니다.');
 for(const [i,studiesForIndex] of studies.entries()){
  const sample=studiesForIndex[0];
  el(comparison,'p',results[i].symbol);
  for(const [key,name] of [['publicOnly','공개 5개'],['reported','공개 + 보고 '+sample.reportedCount+'개'],['dated','공개 + 보고·추정 '+sample.datedCount+'개'],['observed','관측일 자료 포함 '+sample.observedCount+'개'],['all','전체 '+sample.rows.length+'개']]){
   const values=studiesForIndex.map(s=>s[key].toFixed(6)+'%');
   el(comparison,'small',name+' · '+(new Set(values).size===1?values[0]+' (세 조건 동일)':values.join(' / ')));
  }
 }
 if(studies.some(list=>list.some(x=>!x.range)))return;
 if(studies.every(list=>list.every(x=>x.comparison))){
  const baseline=fold(view,'제안 v278 · 단순 보유와 종료일 방향 비교');
  el(baseline,'small','사후 연구 · 구간 시작 종가를 유지한 경우의 평균 절대백분율오차와 비교합니다. 방향은 시작 종가 대비 종료일 기준입니다. 실제 예측 성과에서 제외합니다.');
  for(const [i,list] of studies.entries()){
   const {hold,actual,publicOnly}=list[0].comparison;
   el(baseline,'p',results[i].symbol+' · 실제 '+actual+' · 공개 모의 '+publicOnly+' · 전체 모의(CTA 횡보 / 상승 / 하락) '+list.map(x=>x.comparison.all).join(' / '));
   el(baseline,'small','단순 보유 '+hold.toFixed(6)+'% · 공개 모의 '+list[0].publicOnly.toFixed(6)+'% · 전체 모의 '+list.map(x=>x.all.toFixed(6)+'%').join(' / '));
  }
 }
 const sensitivity=fold(view,'제안 v277 · 물가·GPU 포함 조합별 오차 범위');
 el(sensitivity,'small','물가 전체·근원은 함께 적용합니다. 미포함 기준을 포함한 오차 범위와 기준 대비 나머지 조합 수입니다. 사후 비교이며 확률이 아닙니다.');
 for(const [i,list] of studies.entries()){
  el(sensitivity,'p',results[i].symbol+' · '+list[0].range.groups.join(' / ').toUpperCase());
  for(const [j,{range:r}] of list.entries()){
   el(sensitivity,'small','CTA '+['횡보','상승','하락'][j]+' · 기준 '+r.base.toFixed(6)+'% · 범위 '+r.min.toFixed(6)+'~'+r.max.toFixed(6)+'% · 개선 '+r.better+' / 동일 '+r.ties+' / 악화 '+r.worse);
  }
 }
}
