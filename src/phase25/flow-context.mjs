import {validDay} from '../market/phase15-model.mjs';

// Dates belong to secondary reports, not to individual trades. These
// estimates never become observations for the directional model.
const digest='https://github.com/laswebos/digest-reader/blob/1374800427740f84e4f4cde2e18c4c680309d5de/story-memory/investments.md';
const reports=[
 ['algo_buying','2026-11-22','Goldman Sachs · Audited Traders','미국 주식 CTA 직전 한 달 약 570억 달러 매도 · 집계 시작·종료일 미확인',digest+'#L70'],
 ['algo_buying','2026-12-11','Wells Fargo · Bloomberg','미국 주식 CTA 주간 40억 달러 매도 · 순매도 잔액 160억 달러와 구분 · 월간 추정과 연결 제외',digest+'#L126'],
 ['pension_buying','2026-12-23','Goldman Sachs · Hedgeweek','미국 주식 연기금 월말까지 약 320억 달러 매수 전망 · 실제 순매수와 구분',digest+'#L174'],
 ['retail_buying','2026-11-19','Vanda · Bloomberg / TipRanks','ANT 첫 30분 개인 순매수 1,860만 달러 · 단일 종목으로 시장 전체 집계 제외',
  'https://github.com/Jay-Trades/market-watch/blob/a5de89b007c8b00bbb968ae1ceb80e954b3f81e2/data/moves/live/2026-11-19-2113-move.md#L60']
];
export function flowContext(id,asOf){
 if(!validDay(asOf))return [];
 return reports.filter(([key,date])=>key===id&&date<=asOf).map(([,date,source,text,url])=>({
  source,url,detail:date+' 자료 · 추정 재인용 · '+text+' · 원자료 미대조 · 방향 입력 제외'+
   (asOf<'2027-01-02'?' · 전망 기준일 이후 확인':'')
 }));
}

export const flowContextUrls=[...new Set(reports.map(r=>r[4]))];
