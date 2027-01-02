import {validDay} from '../market/phase15-model.mjs';

// Approximate prints cannot distinguish unchanged prices from rounding.
const editions=[
 ['2026-08','2026-09-04','cfd0446761a093561fe04e1050447830f94b7b4a',182],
 ['2026-09','2026-09-17','6b367e23e41aa983de077e59891039c1b299db5f',202]
].map(([month,date,sha,line])=>({month,date,url:'https://github.com/hh2119-hash/us-memory-ai-tracker/blob/'+sha+'/reports/'+date+'.md#L'+line}));
export const stackSource='미국 메모리·AI 트래커 · Silicon Analysts 인용 자료';
export const stackUrls=editions.map(r=>r.url);
export function stackReferences(asOf){
 if(!validDay(asOf))return [];
 return editions.filter(r=>r.date<=asOf).map(r=>({
  source:stackSource,
  url:r.url,detail:r.month+' 기준 HBM4 36GB 12단 · 스택당 약 550달러 추정 · '+r.date+' 공개 · 원계약 미확인 · 반올림 값으로 방향 판정 제외'+(asOf<'2027-01-02'?' · 전망일 이후 확인':'')
 }));
}
