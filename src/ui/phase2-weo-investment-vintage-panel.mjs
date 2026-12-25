import {reviewInvestmentVintageStudy} from '../analysis/phase2-weo-investment-vintage-study.mjs';
const add=(parent,tag,value='')=>{const node=document.createElement(tag);node.textContent=value;parent.append(node);return node;};
const value=n=>(n/10).toFixed(1);
const delta=n=>(n>0?'+':'')+value(n)+'%p';
const status={'pending':'후속 판본 대기','revision-sensitive':'수정 판본 민감','positive-spending-growth-slowdown':'지출 증가에도 성장 둔화 (두 비교에서 동일)','descriptive-only':'기술적 대조만'};
const link=(p,label,url)=>{const a=add(p,'a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';};
function showRow(parent,label,r){
 const p=add(parent,'p',label+' · '+r.year+'년 연간 · '+r.date+' · 실질 GDP '+value(r.gdp)+'% · 고정자본형성 '+value(r.capital)+'% · 정부소비 '+value(r.publicConsumption)+'%');
 link(p,' · IMF 표 A1',r.gdpUrl);link(p,' · IMF 표 A3',r.componentUrl);
}
export function renderInvestmentVintageStudy(root,asOf){
 const study=reviewInvestmentVintageStudy(asOf),box=add(root,'section');box.id='institutionInvestmentVintage';
 add(box,'h3','IMF WEO · 투자·정부소비와 다음 해 성장 수정판본 대조');
 add(box,'p','미국 연간 실질 변화율의 사후 관찰 '+study.completedCases+'개 사례. 선택 발표의 과거 값이며 최초 통계 발표·실측 게시시각은 아닙니다. 발표일 다음 UTC일 06:00부터 표시합니다.');
 for(const c of study.cases){
  const a=add(box,'article');a.dataset.investmentVintageYear=c.year;
  add(a,'h4',c.year+' → '+(c.year+1)+'년 · '+status[c.counterEvidenceStatus]);
  showRow(a,'초기 선택 판본',c.base);
  if(!c.next){add(a,'p','후속 판본 대기 · 수정값 및 다음 해 결과 비교 보류');continue;}
  showRow(a,'후속 같은 해 수정값',c.revised);showRow(a,'후속 다음 해 과거 값',c.next);
  add(a,'p','초기값 대비 성장률 변화 '+delta(c.crossVintageChangeTenths)+' · 동일 후속 판본의 성장률 변화 '+delta(c.sameVintageChangeTenths));
  if(c.capitalSignChanged)add(a,'p','고정자본형성 증가/감소 방향 수정');
  if(c.growthDirectionChanged)add(a,'p','성장률 변화 방향 수정');
 }
 add(box,'p','선택 판본의 간격이 다르며 인접 연도는 독립 표본이 아닙니다. 금리·에너지 등 영향 분리, 인과관계, 자산 가격 효과 및 모델 검증은 미완료입니다.');
}
