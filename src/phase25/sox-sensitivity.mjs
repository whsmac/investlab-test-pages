import {WTS_SOX_REPORT as report} from '../market/phase15-sox-wts-public-reference.mjs';
import review from './reviewed-wts.mjs';
import {valuationWindow,valuationExpiresAt} from './valuation-signal.mjs';

export const wtsAvailableAt=review.completedAt;
export function wtsEvidence(now){
 if(!(+now>=Date.parse(wtsAvailableAt))||review.items.length!==2||report.rows.length!==2)return null;
 const [a,b]=report.rows;
 if(a.asOf!=='2026-06'||a.precision!=='month'||a.comparison!=='approximate'||a.value!==27||
    b.asOf!=='2026-12-04'||b.comparison!=='strictly-below'||b.value!==12||report.publishedOn!=='2026-12-28'||
    report.rows.some(row=>!review.items.some(i=>i.id==='sox_forward_pe'&&i.sourceUrl===report.url&&
     i.asOf===row.asOf&&i.checkedAt===wtsAvailableAt&&i.kind===report.kind)))return null;
 return {url:report.url,source:report.source,checked:wtsAvailableAt,
  text:report.kind+' · '+report.publishedOn+' 보도 · '+a.asOf+' 고점 무렵 '+a.display+' → '+b.asOf+'까지 '+b.display+
   ' · 평가 시각·예상 이익 기간·트래커 산식 일치 여부 미확인'};
}

// Keep the entire valuation budget fixed. Only the existing NDX forward
// multiple slot is split, never average two providers' raw multiples.
export function splitValuation(groups,now,base){
 const evidence=wtsEvidence(now);
 if(!evidence||base!==report.publishedOn||!valuationWindow(now))return null;
 const signals=groups.flat(),proxies=signals.filter(s=>s.id==='nasdaq100_forward_pe');
 if(proxies.length!==1||!proxies[0].valuationProxy||proxies[0].sign!==-1||signals.some(s=>s.id==='sox_forward_pe'))return null;
 // Opposing half votes are not neutral: only the half against each
 // horizon can reduce the move. Return their two separate signs.
 return {evidence,expires:valuationExpiresAt,signs:[1,-1]};
}

export function soxText(study,path){
 const lines=[study.evidence.source+' · '+study.evidence.text,
  '기존 나스닥100 선행 배수 비중을 두 지수에 절반씩 배분합니다. SOX 배수 하락을 저평가 신호 또는 이익 전망 악화 우려로 각각 가정합니다. 12배는 상한이며 정확한 배수와 변화율은 계산하지 않습니다.',
  '기존 전망과 비교하는 가정이며 발행·성과에 반영하지 않습니다. '+study.evidence.checked+' 확인 · '+study.expires+' 전까지'];
 for(const i of [0,4,9])lines.push('+'+(i+1)+'거래일 추정 · 기존 '+path[i].close.toFixed(2)+' · 저평가 가정 '+study.paths[0][i].toFixed(2)+' · 부담 가정 '+study.paths[1][i].toFixed(2));
 return lines;
}
