import {calibrationPanel} from './walk-calibration.mjs';
import {provenance,evidenceRows} from './walk-provenance.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {el,fold} from './ui.mjs';

const fixed=new Set(['us10y','usdkrw','wti','sp500','nasdaq100']);
const groups=new Map(trackerDefinitions.filter(r=>!fixed.has(r.id)).map(r=>[r.id,r.group]));
const sizes=new Map();
for(const g of groups.values())sizes.set(g,(sizes.get(g)??0)+1);

// Missing signals retain their slot. Never scale up a sparse group or fit
// the amplitude to the target day. Use only the 20 prior close changes.
export function directionalEstimate(history,forecast,votes){
 const closes=history.slice(-21);
 if(closes.length!==21||![...closes,forecast].every(v=>Number.isFinite(v)&&v>0))return null;
 const seen=new Set();
 let total=0;
 for(const [id,v] of votes){
  if(!groups.has(id)||seen.has(id)||![-1,0,1].includes(v))return null;
  seen.add(id);
  total+=v/sizes.get(groups.get(id));
 }
 const movement=closes.slice(1).reduce((s,x,i)=>s+Math.abs(x/closes[i]-1),0)/20;
 const value=forecast+closes.at(-1)*movement*total/sizes.size/4;
 return Number.isFinite(value)&&value>0?value:null;
}

export function dailyCases(history,forecast,actual,w,used){
 if(!w.extension||!Number.isFinite(forecast)||forecast<=0)return null;
 if(w.last?(!Number.isFinite(actual)||actual<=0):actual!==undefined)return null;
 const evidence=provenance(w,used);
 const {edition,weekly,m2,mood,market}=w.extension;
 if(!evidence||(edition.cta&&edition.cta.votes.length!==3))return null;
 const inputs=[...w.votes,...market,...edition.votes,...edition.optional];
 if(weekly?.remainder!=null)inputs.push(...weekly.votes.map(([id,v])=>[id,id==='fed_assets'?weekly.remainder:v]));
 if(m2)inputs.push(['m2',m2.sign]);
 if(mood!=null)inputs.push(['fear_greed',mood]);
 const rows=evidenceRows(w.origin,evidence,edition.cta?[...inputs,['algo_buying',0]]:inputs);
 if(!rows)return null;
 const prior=new Set(rows.filter(r=>['발표 보고','발표 추정'].includes(r.status)).map(r=>r.id));
 const close=history.at(-1);
 const measure=value=>({value,error:w.last?100*Math.abs(value/actual-1):null,direction:Math.sign(value-close)});
 const cases=[];
 for(const sign of edition.cta?.votes??[null]){
  const votes=edition.cta?[...inputs,['algo_buying',sign]]:inputs;
  const dated=directionalEstimate(history,forecast,votes.filter(([id])=>prior.has(id)));
  const all=directionalEstimate(history,forecast,votes);
  if(!dated||!all)return null;
  cases.push({dated:measure(dated),all:measure(all)});
 }
 return {withoutCTA:!edition.cta,settlement:actual,actual:w.last?Math.sign(actual-close):null,hold:measure(close),publicOnly:measure(forecast),cases,rows,
  count:rows.length,datedCount:5+prior.size};
}

// Compare scenarios without treating the correlated CTA paths as votes.
export function conflict(r){
 const estimates=r.cases.flatMap(c=>[c.dated,c.all]);
 const differs=estimates.some(m=>m.direction!==r.publicOnly.direction);
 const coverage=r.cases.some(c=>c.dated.direction!==c.all.direction);
 const conditional=['dated','all'].some(k=>new Set(r.cases.map(c=>c[k].direction)).size>1);
 return {differs,coverage,conditional};
}

export function dailySummary(rows,select){
 if(!rows.length||rows.some(r=>r.actual==null))return null;
 let error=0,hits=0,changed=0,up=0,down=0;
 for(const r of rows){
  const m=select(r);
  error+=m.error;
  if(r.actual===1)up++;
  if(r.actual===-1)down++;
  if(r.actual!==0&&m.direction===r.actual)hits++;
  if(m.direction!==r.publicOnly.direction)changed++;
 }
 return {error:error/rows.length,hits,changed,up,down};
}

