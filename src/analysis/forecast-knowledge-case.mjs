import {researchIndexLabel,researchModelLabel} from './phase2-research-labels.mjs';
// Minimal explicit local transfer. No account fields, storage, network or model eligibility.
import {readForecastReview} from './phase2-forecast-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {saveDraft} from './knowledge-drafts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const id=v=>typeof v==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(v);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&instant(v+'T00:00:00Z')!==null;
const price=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=1e12;
const utc=v=>new Date(instant(v)).toISOString().slice(0,10);
const FORMAT='INVESTLAB_FORECAST_CASE_LOCAL_V1';
const fields=['ticker','mode','seriesId','version','modelId','modelVersion','parametersHash','inputHash','baseDate','targetDate','issuedAt','recordedAt','inputAvailableThrough','baseClose','predictedClose','observedClose','baseAvailableAt','targetAvailableAt','baseSourceRef','targetSourceRef'];
export function readForecastCase(p,{asOf}={}){
 req(instant(asOf)!==null&&exact(p,['format','case'])&&p.format===FORMAT&&exact(p.case,fields),'사례 자료 규격 오류');
 const c=p.case;
 req(['NDX','SPX'].includes(c.ticker)&&['declared-issued','historical-simulation'].includes(c.mode)&&[c.seriesId,c.modelId,c.modelVersion,c.baseSourceRef,c.targetSourceRef].every(id)&&[c.parametersHash,c.inputHash].every(hash)&&Number.isInteger(c.version)&&c.version>=1&&c.version<=1000,'사례 식별 오류');
 req(day(c.baseDate)&&day(c.targetDate)&&c.baseDate<c.targetDate&&[c.baseClose,c.predictedClose,c.observedClose].every(price),'사례 관측값 오류');
 req([c.issuedAt,c.recordedAt,c.inputAvailableThrough,c.baseAvailableAt,c.targetAvailableAt].every(t=>instant(t)!==null&&instant(t)<=instant(asOf))&&instant(c.baseAvailableAt)<=instant(c.inputAvailableThrough)&&instant(c.inputAvailableThrough)<=instant(c.issuedAt)&&instant(c.issuedAt)<=instant(c.recordedAt)&&utc(c.issuedAt)>=c.baseDate&&utc(c.issuedAt)<c.targetDate&&utc(c.baseAvailableAt)>=c.baseDate&&utc(c.targetAvailableAt)>=c.targetDate&&c.targetDate<utc(asOf),'사례 시점 오류');
 req(c.mode!=='declared-issued'||utc(c.recordedAt)===utc(c.issuedAt),'발행 기록 지연');
 const data=Object.fromEntries(fields.map(k=>[k,c[k]]));
 const errorPoints=c.predictedClose-c.observedClose,errorPctPoints=100*errorPoints/c.baseClose,actualReturnPct=100*(c.observedClose/c.baseClose-1),predictedReturnPct=100*(c.predictedClose/c.baseClose-1);
 return {packet:{format:FORMAT,case:data},errorPoints,errorPctPoints,actualReturnPct,predictedReturnPct,directionMatch:Math.sign(c.predictedClose-c.baseClose)===Math.sign(c.observedClose-c.baseClose),independentlyVerified:false,modelEligible:false};
}
export function makeForecastCase(packet,{consent=false,asOf,seriesId,version}={}){
 const d=readForecastReview(packet,{consent,asOf});
 const f=d.series.find(a=>a[0].seriesId===seriesId)?.find(x=>x.version===version);
 req(f,'선택 예측 없음');
 const get=date=>d.observations.find(o=>o.ticker===f.ticker&&o.date===date),base=get(f.baseDate),target=get(f.targetDate);
 req(base&&target&&base.close===f.baseClose,'기준/목표 관측 미확보');
 const c={...Object.fromEntries(fields.filter(k=>Object.hasOwn(f,k)).map(k=>[k,f[k]])),predictedClose:f.points.at(-1).value,observedClose:target.close,baseAvailableAt:base.availableAt,targetAvailableAt:target.availableAt,baseSourceRef:base.sourceRef,targetSourceRef:target.sourceRef};
 return readForecastCase({format:FORMAT,case:c},{asOf});
}
export function appendForecastCase(records,p,{consent=false,id:recordId,now}={}){
 req(consent===true,'비공개 초안 등록 확인 필요');
 const r=readForecastCase(p,{asOf:now}),c=r.packet.case;
 // Original v1 is the immutable imported snapshot; changed source data must not overwrite it.
 const key='INVESTLAB_CASE_KEY '+JSON.stringify([c.ticker,c.mode,c.seriesId,c.version]);
 const body=JSON.stringify(r.packet,null,2);
 const prior=records.filter(x=>x.version===1&&x.evidence.startsWith(key+'\n'));
 if(prior.length){req(prior.length===1&&prior[0].body===body,'동일 사례 식별자의 다른 자료: 원본 대조 필요');return {records,duplicate:true,id:prior[0].id};}
 const label=r.directionMatch?'방향 적중':'방향 불일치';
 const draft={kind:'research_note',topic:'market',tickers:[c.ticker],title:(researchIndexLabel(c.ticker)+' '+c.targetDate+' '+researchModelLabel(c.modelId)+' v'+c.version+' '+label).slice(0,160),body,sourceUrl:'',author:'INVESTLAB 로컬 예측성과',publishedDate:'',observedDate:c.targetDate,expiresDate:'',evidence:key+'\n'+label+' · 목표 오차 '+r.errorPoints.toFixed(2)+' 포인트 / '+r.errorPctPoints.toFixed(2)+' %p. 원본 예측/실측 및 발표 시각 대조 필요.',counterargument:'방향 일치만으로 예측 성공 또는 원인 입증 불가. 역사적 모의와 발행 선언 구분. 사후 연구자료이며 당시 입력으로 사용 금지. 모델 반영 전 별도 검증 필요.'};
 return {records:saveDraft(records,draft,{id:recordId,now}),duplicate:false,id:recordId};
}
