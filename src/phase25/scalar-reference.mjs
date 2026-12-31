// The 1.5 display edition was reviewed after the forecast. Its effective
// dates do not establish when the data was first available.
import {PUBLIC_SCALAR_HISTORY as series,PUBLIC_HOSTED_RISK as risk,hostedRiskChart} from '../market/phase15-public-scalar-history.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {historyReviewDay} from './public-history-reference.mjs';

export const scalarSources=new Map([
 ...Object.entries(series),
 ...Object.entries(risk).map(([id,p])=>[id,{...p,url:hostedRiskChart(p).url}])
]);

export function scalarReferences(id,asOf){
 const s=scalarSources.get(id);
 if(!s||!validDay(asOf))return [];
 const rows=s.rows??[s];
 const last=rows.at(-1),current=rows.findLast(p=>p.date<=asOf);
 const quote=p=>(id==='m2'?p.date.slice(0,7):p.date)+' '+p.value.toLocaleString('en-US',{maximumFractionDigits:6})+' '+s.unit;
 const text=[current&&quote(current),last.date>asOf&&quote(last)+' (전망 기준일 이후 관측)',
  last.kind,s.basis,historyReviewDay+' KST 대조',historyReviewDay>asOf&&'전망 기준일 이후 확인','최초 공개시각 미확인 · 모델 입력 제외',s.notice];
 return [{source:s.source,url:s.url,detail:text.filter(Boolean).join(' · ')}];
}
