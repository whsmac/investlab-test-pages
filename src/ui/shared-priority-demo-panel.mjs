import {researchIndexLabel} from './phase2-research-display.mjs';
// D9-A5 synthetic review workspace. Explicit domain mapping; automatic review order only.
import {reviewOverviewRisk,MAX_RISK_REVIEW_BYTES} from '../analysis/overview-risk-review.mjs';
import {linkResearchToRisk} from '../analysis/shared-market-risk-link-review.mjs';
import {selectResearchReviewCandidates} from '../analysis/shared-research-priority-review.mjs';
import {RISK_DOMAINS} from '../analysis/phase2-core-indicators.mjs';
import {createPriorityTransfer} from '../analysis/shared-priority-transfer-review.mjs';
const levels={unknown:'미확인',low:'낮음',medium:'보통',high:'높음'};
const labels={'urgent-review':'긴급 검토','priority-review':'우선 검토','needs-context':'추가 확인','routine-review':'일반 검토'};
export function attachPriorityReview({get,getRecords,onReviewChange=()=>{},openOriginal}){
 const root=get('skPriorityReview'),file=get('skPrRiskFile'),date=get('skPrAsOf'),consent=get('skPrConsent'),entry=get('skPrEntry'),domain=get('skPrDomain'),status=get('skPrStatus'),out=get('skPrResults'),market=get('skPrMarket');
 let context=null,generation=0,loading=false,recordedAt=null;const candidates=new Map();
 const text=(parent,tag,value)=>{const el=parent.ownerDocument.createElement(tag);el.textContent=value;parent.append(el);return el;};
 for(const d of RISK_DOMAINS)domain.append(new Option(d.label,d.id));
 function clearContext(){generation++;loading=false;context=null;recordedAt=null;candidates.clear();onReviewChange();get('skPrExport').disabled=true;market.textContent='';status.textContent='';out.replaceChildren();get('skPrLoad').disabled=false;get('skPrAdd').disabled=true;}
 function refresh(){const old=entry.value;entry.replaceChildren();for(const r of getRecords())entry.append(new Option(r.title||Array.from(r.body).slice(0,60).join(''),r.id));if([...entry.options].some(o=>o.value===old))entry.value=old;}
 function render(){
  out.replaceChildren();if(!context)return;
  const rows=[...candidates.values()],result=selectResearchReviewCandidates(rows.map(r=>({entryId:r.priority.entryId,rootIds:r.priority.rootIds,assessment:r.priority.assessment,activity:null})),{limit:Number(get('skPrLimit').value)});
  const names=new Map(getRecords().map(r=>[r.id,r.title||Array.from(r.body).slice(0,60).join('')]));
  const open=(parent,id)=>{const b=text(parent,'button','원문 열람');b.type='button';b.onclick=()=>openOriginal(id);};
  text(out,'p','검토 후보 '+rows.length+'건 · 우선 표시 '+result.candidates.length+'건 · 나머지 '+result.excludedCount+'건 · 독립 증거 수 미확인');
  for(const p of result.candidates){
   const r=candidates.get(p.entryId),a=text(out,'article','');a.className='claim';
   text(a,'h4',(names.get(p.entryId)||'자료')+' · '+labels[p.priority]);text(a,'p',p.reasons.join(' / '));
   text(a,'p','출처 신뢰성: '+levels[p.assessment.sourceQuality]+' · 잠재 영향력: '+levels[p.assessment.potentialImpact??'unknown']+' (사실일 경우)');text(a,'p','검토자 근거: '+p.assessment.rationale);text(a,'p','인기도 미확인 · '+p.limitations.join(' / '));
   for(const i of r.market.indicators.filter(i=>i.supportNote!==null||i.counterNote!==null))text(a,'p',i.label+' · '+(i.supportNote?'지지: '+i.supportNote:'')+' '+(i.counterNote?'반대: '+i.counterNote:''));
   const {rapid,rapidRule,rate}=r.market;
   if(rapidRule){
    const state=rapid.match===null?'비교 보류':rapid.match?'조건 충족':'조건 미충족';
    text(a,'p','종합 위험점수 급속 상승 · '+state+' · 하루 '+rapidRule.minIncreasePointsPerDay+'점 이상 · 최대 '+rapidRule.maxElapsedDays+'일 간격');
    if(rapid.match!==null)text(a,'p','하루 평균 변화 '+rate.toFixed(3)+'점 · 평가점수 기준, 실제 위험 변화 미검증');
   }
   open(a,p.entryId);
  }
  if(result.omitted.length){const d=text(out,'details','');text(d,'summary','나머지 검토 후보 '+result.omitted.length+'건');for(const p of result.omitted){const a=text(d,'p',(names.get(p.entryId)||'자료')+' · '+labels[p.priority]+' ');open(a,p.entryId);}}
  for(const g of result.rootGroups.filter(g=>g.sharedOrigin))text(out,'p','동일 원본 그룹: '+g.entryIds.map(id=>names.get(id)||'자료').join(' / ')+' · 독립 증거 아님');
  text(out,'p','미검증 · 모델 반영 및 경보 발행 불가');
 }
 file.addEventListener('change',clearContext);date.addEventListener('input',clearContext);consent.addEventListener('change',()=>{if(!consent.checked)clearContext();});
 get('skPrLoad').onclick=async()=>{
  clearContext();const g=generation,f=file.files?.[0];try{
   if(!consent.checked||!f||f.size>MAX_RISK_REVIEW_BYTES||!date.value)throw Error('합성 분석 파일·기준일·이용 확인 필요');
   const end=Date.parse(date.value+'T23:59:59.999Z');if(!Number.isFinite(end)||date.value>new Date().toISOString().slice(0,10))throw Error('기준일 오류');
   const asOf=new Date(Math.min(end,Date.now())).toISOString();loading=true;get('skPrLoad').disabled=true;
   const packet=JSON.parse(await f.text());if(g!==generation||!consent.checked)return;
   const risk=reviewOverviewRisk(packet,{consent:true,now:asOf});
   context={packet,asOf};market.textContent=researchIndexLabel(risk.ticker)+' · 분석 '+risk.asOf+' · 선언 위험 수준 '+risk.reviewPoints.at(-1).level+' · 실제 위험 판단 보류';get('skPrAdd').disabled=false;status.textContent='합성 시장 분석자료 확인 완료';
  }catch(e){if(g===generation)status.textContent=e.message;}
  finally{if(g===generation){loading=false;get('skPrLoad').disabled=false;}}
 };
 get('skPrAdd').onclick=()=>{
  try{
   if(!context||loading||!consent.checked)throw Error('시장 분석자료를 먼저 확인해 주세요');
   if(candidates.size>=20&&!candidates.has(entry.value))throw Error('검토 후보는 최대 20건');
   const rate=get('skPrRate'),days=get('skPrDays');
   const rapidRule=rate.value||days.value||rate.validity.badInput||days.validity.badInput?
    {minIncreasePointsPerDay:rate.valueAsNumber,maxElapsedDays:days.valueAsNumber}:null;
   const result=linkResearchToRisk({rapidRule,researchPacket:{format:'INVESTLAB_SHARED_DEMO_LOOKUP_V1',records:getRecords()},riskPacket:context.packet,entryId:entry.value,domainIds:[domain.value],reviewer:{sourceQuality:get('skPrQuality').value,potentialImpact:get('skPrImpact').value,verification:'unverified',independence:'unknown',counterarguments:'unknown',rationale:get('skPrRationale').value}},{asOf:context.asOf,consent:true});
   candidates.set(entry.value,result);onReviewChange();recordedAt=new Date().toISOString();get('skPrExport').disabled=false;render();status.textContent='검토 순서 갱신 · 실제 시장 경보 아님';get('skPrRationale').value='';get('skPrRate').value=get('skPrDays').value='';
  }catch(e){status.textContent=e.message;}
 };
 get('skPrLimit').onchange=render;
 function reset(){clearContext();file.value='';date.value='';consent.checked=false;entry.replaceChildren();domain.selectedIndex=0;get('skPrQuality').value='unknown';get('skPrImpact').value='unknown';get('skPrRationale').value='';get('skPrRate').value=get('skPrDays').value='';get('skPrLimit').value='5';root.open=false;}
 function transfer(){if(!context||!consent.checked||!candidates.size)return null;return createPriorityTransfer({records:getRecords(),riskPacket:context.packet,analysisAsOf:context.asOf,recordedAt,mappings:[...candidates.values()].map(r=>({...(r.market.rapidRule?{rapidRule:r.market.rapidRule}:{}),entryId:r.priority.entryId,domainIds:r.market.domains.map(d=>d.id),reviewer:Object.fromEntries(['sourceQuality','verification','independence','counterarguments','rationale','potentialImpact'].filter(k=>Object.hasOwn(r.priority.assessment,k)).map(k=>[k,r.priority.assessment[k]]))}))},{consent:true});}
 get('skPrExport').onclick=()=>{try{const p=transfer();if(!p)throw Error('검토 후보 필요');const u=URL.createObjectURL(new Blob([JSON.stringify(p)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='INVESTLAB-priority-review.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);status.textContent='합성 검토 파일 생성 · 실제 시장 경보 아님';}catch(e){status.textContent=e.message;}};
 function searchReviews(){
  if(!context||!consent.checked)return new Map();
  return new Map([...candidates].map(([id,r])=>[id,{domains:r.market.domains.map(d=>d.id),priority:r.priority.priority,label:labels[r.priority.priority]}]));
 }
 return {refresh,reset,transfer,searchReviews};
}
