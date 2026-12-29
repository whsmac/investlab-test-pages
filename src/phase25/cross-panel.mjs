import {el,fold,select,fmt} from './ui.mjs';

export function crossPanel(parent,cross){
 if(!Array.isArray(cross?.cases)||!Array.isArray(cross.sources)||!cross.cases.length)return;
 const box=fold(parent,'제안 · 지표 경로 대조 '+cross.comparable+'/'+cross.cases.length+'구간');
 el(box,'p','모델의 20거래일 구간에서 이미 반영한 마지막 등락을 제외하고 18번의 움직임을 비교합니다. 지표별 12쌍 이상, 구간별 지표 2종 이상이 필요합니다.');
 el(box,'small','누락·보합·비교 부족은 중립입니다. 일치가 많을수록 사례 가중 배율이 0.5에서 1에 가까워집니다. 이 배율은 적중률이 아닙니다.');
 if(cross.segmented)el(box,'small','제안 v52 · 6회씩 나눈 세 구간에서 각각 4쌍 이상을 확인하고 일치와 반대의 차이가 전체와 같은 방향일 때만 ⅓씩 반영합니다. 각 구간은 일치 수에서 반대 수를 뺀 값입니다.');
 if(cross.leadership)el(box,'small','제안 v67 · Yahoo Finance 보고 종가로 NDX와 SPX 중 수익률이 높은 지수가 같은 날을 셉니다. 12쌍 이상이면 18회 중 같은 비율만큼만 기존 배율과 중립 0.75의 차이를 반영합니다.');
 const picker=select(box,'모델 대조 구간',Object.fromEntries(cross.cases.map(v=>[v.end,v.start+' ~ '+v.end])));
 const area=el(box,'div');
 function draw(){
  area.replaceChildren();
  const v=cross.cases.find(v=>v.end===picker.value);
  el(area,'p','사례 가중 배율 '+fmt(v.factor)+'배'+(v.signals.length<2?' · 비교 부족으로 중립':''));
  if(v.leadership){
   const l=v.leadership;
   if(l.downside){
    const d=l.downside;
    el(area,'small','동반 하락 · 과거 '+d.earlier+'회, 최근 '+d.recent+'회 · 같은 위치에서 동반 하락 '+d.both+'회 · 여부 불일치 '+d.different+'/'+l.paired+'회 · 기존 상대 강세 비중의 '+fmt(d.consistency*100)+'% 유지');
   }
   if(l.moves){
    const m=l.moves;
    el(area,'small','제안 v79 · Yahoo Finance 보고 종가로 계산한 일별 절대 등락률 중앙값 (과거 → 최근) · 선택 지수 '+fmt(m.past)+'% → '+fmt(m.current)+'% · 상대 지수 '+fmt(m.peerPast)+'% → '+fmt(m.peerCurrent)+'%');
    el(area,'small','각 지수의 작은 값을 큰 값으로 나눈 두 비율 중 낮은 값 '+fmt(m.support*100)+'%를 상대 강세 일치 비율에 곱합니다.');
   }
   el(area,'p','상대 강세 일치 '+l.same+' · 반대 '+l.opposite+' · 동률 '+(l.paired-l.same-l.opposite)+' · 미대조 '+(18-l.paired)+' · 반영 '+fmt(l.weight*100)+'%');
  }
  for(const source of cross.sources){
   const s=v.signals.find(s=>s.id===source.id);
   el(area,'p',source.label+' · '+(s?'일치 '+s.aligned+' · 반대 '+s.opposed+' · 보합 포함 '+(s.paired-s.opposed-s.aligned)+' · 미대조 '+(18-s.paired):'관측 쌍 부족'));
   if(cross.segmented&&Array.isArray(s?.blocks))el(area,'small',s.blocks.map(b=>b.paired<4?'자료 부족':String(b.net)).join(' / ')+' · '+s.confirmed+'/3구간 확인');
   el(area,'small',source.source+' · 보고');
  }
 }
 picker.onchange=draw;draw();
}
