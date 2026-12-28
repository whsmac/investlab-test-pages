// Local review routing only. Never fetch an observation, activate a candidate
// source, execute a browser/account action or grant acceptance.
const numericNext=Object.freeze({
 bank_reserves:'H.4.1 수요일 잔액과 원본 시리즈/평균·기준일·판본 대조',
 tga:'H.4.1 수요일 잔액과 Daily Treasury Statement 일간 잔액 혼용 여부 확인',
 btc:'UTC 일말 복합 기준가격과 원본 거래소·마감시각·통화 확인',
 fear_greed:'Alternative.me 동일 관측일·공표판 확인; CNN 지수와 분리',
 sp500_forward_pe:'NTM 독립 추정과 월별 제공판의 분모·관측일·연도 확인',
 usdkrw:'H.10 관측 기준과 Yahoo/원본 FX 마감시각·정정판 확인',
 cdx_hy:'거래 기반 equivalent spread와 CDX HY 지수 계약·만기·롤·단위 확인',
 dram_price:'국내 생산자 물가지수와 USD 칩 현물 가격 규격·단위 분리',
 nand_price:'국내 생산자 물가지수와 USD 웨이퍼 가격 규격·단위 분리',
 institutional_buying:'Z.1 분기 금융부문 순취득과 원본 ETF/일간 수급 추정 범위·기간 구분',
 margin_debt:'Z.1 분기말 잔액과 FINRA 월말 잔액 정의·단위 구분',
 pension_buying:'Z.1 분기 연기금 순취득과 리밸런싱 추정 기간·대상 구분',
 retail_buying:'Z.1 분기 가계·비영리와 원본 주간 개인 매수 추정 범위 구분',
 srf:'NY Fed overnight repo accepted 범위·시험 포함 여부 및 원본 실제 SRF 수치/문구 확인',
 sp500_growth_margin:'CY2027 매출·이익 성장률·순이익률 각각의 전망 제공자·판본 확인',
 nasdaq100_growth_margin:'CY2027 이익 성장 전망 차이, 매출·순이익률 결측 및 TTM 실제와 구분'
});
const historyNext=Object.freeze({
 nasdaq100_futures:'NQ=F 기존 운영 이력 없음; 계약월·정산/종가·roll 확정 후 허용 이력 확보',
 dow:'기존 단일 DJIA 보도 종가와 동일 가격지수의 승인된 역사 자료 구별',
 nasdaq:'COMP 가격지수 역사 자료; NDX·총수익과 혼용 금지',
 sox:'PHLX SOX 가격지수 역사 자료; SOXX ETF 대체 금지',
 hy_spread:'ICE HY OAS 단일 사실 및 직접 시계열 저장 제한; CDX HY 대체 금지',
 vix:'기존 개인 단일 보도 종가 활용; 별도 FRED VIXCLS 보존본 rights_status 미확정, 전체 재수집 금지',
 cnn_fear_greed:'독립 보도 단일값과 실제 CNN 동일 정의 일자별 이력 구별',
 algo_buying:'조건부 CTA 전망과 실제 순매수 및 전망 판본 이력 분리',
 btc_etf:'개별 US 현물 ETF 자금흐름 집계값과 동일 집계 과거 관측 구별',
 sp500_forward_pe:'독립 NTM 단일 추정과 같은 제공자·분모 이력 구별',
 sox_forward_pe:'단일 전망 배수와 동일 제공자·정의 이력; 제한 원표 복제 금지',
 sp500_growth_margin:'CY2027 연간 전망 판본별 성장률·마진; 분기 실제값이나 보간으로 대체 금지',
 nasdaq100_growth_margin:'CY2027 전망의 원천 및 발표일 확보; TTM 실적과 혼합 금지',
 hbm_price:'HBM 동일 세대·용량·계약/현물 규격별 이력 필요; 추정값 보간 금지',
 gpu_price:'GPU 동일 SKU·조건·가격 이력 필요; 단일 시장 보도 추정치로 차트 생성 금지'
});
const sectionNext=Object.freeze({
 contracts_table:'6개 분기 좌표·11개 미연결 가격 셀별 DRAM/SSD 규격·통화/단위·실적/전망·원천 확인. 근거 없는 가격 미생성.',
 contracts_band:'원본 별도 밴드 대응 확인, 계약표와 분기/변동률 범위 및 실제·전망 근거 연결.',
 heatmap_spy:'SPY 실제 펀드 구성·비중·기준일 및 동일 거래일 가격 변화; 인덱스/섹터 수익률 대체 금지.',
 heatmap_qqq:'QQQ 탭 실제 전환, 구성·비중·기준일 및 동일 거래일 가격 변화; NDX 지수와 구별.',
 heatmap_dia:'DIA 탭 실제 전환, 펀드 구성·비중·기준일 및 동일 거래일 가격 변화; DJIA와 구별.',
 heatmap_soxx:'SOXX 탭 실제 전환, 펀드 구성·비중·기준일 및 동일 거래일 가격 변화; SOX와 구별.',
 watchlist:'개인별 목록과 기존 원장 읽기 분리; 복수 표시/가격 원천 확인. 원본 티커 자동 복제·변경 금지.',
 market_summary:'동일 거래일의 시황 요약·출처·근거 사건 확인. 가격 방향을 원인으로 단정하지 않음.',
 fed_briefing:'선택 Board 요약-원본 전체 문서의 날짜·원천·범위 비교. 기존 개인 보관판 우선.',
 inventory:'원문 기준일·규격·수량 단위·보고/추정 구분 확인.',
 glossary:'14개 용어의 정의·범위 확인; 원문 복제 대신 독립 설명.',
 update_status:'관측·공표·수집·이전 성공 및 실패/미공표/보류 근거 독립 확인; 화면 표시 일치는 실제 수집 성공 아님.'
});
const dateNext=Object.freeze({
 fed_target_range:'정책 발표일과 실제 목표범위 효력일 비교',
 btc:'UTC 일말·미국 시장 마감 기준 및 원천 관측일 비교',
 fear_greed:'Alternative.me 관측 타임스탬프/UTC 날짜 및 발표판 비교',
 margin_debt:'Z.1 분기말과 FINRA 월말 기준 구분',
 sp500_forward_pe:'NTM 추정 산출일·월별 원천 기준일 비교',
 nasdaq100_forward_pe:'동일 NDX 추정 판본의 산출일과 공표일 비교',
 sox_forward_pe:'SOX 선행 배수 산출일·원천 판본 확인',
 nasdaq100_growth_margin:'CY2027 전망 작성/공표일 미확인; TTM 공시 자료일과 분리',
 dram_price:'국내 생산자 물가 기준월·공표일과 칩 현물 가격 관측일 분리',
 nand_price:'국내 생산자 물가 기준월·공표일과 웨이퍼 현물 가격 관측일 분리',
 hbm_price:'HBM 보고·추정 기준일과 글 게시일·계약 기간 분리',
 gpu_price:'GPU 추정/보도일 및 동일 SKU 실제 관측일 분리',
 retail_buying:'Z.1 분기말과 원본 주간 추정의 대상 기간/공표일 비교',
 pension_buying:'Z.1 분기말과 리밸런싱 추정의 대상 기간/발표일 비교',
 institutional_buying:'Z.1 분기말과 일간/주간 ETF 등 추정 기간/공표일 비교',
 algo_buying:'CTA 조건부 전망 작성 기준일과 예측 대상 1주/1개월 구분'
});
// Add item-specific action only for the four immediate work lanes; no new
// evidence or acceptance. Exact key coverage prevents silent missed items.
function actionRows(items,kind,actions,ids){
 if(Object.keys(actions).length!==ids.length||ids.some(id=>!Object.hasOwn(actions,id)))throw Error('D08 항목별 조치 좌표 불일치');
 return ids.map(id=>{
  const item=items.get(id);
  const basis=kind==='display-basis'?item.d08Comparison.numeric.basis:kind==='date-basis'?item.d08Comparison.date.result:
   kind==='long-history-gap'?item.d08Observed.checks.history_reference.code:item.d08Observed.checks.presence.code;
  return {id,basis,next:actions[id],state:'미해결 · 신규 원천/수용 승인 아님'};
 });
}
export function d08ResidualQueue(items){
 if(!Array.isArray(items)||items.length!==59||new Set(items.map(x=>x.id)).size!==59||
  items.some(x=>!x.d08Observed||!x.d08Comparison||!x.d08Runtime))throw Error('D08 잔여 큐 근거 불일치');
 const byId=new Map(items.map(x=>[x.id,x]));
 const indicators=items.filter(x=>x.d08Comparison.numeric),sections=items.filter(x=>!x.d08Comparison.numeric);
 const ordered=xs=>xs.map(x=>x.id).sort();
 const numeric=indicators.filter(x=>['display-different','not-comparable','partial-forecast-fields-compared'].includes(x.d08Comparison.numeric.comparison));
 const dates=indicators.filter(x=>x.d08Comparison.date.result!=='label-match');
 const charts=indicators.filter(x=>x.d08Observed.checks.history_reference.code==='investlab-long-chart-absent');
 const held=items.filter(x=>x.collectionHold);
 const absent=(k)=>items.filter(x=>x.d08Observed.checks[k].code==='not-checked');
 const sectionIds=['market_summary','fed_briefing','heatmap_spy','heatmap_qqq','heatmap_dia','heatmap_soxx','watchlist','update_status','contracts_table','contracts_band','inventory','glossary'];
 if(indicators.length!==47||sections.length!==12||sectionIds.some(id=>!sections.some(x=>x.id===id))||
  numeric.length!==16||dates.length!==16||charts.length!==15)throw Error('D08 잔여 큐 좌표 불일치');
 const lanes=[
  {id:'display-basis',ids:ordered(numeric),gate:'browser-and-source-identity',task:'수치 차이/비교불가/전망 부분비교의 동일 관측일·정의·단위·원천 판본 대조. 정기 원표·추가 수치 저장 없이 실제 표시 사실만.'},
  {id:'date-basis',ids:ordered(dates),gate:'browser-and-source-identity',task:'날짜 차이 또는 미확인 16개. 관측·공표·효력·보고·UTC 기준을 분리해 확인. 날짜를 추정하거나 맞춰서 변경하지 않음.'},
  {id:'definition-confirmation',ids:ordered(indicators),gate:'source-identity',task:'47 지표 원본 공급자·시리즈·규격·판본 확인이 남음. 표시값 일치도 정의/출처 동일성 아님.'},
  {id:'long-history-gap',ids:ordered(charts),gate:'approved-existing-history-or-future-rights-cleared-edition',task:'장기 차트 15개 미표시. 단일 보고·전망으로 연속 역사를 생성하지 않음. 기존 승인 이력 존재 여부와 실제 차트 결함 분리; 부적격 역사 요청 금지.'},
  {id:'direct-source-hold',ids:ordered(held),gate:'rights-and-definition',task:'17 직접 정기 원천 보류. 기존 단일 사실·공식 대안 보존. 이용조건·정의 확정 전 직접/간접 원표 수집 또는 기간 채움 금지.'},
  {id:'section-comparison',ids:sectionIds.slice().sort(),gate:'browser-and-approved-source',task:'12 부가 화면 실대조. ETF 4개 탭/구성·비중·가격/과거 구성, 계약표 11개 수치 셀·밴드, 재고/용어 14개, 선택 브리핑 범위, 개인 분리 관심목록 및 독립 갱신 확인. 원문/값 복제 금지.'},
  {id:'missing-value-evidence',ids:ordered(absent('value_source')),gate:'browser-and-approved-source',task:'기존 표시/원천 대조 부분 근거 없는 화면. 없는 값/기준일을 만들지 않음.'},
  {id:'missing-history-evidence',ids:ordered(absent('history_reference')),gate:'browser-and-approved-source',task:'기존 이력·참조 부분 근거 없는 화면. 독립 확인 전 N/A로 제외하지 않음.'},
  {id:'missing-storage-evidence',ids:ordered(absent('storage')),gate:'approved-existing-route',task:'기존 저장/복원 부분 근거 없는 부가 화면. 수집·저장 성공으로 승격하지 않음.'},
  {id:'other-device-owner',ids:ordered(items.filter(x=>x.executionHolds.some(h=>h.id==='personal_account'))),gate:'actual-device-and-safe-session-scope',task:'현재 본인 복원 검증과 다른 계정/기기·로그아웃 재인증은 별개. 타기기 세션 영향을 확정하기 전 전역 로그아웃 금지. 계정 생성·권한 변경 금지.'}
 ];
 for(const lane of lanes)if(new Set(lane.ids).size!==lane.ids.length||lane.ids.some(id=>!byId.has(id)))throw Error('D08 잔여 큐 항목 중복/누락');
 const actionMaps={'display-basis':numericNext,'date-basis':dateNext,'long-history-gap':historyNext,'section-comparison':sectionNext};
 return {lanes:lanes.map(x=>({...x,count:x.ids.length,...(Object.hasOwn(actionMaps,x.id)?{itemActions:actionRows(byId,x.id,actionMaps[x.id],x.ids)}:{})})),longHistoryRightsOverlap:ordered(charts.filter(x=>x.collectionHold)),heldWithExistingLongChart:ordered(held.filter(x=>!charts.some(c=>c.id===x.id))),formalAcceptance:0,overlap:true,scope:'중복 가능한 실행 의존성 · 기존 판본 유지 · 수용/신규 권리 부여 아님'};
}
