import {forecast} from '../analysis/phase25-market-forecast.mjs';
import {ctaStrength,ctaPanel,publicOmissions,ownerImpact,impactPanel} from './owner-impact.mjs';
import {historyDirections} from './owner-history-directions.mjs';
import {reportTimelines} from '../market/phase15-report-timelines.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {scenarioBounds} from './held-scenario.mjs';
import {el,fold,fmt} from './ui.mjs';

// Frozen retrospective study. Never feed dated report directions into issuance.
const cutoff='2026-12-28';
const close='Zacks Equity Research · Nasdaq 게재';
const factset='FactSet Earnings Insight';
const rules=[
 ['dow',close,'reported-close','12-22','12-23'],
 ['nasdaq',close,'reported-close','12-22','12-23'],
 ['vix',close,'reported-close','12-22','12-23',-1],
 ['cnn_fear_greed','AktienCheck Redaktion / CNN Business','reported-index','12-22','12-23',1,null,['당시 보도판','정정판']],
 ['sox','마켓타임스','reported-close','12-21','12-23'],
 ['nasdaq100_futures','Yahoo Finance · NQH27.CME','reported-close','12-23','12-24',1,'2027-03'],
 ['hy_spread','Equibles · FRED BAMLH0A0HYM2','reported-spread','12-21','12-22',-1],
 ['sp500_forward_pe',factset,'reported-estimate','12-11','12-18',-1],
 ['sp500_growth_margin',factset,'forecast-estimate','12-11','12-18',1,'CY2027',['이익 성장률','매출 성장률']],
 ['nasdaq100_growth_margin','Signal Fresco · FactSet/Goldman Sachs GIR','forecast-estimate','11-24','12-20',1,'CY2027',['EPS 성장률']],
 ['gpu_price','GPUDojo','reported-ask','10-30','12-28',1,null,['H100 PCIe 80GB']]
];
function evidence(row,dates){
 const points=row.points.slice(-dates.length);
 if(row.conflicts.some(d=>d>=dates[0])||points.length!==dates.length||
    points.some((p,i)=>p.date!==dates[i]||p.evidence.some(e=>
     e.sourceDate>cutoff||(e.sourceDate&&e.asOf&&e.sourceDate<e.asOf))))return null;
 return {label:row.label,source:row.source,unit:row.unit,points,estimate:row.kind.endsWith('estimate')};
}
export function reportDirections(facts){
 const groups=reportTimelines(facts);
 const signals=[];
 for(const [index,[id,source,kind,start,end,polarity=1,target=null,labels=['']]] of rules.entries()){
  const axis=kind.endsWith('estimate')?'report-edition':'observation-reference';
  const rows=groups.filter(r=>r.id===id&&r.source===source&&r.kind===kind&&r.target===target&&r.axis===axis);
  // A combined label must not satisfy two distinct components while an
  // unrelated row supplies the second sign.
  if(rows.length!==labels.length||labels.some(l=>rows.filter(r=>r.label.includes(l)).length!==1)||
     rows.some(r=>labels.filter(l=>r.label.includes(l)).length!==1))continue;
  const series=rows.map(r=>evidence(r,['2026-'+start,'2026-'+end]));
  if(series.includes(null))continue;
  const signs=series.map(({points:[a,b]})=>polarity*Math.sign(b.values[0]-a.values[0]));
  if(signs[0]&&signs.every(v=>v===signs[0]))signals.push({id,series,sign:signs[0],aligned:index<4});
 }
 const id='algo_buying';
 const rows=groups.filter(r=>r.id===id&&r.kind==='scenario-estimate'&&r.axis==='report-edition'&&
  r.unit==='USD 십억'&&r.source==='Goldman Sachs CTA 모델 · Neil K Sethi 보도'&&r.target===null);
 const scenarios=[];
 for(const condition of ['상승','횡보','하락']){
  const matches=rows.filter(r=>r.label==='미국 주식 향후 1주 CTA 순매수 전망 · '+condition);
  const line=matches.length===1&&evidence(matches[0],['2026-12-21']);
  if(!line)break;
  scenarios.push({id,condition,series:[line],sign:Math.sign(line.points[0].values[0])});
 }
 const urls=new Set(scenarios.flatMap(s=>s.series[0].points[0].evidence.map(e=>e.url)));
 // Separate press-only sensitivity, never substitute the daily ETF ledger
 // or merge the two Bloomberg estimates with a different vendor's P/E.
 const press=[];
 for(const [id,source,kind,unit,dates,polarity] of [
  ['btc_etf','CryptoWatchDesk · Farside Investors','reported-flow','USD 백만',['2026-12-21','2026-12-22'],1],
  ['sox_forward_pe','WisdomTree · Bloomberg (InvestEngine 게재)','reported-estimate','배',['2025-12-31','2026-11-19'],-1]
 ]){
  const lines=groups.filter(r=>r.id===id&&r.source===source&&r.kind===kind&&r.unit===unit&&r.target===null&&r.axis==='observation-reference');
  if(lines.length!==1)continue;
  const line=evidence(lines[0],dates);
  if(!line||line.points.some(p=>p.evidence.some(e=>!e.sourceDate)))continue;
  const [a,b]=line.points;
  if(id==='btc_etf'&&(!a.values[0]||!b.values[0]))continue;
  const sign=polarity*Math.sign(b.values[0]-a.values[0]);
  if(sign)press.push({id,series:[line],sign});
 }
 // Level of a forward YoY growth forecast, not a revision or spot price.
 const outlook=[];
 for(const [id,source,label,unit,date] of [
  ['hbm_price','TrendForce','HBM 제품 혼합 평균판매가격(ASP) 전년비 전망','% YoY','2026-09-29'],
  ['sp500_growth_margin',factset,'CY2027 S&P 500 이익 성장률 전망','%','2026-12-18']
 ]){
  const rows=groups.filter(r=>r.id===id&&r.source===source&&r.label===label&&r.unit===unit&&
   r.target==='CY2027'&&r.kind==='forecast-estimate'&&r.axis==='report-edition');
  const line=rows.length===1&&evidence(rows[0],[date]);
  if(line&&line.points[0].values[0]!==0)outlook.push({id,series:[line],sign:Math.sign(line.points[0].values[0]),outlook:true});
 }
 return {signals,press,outlook,scenarios:rows.length===3&&scenarios.length===3&&urls.size===1?scenarios:[]};
}

