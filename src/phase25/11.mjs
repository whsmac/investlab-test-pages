import {retainedPanel} from './retained-notes.mjs';
import {modelRoles} from './model-roles.mjs';
import {periodLabel} from '../analysis/forecast-periods.mjs';
import {briefingLink} from './public-news.mjs';
import {publicValue} from './public-inputs.mjs';
import {SUPPLIER_INVENTORY} from '../market/phase15-public-gap-followup.mjs';
import {walkPanel} from './owner-walk.mjs';
import {ownerOutcomePanel} from './owner-outcomes.mjs';
import {reportPanel} from './owner-reports.mjs';
import {earningsReturns} from './earnings-returns.mjs';
import {intakePanel,receiptStatus} from './intake-status.mjs';
import {hbmDisclosure,hbmStackReference,ndxReportScope,ndxExclusion,ndxLevelOutlook,ndxConstituents} from './source-gaps.mjs';
import {weeklyCreditReference,settlementReference} from './credit.mjs';
import {bridgePanel} from './weekly-bridge-panel.mjs';
import {publicationNotes} from './current-signals.mjs';
import {valuationHistory,valuationReferences} from './valuation-history.mjs';
import {supplierEvidence,samsungInventory,inventoryFiling,memoryReferences,contractComparison} from './memory-contract.mjs';
import {sharedAssumptions} from './shared-assumptions.mjs';
import {soxText} from './sox-sensitivity.mjs';
import {releaseRisk,riskText,riskPeriod} from './release-risk.mjs';
import {watchModel} from './model-window.mjs';
import {ndxStudy,ndxStudyPanel} from './ndx-valuation-study.mjs';
import {BTC_ALTERNATIVE,BTC_NOTICE,BTC_RIGHTS} from '../market/phase15-coinmetrics-policy.mjs';
import {earningsPairs} from './tracker-readiness.mjs';
import {inflationPairs,priceAlignment,collectionLabel} from './observation-review.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {releaseDelay} from './release-delay.mjs';
import {crossPanel} from './cross-panel.mjs';
import {oppositionPanel} from './opposition.mjs';
import {previousSessions} from './index-sessions.mjs';
import {inputRoutePanel} from './input-routes.mjs';
import {ownerCitations} from './source-notes.mjs';
import {releasePanel,calendarPanel} from './release-panel.mjs';
import {heldPanel,publicAssumptions,publicPair,publicPairText} from './held-scenario.mjs';
import {macroPanel,localMacroPanel} from './macro-panel.mjs';
import {settlement,igSettlement} from './reference-evidence.mjs';
import {existingM2Client,AUTH_STORAGE,CONFIG_STORAGE} from '../market/phase15-private-m2.mjs';
import {publishedNews} from './news.mjs';
import {library,takeMaterial} from './library.mjs';
import {proposal,forecast,models,currentVersions} from '../analysis/phase25-market-forecast.mjs';
import {analyzeHistoricalPatterns} from '../analysis/historical-patterns.mjs';
import {linkIndex,el,select,indices,plot,fold,fmt} from './ui.mjs';

