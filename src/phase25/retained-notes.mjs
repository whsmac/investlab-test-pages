import {riskCases} from './risk-cases.mjs';
// 1.5 public evidence, 1edc8557. These records are not market series.
import {CDX_LCH_DEC30 as cdx,CDX_LCH_IG_FOLLOWUP as ig,CDX_LCH_HY_FOLLOWUP as hy,
 TF_SERVER_DEC31 as dram,HBM_PUBLIC_DEC26 as hbm} from '../market/phase15-public-gap-followup.mjs';
import {fold,el} from './ui.mjs';

export function retainedNotes(day){
 const notes=[['DRAM',dram,dram.note],['HBM',hbm,hbm.note]];
 for(const [id,before] of [['ig',ig],['hy',hy]]){
  if(!['series','version','tenor','maturity'].every(key=>before[key]===cdx[key]))continue;
  const move=cdx[id]-before.value;
  notes.push(['CDX '+id.toUpperCase(),cdx,before.date+' '+before.value.toFixed(6)+' → '+cdx.date+' '+cdx[id].toFixed(6)+
   ' ('+(move>0?'+':'')+move.toFixed(6)+') · 5년물 S47 V1 청산가격 · 원표 재열람 미확인 · 스프레드 환산 제외']);
 }
 return notes.map(([title,r,detail])=>({title,detail,source:r.source,url:r.url,kind:r.kind,published:r.published,late:r.published>day}));
}
export function retainedPanel(host,day,symbol){
 for(const [id,series] of Object.entries(riskCases)){
  const data=series.results[symbol];
  if(!data||series.asOf!==day)continue;
  const vix=id==='vix';
  const detail=fold(host,(vix?'VIX 보고 종가':'하이일드 OAS 보고값')+' · '+data.linked+'/'+data.total+'거래일 연결');
  el(detail,'p',day+' 기준 · 변동성·낙폭 유사사례의 두 끝점 직전 거래일을 대조했습니다. 최초 게시 시각과 정정 이력은 확인되지 않아 전망 가중치에 넣지 않았습니다.');
  el(detail,'small',series.from+' ~ '+series.through+' · 개인 보관 '+series.count+'건 중 기준일 이후 '+series.excluded+'건 제외 · 1.5 최근 두 값 일치');
  const link=el(detail,'a',vix?'Cboe · datasets/finance-vix 재게시 자료 ↗':'ICE BofA · FRED BAMLH0A0HYM2 재게시 자료 ↗');
  if(!vix){
   const older=el(detail,'a','2024년 이전 · FRED 보관 자료 ↗');
   older.href='https://github.com/gabrielgreisen/IS477-Project/blob/30a6577bda7c58bc6f05c0489d6564a2f99e2277/data/raw/fred/BAMLH0A0HYM2.csv';
   older.target='_blank';older.rel='noopener noreferrer';
  }
  link.href=vix?'https://github.com/datasets/finance-vix/blob/main/data/vix-daily.csv':'https://github.com/jacobazu/market-hub/blob/09f957d97582f631fc945829745cb7b85474e5e4/fred/BAMLH0A0HYM2.csv';
  link.target='_blank';link.rel='noopener noreferrer';
 }
 const etf=fold(host,'미국 비트코인 현물 ETF · 순유입 사후 참고');
 el(etf,'p','2026-12-15~28 미국 9거래일 · 12월 28일 순유입 1억 4,780만 달러 보고 · Farside 재인용, 원표 독립 확인 전');
 el(etf,'small','12월 29일 한국시간 06:21 확인한 1.5 원표는 공란 · 재인용 자료의 당일 집계 완료 시각 미상 · 전망 입력 제외');
 const source=el(etf,'a','Farside · plainbtc 2026-12-29 조회 기록 ↗');
 source.href='https://github.com/PopovVA/plainbtc/blob/8bf5df9014cfce5590d99109fc3fbca9f296ecec/tools/data/farside-btc-etf-dec15-28-2026.json';
 source.target='_blank';source.rel='noopener noreferrer';
 const box=fold(host,'1.5 저장 자료 · 신용과 반도체 발표 근거');
 for(const r of retainedNotes(day)){
  const article=el(box,'article');
  el(article,'strong',r.title+' · '+r.published+' 발표 · '+r.kind);
  el(article,'p',r.detail);
  el(article,'small',(r.late?day+' 기준일 이후 · ':'')+'참고 전용 · 전망 입력 제외');
  const link=el(article,'a',r.source+' ↗');
  link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';
 }
}
