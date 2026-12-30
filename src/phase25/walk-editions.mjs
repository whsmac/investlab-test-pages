import {filterStudy,provenancePanel} from './walk-provenance.mjs';
import {balanceAdditions,balancePanel} from './walk-impact.mjs';
// Historical owner research only. A report must predate the origin; never
// treat a revision, an annual scenario or a quarterly flow as a daily print.
import {reportTimelines} from '../market/phase15-report-timelines.mjs';
import {ctaEditions} from './cta-history.mjs';
import {historyDirections} from './owner-history-directions.mjs';
import {valuationHistory} from './valuation-history.mjs';
import {releases} from './release-calendar.mjs';
import {broadMarket,gpuOffers} from './session-valuation.mjs';
import {reportDirections} from './owner-reports.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {el,fold} from './ui.mjs';

const day=86400000;
const flows=['margin_debt','retail_buying','pension_buying','institutional_buying'];
const annual=['Signal Fresco · FactSet/Goldman Sachs GIR','Sterling Capital · FactSet/Goldman Sachs/The Daily Shot'];

// Conflicting or zero-straddling ranges have no usable direction. Do not
// replace them with an older edition or with a midpoint.
export function latestSign(groups,origin,filter){
 const selected=groups.filter(r=>r.axis==='report-edition'&&filter(r));
 const dates=selected.flatMap(r=>[...r.conflicts,...r.points.map(p=>p.date)]).filter(d=>d<origin);
 const date=dates.sort().at(-1);
 if(!date||selected.some(r=>r.conflicts.includes(date)))return null;
 const candidates=selected.flatMap(r=>r.points.filter(p=>p.date===date).map(p=>({source:r.source,values:p.values})));
 if(candidates.length!==1)return null;
 const [{source,values}]=candidates;
 const sign=Math.sign(values[0]);
 return values.every(x=>Number.isFinite(x)&&Math.sign(x)===sign)?{source,date,sign}:null;
}

export function priorCTA(editions,origin){
 const eligible=editions.filter(e=>e.horizon==='1m'&&e.date<origin&&Date.parse(origin)-Date.parse(e.date)<=28*day);
 const latest=eligible.map(e=>e.date).sort().at(-1);
 const matches=eligible.filter(e=>e.date===latest);
 if(matches.length!==1||matches[0].votes.length!==3)return null;
 const {date,source,votes,condition}=matches[0];
 return {date,source,votes,condition};
}

export function vixClose(groups,start,end,origin){
 const match=groups.filter(g=>g.id==='vix'&&g.axis==='observation-reference'&&g.kind==='reported-close'&&
  g.source==='Zacks Equity Research · Nasdaq 게재'&&g.label==='Cboe VIX 종가'&&g.target===null&&g.unit==='포인트');
 if(match.length!==1||!(start<end&&end<origin))return null;
 const [g]=match;
 const pair=[start,end].map(d=>g.points.find(p=>p.date===d));
 if(pair.some(p=>!p||g.conflicts.includes(p.date)||!(p.values[0]>0)||!p.evidence.length||
  p.evidence.some(e=>!e.sourceDate||e.sourceDate<=p.date||e.sourceDate>=origin||
   !e.url.startsWith('https://www.nasdaq.com/'))))return null;
 return {sign:Math.sign(pair[0].values[0]-pair[1].values[0]),published:pair.map(p=>p.evidence[0].sourceDate)};
}

