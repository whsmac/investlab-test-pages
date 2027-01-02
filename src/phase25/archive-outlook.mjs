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
  const prev=p.prior;
  if(prev){
   const check=fold(line,'직전 같은 기간 모의 · '+(prev.hit?'방향 적중':'방향 미적중'));
   el(check,'small',prev.from+' → '+prev.through+' · 장기 모의에 포함된 만기 한 건 · 실제 발행 제외');
   el(check,'p','추정 '+prev.pct+'% / 보고 종가 변동 '+prev.actual+'% · 절대 오차율 '+prev.error+'% / 종가 유지 '+prev.hold+'%');
  }
  const groups=['직접 입력','참고','보류'];
  const detail=fold(line,groups.map(k=>k+' '+p.roles.filter(v=>v.role===k).length+'개').join(' · '));
  detail.ontoggle=()=>{
   if(!detail.open||detail.querySelector('p'))return;
   el(detail,'small','관측일과 모의 적용일을 구분합니다. 당시 최초 공개 시각과 정정 전 판본이 모두 확인된 자료는 아닙니다.');
   for(const role of groups)for(const x of p.roles.filter(r=>r.role===role)){
    const why=role==='보류'&&gaps[x.id]?gaps[x.id]:x.reason;
    el(detail,'p',labels.get(x.id)+' · '+role+' · '+why);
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