export function ownerInputs(facts,items,used){
 const {signals,scenarios,press,outlook}=reportDirections(facts??[]);
 const extra=signals.filter(s=>!used.has(s.id));
 const conditions=used.has('algo_buying')?[]:scenarios;
 const taken=new Set([...used,...extra.map(s=>s.id),...conditions.map(s=>s.id)]);
 const articles=press.filter(s=>!taken.has(s.id));
 const annual=outlook.filter(s=>!taken.has(s.id));
 const history=historyDirections(items).filter(s=>!taken.has(s.id));
 return {extra,conditions,articles,annual,history};
}

// Keep the dated study available after a newer pair of closing quotes.
// Truncate both the index histories and the inputs used for every replay.
export function datedReportScenario(paths,facts,items,market){
 if(paths.length!==2||market?.model!=='consensus'||paths.some(p=>p.date<=cutoff)||
    paths[0].date!==paths[1].date)return reportScenario(paths,facts,items,market);
 const indices=new Map(),inputs=new Map(),frozen=[];
 for(const id of ['us10y','usdkrw','wti','sp500','nasdaq100']){
  const item=market.items.get(id);
  if(!item?.rows?.length)return null;
  inputs.set(id,{...item,rows:item.rows.filter(r=>r.date<=cutoff)});
 }
 for(const symbol of ['NDX','SPX']){
  const series=market.indices.get(symbol);
  if(series?.at(-1)?.date!==paths[0].date)return null;
  const rows=series.filter(r=>r.date<=cutoff);
  if(rows.at(-1)?.date!==cutoff)return null;
  indices.set(symbol,rows);
  const f=forecast(rows,'consensus',inputs);
  frozen.push({symbol,base:rows.at(-1).close,date:cutoff,ids:f.coverage.used.map(v=>v.id),path:f.estimates.map(v=>v.close)});
 }
 const study=reportScenario(frozen,facts,items,{indices,items:inputs});
 return study&&{...study,replayedFrom:paths[0].date};
}

