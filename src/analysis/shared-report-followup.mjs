// D9 residual: version-bound report discussion/verification draft, never automatic publication.
import {readSharedReport} from './shared-report-demo.mjs';
import {readSharedDemoPacket,SHARED_DEMO_FORMAT} from './shared-knowledge-lookup.mjs';
import {readReportMarketContext} from './shared-report-market-context.mjs';
import {prepareSharedText} from './shared-knowledge-demo.mjs';
import {fingerprint} from './briefing-review-archive.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
export async function prepareReportFollowup(raw,{archive,records,requestId,asOf,mode='discussion',caseKey=null,parentIds=[],consent=false}={}){
 req(consent===true&&instant(asOf)!==null&&Array.isArray(archive)&&archive.length<=100&&['discussion','performance'].includes(mode),'보존 보고서 및 이용조건 확인');
 const r=readSharedReport(raw,{consent:true});
 req(instant(r.asOf)<=instant(asOf)&&archive.some(x=>x.id===r.id&&x.version===r.version&&JSON.stringify(x)===JSON.stringify(r)),'저장된 동일 보고서 버전 필요');
 const clean=readSharedDemoPacket({format:SHARED_DEMO_FORMAT,records},{consent:true}),by=new Map(clean.map(x=>[x.id,x])),source=new Map(r.records.map(x=>[x.id,x]));
 req(Array.isArray(parentIds)&&parentIds.length<=10&&new Set(parentIds).size===parentIds.length&&parentIds.every(id=>r.selectedIds.includes(id)&&by.has(id)&&JSON.stringify(by.get(id))===JSON.stringify(source.get(id))&&instant(by.get(id).created_at)<instant(asOf)),'현재 지식센터의 동일 원본 확인 필요');
 // Selected record identity alone does not establish that its ancestors are unchanged.
 const checked=new Set();
 function checkOrigin(id){
  if(checked.has(id))return;
  const saved=source.get(id),active=by.get(id);
  req(saved&&active&&JSON.stringify(saved)===JSON.stringify(active)&&instant(active.created_at)<instant(asOf),'현재 지식센터의 동일 원본·계보 확인 필요');
  checked.add(id);saved.parent_ids.forEach(checkOrigin);
 }
 parentIds.forEach(checkOrigin);
 let c=null;
 if(mode==='performance'){
  req(r.marketContext&&typeof caseKey==='string','예측성과 사례 선택 필요');
  c=readReportMarketContext(r.marketContext,{start:r.start,end:r.end,asOf:r.asOf,consent:true}).cases.find(x=>x.key===caseKey);
  req(c,'보고서에 보존된 사례 필요');
 }else req(caseKey===null,'토의와 예측성과 구분');
 const hash=await fingerprint(r),lines=['합성 보고서 원본: '+r.id+' v'+r.version,'보고서 기간: '+r.start+' ~ '+r.end,'보고서 기준: '+r.asOf,'보고서 SHA-256 (정규 JSON): '+hash,'원본 해시는 내용 비교용이며 인증·검증 증거 아님'];
 if(c){lines.push('예측성과 사례: '+c.key,'모델: '+c.modelId+' '+c.modelVersion+' · '+c.mode,'목표일: '+c.targetDate,'예측 '+c.predictedReturnPct.toFixed(2)+'% / 관측 '+c.actualReturnPct.toFixed(2)+'% / 오차 '+c.errorPctPoints.toFixed(2)+'%p','방향 '+(c.directionMatch?'일치':'불일치'),'선택 사례로 전체 성과나 원인을 판단할 수 없음');}
 lines.push('토의·검증 의견을 추가하세요. 미검증 · 모델 반영 금지');
 return prepareSharedText({request_id:requestId,entry_kind:parentIds.length?'derived':'research',title:(c?'예측성과 후속 연구: '+c.ticker+' '+c.targetDate:'보고서 후속 토의: '+r.label+' v'+r.version).slice(0,160),body:lines.join('\n'),topic:'market',ticker:c?.ticker??null,source_module:'13',published_date:null,parent_ids:parentIds},{consent:true});
}
