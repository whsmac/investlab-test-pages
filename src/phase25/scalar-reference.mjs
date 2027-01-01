// The 1.5 display edition was reviewed after the forecast. Its effective
// dates do not establish when the data was first available.
import {PUBLIC_SCALAR_HISTORY as series,PUBLIC_HOSTED_RISK as risk,hostedRiskChart} from '../market/phase15-public-scalar-history.mjs';
import {PUBLIC_GAP_REFS} from '../market/phase15-public-gap-followup.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {RECURRING_RECEIPTS} from '../market/phase15-recurring-receipts.mjs';
import {REPO_SERIES,repoSourceWindow} from '../market/phase15-nyfed-repo-policy.mjs';
import {SOFR_SERIES,sofrSourceWindow} from '../market/phase15-nyfed-sofr-policy.mjs';
import {closeBoundaryDay,collectionDayKst} from './observation-status.mjs';
import {operationBasis} from './rate-editions.mjs';
import {referenceRelease} from './receipt-calendar.mjs';
import {historyReviewDay} from './public-history-reference.mjs';

export const scalarSources=new Map([
 ...Object.entries(series),
 ...Object.entries(risk).map(([id,p])=>[id,{...p,url:hostedRiskChart(p).url}])
]);

// Use two separately dated reports. The hosted card's prior field is undated.
export function spreadPair(base=PUBLIC_GAP_REFS.hy_spread,last=scalarSources.get('hy_spread')){
 if(!validDay(base?.asOf)||!validDay(last?.date)||base.asOf>=last.date||
    base.kind!=='보고'||last.kind!=='보고/종가'||base.unit!=='%'||last.unit!=='%'||
    !Number.isFinite(base.value)||!Number.isFinite(last.value)||
    base.url!==last.url||last.url!=='https://fred.stlouisfed.org/series/BAMLH0A0HYM2')return;
 const bp=Math.round(last.value*100)-Math.round(base.value*100);
 const detail=base.asOf+' '+base.value.toFixed(2)+'% → '+last.date+' '+last.value.toFixed(2)+
  '% · 두 관측일 차이 '+(bp>0?'+':'')+bp+' bp · 날짜 없는 직전값 제외';
 return {bp,detail,base,last};
}

export function datedSpread(base,last){
 return spreadPair(base,last)?.detail;
}

// Metadata only. Never infer the release time or validate a FRED value
// from the collection timestamp of a separate New York Fed edition.
export function nyFedReceipt(id,date,asOf,receipts=RECURRING_RECEIPTS){
 const code=id==='sofr'?SOFR_SERIES:REPO_SERIES[id];
 if(!code||!validDay(date)||!validDay(asOf))return;
 const matches=receipts.filter(r=>r.id===id&&r.series===code&&r.variant==='primary'&&
  r.recurring===true&&r.first===date&&r.last===date);
 if(matches.length!==1)return;
 const [r]=matches;
 const window=(id==='sofr'?sofrSourceWindow:repoSourceWindow)(r.url);
 const boundary=closeBoundaryDay(r.collectedAt);
 if(r.count!==1||r.missing!==0||window?.first!==date||window.last!==date||
    !boundary||collectionDayKst(r.collectedAt)!==r.retrievedOn||r.retrievedOn<date)return;
 return {url:r.url,collectedAt:r.collectedAt,late:boundary>asOf,
  note:date+' 관측분 · 뉴욕연준 1.5 수집 '+r.collectedAt+
   (boundary>asOf?' (전망 기준 종가 이후)':' (전망 기준 종가 이내)')+' · 최초 발표 시각과 별도'};
}

export function scalarReferences(id,asOf){
 const s=scalarSources.get(id);
 if(!s||!validDay(asOf))return [];
 const rows=s.rows??[s];
 const last=rows.at(-1),current=rows.findLast(p=>p.date<=asOf);
 const quote=p=>(id==='m2'?p.date.slice(0,7):p.date)+' '+p.value.toLocaleString('en-US',{maximumFractionDigits:6})+' '+s.unit;
 const pair=id==='hy_spread'&&last.date<=asOf&&datedSpread();
 const receipt=current&&nyFedReceipt(id,current.date,asOf);
 // Keep delayed releases distinct from later retrievals. A scheduled
 // next business day alone cannot identify a publication date.
 const period=id==='m2'?current?.date.slice(0,7):current?.date;
 const event=period&&referenceRelease(id,{date:period});
 const late=event&&(event.published>asOf||event.published===asOf&&event.afterClose);
 const nextDay=id==='sofr'&&current?.date===asOf;
 const timing=[nextDay&&'다음 영업일 공표',event&&event.published+(event.afterClose?' 장 마감 후':'')+' 발표',
  (late||nextDay)&&'사후 참고 · 기준일 그래프 제외'].filter(Boolean).join(' · ');
 const text=[pair||current&&quote(current),timing,last.date>asOf&&quote(last)+' (전망 기준일 이후 관측)',
  last.kind,s.basis,operationBasis[id],receipt?.note,historyReviewDay+' KST 대조',historyReviewDay>asOf&&'전망 기준일 이후 확인','최초 공개시각 미확인 · 모델 입력 제외',s.notice];
 return [{source:s.source,url:s.url,detail:text.filter(Boolean).join(' · ')}];
}
