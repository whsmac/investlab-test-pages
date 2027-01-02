// No personal quotes, simulated paths or issue records.
import {longHistory} from '../src/analysis/long-history.mjs';
import {models} from '../src/analysis/phase25-market-forecast.mjs';
import {periodLabel} from '../src/analysis/forecast-periods.mjs';
import {gaps} from '../src/phase25/model-roles.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
const board='연준 H.4.1 수요일 잔액 / 1.5 · 발표일 ALFRED WALCL 재게시 및 FernGuer';
const sources={cnn_fear_greed:'CNN · whit3rabbit 재게시 및 1.5 Benzinga 보도',nasdaq100_futures:'Yahoo NQ=F · market-data 및 OpenBB·Free-ai 재게시 Close · 직전 거래일 방향',
 margin_debt:'FINRA 월말 차변잔고 · 1.5 B235 및 ndxbots·stock-index-engine 대조 · USD 백만',
 ppi_headline:'BLS WPUFD4 · ProfitsInflation · 1.5 전년동월비 계산',ppi_core:'BLS WPUFD49104 · ProfitsInflation · 1.5 식품·에너지 제외 대안 전년동월비 계산',pce_headline:'BEA PCEPI / FRED · 전년동월비 계산',pce_core:'BEA PCEPILFE / FRED · 전년동월비 계산',m2:'연준 H.6 M2SL / FRED · 월말',cpi_headline:'BLS CUUR0000SA0 / CPIAUCNS · 전년동월비 계산',cpi_core:'BLS CUUR0000SA0L1E / CPILFENS · 전년동월비 계산',fed_target_range:'연준 목표범위 · 1.5 B201 및 FRED DFEDTARL·DFEDTARU 재게시 · 효력일 다음 날부터',fear_greed:'Alternative.me / ayusingh-54 재게시 및 1.5 · 전일 심리지수 보고/대안',fed_treasuries:board+' / FRED TREAST',btc:'Coin Metrics, Inc. Community PriceUSD · UTC 전일 보고/대안 · CC BY-NC 4.0',fed_assets:board,bank_reserves:board,tga:board,us2y:'미 재무부 / FRED DGS2',sofr:'뉴욕 연준 / FRED SOFR · 다음 금리 영업일 기준',sox:'SOX / Stock-Copilot-monitor',nasdaq:'IXIC / naaim-data',dow:'DJI / naaim-data',us10y:'Yahoo Finance ^TNX / market-hub',wti:'CL=F Close / FORTUNAFRAMEWORK · SkariZ · Yahoo Finance',usdkrw:'Federal Reserve H.10 DEXKOUS / justkeepbuyingtqqq · Currency- · 1.5',
 nasdaq100:'NDX / jump-models / Yahoo Finance',sp500:'GSPC / Entregas-UDIT-LPIA / Yahoo Finance',
 vix:'Cboe / datasets/finance-vix',hy_spread:'ICE BofA OAS / FRED 재게시'};
const csv=row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',');
const recent=process.argv.includes('--recent');
const basis=recent?'2010년 이후':'1990년 이후';
const inputs=process.argv.includes('--inputs');
console.log('\ufeff'+csv(['기준일','지수','기간',...(inputs?
 ['v3 지표','기준일 역할','사유','과거 모의 직접 입력 횟수','공통 표본','직전 관측','이번 관측','발표일','비교 가능 사례','전체 사례','최소 사례','출처','구분']:
 ['평가 시작','모델','공통 표본','적중','항상 상승 적중','평균 절대 오차율(%)','종가 유지(%)','구분'])]));
for(const [symbol,study] of Object.entries(longHistory))for(const period of Object.values(study.periods)){
 const {validation,up,counts}=recent?period.recentStudy:period.consensus;
 const current=recent?period.recentStudy:period.consensus.current;
 const from=recent?study.from:period.consensus.from;
 const common=[study.asOf,symbol,periodLabel(validation.h)];
 if(inputs){
  if(trackerDefinitions.length!==47)throw Error('47개 지표 확인');
  for(const {id,label} of trackerDefinitions){
   const row=current.inputs.find(v=>v.id===id);
   if(row&&(!sources[id]||row.comparable<current.minimum))throw Error('입력 대조 필요');
   const direct=current.ready&&row;
   const held=current.held.find(v=>v.id===id);
   const pair=row??held;
   const reason=id==='cnn_fear_greed'?'142일 중 117일 정수값 불일치 · 관측 시각과 판본 미확인':id==='on_rrp'?'뉴욕 연준 낙찰액과 ALFRED RRPONTSYD 748일 일치 · 잔액과 다름':direct?'유사사례 방향 가중':held?held.reason:
    sources[id]?'동일 날짜·비교 표본 또는 독립 축 부족':gaps[id]??'장기 모의 연속 관측쌍 미연결';
   const role=direct?'직접 입력':sources[id]||gaps[id]?'보류':'참고';
   console.log(csv([...common,label,role,reason,counts[id]??0,validation.n,pair?.previousDate??'',pair?.date??'',pair?.published??'',pair?.comparable??'',current.cases,current.minimum,sources[id]??'',basis+' 사후 모의 전용 · '+(id==='nasdaq100_futures'?'보고 종가로 방향 추정 · 공식 정산가·월물 전환 기준 미확인':id==='margin_debt'?'보고값 · 최초 게시일 미확인 · 익월 말 이후 사용 가정 · 2026-11은 BitsDay 12-14 보도 다음 날부터':id.startsWith('ppi_')?'잠정·수정 보고 지수로 산출 · econvitals 및 BLS 일정 재게시 기준 추정 · 수정판 가능':id.startsWith('pce_')?'보고 지수로 산출 · 발표일 재게시 추정 · 수정판 가능':id==='m2'?'보고값 · 발표일 재게시 대조 · 수정판 가능':id.startsWith('cpi_')?'보고 지수로 산출 · 발표일 재게시 대조':'입력은 보고값')]));
  }
 }else for(const score of validation.scores??[]){
  console.log(csv([...common,from,models[score.id],validation.n,score.hits,up,score.error,validation.hold,basis+' 보고 종가 · 비중복 사후 모의 추정 · 실제 발행 제외']));
 }
}