// Measure the selected index after each independent indicator match, never the
// indicator's own return as a proxy for the index.
export function evidence(history,rows,asOf,horizon=proposal.horizon){
 const {matches}=analyzeHistoricalPatterns(history,{asOf,window:proposal.window,horizon:horizon,priceBasis:'index_close'});
 const observed=rows.filter(r=>r.date<=asOf);
 if(observed.length<proposal.window)return [];
 const byDate=new Map(observed.map((r,i)=>[r.date,i]));
 const cutoff=observed.at(-proposal.window).date;
 return matches.flatMap(m=>{
  const i=byDate.get(m.end),end=observed[i+horizon];
  if(!end||end.date>=cutoff||end.date!==m.outcomeEnd)return [];
  for(let j=i+1;j<=i+horizon;j++){
   if(observed[j].breakBefore||Date.parse(observed[j].date)-Date.parse(observed[j-1].date)>7*86400000)return [];
  }
  return [{date:m.end,change:100*(end.close/observed[i].close-1)}];
 });
}
export async function render(root,market){
 const itemsInTab=library(),focus=takeMaterial(itemsInTab,'11');
 const studies=itemsInTab.filter(r=>r.kind==="study");
 const notes=el(root,"div");
 for(const r of studies){
  const item=fold(notes,r.title+' · '+r.source+' · '+r.date+' · 개인 자료');
  el(item,'p',r.body);
  if(r===focus){item.open=true;requestAnimationFrame(()=>item.scrollIntoView());}
 }
 if(!market){
  // Keep public reference evidence accessible without inventing a forecast date.
  inputRoutePanel(root,{used:[],excluded:[],hold:'게시 지수 확인 불가 · 전망 보류'},false,'','','',{});
  return;
 }
 const ticker=select(root,'지수',indices);
 linkIndex(ticker);
 const shortcut=el(root,'button');
 shortcut.className='indicator-shortcut';
 shortcut.type='button';
 const items=market.items;
 const area=el(root,'section');area.className='risk-grid';
 // Keep the search only in this screen. Switching indices reuses the loaded market.
 const routeView={switchTo(symbol,position){
  routeView.position=position;
  ticker.value=symbol;
  ticker.dispatchEvent(new Event('change'));
 }};
 let disposeRoutes,disposeStudy;
 function show(){
  disposeRoutes?.();disposeStudy?.();
  shortcut.hidden=true;shortcut.onclick=null;
  area.replaceChildren();
  const rows=market.indices.get(ticker.value),last=rows.at(-1),selected=forecast(rows,market.model,items,true,market.horizon);
  const {estimates:path,coverage}=selected;
  const pair=publicPair(ticker.value,last.date,last.close,selected);
  if(path.length){

  const chart=el(area,'div');chart.className='risk-chart';
  plot(chart,{'실제':[last.close],'모델 추정':[last.close,...path.map(p=>p.close)]},[last.date,...path.map(p=>'+'+p.session+'거래일')],[],{reference:0,legendLabels:[last.date+' 실제 '+fmt(last.close)]});
  el(fold(chart,last.date+' · 보고값 출처와 전망 기준'),'small',last.date+' · Yahoo Finance 보고 · '+periodLabel(market.horizon)+' 전망 '+fmt(path.at(-1).close)+' 추정');
  }
  if(coverage?.publicationDay)el(area,'small','제안 v'+currentVersions[market.model]+' · '+coverage.publicationDay+' 게시 · '+(coverage.adjustment?'당일 검토 신호 포함':'새 종가에 대응하는 이력만 사용 · 이전 검토 신호 제외'));
  if(market.model==='rollingRelease'&&path.length){
   const timing=releaseDelay(rows,items,coverage,path);
   if(timing){
    coverage.timing=timing;
    const panel=fold(area,'제안 v39 · 발표 대응일과 다음 거래일 비교');
    el(panel,'small',last.date+' 기준 · Yahoo Finance 보고 · 최근 25거래일 중 같은 발표 '+timing.events.length+'일과 공통 비교일 '+timing.controls.length+'일입니다. 다음 거래일이 다른 발표와 겹치거나 대조되지 않는 날은 뺐습니다.');
    el(panel,'small','기존 발표 조정을 각각 대체합니다. 두 지수와 10년물 방향, 비교일 대비 변동폭, 업종과 대표 종목이 뒷받침하지 않으면 반영 비중은 0입니다.');
    const {immediate:a,delayed:b}=timing;
    timing.events.forEach((events,i)=>{
     const x=a.observations[i],y=b.observations[i];
     const line=fold(panel,x.date+' → '+y.date+' · '+events.flatMap(e=>e.ids).map(id=>trackerDefinitions.find(r=>r.id===id)?.label??id).join(' · '));
     for(const e of events)el(line,'a',e.source+' · 기준 '+e.period+' · 발표 '+e.date).href=e.url;
     for(const v of [x,y])el(line,'p',v.date+' · '+ticker.value+' '+fmt(v.change)+'% · 동반 지수 '+fmt(v.peerChange)+'% · 10년물 '+fmt(v.bp)+'bp · 반영 비중 '+fmt(100*v.weight)+'%');
    });
    if(timing.skipped.length)el(panel,'small','비교 제외 '+timing.skipped.join(', '));
    for(const i of [0,4,9])el(panel,'p','+'+(i+1)+'거래일 추정 · 대응일 기준 '+fmt(a.closes[i])+' · 다음 날 기준 '+fmt(b.closes[i]));
   }
  }
  if(pair){
   const panel=fold(area,'제안 v122 · 47개 지표의 공개 모델 공통 가정');
   panel.addEventListener('toggle',()=>{
    if(!panel.open||panel.querySelector('p'))return;
    const symbol=ticker.value==='NDX'?'SPX':'NDX',other=market.indices.get(symbol);
    const end=other?.at(-1);
    const peer=end&&publicPair(symbol,end.date,end.close,forecast(other,market.model,items,false,market.horizon));
    const shared=peer&&sharedAssumptions([pair,peer]);
    if(!shared)return el(panel,'p','동일 기준일과 지표 구성을 갖춘 두 지수 전망 대기');
    for(const line of publicPairText(shared))el(panel,'p',line);
   });
  }
  const sourceGroup=fold(area,'제안 · 선행 P/E, 반도체, CDX 출처 대조');
  const history=valuationHistory(Date.now());
  if(history){
   const view=fold(sourceGroup,'제안 v142 · 나스닥100과 S&P 500 선행 P/E 과거 자료');
   el(view,'small','1.5 B567 · 출처마다 산식이 달라 합산하거나 일별 입력으로 연결하지 않습니다.');
   for(const r of history.rows){
    el(view,'p',r.text);
    el(view,'a',r.source).href=r.url;
   }
   el(view,'p','Boyce 혼합 NTM 기준 · 나스닥100 10/6 대비 11월 차이 '+history.change.toFixed(1)+'배 · 11월 S&P 500 대비 +'+history.premium.toFixed(1)+'배(계산 추정)');
  }
  const references=valuationReferences(Date.now());
  if(references.length){
   const panel=fold(sourceGroup,'제안 v146 · SOX·S&P 500 선행 P/E 출처 비교');
   el(panel,'small','1.5 B573 · 기준일과 발행일, 집계 방식이 달라 일별 전망에 합산하지 않습니다.');
   for(const r of references){
    el(panel,'p',r.text);
    el(panel,'a','출처 보기').href=r.url;
   }
  }
  function consolidatedInventory(panel,name){
   const company=SUPPLIER_INVENTORY.find(r=>r.name===name);
   el(panel,'p','연결 전체 순재고 장부금액 · '+company.unit+' · '+company.kind+' · '+company.rows.map(r=>r.date+' '+fmt(r.total)).join(' → '));
   el(panel,'small','제품별 수량이나 재고 일수가 아니며 모델 계산에서 제외합니다.');
   for(const source of company.sources)el(el(panel,'p'),'a',source.label).href=source.url;
  }
  const filing=inventoryFiling(Date.now());
  if(filing){
   const panel=fold(sourceGroup,'제안 v156 · SK하이닉스 재고 공시 대조');
   el(panel,'p',filing.text);
   el(panel,'p',filing.amounts);
   el(panel,'small',filing.limit);
   el(panel,'a','SEC 공시 원문').href=filing.url;
   el(panel,'a',' 제출일 확인').href=filing.index;
   const table=el(panel,'table');
   table.className='inventory-breakdown';
   el(table,'caption','분기말 연결 재고 내역 (보고 · 백만원)');
   const head=el(el(table,'thead'),'tr');
   for(const label of ['기준일','완제품','재공품'])el(head,'th',label).scope='col';
   const body=el(table,'tbody');
   for(const row of filing.company.rows){
    const line=el(body,'tr');
    el(line,'th',row.date).scope='row';
    el(line,'td',fmt(row.finished));
    el(line,'td',fmt(row.wip));
   }
   consolidatedInventory(panel,filing.company.name);
  }
  const ndxScope=ndxReportScope(Date.now());
  if(ndxScope){
   const panel=fold(sourceGroup,'제안 v177 · 나스닥100 선행 배수와 순이익률 대조');
   el(panel,'a',ndxScope.source).href=ndxScope.url;
   el(panel,'p',ndxScope.text);
   for(const excluded of [ndxExclusion(),ndxConstituents(),ndxLevelOutlook()]){
    if(!excluded)continue;
    el(panel,"a",excluded.source).href=excluded.url;
    el(panel,"p",excluded.text);
   }
  }
  const stack=hbmStackReference(Date.now());
  if(stack){
   const panel=fold(sourceGroup,"제안 v192 · HBM 규격별 모델 추정과 계약가격");
   el(panel,"a",stack.source).href=stack.url;
   el(panel,"p",stack.text);
  }
  const disclosure=hbmDisclosure(Date.now());
  if(disclosure){
   const panel=fold(sourceGroup,'제안 v173 · HBM 개별 계약가격 공개 범위');
   for(const r of disclosure){
    el(panel,'a','SK하이닉스 실적 통화 전사 · '+r.date+' 보고').href=r.url;
    el(panel,'p',r.text);
   }
   el(panel,'small','통화일과 계약일은 구분합니다. 해당 공급사의 비공개 답변으로 전체 시장 자료의 확보 가능성이나 유료 구매 필요 여부를 판단하지 않습니다.');
  }
  const clearingNote=settlementReference(Date.now());
  if(clearingNote){
   const panel=fold(sourceGroup,"제안 v188 · CDX 청산가격과 거래 스프레드 구분");
   el(panel,"a",clearingNote.source).href=clearingNote.url;
   el(panel,"p",clearingNote.ig);
   el(panel,"p",clearingNote.hy);
  }
  const creditWeek=weeklyCreditReference(Date.now());
  if(creditWeek){
   const panel=fold(sourceGroup,'제안 v168 · CDX IG 주간 보고 대조');
   el(panel,'a',creditWeek.source).href=creditWeek.url;
   el(panel,'p',creditWeek.text);
  }
  const suppliers=supplierEvidence(Date.now());
  if(suppliers.length){
   const panel=fold(sourceGroup,'제안 v167 · Micron 재고와 NAND 자료 이용 조건');
   for(const item of suppliers){
    el(panel,'a',item.source).href=item.url;
    el(panel,'p',item.text);
    if(item.history){
     const history=fold(panel,'Micron 분기별 장부금액과 전사 재고회전일수(DIO)');
     for(const r of item.history){
      const line=el(history,'p',r.date+' · '+r.fiscal+' · 보고 ');
      el(line,'a',fmt(r.total)+'백만 USD ('+r.filed+' 제출)').href=r.url;
      el(line,'span',' · ');
      el(line,'a','전사 '+r.dio+'일 ('+r.dioPublished+' 발표)').href=r.dioUrl;
      if(r.dramDioUpperExclusive!=null)el(line,'span',' · DRAM '+r.dramDioUpperExclusive+'일 미만');
     }
    }
   }
  }
  const ds=samsungInventory(Date.now());
  if(ds){
   const panel=fold(sourceGroup,'제안 v160 · 삼성전자 DS 재고 공시 대조');
   el(panel,'p',ds.text);
   const chart=el(panel,'figure');
   chart.className='ds-inventory';
   el(chart,'figcaption','분기말 재고 장부금액(조 원) · 전분기 대비 '+(ds.changePct>0?'+':'')+ds.changePct.toFixed(2)+'% (계산)');
   const peak=Math.max(...ds.rows.map(r=>r.total));
   for(const r of ds.rows){
    const link=el(chart,'a');
    link.href=r.source;
    link.title=r.date+' 보고 · '+fmt(r.total)+'백만원 · 공시 원문';
    el(link,'span',r.date);
    const bar=el(link,'span');
    bar.style.width=100*r.total/peak+'%';
    el(link,'b',(r.total/1e6).toFixed(2));
   }
   el(panel,'p',ds.amounts);
   el(panel,'small',ds.limit);
   el(panel,'a','삼성전자 공시 원문').href=ds.url;
   el(panel,'a',' 공개일 확인').href=ds.index;
   consolidatedInventory(panel,'삼성전자');
  }
  const refs=memoryReferences(Date.now());
  if(refs){
   const panel=fold(sourceGroup,'제안 v136 · 메모리 고정거래가와 현물 방향 대조');
   for(const r of refs){
    el(panel,'p',r.text);
    el(panel,'a','보고 원문').href=r.url;
   }
   for(const line of contractComparison(coverage,path,Date.now())??[])el(panel,'p',line);
  }
  if(sourceGroup.childElementCount===1)sourceGroup.remove();
  if(coverage?.soxStudy){
   const panel=fold(area,'제안 v110 · SOX 선행 배수 방향 가정');
   for(const line of soxText(coverage.soxStudy,path))el(panel,'p',line);
   el(panel,'a','WTS 추정 인용 보도 원문').href=coverage.soxStudy.evidence.url;
  }
  const riskStudy=path.length&&releaseRisk(coverage?.events,last.date,last.close);
  if(riskStudy){
   const panel=fold(area,'제안 v102 · 발표일 변동 위험');
   for(const text of riskText(riskStudy))el(panel,'p',text);
   for(const day of riskStudy.observations){
    const row=fold(panel,day.date+' · 절대 변동 '+day.absolute[0].toFixed(3)+'%'+(day.joint?' · 세 항목 동시 초과':''));
    for(const e of day.events)el(row,'a',e.ids.map(id=>trackerDefinitions.find(t=>t.id===id)?.label??id).join(' · ')+' · '+e.source+' · '+riskPeriod(e)).href=e.url;
   }
   const detail=fold(panel,'제안 v103 · 발표 묶음별 제외 비교');
   el(detail,'small','해당 발표와 겹치는 거래일을 모두 빼고 나머지 3일 이상인 경우만 계산합니다. 비교일은 그대로 유지합니다.');
   for(const r of riskStudy.excluded)el(detail,'p',r.ids.map(id=>trackerDefinitions.find(t=>t.id===id)?.label??id).join(' · ')+' 제외 '+r.dates.length+'일 · 중앙값 '+r.median.toFixed(3)+'%');
  }
  ndxStudyPanel(area,ndxStudy(ticker.value,rows,{coverage,estimates:path}));
  oppositionPanel(area,coverage,path,last.close);
  calendarPanel(area,last.date);
  if(coverage?.cross&&path.length)disposeStudy=localMacroPanel(area,coverage,path,last,ticker.value);
  else publicAssumptions(area,coverage,path,last,ticker.value);
  if(coverage)intakePanel(area,last.date,coverage,!!path.length);
  const roles=modelRoles(ticker.value,market.model,selected);
  const routes=coverage??{used:[],excluded:roles,roles};
  disposeRoutes=inputRoutePanel(area,routes,!!path.length,ticker.value,last.date,models[market.model],market,selected.cases,previousSessions(rows),shortcut,routeView);
  retainedPanel(area,last.date,ticker.value);
  if(market.publication){
   const check=fold(area,'제안 v150 · 후속 게시본 확인');
   for(const line of publicationNotes(market.indices,market.publication,new Date()))el(check,'p',line);
  }
  if(coverage?.hold)return el(area,'p',coverage.hold);
  if(coverage){
   const inputs=fold(area,'트래커 입력 '+coverage.used.length+'/47 · 1.5 자료');
   crossPanel(inputs,coverage.cross);
   const dram=coverage.used.find(r=>r.confirmation?.pairs);
   if(dram&&path.length){
    const view=fold(inputs,'제안 v99 · DRAM 현물 호가 두 기간 대조');
    el(view,'small',dram.description+' · USD/chip 보고 호가 · 기존 신호 강도 상한 '+fmt(dram.strength*100)+'%');
    for(const p of dram.confirmation.pairs)el(view,'p',p.sku+' · '+p.previous+' → '+p.value+' · 두 시점 변화 '+fmt(p.change)+'% · 최신 세션 '+fmt(p.move)+'%');
    el(view,'a','12/14 보도').href=dram.secondUrl;
    el(view,'a','12/29 현물 게시판').href=dram.url;
   }
   if(coverage.used.some(r=>r.id==='cdx_ig')){
    const note=fold(inputs,'제안 · CDX 과거 도표 대조');
    el(note,'p','2026-11-24 기준 IG 64bp · HY 378bp 추정. 1.5 B292가 확인한 iRates 기반 도표 판독값으로 날짜 ±1일, 수치 ±0.10bp 오차가 있습니다. 같은 계열의 구판이므로 현재 호가나 추가 모델 입력으로 쓰지 않습니다.');
    el(note,'a','National Bank Investments · 2026년 12월 차트 29 →').href='https://resources.nbinvestments.ca/cio-office/asset-allocation-strategy-december-2026';
   }
   if(coverage.events)releasePanel(inputs,coverage.events.sessions,coverage.events.factors.at(-1),'',coverage.events.policy,coverage.events.other,coverage.events.omitted,coverage.events.buffer);
   if(coverage.rolling)el(inputs,'p','제안 · 과거 구간의 거리와 전체 거리 중앙값을 비교해 가까운 사례에 더 큰 비중을 둡니다. '+(coverage.rolling==='history'?'이번 게시일은 이력만 사용하며 이전 검토판의 신호는 제외했습니다.':'이력과 동일 검토판의 현재 신호를 함께 사용했습니다.'));
   if(coverage.balanced)el(inputs,'p','제안 · 과거 비교 '+coverage.groups+'개 축 동일 비중 · 환율은 연준 H.10만 사용');
   if(coverage.agreement)el(inputs,'p','제안 · 상승·하락 사례의 가중 비중 차이로 일별 전망 폭을 조정합니다. 1차 계산에서 마지막 날 중앙값 변동폭의 '+fmt(coverage.agreement.at(-1)*100)+'%를 반영했습니다.');
   if(coverage.adjustment){
    if(coverage.used.some(r=>r.id==='cdx_ig'))el(inputs,'p','제안 · VIX와 IG·HY 표본을 한 묶음에서 같은 비중으로 계산합니다. 스프레드 확대는 하락, 축소는 상승, 표시값이 같으면 중립입니다. 소수점 정밀도와 계약 버전 차이에 유의하세요. 12월 29일 확인한 완료 세션이며 정확한 게시 시각은 미확인입니다.');
    if(coverage.used.some(v=>v.mix))el(inputs,'p','제안 · HBM 혼합 평균판매가격 전망은 메모리 묶음에서 방향 한 표로만 사용합니다. 상승률 크기를 지수에 곱하지 않으며 동일 규격 계약단가는 미확보입니다.');
    const spot=coverage.used.some(v=>v.id==='dram_price'&&!v.estimated);
    if(coverage.used.some(v=>v.id==='fear_greed'&&v.currentOnly))el(inputs,'p','제안 · CNN 주식 심리와 Alternative.me 가상자산 심리의 변화 방향에 각각 절반의 비중을 둡니다. 같은 방향이어도 심리 묶음의 비중은 유지합니다.');
    if(spot)el(inputs,'p','제안 · DRAM은 같은 세션에서 상승·하락 품목 수를 비교합니다. NAND는 계약가격 전망을 유지합니다. 연말 수급 전망은 첫 거래일에만 반영합니다.');
    if(coverage.used.some(v=>v.partial))el(inputs,'p','제안 · 나스닥100 분기 EPS 성장률의 가속·둔화만 부분 활용합니다. 두 지수에 공통 적용하며 S&P 500 연간 이익 신호와 한 묶음에서 같은 비중을 둡니다.');
    el(inputs,'p','제안 · '+coverage.adjustment.reviewed+' 검토판. 지수 3종의 월간 상승, 지급준비금 증가·TGA 감소, VIX 하락을 상승 신호로 봅니다. '+(coverage.adjustment.additional>=11?'심리와 메모리 신호를 반영하고 첫 거래일에만 연말 수급 전망을 더합니다. 각 거래일에 사용한':coverage.adjustment.additional===7?'CNN 지수 2차 자료 세 판본의 일치 방향을 별도로 반영합니다. 네':'세')+' 묶음의 반대 신호 비율을 평균해 그 절반만큼 v3 변동폭을 줄입니다.');
    if(coverage.adjustment.additional>=14)el(inputs,'p','제안 · 전년 연간 금액을 넘은 개인 누적 순매수와 FINRA 월말 차변잔고 증가를 상승 신호로 가정합니다. 한 묶음에서 두 방향을 같은 비중으로 반영하며 연준 분기 대안값은 제외합니다.');
    if(coverage.adjustment.additional===13)el(inputs,'p','제안 · 개인 누적 순매수 추정이 전년 연간 금액을 넘은 경우에만 별도 상승 신호로 봅니다. 다른 기간의 주간 유입액과 합산하지 않습니다.');
    if(coverage.adjustment.additional>=12)el(inputs,'p','제안 · 미국 기업이익을 별도 묶음으로 둡니다. 양의 순이익률 전망에서 이익 성장률이 양수이고 매출 성장률을 넘으면 상승, 음수이고 매출 성장률보다 낮으면 하락, 그 외에는 중립입니다.');
    if(!spot&&coverage.adjustment.additional>=11)el(inputs,'p','제안 · 수급·메모리 전망 4개는 일별 실측과 구분합니다. 계약가격 상승과 매수 전망을 상승 신호로 가정합니다. 연기금과 글로벌 기관은 표본이 겹쳐 한 묶음으로 두고 금액은 더하지 않습니다.');
    el(inputs,'p','마지막 날 '+(coverage.rolling?'거리 가중 후':'v3')+' 변동폭의 '+fmt(coverage.adjustment.factors.at(-1)*100)+'% 유지 · 아래 현재 신호는 과거 사례에 소급하지 않습니다.');
   }
   for(const v of coverage.used){
    const summary=v.currentOnly?v.description+' · '+(v.sign>0?'상승':v.sign<0?'하락':'중립')+' 신호':'비교 '+v.comparable+'건';
    const line=el(inputs,'p',v.label+' · '+(v.reportEstimate?'누적 추정':v.fieldLabels?v.fieldLabels.join(' / '):publicValue(v)||v.fields.map(fmt).join(v.scenario?' ~ ':' / ')+' '+v.unit)+' · '+(v.reportEstimate||v.mix?'보도일 '+v.date:v.scenario?(v.date.length===7?'발표월 ':'발표일 ')+v.date:v.previousDate?v.previousDate+' → '+v.date:'기준일 '+v.date)+' · '+v.source+' · '+(v.estimated?'추정':'보고')+' · '+summary);
    if(v.currentOnly){
     const link=el(line,'a',' 원천 →');
     link.href=v.url;link.target='_blank';link.rel='noopener noreferrer';
    }
   }
   const reasons=new Map();
   for(const {reason} of coverage.excluded)reasons.set(reason,(reasons.get(reason)||0)+1);
   for(const [reason,n] of reasons)el(inputs,'p',(reason==='이력 없음'?'공개 모델 비교용 수치 이력 없음':reason)+' '+n+'개');
   for(const r of [settlement,igSettlement]){
    if(!coverage.excluded.some(v=>v.id===r.id))continue;
    el(inputs,'p',r.instrument+' · '+r.asOf+' 정산가격 '+r.value+' '+r.unit+'('+r.kind+') · '+r.published+' 게시 · 만기 '+r.maturity+' · 거래 표본 스프레드(bp)로 환산하지 않고 모델에서 제외');
    const link=el(inputs,'a',r.source+' 정산자료 →');
    link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';
   }
  }
  if(!path.length)return el(area,'p','전망 근거가 부족합니다.');
  const direction=Math.sign(path.at(-1).close-last.close);
  const own=selected.cases.map(c=>({date:c.end,change:c.forwardReturnPct}));
  const downs=own.filter(m=>m.change<0);
  const event=publishedNews.find(r=>r.marketDay===last.date);
  if(event){
   const link=el(area,'a',event.source+' · '+event.title+' (관련 보도) →');
   link.href=briefingLink(event.marketDay);
  }
  el(area,'h2','하락 사례 '+downs.length+' / '+own.length);
  if(!own.length)el(area,'p','비교 가능한 과거 지수 사례가 없어 위험 비율과 최저 수익률을 보류합니다.');
  else{
  el(area,'p','위험 수준(제안) · 하락 사례 비율 '+fmt(100*downs.length/own.length)+'% · 과거 관측 빈도');
  el(area,'p','주요 위험 · 유사 구간 이후 최저 수익률 '+fmt(Math.min(...own.map(v=>v.change)))+'%');
  }
  function group(title,cases){
   const against=cases.filter(m=>Math.sign(m.change)===-direction&&direction!==0);
   const same=cases.filter(m=>Math.sign(m.change)===direction);
   const box=fold(area,title+' · 일치 '+same.length+' · 반대 '+against.length);
   for(const m of cases)el(box,'p',m.date+' → '+fmt(m.change)+'% · '+(against.includes(m)?'반대 신호':same.includes(m)?'일치':'중립'));
  }
  group('지수 움직임 · 모델 입력',own);
  el(area,'h2','지표 움직임 · 보조 근거(제안)');
  el(area,'small','1.5 트래커 유사 구간 이후 같은 지수의 수익률입니다. 아래 사례 비교는 별도 보조 분석입니다.');
  let count=0;
  for(const item of items.values()){
   if(item.binding.route!=='market-trends'||item.status!=='정상')continue;
   const history=item.rows.filter(r=>r.date<=last.date).map(r=>({date:r.date,close:r.value,breakBefore:r.breakBefore}));
   if(history.length<50||history.some(r=>!(r.close>0))||history.at(-1).date!==last.date)continue;
   const cases=evidence(history,rows,last.date,market.horizon);
   if(!cases.length)continue;
   count++;
   group(item.label+' '+fmt(history.at(-1).close)+' '+item.unit,cases);
  }
  if(!count)el(area,'p','동일 기준일의 지표 유사 사례 확인 대기');
  el(area,'a','이벤트·알림 근거 →').href='phase25.html#14';
 }
 market.onSelection=ticker.onchange=show;show();root.append(notes);archivePanel(root,market);
 watchModel(market.model,show);
}

