// Only used after the 1.5 readers validate the fixed owner files. Return
// source coordinates and direction, never the report values or file content.
import {FED_PE_REPORT_RECEIPT as fed,FED_PE_REPORT_URL} from '../market/phase15-account-fsr.mjs';
import {SOX_PE_REPORT_RECEIPT as sox,SOX_PE_REPORT_SOURCES} from '../market/phase15-sox-public-pe-reference.mjs';
import {GPU_POET_MONTHLY_RECEIPT as gpu,GPU_POET_MONTHLY_COORDS} from '../market/phase15-gpu-poet-monthly-local-report.mjs';

const positive=n=>Number.isFinite(n)&&n>0;
export function broadMarket(report,now){
 const s=report?.summary,r=report?.view?.latest;
 if(report?.status!=='ready'||!s?.verified||s.first!==fed.first||s.last!==fed.last||
    s.count!==fed.count||s.dataClose!==fed.dataClose||s.declaredMedian!==fed.median||
    r?.date!==fed.last||r.sourceUrl!==FED_PE_REPORT_URL||!positive(r.value)||
    !(Date.parse(fed.retrievedAt)<=now))return null;
 return {id:'sp500_forward_pe',source:'Federal Reserve FSR · LSEG IBES',url:FED_PE_REPORT_URL,
  classification:'선행 배수 추정',previousDate:null,date:fed.dataClose,received:fed.retrievedAt,
  description:'S&P 500 · 1990년 1월~2026년 10월 중앙값보다 낮으면 상승 가정 · 보고서 자료 마감일',
  sign:Math.sign(fed.median-r.value)};
}

function semiconductor(report,now){
 const source=SOX_PE_REPORT_SOURCES.corgi;
 if(report?.status!=='ready'||report.rows?.length!==sox.count||!(Date.parse(sox.recordedAt)<=now))return null;
 const rows=report.rows.filter(r=>r.edition==='corgi'&&r.precision==='day');
 if(rows.length!==2||rows[0].period!=='2026-06-22'||rows[1].period!=='2026-12-07'||
    rows.some(r=>r.url!==source.url||r.published!==source.published||r.kind!=='point'||r.unit!=='x'||
      r.classification!=='reported-consensus-forward-pe'||!positive(r.value)))return null;
 return {id:'sox_forward_pe',source:source.publisher+' · '+source.published+' 보도',url:source.url,
  classification:'선행 배수 추정',previousDate:rows[0].period,date:rows[1].period,
  description:'SOX · 같은 보고서의 6월 고점 대비 선행 배수 하락을 상승 가정 · 두 시점만 비교',
  sign:Math.sign(rows[0].value-rows[1].value)};
}

export function gpuOffers(report,now){
 if(report?.status!=='ready'||report.rows?.length!==gpu.months||!(Date.parse(gpu.recordedAt)<=now))return null;
 const ended=report.rows.filter(r=>r.status==='ended-month');
 if(ended.length!==11||report.rows.at(-1).status!=='partial-month'||
    report.rows.some((r,i)=>r.month!==GPU_POET_MONTHLY_COORDS[i].month||
     r.status!==GPU_POET_MONTHLY_COORDS[i].status||r.url!==GPU_POET_MONTHLY_COORDS[i].url))return null;
 const [a,b]=ended.slice(-2);
 if(![a,b].every(r=>positive(r.summaryUsd)&&r.minDayUsd<=r.summaryUsd&&r.summaryUsd<=r.maxDayUsd))return null;
 return {id:'gpu_price',source:'GPU Poet · eBay',recordedAt:gpu.recordedAt,url:b.url,secondUrl:a.url,
  classification:'월별 호가 추정',previousDate:a.month,date:b.month,
  description:'H100 PCIe 80GB · 종료 월 호가 요약 상승을 수요 강세로 가정 · 월 집계 산식 미공개, 체결가 미확인',
  sign:Math.sign(b.summaryUsd-a.summaryUsd)};
}

export function valuationSignals(reports,now){
 if(!reports||now.toISOString().slice(0,10)!=='2026-12-29')return [];
 return [broadMarket(reports.fed,now),semiconductor(reports.sox,now),gpuOffers(reports.gpu,now)].filter(Boolean);
}
