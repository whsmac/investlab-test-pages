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
