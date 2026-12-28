// Hansuk 2026-12-28: VIX may be used online for personal research, subject to source rights.
// No provider permission or ingest route is implied. VXN remains offline-only.
export const VIX_SCOPE_REVIEW_ON='2026-12-28';
export const VIX_YAHOO_QUOTE='https://finance.yahoo.com/quote/%5EVIX/';
export const VIX_YAHOO_TERMS='https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html?.intl=us&.lang=en-US';
export const VIX_FRED_SERIES='https://fred.stlouisfed.org/series/VIXCLS';
export const VIX_CBOE_HISTORY='https://www.cboe.com/tradable-products/vix/vix-historical-data';
export const VIX_HOLD_REASON='Hansuk VIX 온라인 개인 연구 승인 · Yahoo 자동 접근 및 Cboe DB/웹 표시 이용조건 확인 대기 · 기존 FRED 보관본 권리 미확정';
// B125: aggregate results only from the user's previously saved files.
// These facts do not claim a live feed, possession by the browser, or chart rights.
export const VIX_OFFLINE_FILE_CHECK=Object.freeze({reviewedOn:'2026-12-28',first:'1990-01-02',commonThrough:'2026-12-08',matchingCloses:9333,periodsAvailable:6,periodsTotal:6,threeYearPoints:774,webConnected:false});
export const VIX_OFFLINE_FILE_NOTE='기존 두 저장본 일치 종가 9,333일 (1990-01-02~2026-12-08), 6기간 오프라인 검증 가능 · 현재 웹 장기 그래프 연결/갱신 아님';
// B185: actual one-time public source-file inspection, not a retained user file or live feed.
export const VIX_B185_SOURCE_AUDIT=Object.freeze({reviewedOn:'2026-12-29',first:'1990-01-02',commonThrough:'2026-12-24',matchingCloses:9345,differentCloses:0,additionalMatchingDatesVsB125:12,cboeOnly:0,fredOnly:1,periodsAvailable:6,periodsTotal:6,threeYearPoints:776,webConnected:false,rawRetained:false});
export const VIX_B185_SOURCE_NOTE='B185 공개 Cboe/FRED CSV 1회 대조: 9,345일 일치 (1990-01-02~2026-12-24), 6기간 오프라인 검증 · 12/28 종가 미입수 · 원자료 미보존/장치 실제 파일 아님';
export const VIX_HOLD_DETAIL=VIX_HOLD_REASON+' — 자동 수집·온라인 값·차트 연결 보류, 출처 직접 확인 가능 · '+VIX_OFFLINE_FILE_NOTE+' · '+VIX_B185_SOURCE_NOTE;