function archivePanel(root,market){
 const box=fold(root,'본인 1.5 보관 이력 대조 · 제안');
 el(box,'p','기존 로그인으로 저장 자료만 읽습니다. 검증된 지수 종가 원본이 있으면 축별 균형 v2와 비교합니다. v5~v22·v24~v27 검토판과 일치하면 신용·자금 흐름을 추가 계산합니다. 개인 분석은 저장하거나 발행하지 않습니다.');
 const button=el(box,'button','본인 보관 자료 읽기');
 const output=el(box,'div');
 output.setAttribute('aria-live','polite');
 const resume=el(box,'button','미완료 경로만 다시 읽기');
 resume.hidden=true;
 let epoch=0,ticket;
 function clear(){epoch++;ticket=null;resume.hidden=true;output.replaceChildren();button.disabled=false;}
 watchModel(market.model,clear);
 box.ontoggle=()=>{if(!box.open)clear();};
 window.addEventListener('storage',e=>{if([null,AUTH_STORAGE,CONFIG_STORAGE].includes(e.key))clear();});
 window.addEventListener('pagehide',clear);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
 button.onclick=()=>load();
 resume.onclick=()=>load(ticket);
 async function load(previous){
  clear();
  const token=epoch,current=()=>token===epoch&&!document.hidden&&box.open&&box.isConnected;
  button.disabled=true;
  output.textContent='보관 자료 확인 중…';
  try{
   const client=await existingM2Client();
   const {archiveAudit}=await import('./archive-audit.mjs');
   const citations=document.createDocumentFragment();
   const {walk,outcomes,reportStudy,credit,intake,counts:c,groups,comparison,coverage,references,updates,risk,session,heldReview,operations,bitcoin,timeline,revisions,weekly,bridge,extensions,pool}=await archiveAudit(client,current,market,(hbm,fed)=>ownerCitations(citations,hbm,fed),previous,(handle,n)=>{
    ticket=handle;
    resume.textContent='미완료 경로 '+n+'개만 다시 읽기';
   });
   if(!current())return;
   output.textContent=c?'복원 '+c.total+'개 · 부분 '+c.partial+'개 · 실패 '+c.failed+'개 · 모델 제한 '+c.limited+'개':'저장 지표 확인 불가';
   output.append(citations);
   if(c?.policy)el(output,'small','제안 v328 · 연준 FOMC 보고 · 정책금리 변경 효력일 '+c.policy.start+' ~ '+c.policy.end+' · 기존 공개 표본과 개인 보관본 연결 · 이후 금리 유지 여부는 별도 확인');
   if(credit.length){
    const detail=fold(output,'제안 v187 · CDX 공개 입력과 보관 수치 대조');
    el(detail,'small','같은 출처·기준일의 bp 수치를 대조합니다. 차이가 있어도 보관값으로 교체하지 않습니다. 계약 판본이나 집계 시각의 일치는 미확인입니다.');
    for(const r of credit){
     const label=r.id==='cdx_ig'?'IG 거래 중앙값':'HY 등가 스프레드';
     el(detail,'a','irates.today · '+label+' '+r.kind).href=r.url;
     el(detail,'p',r.matches.map((v,i)=>(i?r.date:r.previous)+' · '+(v===null?'미확인':v?'수치 일치':'수치 차이')).join(' / '));
     if(r.basis){
      const b=r.basis;
      el(detail,'small','제안 v207 · '+r.date+' 집계 '+b.prints+'건 · 만기 '+b.maturity+' · 보관본과 집계 기준 '+(b.matched===null?'미확인':b.matched?'일치':'차이'));
     }
     if(r.rounding!=null)el(detail,'small','제안 v193 · 12월 24일 IG를 0.1bp 단위로 반올림하면 '+(r.rounding?'표시값이 일치합니다.':'여전히 차이가 있습니다.')+' 원자료와 모델 입력은 유지합니다.');
     el(detail,'small','해당 공개 신호만 제외한 추정 변화 · +1 / +5 / +10거래일 (포인트)');
     for(const e of r.effects)el(detail,'small',e.symbol+' · '+e.delta.map(v=>v.toFixed(4)).join(' / '));
    }
   }
   if(intake){
    const detail=fold(output,'제안 v183 · 본인 보관 자료 대조 '+intake.matched+'/'+intake.rows.length+'개');
    el(detail,'small','신규·보강 기록과 본인 자료의 지표·기준일·출처가 일치하는지 확인합니다. 일치해도 전체 이력의 완전성이나 모델 사용을 보장하지 않습니다.');
    for(const r of intake.rows)el(detail,'p',r.label+' · '+r.date+' · '+r.kind+' · '+(r.matched?'일치':'미확인')+(receiptStatus(r)?' · '+receiptStatus(r):''));
   }
   for(const r of coverage){
    const matched=session.find(v=>v.symbol===r.symbol);
    const counts=matched?' · 개인 비교 전용 '+matched.personal+'개 · 양쪽 보류 '+matched.held+'개':' · 별도 과거 비교 '+r.personal+'개 · 보류 '+r.held+'개';
    el(output,'p',r.symbol+' · '+r.date+' · '+r.version+' 입력 '+r.used+'/47'+counts);
   }
   if(risk){
    const study=fold(output,'개인 비교 '+risk.total+'/47 · '+risk.version+' 조건별 조정 제안');
    el(study,'p','아래 신호 중 전망과 반대인 비율의 ¼만큼 '+risk.version+' 변동폭을 줄입니다. 한 거래일 전 OAS 축소와 ETF 순유입을 상승 신호로 봅니다. 트래커 원본과의 일치는 미확인입니다.');
    if(risk.priorTotal<risk.total)el(study,'p','중기 비교 '+(risk.total-risk.priorTotal)+'개 추가 · 각 원천 기간의 방향만 사용합니다. 일별 가격과 구분하며 발행·저장하지 않습니다.');
    for(const v of risk.signals){
     const line=el(study,'p',[v.description,(v.previousDate?v.previousDate+' → ':'')+v.date,v.source,v.classification,
      v.sign>0?'상승 신호':v.sign<0?'하락 신호':'중립'].join(' · '));
     for(const url of [v.url,v.secondUrl].filter(Boolean)){
      const link=el(line,'a',url===v.url?' 원천 →':' 대조판 →');link.href=url;link.target='_blank';link.rel='noopener noreferrer';
     }
    }
    for(const r of risk.results){
     el(study,'p',r.symbol+' · '+r.date+' · '+r.path.length+'거래일 후 추정 · '+risk.version+' '+fmt(r.path.at(-1))+' → 개인 비교 '+fmt(r.adjusted.at(-1)));
     if(risk.priorTotal<risk.total)el(study,'small','중기 비교 전 '+risk.priorTotal+'개 '+fmt(r.prior.at(-1))+' → 반영 후 '+risk.total+'개 '+fmt(r.adjusted.at(-1)));
     const changed=r.path.flatMap((v,i)=>r.adjusted[i]===v?[]:['+'+(i+1)+'일 '+fmt(v)+' → '+fmt(r.adjusted[i])]);
     el(study,'small',changed.length?'달라진 추정값 · '+changed.join(' · '):'전망 경로 동일');
     const chart=el(study,'div');
     const draw=()=>plot(chart,{[risk.version+' 추정']:[r.base,...r.path],'개인 비교 추정':[r.base,...r.adjusted]},[r.date,...r.path.map((_,i)=>'+'+(i+1))]);
     study.addEventListener('toggle',()=>{if(study.open)draw();},{once:true});
    }
    macroPanel(study,risk,session,current,heldReview,weekly);
    heldPanel(study,session,risk.results,[],undefined,risk,heldReview,weekly);
   }else el(output,'p','신용·자금 흐름 비교 보류 · 같은 검토판의 모델(v5~v22·v24~v27·v29·v31~v32·v43·v47·v52·v54·v59·v63·v67·v73·v79·v86·v90·v99·v118·v132)과 두 원본이 필요합니다.');
    if(bridge)bridgePanel(output,bridge,weekly,extensions,pool);
    if(reportStudy)reportPanel(output,reportStudy);
    if(outcomes)ownerOutcomePanel(output,outcomes);
    if(walk)walkPanel(output,walk,market,current);
    if(weekly){
     const view=fold(output,'제안 v129 · 보관 6개 조건과 두 지수의 같은 주 흐름');
     el(view,'p','기준 주 '+weekly.start+' ~ '+weekly.end+' · 비교 '+weekly.first+' ~ '+weekly.through+' 중 '+weekly.n+'주 · 수요일 종가 기준');
     el(view,'small','뉴욕연준의 역레포·레포 낙찰액과 SOFR, 연준 보유 국채, BTC의 주간 증감 방향 및 최근 28일 내 목표금리 효력일 기록 유무를 비교합니다. 낙찰액은 시험 포함 대안 자료로 잔액·정례 사용액과 구분합니다. '+(c?.policy?'공개 시작 기준행은 변경 건수에서 제외합니다. 마지막 효력일 이후 기록이 없어도 동결을 뜻하지 않습니다.':'목표금리가 부분 복원돼 기록이 없어도 동결을 뜻하지 않습니다.'));
     el(view,'small','1.5 보관 보고 자료 · 연준·뉴욕연준·Coin Metrics · 지수는 Yahoo Finance 보고 종가. 관측일 기준으로 발표 시각과 다릅니다. 같은 주 수익률의 산술평균이며 미래 성과 추정에 사용하지 않습니다.');
     el(view,'small',BTC_ALTERNATIVE+' · '+BTC_NOTICE);
     el(view,'a','Coin Metrics 이용 조건').href=BTC_RIGHTS;
     if(!weekly.groups.some(r=>r.matches===6))el(view,'p','여섯 조건이 모두 일치한 과거 주가 없습니다.');
     const counts=fold(view,'제안 v137 · 다섯 지표의 주간 방향 분포');
     el(counts,'small','역레포·레포 낙찰액 감소, SOFR 하락, 연준 보유 국채 증가를 각각 상승 요인으로 가정하고 반대는 하락 요인으로 둡니다. 보합은 중립입니다. BTC는 별도 집계합니다.');
     for(const flag of [0,1]){
      const rows=weekly.profiles.filter(p=>p.policy===flag);
      if(!rows.length)continue;
      const sum=filter=>rows.reduce((n,p)=>n+(filter(p)?p.n:0),0);
      el(counts,'p','28일 내 목표금리 효력일 기록 '+(flag?'있음':'없음')+' · '+sum(()=>true)+'주');
      el(counts,'small','유동성 상승 요인 우세 '+sum(p=>p.up>p.down)+'주 · 하락 우세 '+sum(p=>p.down>p.up)+'주 · 동률 '+sum(p=>p.down===p.up)+'주');
      el(counts,'small','BTC 상승 '+sum(p=>p.btc>0)+'주 · 하락 '+sum(p=>p.btc<0)+'주 · 보합 '+sum(p=>!p.btc)+'주');
     }
     for(const r of weekly.groups){
      el(view,'p',r.matches+'개 일치 · '+r.n+'주 중 동반 상승 '+r.up+'주, 동반 하락 '+r.down+'주, 나머지 '+(r.n-r.up-r.down)+'주');
      el(view,'small','주간 평균 · 나스닥100 '+r.ndx.toFixed(2)+'% · S&P 500 '+r.spx.toFixed(2)+'%');
     }
    }
   if(heldReview.length){
    if(timeline)timelinePanel(output,timeline);
    const held=fold(output,(session.length?'양쪽 보류 ':'공개 모델 수치 미사용 ')+heldReview.length+'개 · 보관 판본 확인');
    el(held,'small','기존 계정 보관본 기준입니다. 수집일은 UTC로 표시하고 공식 발표 일정과 저장판의 발표일을 구분합니다. 날짜 일치만으로 최초 발표 수치나 모델 사용 여부를 확정하지 않습니다.');
    el(held,'small','직전 대비 등락은 본인 보관 자료의 변화입니다. CPI·PPI는 비조정 지수, PCE는 계절조정 지수 수준입니다. 시장 방향 가정과 전망에는 자동 반영하지 않습니다.');
    if(bitcoin){
     const view=fold(held,'제안 v51 · 비트코인 기준가격과 미국 현물 ETF 순유입');
     const flow=risk.signals.find(s=>s.id==='btc_etf');
     el(view,'p',bitcoin.first+' ~ '+bitcoin.last+' · 공통 '+bitcoin.count+'일 · 보고 기준가격의 전일 대비 방향');
     el(view,'small',BTC_ALTERNATIVE+' · '+BTC_NOTICE);
     el(view,'a','Coin Metrics 이용조건 →').href=BTC_RIGHTS;
     el(view,'a',flow.source+' · '+flow.classification+' →').href=flow.url;
     for(const [name,v] of [['순유입',bitcoin.inflow],['순유출',bitcoin.outflow]])
      el(view,'p',name+' · 상승 '+v.up+'일 · 하락 '+v.down+'일 · 보합 '+v.flat+'일');
     el(view,'small','미국 거래일과 같은 날짜의 UTC 일말 가격을 대조합니다. 측정 시각이 다르며 선후 관계나 예측력은 확인되지 않았습니다. 개인 조회 전용입니다.');
    }
    if(revisions?.length){
     const view=fold(held,'제안 v72 · 연준 M2 보관 발표판 대조 '+revisions.length+'회');
     el(view,'small','Federal Reserve Board H.6 계절조정 보고 · 직전 보관판과 겹치는 월의 수정 건수입니다. 2026년 7월 이후 같은 정의의 전월비 방향만 비교하며 최초 발표판으로 간주하지 않습니다. 본인 조회 전용입니다.');
     for(const t of [...revisions].reverse()){
      const panel=fold(view,t.prior+' → '+t.date+' 발표');
      el(panel,'p',t.first+' ~ '+t.last+' 기준 · 상향 '+t.raised+' · 하향 '+t.lowered+' · 동일 '+t.unchanged+'개월');
      if(t.compared)el(panel,'small','전월비 방향 변경 '+t.changed+' / '+t.compared+'회');
      el(panel,'small',t.url).style.overflowWrap='anywhere';
     }
    }
    if(operations){
     const o=operations;
     const panel=fold(held,'제안 · 뉴욕연준 익일물 낙찰 기록 비교');
     el(panel,'p','뉴욕연준 보고 · '+o.first+' ~ '+o.last+' · 최근 SOFR 관측일 중 공통 '+o.common+'일 · 미대조 '+o.missing+'일');
     el(panel,'p','양쪽 낙찰 '+o.both+'일 · 역레포만 '+o.reverseOnly+'일 · 레포만 '+o.repoOnly+'일 · 모두 0인 날 '+o.zero+'일');
     const comparison=fold(panel,'제안 v42 · 낙찰 유형별 SOFR 변화');
     el(comparison,'small','직전 공통 관측일 대비 보고 금리 변화입니다. 누락·단절 구간을 제외하며 인과관계나 전망으로 해석하지 않습니다.');
     o.byOperation.forEach(({up,down,flat},i)=>{
      if(up+down+flat)el(comparison,'p',['모두 0','역레포만','레포만','양쪽 낙찰'][i]+' · 상승 '+up+'일 · 하락 '+down+'일 · 보합 '+flat+'일');
     });
     el(panel,'small','시험 거래를 포함한 국채 담보 역레포와 전체 익일물 레포 낙찰액 기준입니다. ON RRP 잔액이나 정례 SRF 사용액으로 환산하지 않습니다. 본인 조회 전용입니다.');
    }
    const prices=heldReview.filter(r=>r.inflation);
    if(prices.length){
     const rates=fold(held,'제안 · 물가상승률 변화 '+prices.length+'개');
     el(rates,'small','직전 월에 계산한 상승률과 비교합니다. 전월비와 3개월 연율은 계절조정 지수 기준입니다. 연속 관측이 부족한 항목은 보류합니다. 전망과 발행 기록에는 사용하지 않습니다.');
     const pairs=inflationPairs(prices);
     if(pairs.length){
      const history=fold(rates,'제안 v55 · 전체·근원 물가 12개월 대조');
      el(history,'small','보관 보고 지수로 계산한 상승률의 전월 대비 방향입니다. 최초 발표치와 다를 수 있으며 누락 월은 보간하지 않습니다.');
      for(const t of pairs){
       const comparison=priceAlignment(prices,t);
       if(!comparison)continue;
       const detail=fold(history,[t.family.toUpperCase(),t.source,comparison.start+' ~ '+t.period,t.alternative?'대안 정의':'보고 기준'].join(' · '));
       for(const [key,c] of Object.entries(comparison.counts)){
        const label={mom:'전월비',annual:'3개월 연율',yoy:'전년비('+t.basis+')'}[key];
        el(detail,'p',label+' · 동반 상승 '+c.up+' · 동반 하락 '+c.down+' · 동반 보합 '+c.flat+' · 방향 차이 '+c.different+' · 보류 '+c.missing+'개월');
       }
      }
      const view=fold(rates,'제안 v41 · 전체와 근원 상승률의 방향 비교');
      for(const t of pairs){
       el(view,'p',t.family.toUpperCase()+' · '+t.period+' · '+t.source+' · 보고 지수 기준 계산'+(t.alternative?' · 대안 정의 포함':''));
       el(view,'small','전월비 '+t.mom+' · 3개월 연율 '+t.annual+' · 전년비 ('+t.basis+') '+t.yoy);
      }
     }
     for(const {label,source,classification,inflation:t} of prices){
      el(rates,'p',label+' · '+t.period+' · '+source+' · '+classification);
      el(rates,'small','전년비 ('+t.basis+') '+(t.yoy??'보류')+' · 전월비 '+(t.mom??'보류')+' · 3개월 연율 '+(t.annual??'보류'));
     }
    }
    const trends=heldReview.filter(r=>r.trend);
    if(trends.length){
     const detail=fold(held,'제안 · 보관 이력의 기간별 방향 '+trends.length+'개');
     el(detail,'small','구간 처음과 끝의 변화, 구간 내 직전 관측 대비 횟수입니다. 대안 정의는 별도 표시하며 발행·성과·방향 가정에 사용하지 않습니다.');
     for(const {label,source,classification,issues,trend:t} of trends){
      el(detail,'p',label+' · '+t.from+' → '+t.through+' · '+t.step+t.unit+'간 '+t.direction);
      el(detail,'small',source+' · '+classification+(issues.includes('대안 정의')?' · 대안 정의':'')+' · 상승 '+t.up+'회 · 보합 '+t.flat+'회 · 하락 '+t.down+'회');
     }
    }
    for(const r of heldReview){
     const last=r.latest;
     const line=el(held,'p',[r.label,r.source,r.classification,r.count+'건',last&&'기준 '+last.period,
      r.movement&&r.previous.period+' 대비 '+r.movement,last?.published&&'발표 '+last.published,collectionLabel(last),...r.issues].filter(Boolean).join(' · '));
     for(const {month,url,label,archiveDate} of r.editionLinks??[]){
      const link=el(line,'a',' · '+month+' · '+label+' (보관판 '+(archiveDate||'발표일 확인 필요')+') →');
      link.href=url;link.target='_blank';link.rel='noopener noreferrer';
     }
     if(r.release){
      const link=el(line,'a',' · '+r.release.kind+' '+r.release.date+' · '+r.release.state+' →');
      link.href=r.release.url;link.target='_blank';link.rel='noopener noreferrer';
     }
    }
   }
   if(updates.invalidRoutes)el(output,'small','후속 자료 '+updates.invalidRoutes+'개 경로에서 '+updates.rejected+'건이 검증을 통과하지 못했습니다. 확인된 행은 유지하며 미완료 경로만 다시 읽을 수 있습니다.');
   if(updates.brokenPages)el(output,'small','후속 자료 '+updates.brokenPages+'개 경로의 페이지 구성 또는 건수가 일치하지 않아 해당 경로 전체를 제외했습니다. 정상 경로는 유지합니다.');
   if(updates.historyFormat)el(output,'small','기본 이력의 파일 구성·판본 또는 내용 검증 실패. 해당 파일은 계산에서 제외했습니다. 확인된 후속 자료는 유지하고 미완료 경로만 다시 읽을 수 있습니다.');
   if(updates.denied||updates.historyDenied)el(output,'small','접근 제한 또는 요청 오류 · 기본 이력 '+Number(updates.historyDenied)+'개 · 후속 경로 '+updates.denied+'개. 자동 재조회하지 않습니다.');
   if(!updates.available||updates.rejected||updates.unavailable)el(output,'p','후속 이력 일부 확인 불가 · 누락분은 추정하지 않습니다.');
   if(references.length){
    const other=fold(output,'별도 참고 이력 '+references.length+'종 · 전망 입력 제외');
    const paired=earningsPairs(references);
    if(paired.length){
     const view=fold(other,'제안 v46 · 두 지수 전년 동기 실적 대조 '+paired.length+'분기');
     earningsPanel(view,earningsReturns(paired,market.indices));
     el(view,'small','현재 구성사 기준 보고 실적입니다. 지수별 표본이 다르며 전망치나 당시 구성사 실적과 구분합니다.');
     for(const r of references.filter(r=>r.history?.quarters))el(view,'small',r.source+' · '+r.kind);
     for(const {quarter,ndx,spx} of paired){
      el(view,'p',quarter+' · 매출 성장률 변화 / 순이익률 변화');
      el(view,'small','나스닥100 '+ndx.growth+' / '+ndx.margin+' · S&P 500 '+spx.growth+' / '+spx.margin);
     }
    }
    for(const r of references){
     const w=r.weeklyComparison;
     if(w){
      const panel=fold(other,'제안 · '+r.source+' · 수요일 잔액과 대조');
      el(panel,'p',w.first+' ~ '+w.last+' · 연준 H.4.1 보고 · 공통 '+w.count+'주');
      el(panel,'small','전주 대비 방향 일치 '+w.aligned+'회 · 반대 '+w.opposed+'회 · 보합 포함 '+w.flat+'회 · 연속 주만 비교하며 발행 모델에 사용하지 않습니다.');
     }
     const h=r.history;
     if(h){
      const panel=fold(other,'제안 · '+(h.changes?'목표금리 효력일별 방향':r.id==='nasdaq100_growth_margin'?'나스닥100 전년 동기 실적 비교':'S&P 500 전년 동기 실적 비교'));
      el(panel,'small',r.source+' · '+r.kind+' · '+h.from+' ~ '+h.through+' · 본인 조회 전용');
      if(h.changes){
       el(panel,'p','1.5의 FRED 일별 상·하한과 연준 변경 기록을 대조했습니다. 발표일과 효력일이 다를 수 있습니다. 기간 중 변경 '+h.changes.length+'회');
       if(h.context){
        const {from,through,count,bands}=h.context;
        el(panel,'p','제안 · 최근 변경 이후 SOFR·미국 2년물 공통 관측 '+count+'일 · '+from+' ~ '+through);
        el(panel,'small','효력일별 목표 범위와 각 보고 금리의 위치입니다. 경계값은 범위 안에 포함하며 빈 날짜는 채우지 않습니다. 두 금리 모두 연방기금 실효금리와 구분합니다.');
        bands.forEach((b,i)=>el(panel,'p',(i?'미국 2년물':'SOFR')+' · '+b.source+' · 하한 미만 '+b.below+'일 · 범위 안 '+b.inside+'일 · 상한 초과 '+b.above+'일'));
        latestRateComparison(panel,h.context);
       }
       if(h.windows.length){
        const view=fold(panel,'제안 v45 · 기준금리 변경 전후 대조 '+h.windows.length+'회');
        el(view,'small','FRED 목표범위와 뉴욕연준 SOFR·미 재무부 2년물 보고 금리의 공통 관측일을 효력일 전후로 10일씩 비교합니다. 각 기간의 목표범위를 적용합니다.');
        for(const w of h.windows){
         const item=fold(view,w.date+' 효력 · 변경 전 → 변경 후');
         el(item,'small',w.left.from+' ~ '+w.left.through+' → '+w.right.from+' ~ '+w.right.through);
         const counts=b=>[b.below,b.inside,b.above].join(' / ');
         w.left.bands.forEach((b,i)=>el(item,'p',(i?'미국 2년물':'SOFR')+' · 하한 미만 / 범위 안 / 상한 초과 일수 · '+counts(b)+' → '+counts(w.right.bands[i])));
         if(w.left.curve&&w.right.curve){
          const view=fold(item,'제안 v80 · 단기·장기 금리 역전 일수');
          el(view,'small','뉴욕연준 SOFR, 미 재무부 2년물, Yahoo Finance 10년물 보고값의 같은 날짜만 비교합니다. 0.001%p 단위로 비교하며 관측 시각은 서로 다릅니다.');
          for(const [name,period] of [['변경 전',w.left],['변경 후',w.right]]){
           const c=period.curve;
           el(view,'p',name+' · 공통 '+(period.count-c.missing)+'일 · 2년물 < SOFR '+c.shortInverted+'일 · 10년물 < 2년물 '+c.longInverted+'일 · 동시 역전 '+c.both+'일 · 미대조 '+c.missing+'일');
          }
         }
         if(w.left.equity&&w.right.equity){
          const compare=fold(item,'제안 v88 · 금리 관측일과 두 지수 등락');
          el(compare,'small','Yahoo Finance 보고 종가 · 변경 전후 각각 금리 공통 관측일 10개의 첫날부터 마지막 날까지입니다. 인과관계나 전망 성과를 뜻하지 않습니다.');
          for(const [name,period] of [['변경 전',w.left],['변경 후',w.right]]){
           const e=period.equity;
           el(compare,'p',name+' · NDX '+fmt(e.ndx)+'% · SPX '+fmt(e.spx)+'% · 공통일 사이 9구간 중 동반 상승 '+e.bothUp+'회 · 동반 하락 '+e.bothDown+'회 · 혼조·보합 '+e.mixed+'회');
          }
         }
         const a=w.left.auctions,b=w.right.auctions;
         if(a&&b){
          const table=fold(item,'제안 v58 · 낙찰 유형별 SOFR 목표범위 대조');
          el(table,'small','뉴욕연준 보고 · 동일 날짜의 익일물 낙찰액 대안 기준입니다. ON RRP 잔액 및 정규 SRF 사용액과 구분합니다. 하한 미만 / 범위 안 / 상한 초과 일수입니다.');
          a.groups.forEach((g,i)=>el(table,'p',['모두 0','역레포만','레포만','양쪽 낙찰'][i]+' · '+counts(g)+' → '+counts(b.groups[i])));
          el(table,'small','미대조 '+a.missing+'일 → '+b.missing+'일 · 누락은 0으로 처리하지 않습니다.');
         }
        }
       }
       for(const d of h.changes)el(panel,'small',d.date+' 효력 · 하한 '+d.lower+' · 상한 '+d.upper);
      }else el(panel,'p','현재 구성사 재집계 · 매출 성장률 '+h.growth+' · 순이익률 '+h.margin+' · 전망 수치와 구분합니다.');
     }
     const range=r.count?r.first+' ~ '+r.last+' · '+r.count+'건':'확인된 관측 없음';
     el(other,'p',[r.source,r.kind,range,r.held?r.heldThrough+'까지 '+r.held+'건 보류':'',r.note].filter(Boolean).join(' · '));
    }
   }
   if(comparison){
    el(output,'h3','지수 종가 추가 비교 · 제안');
    el(output,'small','종가 관측일 기준 유사 사례의 이후 '+proposal.horizon+'거래일 수익률입니다. 당시 발표 시각과 실제 예측 성과는 확인되지 않았습니다.');
    for(const r of comparison){
     el(output,'p',r.symbol+' · '+r.date+' · v2 '+r.original+'개 '+fmt(r.baselinePct)+'% → 비교 '+r.total+'개 '+fmt(r.comparisonPct)+'% · 가중 중앙값 추정 · '+r.matches+'건 중 '+r.changed+'건 가중치 변경');
     if(r.lagged){
      const study=fold(output,'제안 v34 · '+r.symbol+' 신용·자금 흐름 대조 · '+r.lagged.total+'개 지표');
      el(study,'p',r.date+' 기준 · '+r.matches+'개 중 '+r.lagged.comparable+'개 구간에서 두 원천의 '+r.lagged.pairs+'쌍 비교 · '+r.lagged.changed+'개 구간 가중치 변경');
      el(study,'small','각 20거래일 구간의 마지막 날을 제외하고 하이일드 스프레드 축소와 미국 현물 BTC ETF 순유입 방향을 비교합니다. 18일 중 공통 12일 이상일 때만 적용합니다. 공표 시각은 미확인입니다. 공개 전망 및 성과에는 반영하지 않습니다.');
      for(const v of r.lagged.sources){
       const a=el(el(study,'p'), 'a',v.source+' · '+v.date+' · '+v.classification+' →');
       a.href=v.url;a.target='_blank';a.rel='noopener noreferrer';
      }
      el(study,'small','추정 지수 · 종가 비교 → 신용·자금 흐름 추가 후');
      for(const v of r.lagged.path)el(study,'p','+'+v.session+'거래일 · '+fmt(v.prior)+' → '+fmt(v.close));
      const nearby=fold(study,'제안 v49 · '+r.symbol+' 유사도와 방향 합의 반영');
      el(nearby,'small','같은 사례에 유사 구간 거리 가중치를 적용한 뒤 상승·하락의 가중 비중 차이만큼 중앙값 변동을 반영합니다. 적중률이 아닌 연구 추정입니다.');
      for(const v of r.lagged.path)el(nearby,'p','+'+v.session+'거래일 · '+fmt(v.close)+' → '+fmt(v.adjusted)+' · 방향 합의 '+fmt(v.consensus*100)+'%');
     }
     for(const v of r.added)el(output,'small',v.label+' · '+v.source+' 보고 · '+(v.reportEstimate||v.mix?'보도일 '+v.date:v.scenario?(v.date.length===7?'발표월 ':'발표일 ')+v.date:v.previousDate?v.previousDate+' → '+v.date:'기준일 '+v.date)+' · 비교 '+v.comparable+'건');
    }
   }else el(output,'p','지수 종가 추가 비교 보류 · 원본과 공통 거래일 또는 비교 이력 확인 필요');
   if(!groups?.length)el(output,'p','장기 이력 41개 파일 구성과 37개 조회 경로를 확인할 수 없어 개인 비교를 보류합니다.');
   for(const g of groups){
    const comparison=g.same+g.different?'동일 기준 보고 자료 일치 '+g.same+'건 · 차이 '+g.different+'건':'동일 기준 보고 자료 대조 없음';
    const summary=g.reason||comparison+' · 원천 보류 '+g.held+'건';
    el(output,'p',g.source+' · '+g.edition+' · '+(g.first?g.first+' ~ '+g.last:'기준일 미확인')+' · '+g.count+'건 · '+summary);
   }
  }catch{if(current()){ticket=null;output.textContent='기존 로그인과 보관 자료를 확인할 수 없습니다.';}}
  finally{if(current()){button.disabled=false;resume.hidden=!ticket;}}
 };
}

