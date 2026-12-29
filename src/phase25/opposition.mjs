import {el,fold,select,fmt} from './ui.mjs';

export function signalBuckets(used,direction,session){
 const result={against:[],aligned:[],neutral:[]};
 for(const r of used){
  if(!r.currentOnly||session>1&&r.firstOnly)continue;
  const agreement=r.sign*direction;
  result[agreement<0?'against':agreement>0?'aligned':'neutral'].push(r);
 }
 return result;
}
export function oppositionPanel(parent,coverage,path,base){
 if(!coverage?.adjustment||!path.length)return;
 if(coverage.sensitivity)sensitivityPanel(parent,coverage,path);
 const panel=fold(parent,'전망과 반대인 신호 · 거래일별');
 const picker=select(panel,'전망 거래일',Object.fromEntries(path.map(p=>[p.session,'+'+p.session+'거래일'])));
 picker.value=String(path.at(-1).session);
 const summary=el(panel,'div');
 function draw(){
  summary.replaceChildren();
  const p=path.find(p=>p.session===Number(picker.value));
  const direction=Math.sign(p.close-base);
  const groups=signalBuckets(coverage.used,direction,p.session);
  el(summary,'p','기준 종가 대비 '+['하락','보합','상승'][direction+1]+' · '+fmt(p.close)+' 추정');
  el(summary,'small','선택일에 적용한 현재 신호만 표시합니다. 묶음별 비중이 다르므로 개수는 확률이 아닙니다.');
  for(const [key,name] of [['against','반대'],['aligned','일치'],['neutral','중립']]){
   const group=fold(summary,name+' '+groups[key].length+'개');
   group.open=key==='against';
   for(const v of groups[key]){
    el(group,'p',v.label+' · '+(v.sign>0?'상승':v.sign<0?'하락':'중립')+' 신호 · '+v.date+' · '+v.source+' · '+(v.estimated?'추정':'보고'));
   }
  }
 }
 picker.onchange=draw;draw();
}

function sensitivityPanel(parent,{used,sensitivity},path){
 const panel=fold(parent,'제안 v28 · 현재 신호 제외 전후 비교');
 el(panel,'small','선택한 신호의 변동폭 조정만 제외합니다. 묶음 비중과 과거 사례는 유지합니다. 전망 저장과 성과 검증에는 반영하지 않습니다.');
 const byId=new Map(used.map(r=>[r.id,r]));
 const picker=select(panel,'제외할 현재 신호',Object.fromEntries(sensitivity.map(({key})=>[key,
  key==='sourceGaps'?'1.5 B320 출처·정의 제약이 있는 현재 신호':key==='estimates'?'추정 신호 전체':key==='proxies'?(byId.has('nasdaq100_forward_pe')?'분기 EPS·선행 배수·HBM 혼합 ASP':'나스닥100 분기 EPS와 HBM 혼합 ASP'):byId.get(key).label])));
 const detail=el(panel,'div');
 function draw(){
  detail.replaceChildren();
  const {ids,closes}=sensitivity.find(r=>r.key===picker.value);
  for(const i of [0,4,9]){
   if(!path[i])continue;
   const diff=closes[i]-path[i].close;
   el(detail,'p','+'+path[i].session+'거래일 추정 · 기존 '+fmt(path[i].close)+' → 제외 후 '+fmt(closes[i])+' ('+(diff>=.005?'+':'')+fmt(Math.abs(diff)<.005?0:diff)+'pt)');
  }
  const sources=fold(detail,'제외 근거 '+ids.length+'개 · 기준일과 출처');
  for(const id of ids){
   const r=byId.get(id);
   el(sources,'p',[r.label,r.date,r.source,r.estimated?'추정':'보고',r.firstOnly?'첫 거래일만':'전 기간'].join(' · '));
  }
 }
 picker.onchange=draw;draw();
}
