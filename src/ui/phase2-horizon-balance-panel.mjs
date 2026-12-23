import {researchIndexLabel} from './phase2-research-display.mjs';
import {adjacentOutlooks,endpointRatio,scenarioDistances} from '../analysis/phase2-outlook-intervals.mjs';
import {LONG_HORIZONS,SCENARIOS,scenarioTargetDate} from '../analysis/phase2-long-scenarios.mjs';

const names={optimistic:'낙관',base:'기준',pessimistic:'비관'};
const terms=['3개월','6개월','1년','2년','3년'];
const fmt=(x,d=2)=>x.toLocaleString('ko-KR',{maximumFractionDigits:d});
const add=(root,tag,text='')=>{
 const n=document.createElement(tag);
 n.textContent=text;
 root.append(n);
 return n;
};

// Only successful explicit scenario calculations are retained, in page memory.
export function mountBalanceComparison(doc=document){
 const get=id=>doc.getElementById(id);
 const section=doc.createElement('section');
 section.id='lsBalances';
 get('lsOutput').after(section);
 const records=new Map();
 let basis='';
 function clear(){
  basis='';
  records.clear();
  section.replaceChildren();
 }
 for(const id of ['lsTicker','lsDate','lsLevel','lsTotal','lsCash','lsTarget']){
  for(const event of ['input','change'])get(id).addEventListener(event,clear);
 }
 get('lsClear').addEventListener('click',clear);
 // Editing one assumption invalidates its own horizon only.
 for(const key of SCENARIOS)for(const type of ['asset','index']){
  get('ls-'+key+'-'+type).addEventListener('input',()=>{
   if(records.delete(Number(get('lsHorizon').value)))render();
  });
 }
 function render(){
  section.replaceChildren();
  if(!records.size)return;
  const first=records.values().next().value;
  const p=first.rows[0].portfolio;
  add(section,'h3','기간별 총자산 비교 · '+records.size+'/5');
  add(section,'p',researchIndexLabel(first.ticker)+' · '+first.baseDate+' 기준 '+fmt(p.total,0)+'원 · 현금 '+fmt(p.originalCashPct)+'% → '+fmt(p.targetCashPct)+'%');
  add(section,'p','전망기간을 바꾸고 새 가정을 계산하면 이 표에 추가됩니다. 각 기간은 같은 기준일부터의 누적 가정입니다. 입력하지 않은 기간은 추정하지 않습니다.');
  const wrap=add(section,'div');wrap.className='wave-scroll';
  const table=add(wrap,'table');
  const tr=add(add(table,'thead'),'tr');
  for(const h of ['기간 · 목표일','가정','지수 등락','위험자산 등락','현재 구성 평가액 · 수익률','변경 구성 평가액 · 수익률','변경 효과'])add(tr,'th',h);
  const body=add(table,'tbody');
  for(const [i,m] of LONG_HORIZONS.entries()){
   const data=records.get(m);
   const date=terms[i]+' · '+scenarioTargetDate(first.baseDate,m);
   if(!data){
    const line=add(body,'tr');add(line,'th',date);
    add(line,'td','미입력').colSpan=6;
    continue;
   }
   for(const item of data.rows){
    const a=item.portfolio;
    const line=add(body,'tr');line.dataset.months=String(m);
    add(line,'th',date);
    for(const v of [names[item.scenario],item.indexReturnPct===null?'미입력':fmt(item.indexReturnPct)+'%',fmt(item.assetReturnPct)+'%',
      fmt(a.originalEnd,0)+'원 · '+fmt(a.originalReturnPct)+'%',fmt(a.newEnd,0)+'원 · '+fmt(a.newReturnPct)+'%',fmt(a.profitDifference,0)+'원'])add(line,'td',v);
   }
  }
  add(section,'p','가상 비교 전용입니다. 지수와 위험자산의 등락률은 독립 입력이며 모델 예측·실계좌 성과가 아닙니다. 세금·비용·환율·현금 이자는 제외합니다. 새로고침하면 사라집니다.');
  const distances=add(section,'details');
  distances.id='lsScenarioDistances';
  add(distances,'summary','기준 시나리오에서 낙관·비관으로 바뀔 때의 자산 차이');
  add(distances,'p','같은 목표일에서 각 구성의 기준 가정과 비교합니다. 비관 쪽 차이는 원금 손실이나 최대낙폭을 뜻하지 않습니다.');
  for(const [i,m] of LONG_HORIZONS.entries()){
   const record=records.get(m);
   if(!record)continue;
   const box=add(distances,'article');
   box.dataset.term=String(m);
   add(box,'h4',terms[i]+' · '+record.targetDate);
   const {up,down}=scenarioDistances(record.rows);
   for(const [label,d] of [['낙관 쪽 추가 금액',up],['비관 쪽 감소 금액',down]]){
    const index=d.indexGap===null?'지수 차이 미입력':'지수 차이 '+fmt(d.indexGap)+'%p';
    const effect=Math.round(Math.abs(d.change))===0?'원 단위 차이 없음':fmt(Math.abs(d.change),0)+'원 '+(d.change>0?'확대':'축소');
    add(box,'p',label+' · '+index+' · 현재 '+fmt(d.current,0)+'원 → 변경 '+fmt(d.adjusted,0)+'원 · '+effect);
   }
  }
  const pairs=adjacentOutlooks(records);
  if(pairs.length){
   const box=add(section,'details');box.id='lsAssetIntervals';
   add(box,'summary','인접 목표일 사이의 자산 변화 비교');
   add(box,'p','두 목표일의 가상 평가액을 비교합니다. 기간 중 추가 입출금이나 재배분을 가정하지 않습니다. 구성 간 차이는 변경 구성에서 현재 구성을 뺀 변화액 차이입니다.');
   for(const {from,to} of pairs){
    const item=add(box,'article');item.dataset.interval=from.months+'-'+to.months;
    add(item,'h4',from.targetDate+' → '+to.targetDate);
    for(const key of SCENARIOS){
     const a=from.rows.find(x=>x.scenario===key).portfolio,b=to.rows.find(x=>x.scenario===key).portfolio;
     const describe=k=>{
      const {pct}=endpointRatio(a[k],b[k]);
      return fmt(b[k]-a[k])+'원 · '+(pct===null?'시작액 0원으로 비율 미확인':fmt(pct)+'%');
     };
     add(item,'h5',names[key]);
     add(item,'p','현재 구성 '+describe('originalEnd')+' / 변경 구성 '+describe('newEnd'));
     add(item,'p','구성 간 변화액 차이 '+fmt((b.newEnd-a.newEnd)-(b.originalEnd-a.originalEnd))+'원');
    }
   }
  }
  const button=add(section,'button','기간 비교만 비우기');button.type='button';button.onclick=clear;
 }
 return result=>{
  const p=result.rows.find(x=>x.portfolio)?.portfolio;
  if(!p){clear();return;}
  const key=JSON.stringify([result.ticker,result.baseDate,result.indexLevel,p.total,p.originalCash,p.targetCashPct]);
  if(key!==basis)clear();
  basis=key;
  if(result.rows.every(x=>x.portfolio))records.set(result.months,result);
  else records.delete(result.months);
  render();
 };
}