export function reportScenario(paths,facts,items,market){
 if(paths.length!==2||!['NDX','SPX'].every(s=>paths.some(p=>p.symbol===s)))return null;
 const used=new Set(paths[0].ids);
 if(!['us10y','usdkrw','wti','sp500','nasdaq100'].every(id=>used.has(id))||paths.some(p=>p.ids.length!==5||p.date!==cutoff||new Set(p.ids).size!==5||p.ids.some(id=>!used.has(id))||
  p.path.length!==10||![p.base,...p.path].every(x=>Number.isFinite(x)&&x>0)))return null;
 const pending=trackerDefinitions.filter(r=>!used.has(r.id)).map(({id})=>({id,usage:'공개 수치 미사용'}));
 if(pending.length!==42)return null;
 const {extra,conditions,articles,annual,history}=ownerInputs(facts,items,used);
 if(!extra.length&&!conditions.length&&!history.length)return null;
 const complete=[];
 let omitted;
 function arm(name,inputs){
  const choices=new Map(inputs.filter(s=>s.sign).map(s=>[s.id,s.sign]));
  const neutral=new Set(inputs.filter(s=>s.history&&!s.sign).map(s=>s.id));
  const results=paths.map(({symbol,base,path})=>({symbol,...scenarioBounds(pending,choices,{base,adjusted:path},neutral)}));
  if(choices.size+neutral.size!==inputs.filter(s=>s.sign||s.history).length)throw Error('중복 입력 확인 필요');
  if(market&&inputs.length===pending.length){
   complete.push({results});
   if(omitted===undefined)omitted=publicOmissions(market,paths);
   for(const [i,p] of paths.entries())results[i].impact=ownerImpact(p,inputs,pending,omitted?.get(p.symbol));
  }
  return {name,count:used.size+choices.size,neutral:neutral.size,results};
 }
 return {signals:[...extra,...conditions,...history,...(history.length?[...articles,...annual]:[])],arms:[
  arm('공개 v3',[]),arm('12/22 → 23 공통 관측',extra.filter(s=>s.aligned)),
  arm('서로 다른 기준일 포함',extra),
  ...conditions.map(s=>arm('기준일 혼합 + CTA '+s.condition,[...extra,s])),
  ...(history.length?[
   arm('제안 v240 · 보고판 + 기본 이력',[...extra,...history.filter(s=>!s.history.alternative)]),
   arm('제안 v241 · 대안 이력 포함',[...extra,...history]),
   ...conditions.map(s=>arm('제안 v242 · 전체 이력 + CTA '+s.condition,[...extra,...history,s])),
   ...(articles.length?(conditions.length?conditions:[null]).map(s=>
    arm('제안 v243 · 기사 기준 추가'+(s?' + CTA '+s.condition:''),[...extra,...history,...articles,...(s?[s]:[])])):[]),
   ...(annual.length?(conditions.length?conditions:[null]).map(s=>
    arm('제안 v244 · 연간 전망 부호 추가'+(s?' + CTA '+s.condition:''),[...extra,...history,...articles,...annual,...(s?[s]:[])])):[])
  ]:[])
 ],cta:ctaStrength(conditions,complete)};
}

