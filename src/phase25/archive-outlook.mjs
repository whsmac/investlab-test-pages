import {jointText,gapText} from './joint-coverage.mjs';
import {blockReview} from './block-rank.mjs';
import {outlookStudy} from '../analysis/outlook-study.mjs';
import {periodLabel} from '../analysis/forecast-periods.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {el,fold} from './ui.mjs';

const labels=new Map(trackerDefinitions.map(v=>[v.id,v.label]));
export function showOutlook(host,symbol,day,gaps){
 const rows=outlookStudy[symbol];
 if(!rows||day<outlookStudy.asOf)return;
 const panel=fold(host,'트래커 방향 합의 v3 · 보관 자료로 복원한 기간별 전망');
 el(panel,'small',outlookStudy.asOf+' 기준 · Yahoo Finance 1.5 보고 종가 대비 사후 모의 추정 · 장기 보관 이력 포함 · 실제 발행 및 순위 집계 제외');
 if(day>outlookStudy.asOf)el(panel,'small','현재 지수보다 이전 기준일의 기록입니다.');
 for(const p of rows){
  const pct=p.pct==null?'보류':(p.pct>0?'+':'')+p.pct.toFixed(2)+'%';
  const line=el(panel,'article');
  el(line,'strong',periodLabel(p.h)+' · '+pct);
  el(line,'small','비중복 사례 '+p.n+'건 · 지표별 최소 비교 '+p.minimum+'건 · 방향 가중 '+p.groups+'개 지표군');
  if(p.joint)el(line,'small',jointText(p.joint));
  const prev=p.prior;
  if(prev){
   const check=fold(line,'직전 같은 기간 모의 · '+(prev.hit?'방향 적중':'방향 미적중'));
   el(check,'small',prev.from+' → '+prev.through+' · 장기 모의에 포함된 만기 한 건 · 실제 발행 제외');
   el(check,'p','추정 '+prev.pct+'% / 보고 종가 변동 '+prev.actual+'% · 절대 오차율 '+prev.error+'% / 종가 유지 '+prev.hold+'%');
  }
  showTrail(line,symbol,p);
  const groups=['직접 입력','참고','보류'];
  const detail=fold(line,groups.map(k=>k+' '+p.roles.filter(v=>v.role===k).length+'개').join(' · '));
  detail.ontoggle=()=>{
   if(!detail.open||detail.querySelector('p'))return;
   if(gapText(p.joint))el(detail,'small',gapText(p.joint));
   el(detail,'small','관측일과 모의 적용일을 구분합니다. 당시 최초 공개 시각과 정정 전 판본이 모두 확인된 자료는 아닙니다.');
   for(const role of groups)for(const x of p.roles.filter(r=>r.role===role)){
    const why=role==='보류'&&gaps[x.id]?gaps[x.id]:x.reason;
    el(detail,'p',labels.get(x.id)+' · '+role+' · '+why);
    const observed=[...p.trail,p.prior].filter(Boolean);
    const direct=observed.filter(r=>r.direct.includes(x.id)).length;
    const reference=observed.filter(r=>r.reference.includes(x.id)).length;
    el(detail,'small','최근 720거래일 모의 · 직접 '+direct+'건 / 참고 '+reference+'건 / 보류 '+(observed.length-direct-reference)+'건');
    if(x.date)el(detail,'small',x.source+' · '+(x.estimated?'추정':'보고')+' · 관측 '+x.previous+' → '+x.date+
     (x.published?' · 적용 가능일 '+x.published:'')+' · 비교 '+x.comparable+'/'+p.n+'건');
    if(x.id==='hbm_price'){
     el(detail,'small','2025-11-05 HBM4 12단 560 USD/스택 · 계약가 재인용 보고, 원계약 미확인 · 제안가·현물가·전망치와 연결 제외');
     el(detail,'a','VLSI 인용 자료 ↗').href='https://github.com/be-student/invest/blob/84c6afd388f57de80aec415df6ab29165c5dd819/research/2026-12-09/hbm-price-volume/raw-price-prints.csv';
    }
   }
  };
 }
}

