// Sparse, non-interpolated reported estimates on a separate axis. No synthetic memo dates or returns.
import {calendarStart,validDay} from './phase15-model.mjs';
import {CTA_ADDITIONAL_SOURCES} from './phase15-cta-additional-local-report.mjs';
const specs={
 algo_buying:{file:'Goldman_CTA_US_weekly_prior_reports_20261229.json',series:'Goldman Sachs · 미국 주식 CTA 1주 횡보 · Tickmill 보도일',unit:'USD billion',host:'www.tickmill.com'},
 sox_forward_pe:{file:'SOX_forward_PE_public_reports_20261229.json',series:'SOX · Bloomberg NTM 컨센서스 · Corgi 보도',unit:'배',host:'corgiam.com'}
};
export function localReportPoints({localCtaPriorReader,localCtaAdditionalReader,localSoxPublicPeReader}){
 const a=localCtaPriorReader.view(),b=localCtaAdditionalReader.view(),c=localSoxPublicPeReader.view();
 const out=[];
 const point=(id,date,value,url,published)=>out.push({id,date,value,url,published});
 if(a.status==='ready')for(const r of a.rows){
  const flat=r.scenarios.find(x=>x.scenario==='flat');
  if(flat)point('algo_buying',r.publishedOn,flat.valueUsdBillion,r.url,r.publishedOn);
 }
 if(b.status==='ready')for(const r of b.rows){
  if(r.sourceId!=='nov03'||r.horizon!=='1w'||r.scenario!=='flat'||r.condition!=='price-flat')continue;
  const src=CTA_ADDITIONAL_SOURCES.find(s=>s.id===r.sourceId);
  point('algo_buying',src.publishedOn,r.valueUsdBillion,src.url,src.publishedOn);
 }
 if(c.status==='ready')for(const r of c.rows){
  if(r.edition==='corgi'&&r.kind==='point'&&r.precision==='day'&&r.unit==='x'&&r.classification==='reported-consensus-forward-pe')
   point('sox_forward_pe',r.period,r.value,r.url,r.published);
 }
 return {key:'dated-reports',proof:'exact-receipt',reports:out};
}
// Reuse the same verified point coordinates for a card reference even when
// its history contains only one point. A newest conflict remains explicit.
function reportPointCoordinates(item,chunks,releases){
 const id=item.id,s=specs[id];
 if(!s||(item.rows?.length??0)>=2)return new Map();
 const cta=id==='algo_buying',byDay=new Map();
 const local=chunks.find(x=>x?.key==='dated-reports'&&x.proof==='exact-receipt')?.reports||[];
 const additions=releases.filter(r=>r.id===id&&r.file===s.file&&r.series===s.series&&r.unit===s.unit&&
   r.kind==='추정'&&r.asOf<=r.published).map(r=>({...r,date:cta?r.published:r.asOf}));
 for(const r of [...local,...additions]){
  if(r.id!==id||!validDay(r.date)||!validDay(r.published)||r.date>r.published||!Number.isFinite(r.value)||!cta&&r.value<=0)continue;
  let u;try{u=new URL(r.url)}catch{continue}
  if(u.protocol!=='https:'||u.hostname!==s.host||u.username||u.password||u.port)continue;
  if(byDay.has(r.date)&&byDay.get(r.date)?.value!==r.value){byDay.set(r.date,null);continue;}
  byDay.set(r.date,{date:r.date,value:r.value,source:s.series,sourceUrl:r.url,published:r.published,estimated:true,breakBefore:true});
 }
 return byDay;
}
export function latestReportPointEvidence(item,chunks=[],releases=[]){
 const byDay=reportPointCoordinates(item,chunks,releases);
 const latestDate=[...byDay.keys()].sort().at(-1);
 return {point:latestDate?byDay.get(latestDate):null,latestDate:latestDate??null,conflict:!!latestDate&&byDay.get(latestDate)===null};
}
export function reportPoints(item,period,chunks,releases){
 const id=item.id,s=specs[id];
 if(!s||!['6m','1y','3y'].includes(period))return null;
 const cta=id==='algo_buying',byDay=reportPointCoordinates(item,chunks,releases);
 const sorted=[...byDay.values()].filter(Boolean).sort((a,b)=>a.date.localeCompare(b.date));
 if(sorted.length<2)return null;
 const latest=sorted.at(-1),start=calendarStart(latest.date,period),points=sorted.filter(r=>r.date>=start);
 if(points.length<2)return null;
 const newestConflict=byDay.get([...byDay.keys()].sort().at(-1))===null;
 const status=cta?'Goldman Sachs 모델 추정·조건부 전망(보고) · 미국 주식 1주 횡보 · Tickmill 보도일 기준 · 원메모일 미확인 · 실제 매매액 제외':
  'Corgi 보도에 명시된 SOX 선행 12개월 예상 이익 배수 · 기준일별 점만 표시 · 기간평균 및 타사 수치 제외';
 return {points,view:{points,latest,status:status+(newestConflict?' · 더 최근 동일 좌표 값 충돌, 기존 점은 참고 이력':'') ,change:null,baseline:null},reference:true,discrete:true,source:s.series,
  unit:cta?'십억 USD':'배',tag:(cta?'횡보 1주 · 보도':'NTM · 보도')+(newestConflict?' · 최신 충돌':''),kind:'level'};
}