export function reportPanel(parent,study){
 const box=fold(parent,'제안 v236 · 47개 지표와 본인 보관 보고판 비교');
 if(study.replayedFrom)el(box,'small',study.replayedFrom+' 종가 기준 자료 중 '+cutoff+'까지의 이력으로 재계산했습니다. 자료별 보관 시작일에 따라 당시 계산과 차이가 있을 수 있습니다.');
 el(box,'p',cutoff+' 종가 기준 사후 민감도 추정 · 실제 발행·성과 평가 제외');
 el(box,'small','공개 5개 외에는 방향만 가정합니다. VIX·HY 스프레드·선행 P/E는 하락을 우호적으로, 나머지는 상승을 우호적으로 봅니다. CNN 두 판본과 S&P 500 이익·매출은 각각 방향이 일치할 때 한 번만 셉니다. EPS 성장률은 순이익률과 다릅니다.');
 el(box,'small','제안 v237 · 서로 다른 기간의 변화는 보간하지 않습니다. 8개 그룹에서 전망과 반대인 비율의 평균만큼 변동폭을 최대 25% 줄입니다. 미지정은 중립입니다.');
 if(study.signals.some(s=>s.condition))el(box,'small','제안 v238 · CTA는 보도일 기준 향후 1주 순매수 추정의 부호만 조건별로 따로 적용합니다. 모델 기준일은 미확인이며 실제 매매 자료와 구분합니다.');
 if(study.signals.some(s=>s.history))el(box,'small','제안 v240~242 · 1.5 보관 이력은 아래 지표별 방향 가정을 따릅니다. 동일 값은 중립으로 고정해 방향 입력과 미지정에서 제외합니다. 기준일과 발표일이 다르며 당시 이용 가능성을 보장하지 않습니다. 비상업 개인 연구용입니다.');
 if(study.signals.some(s=>['btc_etf','sox_forward_pe'].includes(s.id)))el(box,'small','제안 v243 · BTC ETF는 Farside 인용 기사 두 건의 순유입액 증감만 비교합니다. 원장과 별도입니다. SOX 선행 P/E는 한 기사에 실린 장기 두 시점의 변화로 일간 신호가 아닙니다.');
 if(study.signals.some(s=>s.outlook))el(box,'small','제안 v244 · CY2027 전망 자체의 전년비 부호를 별도로 적용합니다. HBM은 제품 혼합 ASP가 오르면 공급사에 우호적이라고 가정하며 실계약가와 구분합니다. S&P 500은 이익 성장률만 사용하며 순이익률이나 전망 수정 방향으로 해석하지 않습니다.');
 const comparisons=el(box,'div');comparisons.className='risk-grid';
 for(const a of study.arms){
  const view=fold(comparisons,a.name+' · 입력 '+a.count+'/47'+(a.neutral?' · 중립 '+a.neutral+'개':''));
  for(const {symbol,ranges,pending,impact} of a.results){
   el(view,'p',symbol+' · 추정 지수');
   if(!pending.length)el(view,'small','47개 모두 분류 · 미지정 없음 · 추정 오차는 별개입니다.');
   for(const i of [0,4,9]){
    const r=ranges[i];
    const baseline=study.arms[0].results.find(x=>x.symbol===symbol).ranges[i].value;
    const span=pending.length?' · 미지정 방향 양끝 '+fmt(r.low)+' ~ '+fmt(r.high):'';
    el(view,'small','+'+r.session+'거래일 '+fmt(r.value)+' · 공개 대비 '+(r.value-baseline).toFixed(3)+'pt'+span);
   }
   if(impact)impactPanel(view,impact);
   if(!pending.length)continue;
   const remaining=fold(view,symbol+' · 미지정 '+(47-a.count-a.neutral)+'개 그룹별 +10일 범위 기여폭');
   for(const group of pending){
    const names=group.ids.map(id=>trackerDefinitions.find(d=>d.id===id).label);
    el(remaining,'small',group.width.toFixed(3)+'pt · '+names.join(' / '));
   }
  }
 }
 el(box,'small','제안 v239 · 양끝은 남은 지표를 모두 우호 또는 모두 비우호로 놓은 계산 범위입니다. 통계적 신뢰구간이 아닙니다.');
 if(study.cta)ctaPanel(box,study.cta);
 const sources=el(box,'div');sources.className='risk-grid';
 for(const s of study.signals){
  const detail=fold(sources,trackerDefinitions.find(d=>d.id===s.id).label+' '+(s.condition??'')+' · '+(s.sign>0?'우호':s.sign<0?'비우호':'중립'));
  if(s.outlook)el(detail,'small','제안 v244 전용 · CY2027 전년비 추정 부호');
  if(s.history){
   const h=s.history;
   const date=d=>h.monthly?d.slice(0,7):d;
   el(detail,'p',h.source+' · '+h.classification+' · '+h.unit+(h.alternative?' · 대안':'')+(h.partial?' · 부분 복원':''));
   el(detail,'small','기준 '+date(h.start)+' → '+date(h.end)+' · 발표일 '+h.publications.map(d=>d??'미확인').join(' → '));
   el(detail,'small',(h.polarity>0?'상승':'하락')+'을 우호적으로 가정합니다.');
   if(h.note)el(detail,'small',h.note);
   continue;
  }
  for(const line of s.series){
   el(detail,'p',line.label+' · '+(line.estimate?'추정':'보고')+' · '+line.source);
   for(const p of line.points){
    const e=p.evidence[0];
    el(detail,'small',(e.asOf?'기준일 '+e.asOf:'판본 기준')+' · 발표/보도일 '+(e.sourceDate??'미확인')+' · '+p.values[0]+' '+line.unit);
    const link=el(detail,'a',new URL(e.url).hostname);
    link.href=e.url;link.target='_blank';link.rel='noopener noreferrer';
   }
  }
 }
}
