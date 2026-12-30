import {closingIntervals} from './held-alignment.mjs';
import {heldScenario} from './held-scenario.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {ownerInputs} from './owner-reports.mjs';
import {timing} from './owner-impact.mjs';
import {el,fold,fmt} from './ui.mjs';

// Public v3 only, from 1.5 Yahoo publication 18127396919 via forecast(...,
// 'consensus', items). No owner inputs or owner-adjusted results persisted.
const edition=[
  {
    "symbol": "NDX",
    "date": "2026-12-28",
    "base": 27924.630859375,
    "ids": [
      "us10y",
      "usdkrw",
      "wti",
      "sp500",
      "nasdaq100"
    ],
    "path": [
      27932.94572159782,
      27960.070624173906,
      27957.01433675118,
      27990.468154756174,
      28007.080158656656,
      27941.456015267886,
      27924.290116327844,
      28004.960419402316,
      27984.680906737747,
      27975.94701667524
    ]
  },
  {
    "symbol": "SPX",
    "date": "2026-12-28",
    "base": 7418.97021484375,
    "ids": [
      "us10y",
      "usdkrw",
      "wti",
      "sp500",
      "nasdaq100"
    ],
    "path": [
      7418.92479452069,
      7435.173377091518,
      7424.8234114403085,
      7423.197572832846,
      7422.902414804038,
      7430.552498178257,
      7449.545563744826,
      7451.936128045312,
      7438.086163859904,
      7452.626175116958
    ]
  }
];
const cutoff=edition[0].date,reviewed='2026-12-30';
// Check the planned sessions as well as alignment. Both feeds could skip
// the same weekday. Stop there instead of renumbering the remaining closes.
const calendar=['2026-12-29','2026-12-30','2026-12-31','2027-01-04','2027-01-05',
 '2027-01-06','2027-01-07','2027-01-08','2027-01-11','2027-01-12'];

export function commonOutcomes(indices){
 const market=closingIntervals(indices);
 if(!market)return {hold:'두 지수의 게시 기준일 확인 필요'};
 const anchor=market.prices.get(cutoff);
 if(!anchor||edition.some(p=>p.base!==anchor[p.symbol.toLowerCase()]))return {hold:'기준 종가 누락 또는 정정'};
 const rows=[];
 let excluded=0,interrupted=null;
 for(const [i,date] of calendar.entries()){
  if(date>market.asOf)break;
  const price=market.prices.get(date);
  if(!price||price.block!==anchor.block||price.previous!==(calendar[i-1]??cutoff)){
   interrupted=date;break;
  }
  if(date<=reviewed){excluded++;continue;}
  rows.push({date,session:i+1,NDX:price.ndx,SPX:price.spx});
 }
 return {rows,excluded,interrupted,through:market.asOf};
}

export function scorePath(rows,symbol,path){
 const baseline=edition.find(p=>p.symbol===symbol);
 if(!baseline||path?.length!==10||!path.every(x=>Number.isFinite(x)&&x>0))return null;
 const points=rows.map(row=>{
  const actual=row[symbol],i=row.session-1;
  const error=x=>100*Math.abs(x/actual-1);
  return {actual,date:row.date,session:row.session,estimate:path[i],error:error(path[i]),baseError:error(baseline.path[i])};
 });
 const mean=key=>points.length?points.reduce((s,r)=>s+r[key],0)/points.length:null;
 const better=points.filter(p=>p.baseError-p.error>1e-9).length;
 const worse=points.filter(p=>p.error-p.baseError>1e-9).length;
 return {points,mean:mean('error'),baseline:mean('baseError'),better,worse,tied:points.length-better-worse};
}