function latestRateComparison(panel,{curve,equity,count}){
 if(!curve)return;
 const {missing,shortInverted,longInverted,both}=curve;
 el(panel,'small','Yahoo Finance 10년물 보고 금리 포함 · 같은 날짜 '+(count-missing)+'일 · 미대조 '+missing+
  '일 · 2년물 < SOFR '+shortInverted+'일 · 10년물 < 2년물 '+longInverted+'일 · 동시 역전 '+both+'일 · 관측 시각은 서로 다릅니다.');
 if(equity)el(panel,'small','같은 기간 Yahoo Finance 보고 종가 기준 · NDX '+fmt(equity.ndx)+'% · SPX '+fmt(equity.spx)+
  '% · 공통 관측일 사이 '+(count-1)+'구간 중 동반 상승 '+equity.bothUp+'회 · 동반 하락 '+equity.bothDown+'회 · 혼조·보합 '+equity.mixed+'회');
}

function timelinePanel(parent,{first,asOf,total,entries,inflation,daily,weekly,purchasing}){
 const box=fold(parent,'제안 · 보류 지표와 실제 지수의 날짜 대조 '+entries.length+'개');
 el(box,'small',first+' ~ '+asOf+' · Yahoo Finance 보고 종가 · 직전 거래일까지 같은 양대 지수 '+total+'일. 저장판 날짜와 공식 발표 일정을 구분합니다. 관측일은 공개 시점을 뜻하지 않습니다. 전망과 성과에는 사용하지 않습니다.');
 const studies=entries.filter(r=>r.classification==='보고'&&!r.alignment?.estimated&&(r.stress||r.alignment?.drawdowns));
 if(studies.length){
  const panel=fold(box,'제안 v107 · 보류 지표별 동반 낙폭 '+studies.length+'개');
  el(panel,'small','Yahoo Finance 보고 종가로 각 구간의 두 지수별 직전 최고 종가 대비 하락률을 구합니다. 매일 더 작은 하락률을 택하고, 그중 가장 큰 값을 동반 낙폭으로 봅니다. 세 구간 미만은 보류합니다.');
  for(const r of studies){
   const t=r.alignment;
   const line=fold(panel,r.label+' · '+(r.stress?'목표금리 효력일 전후':t.unit+' 단위'));
   const range=r.stress?r.regimes[0].before.from+' ~ '+r.regimes.at(-1).after.through:t.first+' ~ '+t.last;
   el(line,'small',[r.source,range,'보고',t?.inflation?'계절조정 지수 수준':t?.edition,r.alternative?'대안 정의':'',r.partial?'부분 복원':''].filter(Boolean).join(' · '));
   const groups=r.stress?[['변경 전',r.stress.before],['변경 후',r.stress.after]]:['up','down','flat'].map((k,i)=>[['상승','하락','보합'][i],t.drawdowns[k]]);
   for(const [name,g] of groups)el(line,'p',name+' · '+(g?g.count+'구간 · 중앙값 '+fmt(g.median)+'% · 최대 '+fmt(g.worst)+'%':'보류'));
  }
 }
 if(purchasing){
  const r=purchasing;
  const panel=fold(box,'제안 v100 · PCE로 조정한 M2와 두 지수 · 공통 '+r.count+'구간');
  el(panel,'small',r.first+' ~ '+r.last+' · 연준 H.6 M2와 미국 BEA 전체 PCE 계절조정 보고 지수로 계산한 추정입니다. 두 지수는 Yahoo Finance 월말 보고 종가입니다. 최초 발표치가 아닌 보관판의 동일 월만 비교합니다.');
  el(panel,'p','명목 M2와 물가 조정 후 증감 방향이 반대인 구간 '+r.reversed+'회');
  r.groups.forEach((c,i)=>el(panel,'p',['물가 조정 후 증가','물가 조정 후 감소','보합'][i]+' · 두 지수 동반 상승 '+c.up+'회 · 동반 하락 '+c.down+'회 · 혼조·보합 '+c.mixed+'회'));
 }
 for(const r of [daily,weekly]){
  if(!r)continue;
  const panel=fold(box,(r.operations?'제안 v95 · 단기 금리·낙찰과 두 지수':'제안 v96 · 연준 국채와 나머지 자산·두 지수')+' · 공통 '+r.count+'구간');
  el(panel,'small',r.first+' ~ '+r.last+' · 보고값과 Yahoo Finance 종가 기준 · 미대조 '+r.skipped+'구간 · 본인 조회 전용');
  el(panel,'small',r.operations?'뉴욕연준 SOFR·미 재무부 2년물의 연속 공통 거래일 변화입니다. 시험 포함 국채 담보 역레포와 전체 익일물 레포 낙찰액은 잔액·정례 SRF 사용액과 구분합니다.':'연준 H.4.1 수요일 보고값의 주간 변화입니다. 총자산에 포함된 국채 보유분을 빼고 나머지 자산과 국채 보유액의 방향을 비교합니다.');
  const showCounts=(parent,labels,values)=>values.forEach((c,i)=>el(parent,'p',labels[i]+' · 두 지수 동반 상승 '+c.up+'회 · 동반 하락 '+c.down+'회 · 혼조·보합 '+c.other+'회'));
  showCounts(panel,['동반 증가','동반 감소','혼조·보합'],r.groups);
  if(r.operations)showCounts(fold(panel,'구간 종료일 낙찰 유형별 비교'),['모두 0','역레포만','레포만','양쪽 낙찰'],r.operations);
 }
 if(inflation){
  const panel=fold(box,'제안 v91 · 전체·근원 물가 6개와 두 지수의 동기간 비교');
  el(panel,'small',inflation.sources.join(' · ')+' · CPI·PPI·PCE 계절조정 보고 지수로 계산합니다. 근원 PPI는 대안 정의입니다. 보관판 수정 가능성이 있으며 발표일 기준이 아닙니다.');
  for(const r of inflation.results){
   const detail=fold(panel,(r.metric==='mom'?'전월비':'3개월 연율')+' 변화 · '+r.first+' ~ '+r.last+' · 공통 '+r.n+'개월');
   el(detail,'small','최근 완료된 12개월 중 물가 6개와 전월·당월 말 두 지수의 보고 종가가 모두 있는 달만 집계합니다. 제외 '+(12-r.n)+'개월');
   r.counts.forEach((c,i)=>el(detail,'p',['상승률 4개 이상 상승','상승률 4개 이상 하락','그 외'][i]+' · 두 지수 동반 상승 '+c.up+'개월 · 동반 하락 '+c.down+'개월 · 혼조·보합 '+c.mixed+'개월'));
  }
 }
 const available=entries.filter(r=>r.alignment);
 if(available.length){
  const view=fold(box,'제안 v62 · 보관 지표와 두 지수의 동기간 비교 '+available.length+'개');
  el(view,'small','Yahoo Finance 보고 종가와 보관 지표의 같은 기간 변화입니다. 두 지수 동반 상승 / 동반 하락 / 엇갈림·보합 순입니다. 월별·분기별은 마감이 확인된 해당 기간의 마지막 거래일, 주별은 7일 간격, 일별은 연속 공통 거래일을 비교합니다. 발표 전후 효과나 예측력이 아닙니다.');
  for(const {alignment:t,label,alternative} of available){
   const section=fold(view,label+' · '+t.count+t.unit+' 대조');
   el(section,'small',[t.source,t.first+' ~ '+t.last,t.inflation?'계절조정 지수 수준':t.edition||'보고값',alternative?'대안 정의':'','제외 '+t.skipped+'구간'].filter(Boolean).join(' · '));
   for(const [name,g] of [['상승',t.up],['하락',t.down],['보합',t.flat]])
    el(section,'p','지표 '+name+' · '+[g.bothUp,g.bothDown,g.other].join(' / '));
   if(t.exclusions){
    const {roll,gap,market,other}=t.exclusions;
    el(section,'small','제외 사유 · 만기 전환 '+roll+' · 관측일 간격 1일 초과 '+gap+' · 공통 종가 단절 '+market+' · 기타 '+other);
   }
   if(t.paired){
    const {count,wider,narrower,other}=t.paired;
    el(section,'small','IG·HY 동일 기간·만기 '+count+'구간 · 스프레드 동반 확대 '+wider+' · 동반 축소 '+narrower+' · 엇갈림·보합 '+other+' · 거래 표본 추정');
   }
   const relative=fold(section,'제안 v68 · 지표 방향별 상대 강세');
   el(relative,'small','같은 기간 나스닥100 수익률에서 S&P 500 수익률을 뺀 차이입니다. 3구간 이상일 때만 중앙값을 표시합니다.');
   for(const [name,g] of [['상승',t.relative.up],['하락',t.relative.down],['보합',t.relative.flat]]){
    el(relative,'p','지표 '+name+' · 나스닥100 우위 '+g.ndx+' · S&P 500 우위 '+g.spx+' · 동률 '+g.tie+' · '+(g.median===null?'중앙값 보류':'중앙값 '+fmt(g.median)+'%p'));
   }
  }
 }
 for(const r of entries){
  const detail=fold(box,r.label+' · '+(r.match?r.match.date+' 대조':r.reason));
  el(detail,'p',[r.source,r.classification,r.period&&'기준 '+r.period,r.official&&'공식 발표 '+r.official,
   r.afterClose&&'장 마감 후',r.partial&&'부분 복원',r.alternative&&'대안 정의'].filter(Boolean).join(' · '));
  el(detail,'small',(r.observations===null?'월별 관측은 일자 대조 제외':'관측일 일치 '+r.observations+'일')+' · 저장판 발표일 일치 '+r.publications+'일 · 같은 날짜는 한 번만 집계합니다.');
  if(r.regimes?.length){
   const view=fold(detail,'제안 v64 · 목표금리 변경 전후 지수 흐름 '+r.regimes.length+'회');
   el(view,'small','FRED 상·하한과 연준 효력일을 대조한 뒤 변경 전후 공통 금리 관측일 10개씩의 첫날과 마지막 날 Yahoo Finance 보고 종가로 계산했습니다. 인과관계는 확인되지 않았습니다.');
   for(const d of r.regimes){
    const line=fold(view,d.date+' 효력 · 하한 '+d.lower+' / 상한 '+d.upper);
    for(const x of [d.before,d.after])el(line,'p',x.from+' ~ '+x.through+' · 나스닥100 '+fmt(x.ndx)+'% · S&P 500 '+fmt(x.spx)+'%');
   }
  }
  if(r.availability?.length){
   const view=fold(detail,'제안 v65 · 선행 P/E 추정판 날짜 대조');
   el(view,'small','보관 기간 안에서 두 지수의 공통 종가일에 대응하는 행 수만 확인합니다. 산식과 발표일이 확인되지 않아 수치는 반영하지 않습니다.');
   for(const d of r.availability)el(view,'p',d.from+' ~ '+d.through+' · 단일 '+d.unique+'일 · 중복 '+d.duplicates+'일 · 미대조 '+d.missing+'일');
  }
  if(r.match)el(detail,'p',(r.official?'발표 대응일':'관측일')+' · '+r.match.previous+' → '+r.match.date+' · 나스닥100 '+fmt(r.match.ndx)+'% · S&P 500 '+fmt(r.match.spx)+'%');
 }
}

