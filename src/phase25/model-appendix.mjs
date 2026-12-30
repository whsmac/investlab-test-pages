import {issuedValue} from './public-inputs.mjs';
import {publicPair,publicPairText} from './held-scenario.mjs';
import {sharedAssumptions} from './shared-assumptions.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {forecast,models,proposal} from '../analysis/phase25-market-forecast.mjs';

// Current drafts only. Reuse published data already loaded by the page.
// Do not read the owner archive, issue a prediction or use later data
// to reconstruct a draft for a completed period.
export function modelAppendix(market){
 if(!market?.items||!Object.hasOwn(models,market.model))return null;
 const day=market.indices.get('NDX')?.at(-1)?.date;
 const names=new Map(trackerDefinitions.map(d=>[d.id,d.label]));
 const sources=new Map(),projections=[];
 const add=(row,symbol)=>{
  if(!sources.has(row))sources.set(row,new Set());
  sources.get(row).add(symbol);
 };
 const lines=['제안 v74 · '+models[market.model].replace(/^제안 · /,'')+' · '+day+' 기준','Yahoo Finance 보고 종가와 모델 추정 · 발행 기록 및 실현 성과에서 제외'];
 if(market.model==='consensus')for(const warning of new Set(Object.values(market.inputIssues??{})))lines.push(warning);
 for(const symbol of ['NDX','SPX']){
  const rows=market.indices.get(symbol);
  if(!day||rows?.at(-1)?.date!==day)return null;
  const result=forecast(rows,market.model,market.items);
  const {estimates,coverage}=result;
  if(estimates.length!==proposal.horizon)return null;
  if(coverage?.cross?.downside)lines.push(symbol+' · 과거와 최근 동반 하락 여부 대조 · 공통 12쌍 이상 및 지표 조건 충족 '+coverage.cross.comparable+'건 · 불일치 비율만큼 기존 배율을 중립으로 조정');
  const base=rows.at(-1).close;
  const projection=publicPair(symbol,day,base,result);
  if(projection)projections.push(projection);
  if(symbol==='NDX'&&coverage?.used.some(r=>r.confirmation?.pairs))lines.push('XTB 및 DRAM 보도 대조 완료 '+coverage.adjustment.availableAt+' · 12월 29일 미국 정규장 마감 전 검토판 · 기준 종가 이후 자료 포함');
  else if(symbol==='NDX'&&coverage?.used.some(r=>r.valuationProxy))lines.push('XTB 보도 확인 '+coverage.adjustment.availableAt+' · 12월 29일 미국 정규장 마감 전 검토판 · 기준 종가 이후 자료 포함');
  lines.push(symbol+' 보고 종가 '+base.toFixed(2));
  for(const n of [1,5,10]){
   const value=estimates[n-1]?.close;
   if(!Number.isFinite(value)||value<=0)return null;
   lines.push('+'+n+'거래일 추정 '+value.toFixed(2)+' ('+(100*(value/base-1)).toFixed(2).replace(/^-0\.00$/,'0.00')+'%)');
  }
  if(!coverage)continue;
  const direct=coverage.used,ids=new Set(direct.map(r=>r.id)),events=new Set();
  for(const session of coverage.events?.sessions??[])for(const event of session.events){
   for(const id of event.ids)if(!ids.has(id))events.add(id);
  }
  const mixed=direct.filter(r=>r.mix||r.valuationProxy).length;
  lines.push('트래커 47개 중 수치 입력 '+(direct.length-mixed)+'개 · '+(direct.some(r=>r.valuationProxy)?'혼합 ASP·선행 배수 가정 ':'혼합 가정 ')+mixed+'개 · 발표일만 사용 '+events.size+'개');
  if(coverage.publicationDay)lines.push('게시일 '+coverage.publicationDay);
  if(coverage.cross)lines.push('경로 대조 '+coverage.cross.comparable+' / '+coverage.cross.cases.length+'구간');
  for(const r of direct){
   const basis=r.reportEstimate||r.mix?'보도일':r.scenario?'발표':'기준';
   const display=market.model==='consensus'?issuedValue(r):'';
   add([r.label??names.get(r.id),...(display?[display]:[]),r.source,basis+' '+r.date,r.confirmation?.pairs?r.description:r.valuationProxy?'선행 배수 가정 · '+r.description:r.mix?'혼합 가정':r.estimated?'추정':'보고'].join(' · '),symbol);
  }
  for(const session of coverage.events?.sessions??[])for(const e of session.events)
   add(e.ids.map(id=>names.get(id)).join('·')+' · '+e.source+' · '+e.date+' 발표 → '+session.date+' 종가 · 수치 제외',symbol);
 }
 const shared=sharedAssumptions(projections);
 if(shared)lines.push('','제안 v124 · 47개 지표의 공개 모델 공통 가정',...publicPairText(shared));
 if(sources.size)lines.push('','공개 입력 근거');
 for(const [row,symbols] of sources)lines.push((symbols.size===2?'':Array.from(symbols).join(' / ')+' · ')+row);
 return lines.join('\n');
}
