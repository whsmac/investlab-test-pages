// Phase 1.5 800cd82, public display evidence only. Never join these snapshots
// to model histories, private receipts or an earlier forecast's inputs.
import {dashboardReference} from '../market/phase15-dashboard-reference.mjs';
import {FARSIDE_B174} from '../market/phase15-btc-farside-audit.mjs';
import {GS_FLOW,ICI_DOMESTIC} from '../market/phase15-public-gap-followup.mjs';
import {SENTIMENT_PUBLIC,HBM_GB_REPORTS,NASDAQ_NTM} from '../market/phase15-use-followup.mjs';
import {MEMORY_SPOT} from '../market/phase15-memory-spot-reference.mjs';
import {DEFINITION_NOTES} from '../market/phase15-public-evidence.mjs';

function snapshot(id){
 const mood=SENTIMENT_PUBLIC[id];
 if(mood)return {...mood,asOf:mood.date,unit:'점'};
 if(id==='nasdaq100_forward_pe'){
  const r=NASDAQ_NTM.at(-1);
  return {...r,asOf:r.date,source:'Nasdaq Global Indexes',unit:'배',kind:'보고/선행 추정',note:r.published+' 발표 · NTM P/E · 동일 산식 장기 원표 미확인'};
 }
 if(id==='btc_etf'){
  const r=FARSIDE_B174;
  return {source:'Farside / CoinBoss',url:r.sourceUrl,asOf:r.checkedOn,display:'일별 순유입 미확정',kind:'대조 기록 · 수치 제외',
   note:'검토일 기준 · '+r.latestAllBlankNotInCoinBoss+' Farside 전 항목 공란 · 공통 '+r.commonDateRows+'일 중 '+r.differentDisplayedTotals+'일 합계 차이 · 공란은 0이 아님'};
 }
 for(const spot of MEMORY_SPOT.groups.filter(g=>g.id===id)){
  const row=spot.rows.find(([name])=>id==='nand_price'?name==='512Gb TLC wafer':name.startsWith('DDR5 16Gb'));
  if(!row)continue;
  const [sku,value]=row;
  return {source:MEMORY_SPOT.source,url:MEMORY_SPOT.url,kind:MEMORY_SPOT.kind,asOf:spot.asOf,value,unit:MEMORY_SPOT.unit,note:sku+' · '+MEMORY_SPOT.scope};
 }
 if(id==='hbm_price'){
  const r=HBM_GB_REPORTS.at(-1);
  return {...r,asOf:r.date,display:r.low+'~'+r.high+' USD/Gb',kind:'보고/추정',note:'보도일 기준 · HBM3E · 규격 및 계약조건 미확인'};
 }
 if(id==='gpu_price'){
  const r=DEFINITION_NOTES.find(x=>x.key==='gpu_price@value_source'&&x.corroboration);
  return {source:'Aliteq / GPU Poet',url:r.corroboration,asOf:'2026-12-25',display:'H100 PCIe 80GB · 47,811 USD/card',kind:'호가 추정',note:r.verdict};
 }
 const flow={algo_buying:['ctaWeek','CTA 1주 횡보 가정'],retail_buying:['retail','연간 누적 · 종료일 미확인'],pension_buying:['pension','연말 매수 전망']}[id];
 if(flow)return {source:GS_FLOW.source,url:GS_FLOW.url,asOf:GS_FLOW.date,kind:'추정',value:GS_FLOW[flow[0]],unit:'십억 USD',note:'보도일 기준 · '+flow[1]+' · 일별 실거래 아님'};
 if(id==='institutional_buying'){
  const r=ICI_DOMESTIC.points.at(-1);
  return {source:ICI_DOMESTIC.source,url:ICI_DOMESTIC.url,asOf:r.date,value:r.value,unit:'십억 USD',kind:'추정',note:ICI_DOMESTIC.published+' 발표 · 주간 ETF 순발행 · 기관 순매수와 별도'};
 }
 return dashboardReference({id},'1Y');
}

export function trackerReference(id,input){
 const r=snapshot(id);
 if(!r)return null;
 const monthly=/^(m2|cpi_.+|ppi_.+|pce_.+)$/.test(id);
 const date=monthly?r.asOf.slice(0,7):r.asOf??(r.note.match(/^\d{4}-\d{2}-\d{2} (발표|보도)/)?.[0]??'관측일 미확인');
 const display=r.display??[r.value,r.unit].join(' ');
 const conflict=id==='nasdaq100'&&input?.date===date&&Number.isFinite(input.fields?.[0])&&
  input.fields[0].toFixed(2)!==r.value.toFixed(2);
 const note=[r.note,conflict&&'같은 날짜의 모델 입력 '+input.fields[0].toFixed(2)+'pt와 다름 · 원표 대조 전 · 입력값 유지'].filter(Boolean).join(' · ');
 return {date,display,kind:r.kind,source:r.source,url:r.url,note,conflict};
}