function earningsPanel(view,study){
 if(!study)return;
 const panel=fold(view,'제안 v210 · 보고 실적과 같은 분기 지수 수익률 · '+study.rows.length+'분기');
 el(panel,'small','Yahoo Finance 종가 보고 · '+study.asOf+' 기준. 직전 분기 말부터 해당 분기 말까지 두 지수의 연속 공통 종가로 계산했습니다. 실적 발표 전 기간을 포함한 사후 비교입니다.');
 const names={ndx:'나스닥100',spx:'S&P 500'};
 for(const [key,slug] of [['ndx','nasdaq-100'],['spx','sp-500']])
  el(panel,'a','Filings Report · '+names[key]+' 보고 실적').href='https://www.filings.report/indices/'+slug;
 for(const row of study.rows){
  el(panel,'p',row.quarter+' · '+row.start+' ~ '+row.end);
  for(const [key,name] of Object.entries(names))el(panel,'small',name+' · '+row[key].label+' · '+row[key].value.toFixed(2)+'%');
 }
 const groups=fold(panel,'제안 v211 · 실적 변화 방향별 분기 평균 수익률');
 for(const [key,name] of Object.entries(names))if(study.groups.filter(g=>g.key===key).length===1)el(groups,"small",name+"은 모든 분기가 같은 유형이어서 유형 간 수익률 비교가 불가능합니다.");
 el(groups,'small','지수별 매출 성장률과 순이익률의 전년 동기 대비 방향으로 구분합니다. 표본이 작고 현재 구성사 기준이므로 전망에 반영하지 않습니다.');
 for(const g of study.groups)el(groups,'p',names[g.key]+' · '+g.label+' · '+g.n+'분기 · '+g.mean.toFixed(2)+'%');
}
