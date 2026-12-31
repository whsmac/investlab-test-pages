// One display edition per indicator. Observation coverage never grants v3 eligibility.
import {validDay} from '../market/phase15-model.mjs';
import {PUBLIC_GAP_REFS} from '../market/phase15-public-gap-followup.mjs';
import {CNN_BENZINGA_HISTORY} from '../market/phase15-use-followup.mjs';
import {DGS2_ROWS} from '../market/phase15-index-public-history.mjs';
import {historySeries} from './public-history-reference.mjs';
import {scalarSources} from './scalar-reference.mjs';

export const priceIds=['cpi_headline','cpi_core','ppi_headline','ppi_core','pce_headline','pce_core'];
const editions=new Map([...historySeries,...Array.from(scalarSources,([id,s])=>[id,s.rows]),
 ['us2y',DGS2_ROWS],['cnn_fear_greed',CNN_BENZINGA_HISTORY.points],
 ...priceIds.map(id=>[id,PUBLIC_GAP_REFS[id].points])]);

export function referenceHistory(id,asOf){
 const rows=editions.get(id);
 if(!rows?.length||!validDay(asOf))return null;
 const monthly=priceIds.includes(id)||id==='m2';
 const cnn=id==='cnn_fear_greed';
 const count=rows.findLastIndex(p=>p.date<=asOf)+1;
 const period=p=>p?.date.slice(0,monthly?7:10);
 const first=count?period(rows[0]):'',last=period(rows[count-1])??'';
 const late=rows.length-count;
 const gaps=[];
 if(monthly&&count){
  const seen=new Set(rows.slice(0,count).map(period));
  const cursor=new Date(first+'-01T00:00:00Z');
  while(cursor.toISOString().slice(0,7)<last){
   const month=cursor.toISOString().slice(0,7);
   if(!seen.has(month))gaps.push(month);
   cursor.setUTCMonth(cursor.getUTCMonth()+1);
  }
 }
 const unit=monthly?'개월':'일';
 const range=count?first+'~'+last+' 중 '+count+unit:'기준일까지 관측 없음';
 // A report on the cutoff date does not prove it preceded the close.
 const reports=cnn?rows.slice(0,count):[];
 const after=cnn?reports.filter(p=>p.published>asOf).length:null;
 const sameDay=cnn?reports.filter(p=>p.published===asOf).length:null;
 const prior=reports.findLast(p=>p.published<asOf);
 const p=cnn?prior:rows[count-1]??rows[0];
 const ref=PUBLIC_GAP_REFS[id];
 const source=cnn?CNN_BENZINGA_HISTORY.source:id==='us2y'?'Federal Reserve H.15 / FRED DGS2':p.source??ref?.source;
 const url=cnn?p?.url:id==='us2y'?'https://fred.stlouisfed.org/data/DGS2':p.sourceUrl??ref?.url;
 const kind=cnn?'보고/2차':p.kind??ref?.kind??'보고';
 const timing=cnn?['기준일 전 보도 '+(count-after-sameDay)+'건',
  sameDay&&'당일 보도 '+sameDay+'건 (종가 전 공개 미확인)',after&&'기준일 후 보도 '+after+'건 포함',
  prior&&'직전 보도 '+prior.published+' ('+prior.date+' 마감 '+prior.value+'점 · 2차 보고)'].filter(Boolean).join(' · '):'관측일과 당시 공개 시점은 별도';
 const label=['1.5 참고 이력 '+range,gaps.length&&'보관본 누락 '+gaps.join(', '),late&&'이후 '+late+unit+' 제외',timing].filter(Boolean).join(' · ');
 return {first,last,count,late,after,sameDay,prior,source,url,kind,label};
}

// Read the same edition as the audit. Keep each release cadence and leave
// missing observations disconnected instead of drawing through the gap.
export function referencePlot(id,asOf){
 const h=referenceHistory(id,asOf);
 if(!h?.count)return null;
 const monthly=priceIds.includes(id)||id==='m2';
 const weekly=['tga','fed_assets','fed_treasuries','bank_reserves'].includes(id);
 const cnn=id==='cnn_fear_greed';
 const rows=editions.get(id).slice(0,h.count).filter(p=>!cnn||p.published<asOf)
  .slice(-(monthly?24:weekly?26:id==='fed_target_range'?90:60));
 if(rows.length<2)return null;
 const labels=rows.map(p=>monthly?p.date.slice(0,7):p.date);
 const breaks=rows.map((p,i)=>{
  if(!i)return false;
  const days=(Date.parse(p.date)-Date.parse(rows[i-1].date))/86400000;
  if(p.breakBefore)return true;
  if(monthly||weekly)return days>(monthly?31:7);
  if(['btc','fear_greed','fed_target_range'].includes(id))return days>1;
  // Bridge only a normal Friday-to-Monday weekend, never a missing weekday.
  return days>1&&!(days===3&&new Date(p.date).getUTCDay()===1);
 });
 const unit=scalarSources.get(id)?.unit??({btc:'USD/BTC',tga:'USD 백만',cnn_fear_greed:'점'})[id]??'%';
 const lines=id==='fed_target_range'?{'하한 %':rows.map(p=>p.value.lower),'상한 %':rows.map(p=>p.value.upper)}:
  {[unit]:rows.map(p=>p.value)};
 const basis=cnn?'마감일 기준 · 기준일 전 2차 보도만 · 공식 종가 미확인':
  id==='srf'?'전체 담보 낙찰 합계 · 시험 포함 · 정규 SRF 사용액과 구분':
  id==='btc'?'UTC 일말 기준가격':priceIds.includes(id)?'전년 동월 대비':scalarSources.get(id)?.basis;
 return {lines,labels,breaks,basis,source:h.source,kind:h.kind};
}