export function editionReader(items,reports,facts,now=new Date()){
 const groups=reportTimelines(facts);
 const cta=ctaEditions(reports?.ctaHistory,now);
 const history=historyDirections(items);
 const gpu=gpuOffers(reports?.gpu,now);
 const prices=history.filter(s=>/^(cpi|ppi|pce)_(core|headline)$/.test(s.id)&&
  s.history.start==='2026-10-01'&&s.history.end==='2026-11-01');
 const z1=history.filter(s=>flows.includes(s.id)&&s.history.publications.every(d=>d==='2026-12-10'));
 const ndx=valuationHistory(now),spx=broadMarket(reports?.fed,now);
 const sox=reportDirections(facts).press.find(s=>s.id==='sox_forward_pe');
 return (origin,start,end)=>{
  const votes=[],notes=[],evidence=new Map();
  function put(id,sign,note,source,basis,published,kind='추정'){
   if(![-1,0,1].includes(sign))return;
   votes.push([id,sign]);notes.push(note);evidence.set(id,{source,basis,published,kind});
  }
  const vix=vixClose(groups,start,end,origin);
  if(vix)put('vix',vix.sign,'Zacks · Nasdaq VIX 종가 보고 '+start+' → '+end+' · 보도 '+vix.published.join(' / ')+' · 하락 우호 가정','Zacks · Nasdaq',start+' → '+end,vix.published.slice().sort().at(-1),'보고');
  if(origin>='2026-10-01'&&origin<='2026-12-31'){
   for(const [key,id,label] of [['dram','dram_price','일반 DRAM'],['ssd_nand','nand_price','NAND 전체']]){
    const x=latestSign(groups,origin,r=>r.id===key&&r.kind==='forecast-range'&&r.source==='TrendForce'&&
     r.target==='2026-Q4'&&r.unit==='% QoQ'&&r.label===label);
    if(x)put(id,x.sign,x.date+' TrendForce '+label+' 4분기 전분기 대비 범위 추정',x.source,'2026-Q4 '+label+' 전분기 대비',x.date);
   }
   const hbm=latestSign(groups,origin,r=>r.id==='hbm_price'&&r.kind==='forecast-estimate'&&r.source==='TrendForce'&&
    r.label==='HBM 제품 혼합 평균판매가격(ASP) 전년비 전망'&&r.target==='CY2027'&&r.unit==='% YoY');
   if(hbm)put('hbm_price',hbm.sign,hbm.date+' TrendForce CY2027 HBM 혼합 ASP 전년비 추정',hbm.source,'CY2027 혼합 ASP',hbm.date);
   const eps=latestSign(groups,origin,r=>r.id==='nasdaq100_growth_margin'&&r.kind==='forecast-estimate'&&
    r.label==='CY2027 Nasdaq-100 연간 컨센서스 EPS 성장률 전망'&&annual.includes(r.source)&&r.target==='CY2027'&&r.unit==='%');
   if(eps)put('nasdaq100_growth_margin',eps.sign,eps.date+' '+eps.source+' CY2027 EPS 성장 추정',eps.source,'CY2027 EPS 성장률',eps.date);
  }
  if(origin.startsWith('2026-12-')){
   const growth=latestSign(groups,origin,r=>r.id==='sp500_growth_margin'&&r.source==='FactSet Earnings Insight'&&
    r.target==='CY2027'&&r.unit==='%'&&r.kind==='forecast-estimate'&&r.label==='CY2027 S&P 500 이익 성장률 전망');
   if(growth)put('sp500_growth_margin',growth.sign,growth.date+' FactSet CY2027 S&P 500 이익 성장률 추정 · 순이익률 제외',growth.source,'CY2027 이익 성장률',growth.date);
   if(origin>'2026-12-02'&&ndx)put('nasdaq100_forward_pe',-Math.sign(ndx.change),'12/02 Boyce · 나스닥100 10/06 → 11월 선행 배수 추정','Boyce','2026-10-06 → 11월','2026-12-02');
   if(spx)put(spx.id,spx.sign,'연준 11월 FSR · 10/28 S&P 500 선행 배수와 장기 중앙값 비교 추정',spx.source,'2026-10-28 · 11월 FSR');
   if(sox&&sox.series[0].points.every(p=>p.evidence.every(e=>e.sourceDate==='2026-12-09'&&e.sourceDate<origin)))
    put(sox.id,sox.sign,'12/09 WisdomTree · Bloomberg SOX 선행 배수 추정 2025-12-31 → 2026-11-19',sox.series[0].source,'2025-12-31 → 2026-11-19','2026-12-09');
   if(origin>'2026-12-10'&&z1.length===4){
    for(const s of z1){
     votes.push([s.id,s.sign]);
     evidence.set(s.id,{source:'Federal Reserve Board Z.1',basis:'2026-Q2 → Q3',published:'2026-12-10',kind:'추정'});
    }
    notes.push('12/10 연준 Z.1 · 2→3분기 마진 부채와 가계·연기금·기관 주식 순취득 추정 4개');
   }
  }
  // Separate sensitivity only. The release calendar does not certify
  // the vintage. Monthly asking prices have no verified publication day.
  const optional=[];
  if(origin.startsWith('2026-12-')){
   for(const [ids,month,date,source] of releases){
    if(month!=='2026-11'||date>=origin||ids.length!==2)continue;
    const pair=prices.filter(s=>ids.includes(s.id)&&source===s.history.source&&s.history.publications.every(d=>!d||d<origin));
    if(pair.length===2)for(const s of pair){
     optional.push([s.id,s.sign]);
     evidence.set(s.id,{source,basis:'2026-10 → 11월',published:date,kind:'보고',uncertain:true});
    }
   }
   if(gpu?.previousDate==='2026-10'&&gpu.date==='2026-11'){
    optional.push([gpu.id,gpu.sign]);
    evidence.set(gpu.id,{source:gpu.source,basis:'2026-10 → 11월 H100 호가',kind:'추정',uncertain:true});
   }
  }
  return {votes,notes,optional,evidence,cta:priorCTA(cta,origin)};
 };
}

