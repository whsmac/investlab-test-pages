import {study} from '../analysis/forecast-study.mjs';
import {periodLabel} from '../analysis/forecast-periods.mjs';
import {models,basis,forecast,candidates} from '../analysis/phase25-market-forecast.mjs';
import {record,readIssues,archiveKey,issuedBins} from './records.mjs';
import {el,fold,fmt} from './ui.mjs';

export function priorities(host,market,symbol){
 const expanded=new Set([...host.querySelectorAll('details[open]')].map(node=>node.dataset.rank));
 host.replaceChildren();
 function panel(parent,key,title){
  const node=fold(parent,title);
  node.dataset.rank=key;
  node.open=expanded.has(key);
  return node;
 }
 const rows=market.indices.get(symbol),day=rows.at(-1).date;
 if(day<study.asOf)return el(host,'p','지수 기준일 이후의 연구 순위는 표시하지 않습니다.');
 const box=panel(host,'all','전체 모델안 순위 · '+symbol+' 기간별 사후 모의와 실제 기록');
 el(box,'p',study.from+' ~ '+study.asOf+' · 1.5 저장본 · Yahoo Finance 보고 종가 · 추정 오차');
 el(box,'small','두 지수와 네 기간을 같은 비중으로 평가한 검토 순위입니다. 상위 세 후보를 표시하며 실제 발행 성과에 모의 결과를 합산하지 않습니다.');
 const common=study.common[symbol].find(row=>row.h===market.horizon);
 const matched=panel(box,'common','상위 3개 공통 표본 · '+periodLabel(common.h)+' · '+common.n+'건');
 el(matched,'small','사후 모의 · 세 후보의 시작일·만기일·보고 종가가 모두 같은 구간만 비교합니다. 전체 평가 표본으로 매긴 순위와 결과가 다를 수 있습니다.');
 if(common.n){
  el(matched,'p','종가 유지 평균 절대백분율오차 '+fmt(common.hold)+'%');
  for(const {id,hits,error} of common.scores){
   const gap=error-common.hold;
   el(matched,'p',models[id]+' · 방향 '+hits+'/'+common.n+' ('+fmt(100*hits/common.n)+'%) · 오차 '+fmt(error)+'% · 종가 유지 대비 '+(gap>0?'+':'')+gap.toFixed(3)+'%p');
  }
  el(matched,'small','오차 차이가 음수일 때 종가 유지보다 정확합니다.'+(common.n<5?' 표본이 5건 미만이어서 우열 판단을 보류합니다.':''));
 }
 const method=panel(box,'method','제안 배점과 사후 정보 차단 기준');
 el(method,'p','방향 적중률 30점, 종가 유지 대비 오차 30점, 평가 가능 비율 15점, 기준일 산출 가능 10점, 관측일 제한 10점, 산식 재현 5점입니다. 오차 점수는 30 × max(0, 1 − 모델 오차 ÷ 종가 유지 오차 ÷ 2)입니다. 적중과 오차 점수는 5건 미만이면 표본 수 ÷ 5를 곱합니다.');
 el(method,'p','720거래일을 기간별로 겹치지 않게 평가합니다. 기준일 이후 입력과 현재 비교 구간에 걸치는 사례를 제외합니다. 과거 저장본의 정정 전 판본이나 정확한 게시 시각까지 보장하지는 않습니다. 보류된 구간은 적중률과 평균 절대백분율오차에서 제외합니다.');
 el(method,'p','지표 유사사례에는 구간 양 끝 날짜보다 앞선 7일 이내의 최근 보고값을 씁니다. v3 외 후보는 유사 구간 이후 일별 누적 수익률 중앙값을 사용합니다. 1년은 평가 기회가 최대 3건이라 순위 해석에 주의하세요.');
 let {records}=readIssues(localStorage.getItem(archiveKey));
 for(const [i,{id,score,stats}] of study.ranking.entries()){
  const detail=panel(box,id,(i+1)+'위 · '+models[id]+'　'+(id==='institution'?'평가 보류':score.toFixed(2)+'점 · '+(i<3?'검증 중':'후보')));
  el(detail,'p',basis[id]);
  if(id==='institution'){
   el(detail,'p','평가 보류 · 저장된 기관 전망은 연말 목표로, 네 고정 만기와 일치하는 발표 당시 이력이 없습니다.');
   continue;
  }
  for(const {h,hits,n,error,hold,ready,points} of stats[symbol]){
   const line=el(detail,'article');
   el(line,'strong',periodLabel(h)+' · '+fmt(points)+'점');
   el(line,'p',n?'방향 '+hits+'/'+n+' ('+fmt(100*hits/n)+'%) · 평균 오차 '+fmt(error)+'% / 종가 유지 '+fmt(hold)+'% · 차이 '+fmt(error-hold)+'%p':'평가 0건 · 과거 기준일의 비교 가능 표본 부족');
   el(line,'small','모의 보류 '+(720/h-n)+'건 · 연구 기준일 '+(ready?'산출 가능':'사례 또는 지표 이력 부족'));
   const actual=el(line,'p');
   function scoreIssued(){
    const result=issuedBins(records,rows,{symbol,model:models[id],horizon:h,compareHold:true}).find(([k])=>k===h)?.[1];
    actual.textContent=result?'실제 발행 · 방향 '+result.hits+'/'+result.count+' · 오차 '+fmt(result.error/result.count)+'% / 종가 유지 '+fmt(result.holdError/result.count)+'%':'실제 발행 · 만기 평가 없음';
   }
   scoreIssued();
   if(candidates.includes(id)){
    el(line,'button','실제 발행 기록 보기').onclick=()=>{market.choose(id,h);host.previousElementSibling.scrollIntoView();};
   }else{
    const button=el(line,'button','현재 후보 전망 계산');
    button.onclick=()=>{
     const f=forecast(rows,id,market.items,false,h);
     button.remove();
     if(!f.estimates.length)return el(line,'p',f.coverage?.hold??'전망 보류 · 유사 사례 '+f.matches+'건');
     el(line,'p',day+' 기준 추정 '+fmt(f.estimates.at(-1).close)+' · 사례 '+f.matches+'건');
     const save=el(line,'button','이 기기에 검증용 전망 저장');
     save.onclick=()=>{
      try{
       record(symbol,rows,new Date(),f,market.inputIssues);
       records=readIssues(localStorage.getItem(archiveKey)).records;
       const ok=records.some(r=>r.symbol===symbol&&r.date===day&&r.model===models[id]&&r.horizon===h);
       save.textContent=ok?'최초 저장분 유지':'저장 보류';save.disabled=ok;scoreIssued();
      }catch{save.textContent='저장 공간 확인 필요';}
     };
    };
   }
  }
 }
}