export function dailyPanel(box,runs,total,pending,history=[]){
 if(pending){
  const panel=fold(box,'제안 v280 · '+pending.origin+' 종가 기준 다음 거래일 모의 추정');
  el(panel,'small','1.5 Yahoo Finance 최종 공통 종가 기준 · 사전 저장된 예측이 아니며 성과에서 제외합니다. CTA 횡보 / 상승 / 하락 순입니다.');
  for(const {symbol,daily:r} of pending.results){
   const format=m=>m.value.toFixed(2)+' '+['하락','보합','상승'][m.direction+1];
   const risk=conflict(r);
   el(panel,'p',symbol+' · '+(risk.differs?'방향 충돌':'방향 일치')+(risk.coverage?' · 자료 범위에 따라 달라짐':'')+(risk.conditional?' · CTA 조건에 따라 달라짐':''));
   el(panel,'small','보고 종가 '+r.hold.value.toFixed(2)+' · 공개 추정 '+format(r.publicOnly));
   el(panel,'small','발표 확인 '+r.datedCount+'개 · '+r.cases.map(c=>format(c.dated)).join(' / '));
   el(panel,'small','전체 '+r.count+'개 · '+r.cases.map(c=>format(c.all)).join(' / '));
  }
 }else el(box,'small','최종 공통 종가 기준 다음 거래일 추정 보류 · 관측 구간 또는 발표판 조건 미충족');

 el(box,'small','1.5 Yahoo Finance 보고 종가 · 최근 최대 20거래일의 사후 모의입니다. 두 지수에 같은 날짜의 자료가 있는 '+runs.length+'일만 비교합니다. 자료·판본 조건 미충족 '+(total-runs.length)+'일은 제외했습니다. 화면 12 성과에 포함하지 않습니다.');
 if(!runs.length&&!pending)return;
 el(box,'small','공개 5개 추정에 나머지 42개의 그룹별 평균 방향을 같은 비중으로 더합니다. 최대 조정폭은 직전 20거래일 평균 절대수익률의 ¼이며 자료가 없으면 중립입니다. 발표 확인은 시작일 전 발표가 확인된 추가 자료만, 전체는 물가 판본·GPU 호가 등 추가 가정도 사용합니다.');
 calibrationPanel(box,history,runs,pending);
 const cohorts=[['비교 가능',runs],['47개 모두 포함',runs.filter(r=>r.results.every(x=>x.daily.count===47))]];
 for(const [label,subset] of cohorts){
  if(!subset.length)continue;
  const section=fold(box,label+' · '+subset.length+'일');
  const grid=el(section,'div');grid.className='risk-grid';
  for(const [i,{symbol}] of subset[0].results.entries()){
   const rows=subset.map(r=>r.results[i].daily);
   const card=el(grid,'article');
   const {up,down}=dailySummary(rows,r=>r.hold);
   el(card,'p',symbol+' · 실제 상승 '+up+' / 하락 '+down+' / 보합 '+(rows.length-up-down));
   const divergent=rows.filter(r=>conflict(r).differs);
   el(card,'small','제안 v281 · 공개와 하나 이상의 확장 추정 방향이 달랐던 날 '+divergent.length+'일');
   const show=(name,select)=>{
    const m=dailySummary(rows,select);
    el(card,'small',name+' · 평균 절대백분율오차 '+m.error.toFixed(5)+'%'+(name==='단순 보유'?'':' · 방향 일치 '+m.hits+'/'+(up+down)+' · 공개 대비 방향 변경 '+m.changed+'회'));
   };
   show('단순 보유',r=>r.hold);show('공개',r=>r.publicOnly);
   for(const [j,cta] of ['횡보','상승','하락'].entries()){
    show('발표 확인 · CTA '+cta,r=>r.cases[j].dated);
    show('전체 · CTA '+cta,r=>r.cases[j].all);
   }
  }
 }
 const dates=fold(box,'시작일별 입력과 출처');
 for(const r of pending?[pending,...runs]:runs){
  const {count,datedCount}=r.results[0].daily;
  const row=fold(dates,r.origin+' → '+(r.last??'다음 거래일')+' · 발표 확인(공개 포함) '+datedCount+' / 전체 '+count);
  row.ontoggle=()=>{
   if(!row.open||row.childElementCount>1)return;
   for(const {symbol,daily:d} of r.results){
    const direction=x=>['하락','보합','상승'][x+1];
    el(row,'p',symbol+' · '+(conflict(d).differs?'방향 충돌':'방향 일치')+' · 공개 '+direction(d.publicOnly.direction)+(d.actual==null?'':' · 실제 '+direction(d.actual)));
    el(row,'small','CTA 횡보 / 상승 / 하락 · 발표 확인 '+d.cases.map(c=>direction(c.dated.direction)).join(' / ')+' · 전체 '+d.cases.map(c=>direction(c.all.direction)).join(' / '));
   }
   const {rows}=r.results[0].daily;
   const missing=trackerDefinitions.filter(d=>!rows.some(e=>e.id===d.id));
   if(missing.length)el(row,'small','제외 · 해당 구간의 관측 쌍 또는 사용 가능한 발표판 미확인 · '+missing.map(d=>d.label).join(', '));
   for(const e of rows){
    const basis=e.id==='ppi_core'?e.basis+' · 식품·에너지 제외 대안':e.basis;
    el(row,'small',[e.label,e.source,basis,e.kind,e.status,e.published&&'발표·보도 '+e.published].filter(Boolean).join(' · '));
   }
  };
 }
}