function showTrail(line,symbol,p){
 const all=[...p.trail,p.prior].filter(Boolean);
 if(!all.length)return;
 const n=all.length,mean=k=>(all.reduce((s,r)=>s+r[k],0)/n).toFixed(2);
 const panel=fold(line,'최근 720거래일 모의 · 비중복 '+n+'건 · 방향 적중 '+all.filter(r=>r.hit).length+'건');
 el(panel,'p','항상 상승 적중 '+all.filter(r=>r.actual>0).length+'건 · 평균 절대 오차율 '+mean('error')+'% / 종가 유지 '+mean('hold')+'%');
 const short=all.filter(t=>t.joint&&t.joint.complete<t.minimum);
 el(panel,'small','모든 지표군에서 하나 이상 비교한 사례가 지표별 최소 건수보다 적었던 전망 '+short.length+'/'+n+'건 · 입력 범위 점검용이며 산출 조건은 그대로입니다.');
 const block=blockReview(symbol,p.h).blocks.at(-1);
 const row=block?.scores.find(r=>r.id==='consensus');
 if(row&&block.through===outlookStudy.asOf&&block.from===all[0].from)
  el(panel,'small','9개 모델 공통 만기 '+block.n+'건 기준 v3 '+row.rank+'위 · 오차 '+row.error+'% · 공통 표본으로만 순위 산정');
 const names=ids=>ids.map(id=>labels.get(id)).join(' · ')||'없음';
 const current=p.roles.filter(x=>x.role==='직접 입력').map(x=>x.id);
 const history=new Set(all.flatMap(t=>t.direct));
 el(panel,'small','기간 중 한 번 이상 직접 입력 '+history.size+'개 · 현재 '+current.length+'개 · 현재 빠진 과거 입력은 '+names([...history].filter(id=>!current.includes(id))));
 el(panel,'small','당시 관측·적용일 기준 추정입니다. 정정 전 원본이 모두 확인되지는 않았습니다. 직전 사례도 포함하며 실제 발행과 합산하지 않습니다.');
 panel.ontoggle=()=>{
  if(!panel.open||panel.querySelector('details'))return;
  for(const t of [...all].reverse()){
   const d=fold(panel,t.from+' → '+t.through+' · '+(t.hit?'적중':'미적중'));
   el(d,'p','추정 '+t.pct+'% / 보고 종가 변동 '+t.actual+'% · 오차 '+t.error+'% / 종가 유지 '+t.hold+'%');
   if(t.joint)el(d,'small',jointText(t.joint)+' · 지표별 최소 '+t.minimum+'건');
   if(gapText(t.joint))el(d,'small',gapText(t.joint));
   d.ontoggle=()=>{
    if(!d.open||d.querySelector('details'))return;
    const refs=fold(d,'관측 쌍과 출처 · 최소 비교 '+t.minimum+'건');
    el(refs,'small','기준 종가는 Yahoo Finance 1.5 보고값입니다. 참고는 비교 이력이 부족한 관측 쌍이며 보류는 적용할 관측 쌍이 없습니다.');
    for(const [id,source,previous,date,published,estimated,count] of t.evidence){
     el(refs,'p',labels.get(id)+' · '+(t.direct.includes(id)?'직접 입력':'참고')+' · 비교 '+count+'/'+t.n+'건');
     el(refs,'small',outlookStudy.sources[source]+' · '+(estimated?'추정':'보고')+' · '+previous+' → '+date+
      (published?' · 적용 가능일 '+published:''));
    }
   };
   const held=trackerDefinitions.map(r=>r.id).filter(id=>!t.direct.includes(id)&&!t.reference.includes(id));
   for(const [name,ids] of [['직접 입력',t.direct],['참고',t.reference],['보류',held]])
    el(d,'small',name+' '+ids.length+'개 · '+names(ids));
  }
 };
}