export function editionErrors(base,edition,error,apply,actual,trace){
 if(!base||!edition)return null;
 const {votes,cta}=edition;
 const inputs=[...base,...votes];
 if(base.length!==21||new Set(inputs.map(([id])=>id)).size!==inputs.length||
    inputs.some(([id])=>id==='algo_buying'))return null;
 const result={count:5+inputs.length,estimate:error(inputs)};
 if(cta){
  result.conditions=cta.votes.map(v=>error([...inputs,['algo_buying',v]]));
  const extra=edition.optional??[];
  if(extra.length&&new Set([...inputs,...extra].map(([id])=>id)).size===inputs.length+extra.length&&
    extra.every(([id])=>/^(gpu_price|(cpi|ppi|pce)_(core|headline))$/.test(id))){
   const ids=new Set(['us10y','usdkrw','wti','sp500','nasdaq100','algo_buying',...[...inputs,...extra].map(([id])=>id)]);
   if(ids.size!==inputs.length+extra.length+6||!Array.from(ids).every(id=>trackerDefinitions.some(r=>r.id===id)))return result;
   result.extra=extra.length;
   if(trace)result.filters=cta.votes.map(v=>filterStudy(trace.origin,trace.evidence,[...inputs,['algo_buying',v],...extra],error,{apply,actual,close:trace.close}));
   result.balanced=cta.votes.map(v=>{
    const additions=[...votes,['algo_buying',v],...extra];
    const remaining=balanceAdditions(additions);
    return {pairs:(additions.filter(([,sign])=>sign).length-remaining.length)/2,error:error([...base,...remaining])};
   });
   result.sensitivity=cta.votes.map(v=>error([...inputs,['algo_buying',v],...extra]));
  }
 }
 return result;
}

export function editionPanel(parent,runs,short=false){
 const eligible=runs.filter(r=>r.results.every(s=>s.extension?.edition));
 if(!eligible.length)return;
 const box=fold(parent,short?'제안 v269 · 최근 1일·5일 별도 비교':'제안 v264~267 · 구간 시작 전 발표된 추정 자료 비교');
 el(box,'small','26개 공통 기준을 갖춘 구간만 표시합니다. 메모리 가격·EPS 성장과 순취득·마진 증가는 우호적, 선행 배수 상승은 비우호적으로 가정합니다. 혼합 ASP는 실계약가와 구분하고 EPS 성장으로 순이익률을 대체하지 않습니다.');
 el(box,'small','CTA는 28일 이내 보도한 최신 1개월 전망의 부호를 조건별로 따로 반영합니다. 충격 폭과 남은 기간은 판본별로 다릅니다. 지표 수는 중립 포함이며 구간별 구성이 달라 전체 평균으로 합산하지 않습니다.');
 if(short)el(box,'small','10일 구간과 겹치므로 합산하지 않습니다. 11월 CPI 12/10·PPI 12/15(BLS), PCE 12/23(BEA) 발표 후에만 각 전체·근원을 별도 가정에 포함합니다. 근원 PPI는 식품·에너지 제외 대안입니다.');
 const grid=el(box,'div');grid.className='risk-grid';
 for(const r of eligible){
  const {notes,cta}=r.edition;
  const n=r.results[0].extension.edition.count;
  const view=fold(grid,(short?r.days+'일 · ':'')+r.origin+' · 26 → '+n+(cta?' → '+(n+1):'')+'개');
  for(const note of notes)el(view,'small',note);
  if(cta)el(view,'small',cta.date+' '+cta.source+' CTA 추정 · '+cta.condition);
  if(short)el(view,'small','보고 종가 종료 '+r.last+' · 일별 관측 '+r.start+' → '+r.end+' · 주간 '+r.week.join(' → ')+' · M2 발표 '+r.release);
  el(view,'small',(r.days??10)+'일 평균 절대백분율오차 · 26개 → 추가 후'+(cta?' → CTA 횡보 / 상승 / 하락':''));
  const pct=x=>x.toFixed(5)+'%';
  if(r.results[0].extension.edition.sensitivity){
   const ids=r.edition.optional.map(([id])=>id);
   const names=['cpi','ppi','pce'].filter(k=>ids.includes(k+'_core')).map(k=>k.toUpperCase()+' 전체·근원');
   if(ids.includes('gpu_price'))names.push('GPU Poet eBay H100 10→11월 호가 추정');
   el(view,'small','제안 v268 · 추가 가정 '+(n+1+ids.length)+'개 · '+names.join(' / ')+' · 물가 하락과 호가 상승을 우호적으로 가정합니다. 물가는 11월 보고 자료(최초 발표판 미확인)이며 GPU 호가 발표일과 체결가는 미확인입니다.');
  }
  if(n+1+r.results[0].extension.edition.extra===47)el(view,'small','제안 v270 · 47개 ID 확인 · 중립과 추가 가정 포함, 1거래일 사후 비교입니다. 전체 지표의 당시 입수나 장기 성과를 보장하지 않습니다.');
  for(const {symbol,extension:x} of r.results){
   const {estimate,conditions,sensitivity}=x.edition;
   el(view,'p',symbol+' · '+pct(x.money)+' → '+pct(estimate)+(conditions?' → '+conditions.map(pct).join(' / '):''));
   if(sensitivity)el(view,'small',symbol+' · 추가 가정 횡보 / 상승 / 하락 · '+sensitivity.map(pct).join(' / '));
   if(x.edition.balanced)balancePanel(view,symbol,x.edition,x.money);
  }
  provenancePanel(view,r.results);
 }
}
