import {researchObservationPeriod} from './phase2-research-display.mjs';
import {compareCauseNotes,causeDomains,priorReturnVolatility} from '../analysis/phase2-case-causes.mjs';
const el=(root,tag,text='')=>{
 const node=document.createElement(tag);node.textContent=text;root.append(node);return node;
};
const domainLabel=id=>causeDomains.find(d=>d.id===id).label;
const relations={support:'양쪽 지지',counter:'양쪽 반대',mixed:'지지·반대 혼재'};
export function renderCaseCauses(root,result,packet,initial){
 const box=el(root,'details');box.id='mcCauses';box.style.overflowWrap='anywhere';
 el(box,'summary','발생 원인 가설과 가격·위험 경로 비교');
 el(box,'p','같은 위험분야와 가설명을 입력하면 두 시점의 근거를 대조합니다. 가용일은 출처를 열람할 수 있었던 날짜입니다. 원인이나 당시 이용 여부가 확인된 것은 아닙니다.');
 const field=(label,key,type='select')=>{
  const wrap=el(box,'label',label+' ');wrap.style.display='block';
  const n=el(wrap,type==='select'?'select':'input');n.id='mcCause'+key;
  n.style.cssText='display:block;box-sizing:border-box;width:100%;max-width:100%;min-height:44px;font-size:16px';
  if(type!=='select')n.type=type;
  return n;
 };
 const target=field('대상','Target');
 target.add(new Option('비교 기준일 '+result.comparisonDate,result.comparisonDate));
 for(const c of result.cases)target.add(new Option(c.date+' · '+c.id,c.date));
 const domain=field('위험분야','Domain');
 for(const d of causeDomains)domain.add(new Option(d.label,d.id));
 const hypothesis=field('가설명','Name','text');hypothesis.maxLength=100;
 const stance=field('근거 구분','Stance');stance.add(new Option('지지','support'));stance.add(new Option('반대','counter'));
 const source=field('근거 출처 또는 문서 번호','Source','text');source.maxLength=200;
 const available=field('가용일 (UTC)','Available','date');
 const button=(root,label)=>{
  const b=el(root,'button',label);b.type='button';b.style.minHeight='44px';return b;
 };
 const add=button(box,'근거 추가'),save=button(box,'비교 자료와 근거 파일 저장');
 el(box,'p','저장 파일에는 불러온 비교 자료와 입력한 근거가 함께 들어갑니다. 이 화면의 비교 JSON 선택에서 다시 열 수 있습니다. 자료를 바꾸거나 동의를 해제하면 화면 기록은 지워집니다.');
 const status=el(box,'p');status.setAttribute('role','status');
 const list=el(box,'div'),output=el(box,'section');
 const prior=el(output,'input');prior.type='checkbox';prior.checked=true;
 const label=el(output,'label');label.append(prior,' 각 대상일 전 가용 자료만 보기');
 el(output,'p','변동성·투자심리 분야의 실제 주가 변동성은 대상일 전 20개 또는 60개 종가에서 구한 연속 수익률의 표본 표준편차입니다. 연율로 환산하지 않았습니다.');
 const cards=el(output,'div');cards.id='mcCauseCards';
 let review=initial;
 const active=()=>box.isConnected&&document.getElementById('mcConsent').checked;
 function compare(){
  cards.replaceChildren();
  el(cards,'p',prior.checked?'당일·사후 근거 제외 · 가용일은 입력값 기준':'당일·사후 근거 포함 · 사후 대조 전용');
  for(const [i,c] of result.cases.entries()){
   const card=el(cards,'section');card.dataset.causeCase=c.id;
   const r=review.cases[i][prior.checked?'prior':'all'];
   el(card,'h4',c.date+' · '+c.id);
   for(const q of c.pricePathComparison){
    el(card,'p',researchObservationPeriod(q.window)+' · '+(q.status==='complete'?
    '경로 평균 절대 차이 '+q.meanAbsoluteGapPct.toFixed(2)+' (시작 100) · 이동평균선 대비 위치 '+(q.maSideRelation==='same'?'일치':'다름')+(q.overlap?' · 기간 중첩':''):'가격 비교 보류'));
    const past=priorReturnVolatility(q.historical),now=priorReturnVolatility(q.current);
    if(past!==null&&now!==null){
     el(card,'p','주가 변동성 · 과거 '+past.toFixed(2)+'% / 비교 기준 '+now.toFixed(2)+'% · 차이 '+(now-past).toFixed(2)+'%p · 수익률 '+q.totalSteps+'개');
    }else el(card,'p','주가 변동성 비교 보류');
   }
   const path=c.pathComparison;
   el(card,'p','위험지표 방향 · 일치 '+path.sameChecks+' / 다름 '+path.differentChecks+' / 미확인 '+path.unknownChecks);
   el(card,'p','가설 수 · 과거 '+r.past+' / 비교 기준일 '+r.current);
   if(!r.comparable){el(card,'p','한쪽 이상 근거 부족 · 원인 비교 보류');continue;}
   el(card,'p','공통 위험분야 '+(r.commonDomains.map(domainLabel).join(', ')||'없음')+' · 공통 가설 '+r.pairs.length+'건');
   for(const pair of r.pairs)el(card,'p',domainLabel(pair.domain)+' · '+pair.hypothesis+' · '+relations[pair.relation]+(pair.sharedSource?' · 동일 출처 포함':''));
  }
 }
 function draw(){
  list.replaceChildren();
  for(const [i,x] of review.notes.entries()){
   const row=el(list,'div');
   el(row,'p',x.date+' · '+domainLabel(x.domain)+' · '+x.hypothesis+' · '+(x.stance==='support'?'지지':'반대')+' · '+x.source+' · 가용 '+x.availableDate+(x.availableDate>=x.date?' (당일·사후)':''));
   button(row,'근거 '+(i+1)+' 삭제').onclick=()=>update(review.notes.filter((_,j)=>i!==j));
  }
  save.disabled=!review.notes.length;compare();
 }
 function update(notes){
  if(!active())return;
  try{
   review=compareCauseNotes(result,notes,{consent:true,asOf:new Date().toISOString()});
   draw();status.textContent='화면에 근거 '+review.notes.length+'건 반영 · 파일 미저장';
   return true;
  }catch(e){status.textContent=e.message;return false;}
 }
 add.onclick=()=>{
  if(update([...review.notes,{date:target.value,domain:domain.value,hypothesis:hypothesis.value,
   stance:stance.value,source:source.value,availableDate:available.value}])){source.value='';available.value='';}
 };
 save.onclick=()=>{
  if(!active())return;
  const file=new Blob([JSON.stringify({...packet,causeNotes:review.notes})],{type:'application/json'});
  if(file.size>4000000){status.textContent='불러오기 한도 4MB 초과 · 저장 보류';return;}
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='case-causes-'+result.ticker+'-'+result.comparisonDate+'.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  status.textContent='근거 '+review.notes.length+'건 포함 · 파일 저장 요청';
 };
 prior.onchange=compare;draw();
}
