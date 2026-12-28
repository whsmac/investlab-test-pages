// B108: read-only screen comparison metadata, not a source feed, a financial
// data store, a new permission, or acceptance. No original values, text,
// private URL, holdings or timestamps of the owner's stored records.
const numeric = {
 bank_reserves:['different-same-label-date','H.4.1 수요일 기준 표기 일치, 잔액 수치 차이; 시리즈·공표판 확인 필요'],
 tga:['different-same-label-date','수요일 H.4.1 기준 표기 일치, 잔액 수치 차이; DTS와 혼합 금지'],
 btc:['different-date-or-basis','원본 미국장 기준과 보관 UTC 일말 복합 산출값; 날짜·공급 기준 불일치'],
 fear_greed:['different-date-or-basis','Alternative.me 공급자 표시 일치, 관측일과 값 상이; 같은 날짜 판본 필요'],
 sp500_forward_pe:['different-date-or-basis','연준 FSR 월간 표시와 독립 NTM 종가 환산 추정; 날짜·판본 다름'],
 usdkrw:['different-same-label-date','같은 거래일 표시, 환율 수치 차이; 마감시각 원천 확인 필요'],
 cdx_hy:['different-date-or-basis','같은 날짜 스프레드 값 차이, 지수와 독립 거래 환산의 정의 다름'],
 dram_price:['definition-gap','달러 DDR5 칩 현물과 월간 국내 생산자 지수는 서로 다른 측정'],
 nand_price:['definition-gap','달러 TLC 웨이퍼 현물과 월간 국내 생산자 지수는 서로 다른 측정'],
 institutional_buying:['definition-gap','일부 ETF 주간 자금흐름과 Z.1 금융부문 분기 순취득은 범위·기간 불일치'],
 margin_debt:['definition-gap','FINRA 월말 차변잔고와 Z.1 가계·비영리 분기말 마진계좌 부채는 비동등'],
 pension_buying:['definition-gap','월간 리밸런싱 추정과 Z.1 분기 연기금 순취득 비동등'],
 retail_buying:['definition-gap','브로커 주간 개인 매수 추정과 Z.1 가계·비영리 분기 추정 비동등'],
 srf:['definition-gap','원본 사용 없음 표기와 전체 overnight repo 낙찰 합계 0은 호환 표시이나 시험 거래 범위 미확정'],
 sp500_growth_margin:['partial-forecast','같은 CY 전망 매출 성장·마진 표시 양립, 이익 성장 필드 미연결 및 발표판 검증 필요'],
 nasdaq100_growth_margin:['partial-forecast','CY2027 이익 성장 전망 값 다름, 매출/마진 미확인; 링크 제목의 다른 전망 연도와 혼합 금지']
};
const dates={
 algo_buying:'조건부 CTA 전망 작성/표시일 상이; 횡보 시나리오 수치 양립만 확인',
 btc:'미국장 날짜와 UTC 일말 관측일 다름',
 dram_price:'현물 세션 날짜와 국내 지수 기준월 다름',
 fear_greed:'동일 공급자 표기에도 관측일 다름',
 fed_target_range:'목표범위 표시 양립; 원본 상태 기준일과 실제 변경 효력일 다름',
 gpu_price:'동일 SKU/호가 표본의 표시 수치 양립, 원본 기준일과 보관일 다름',
 hbm_price:'동일 36GB HBM3E 환산 추정 표시는 양립, 추정 근거 날짜와 보관일 다름',
 institutional_buying:'주간 집계와 분기말 관측 기간 불일치',
 margin_debt:'월말 FINRA와 분기말 Z.1 관측 기간 불일치',
 nand_price:'현물 날짜와 국내 지수 기준월 다름',
 nasdaq100_forward_pe:'동일 산출 제공자 표시 및 반올림 양립, 기준일 하루 차이',
 nasdaq100_growth_margin:'원본 표시일 있음, 보관 전망 기준일 미확인; 다른 연도 링크 제목 주의',
 pension_buying:'리밸런싱 추정 시점과 분기말 관측 기간 불일치',
 retail_buying:'주간 추정·발표와 분기말 관측 기간 불일치',
 sox_forward_pe:'반올림 표시 양립, 기준일 하루 차이; 원표 이력 없음',
 sp500_forward_pe:'월간 FSR과 독립 NTM 산출 기준일 다름'
};
const charts={
 algo_buying:['expanded-only','상세 전환 성공, 동일 시나리오의 과거 판본 시계열 미검증'],
 btc_etf:['expanded-only','상세 전환 성공, 동일 ETF 집계 과거 관측 미검증'],
 cnn_fear_greed:['chart-visible','지수 추이 그래프 표시, 원표 기간 및 수치 미검증'],
 dow:['expanded-only','상세 전환 성공, 원표 기간 및 수치 미검증'],
 gpu_price:['chart-visible','GPU 가격 추이 표시, 동일 SKU 이력·표본 미검증'],
 hbm_price:['placeholder','기록 축적 뒤 그래프 안내 표시; 연속 이력 없음'],
 hy_spread:['expanded-only','상세 전환 성공, OAS 원표 기간 및 수치 미검증'],
 nasdaq:['expanded-only','상세 전환 성공, 원표 기간 및 수치 미검증'],
 nasdaq100_futures:['expanded-only','상세 전환 성공, 계약/롤 및 원표 기간 미검증'],
 nasdaq100_growth_margin:['chart-visible','연간 성장·마진 그래프 표시; 추정/전망/실적 구분 및 전체 판본 미검증'],
 sox:['expanded-only','상세 전환 성공, 원표 기간 및 수치 미검증'],
 sox_forward_pe:['chart-visible','10년 제목이나 실제 확인된 단속 관측점만 연결, 10년 연속 원표 아님'],
 sp500_forward_pe:['chart-visible','10년 제목 및 연준 월별 출처 표시; 동일 자료 범위 미검증'],
 sp500_growth_margin:['chart-visible','연간 성장·마진 그래프 표시; 추정/전망/실적별 점 검증 필요'],
 vix:['chart-visible','Yahoo Finance 출처 및 추이 표시, 동일 관측/원표 범위 미확정']
};
const sections={
 contracts_band:'별도 계약 범위 그래프 대응은 확인 못함; 표 자체를 별도 시계열 원표로 간주 금지',
 contracts_table:'6분기·11 수치 범위와 1 미공표 확인; DRAM 서버→일반·SSD→NAND 전체 전환 및 CY 전망 분리. 개별 원천 판본 미확인',
 fed_briefing:'원본 브리핑 영역과 정책 설명·용어 영역 확인; 기존 보존 Board 요약 2건과 전체 동일성 미판정',
 glossary:'반도체 용어 14개 표시 구조 확인; 개별 정의 원문은 복제하지 않음',
 heatmap_dia:'DIA 실제 선택 성공; 30종목 표시, 수익률 기준일과 구성 비중 기준일 별도',
 heatmap_qqq:'QQQ 실제 선택 성공; 101종목 표시, 수익률 기준일과 구성 비중 기준일 별도',
 heatmap_soxx:'SOXX 실제 선택 성공; 전체 33 중 상위 25표시, 전체 구성 원표·개별 수익률 미검증',
 heatmap_spy:'SPY 실제 선택 성공; 503종목 표시, 수익률과 구성 비중 기준일 별도',
 inventory:'재고·수량 서술 3개 확인; 추정 표기와 독립 원천 필요',
 market_summary:'시장 요약과 근거 사건 서술 있음; 출처별 사건·인과 독립 검증 잔여',
 update_status:'페이지 전체 갱신 표시 관찰; 지표별 실제 수집 성공/실패/공표·이전 성공시각의 동등 증거는 아님',
 watchlist:'원본 4 관심종목 표시; 개인 목록의 복수 표시와 분리, 티커 복제·변경 없음'
};
const sorted=o=>Object.keys(o).sort();
function coverage(lanes,id,records){
 const lane=lanes.find(l=>l.id===id);
 if(!lane||JSON.stringify(lane.ids)!==JSON.stringify(sorted(records)))throw Error('B108 재대조 좌표 불일치: '+id);
}
// Only the immutable B107 residual lanes may be enriched. Each record is
// one-sided or partial; deliberately cannot write into formal check fields.
export function trackerRecheck(residual){
 if(residual?.formalAcceptance!==0||!Array.isArray(residual?.lanes))throw Error('B108 B107 잔여 근거 필요');
 for(const [id,records] of [['display-basis',numeric],['date-basis',dates],['long-history-gap',charts],['section-comparison',sections]])coverage(residual.lanes,id,records);
 const byId=new Map();
 for(const id of new Set([...sorted(numeric),...sorted(dates),...sorted(charts),...sorted(sections)])){
  byId.set(id,{numeric:numeric[id]?{code:numeric[id][0],note:numeric[id][1]}:null,
   date:dates[id]||null,history:charts[id]?{code:charts[id][0],note:charts[id][1]}:null,
   section:sections[id]||null});
 }
 const chartCounts=Object.values(charts).reduce((a,[code])=>({...a,[code]:(a[code]||0)+1}),{});
 return {byId,summary:{observedOn:'2026-12-28',trackerScope:'Muse 공유 시장 지표 트래커 읽기 전용',trackerHeaderObserved:true,independentFetchSuccessVerified:false,
  numeric:16,dates:16,history:15,sections:12,etfTabs:4,contractRangeCells:11,contractUnannouncedCells:1,chartCounts,
  formalAcceptance:0,formalSlots:354,newObservationsStored:0,sourceRawCopied:false,
  note:'실제 화면 재대조 메타데이터만 · 원천 판본/전체 이력/수용 판정과 구분 · B105 부분 근거 집계 유지'}};
}