// Rebuild each condition in memory from the same dated coordinates. Later
// observations never extend the signal window. Corrections can affect replay.
export function ownerOutcomes(indices,items,facts){
 if(!indices||!items||!facts?.length)return null;
 const common=commonOutcomes(indices);
 if(common.hold)return common;
 const eligible=facts.filter(f=>(f.asOf??f.sourceDate)<=cutoff&&(!f.sourceDate||f.sourceDate<=cutoff));
 const {extra,conditions,articles,annual,history}=ownerInputs(eligible,items,new Set(edition[0].ids));
 const other=[...extra,...articles,...annual,...history];
 const pending=trackerDefinitions.filter(d=>!edition[0].ids.includes(d.id)).map(({id})=>({id,usage:'공개 수치 미사용'}));
 if(conditions.length!==3||other.length!==41||conditions.some(c=>{
  const ids=new Set([...other,c].map(s=>s.id));
  return !pending.every(d=>ids.has(d.id));
 }))return {hold:'동일 판본의 47개 지표와 CTA 세 조건 확인 필요'};
 const amounts=conditions.map(s=>Math.abs(s.series[0].points[0].values[0]));
 const max=Math.max(...amounts);
 if(!max)return {hold:'CTA 금액 기준 확인 필요'};
 const comparisons=conditions.map((condition,i)=>{
  const inputs=[...other,condition].filter(s=>s.sign);
  const dated=inputs.filter(s=>timing(s,cutoff)==='전날까지 발표');
  const results=edition.map(p=>{
   const calculate=list=>heldScenario(pending,new Map(list.map(s=>[s.id,s.sign])),{base:p.base,adjusted:p.path}).path;
   const full=calculate(inputs),without=calculate(inputs.filter(s=>s!==condition));
   const scaled=full.map((x,j)=>x-(1-amounts[i]/max)*(x-without[j]));
   const score=path=>scorePath(common.rows,p.symbol,path);
   return {symbol:p.symbol,full:score(full),dated:score(calculate(dated)),scaled:score(scaled)};
  });
  return {condition:condition.condition,datedCount:dated.length,results};
 });
 return {...common,comparisons};
}

export function ownerOutcomePanel(parent,data){
 const box=fold(parent,'제안 v248 · 47개 지표와 후속 공통 종가 비교');
 el(box,'small',cutoff+' Yahoo Finance 보고 종가 기준 · '+reviewed+' 검토일까지 제외 · 공개 v3 추정 경로 고정. 본인 1.5 보관 자료를 다시 계산하므로 정정에 따라 달라질 수 있습니다. 실제 발행 성과와 구분합니다.');
 if(data.hold)return el(box,'p','비교 보류 · '+data.hold);
 el(box,'p',data.through+'까지 · 검토일까지 제외 '+data.excluded+'일 · 공통 종가 비교 '+data.rows.length+'일');
 if(data.interrupted)el(box,'small',data.interrupted+' 거래일 누락 또는 단절로 이후 채점 중지');
 if(!data.rows.length)return el(box,'small','채점 가능한 첫 거래일은 2026-12-31(+3일)입니다. 종가가 없으면 오차를 계산하지 않습니다.');
 el(box,'small','제안 v249 · 같은 거래일의 평균 절대백분율오차(%)입니다. 낮을수록 실제 종가에 가깝습니다. 조건은 합산하지 않습니다.');
 const grid=el(box,'div');grid.className='risk-grid';
 for(const c of data.comparisons){
  const view=fold(grid,'CTA '+c.condition+' · 발표일 제한 방향 '+c.datedCount+'개');
  for(const r of c.results){
   const pct=x=>x.toFixed(4)+'%';
   el(view,'p',r.symbol+' · 공개 '+pct(r.full.baseline)+' · 전체 '+pct(r.full.mean)+' · 전날까지 발표 '+pct(r.dated.mean)+' · CTA 금액 반영 '+pct(r.scaled.mean));
   const counts=s=>[s.better,s.tied,s.worse].join('/');
   el(view,'small','제안 v250 · 공개 대비 오차 감소/동일/증가 일수 · 전체 '+counts(r.full)+' · 발표일 제한 '+counts(r.dated)+' · 금액 반영 '+counts(r.scaled));
   for(const [i,row] of r.full.points.entries()){
    el(view,'small',row.date+' +'+row.session+'일 · 보고 '+fmt(row.actual)+' · 전체 추정 '+fmt(row.estimate)+' · 전날까지 발표 '+fmt(r.dated.points[i].estimate)+' · 금액 반영 '+fmt(r.scaled.points[i].estimate));
   }
  }
 }
}
