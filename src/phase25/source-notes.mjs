import {PC_OEM_INVENTORY,MEMORY_WIP_REPORT} from '../market/phase15-use-followup.mjs';
import {HBM_ASP_REFERENCE as asp} from '../market/phase15-hbm-asp-reference.mjs';
import {aspDescription} from './hbm.mjs';
import {creditBrief} from './credit.mjs';
import {CDX_LATEST_PUBLIC} from '../market/phase15-cdx-public-daily.mjs';
import {el,fold,fmt} from './ui.mjs';
import {inventoryReferences,MUSE_HANDOFF} from './muse-inventory.mjs';
import {FED_PE_REPORT_URL,FED_PE_REPORT_RECEIPT} from '../market/phase15-account-fsr.mjs';
import {reportUrl,pressUrl} from '../market/phase15-account-inventory.mjs';
import {IRATES_CDX_METHOD} from '../market/phase15-irates-cdx-policy.mjs';

// 1.5 B192 display comparison, B223, B225, B241 and B248.
// Public citations only. Never feed these notes into forecast or alert inputs.
const dl='https://dollarliquidity.com/en/';
export const notes=[
 ['S&P 500 선행 P/E','연준 금융안정보고서 그림 1.4 · LSEG IBES','2026-10월 · 자료 마감 10월 28일','추정','트래커의 월별 기준 · 향후 12개월 예상 이익 사용. 11에서 본인 보관 원표 확인 가능. 12월 일별 대안과 분리.',FED_PE_REPORT_URL],
 ...[['나스닥100','nasdaq-100','트래커 표시 반올림 양립 · 원천 동일성 미확인'],['SOX','semiconductor','Muse 전달 출처 · 12월 25일 보관판과 트래커 27일판의 기준일이 다름']].map(([index,slug,note])=>
  [index+' 선행 P/E','Dollar Liquidity','2026-12-28 공개판','추정',note+'. 가중 시가총액과 향후 12개월 예상 이익의 비율. 앱 편입 조건으로 수치 제외.',dl+'valuation/'+slug+'-forward-pe']),
 ['나스닥100 순이익률','Muse 전달 · ChartRow','2027년 전망 · 2026-12-29 화면 대조 기록','미확보','트래커에 매출·순이익률 전망 미제공. ChartRow의 후행 실적과 아래 EPS 성장률은 순이익률로 환산하지 않습니다.','https://chartrow.com/nasdaq-100/earnings'],
 ['CDX.NA.IG 5년','Open-Sourced Rates Observatory · irates.today','2026-12-24','거래 집계 보고','DTCC 공개 거래 스프레드 중앙값 56.1bp. 트래커 반올림 표기와 양립하나 공식 마감 호가 미확인.',IRATES_CDX_METHOD],
 ['CDX.NA.HY 5년','Open-Sourced Rates Observatory · irates.today','2026-12-24','추정','DTCC 거래 가격 중앙값에서 환산한 등가 스프레드 346bp. 트래커와 수치 불일치. LCH 정산가격과 별개.',IRATES_CDX_METHOD],
 ['HBM3E 36GB 12-Hi','Luminix / 매일경제','2026-10-02 기준 · 12월 18일 보도판','추정','트래커와 표시가 일치한 장기계약 보도 환산값. 실제 계약일과 후속 동일 규격 단가는 미확인. 11에서 본인 보관값 확인 가능.','https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1'],
 ['범용 DRAM 공급사 평균','VLSI Korea / TrendForce','2026-10월 · 11월 10일 보도','보고','재고 2~4주. 서버 DRAM 단독 수량 미확인.',reportUrl('2026-11-10')],
 ['삼성전자·SK하이닉스·마이크론','삼성증권 / 연합인포맥스','2026-12-10 보고서 · 12월 17일 보도','추정','메모리 3사 약 3주. 미국 하이퍼스케일러는 5~6주. 개별 공급사별 수량 미확인.',pressUrl('4450147')],
 ['공급사·고객사 DRAM 재고','TrendForce DRAM Market Bulletin','2026-12-16','수치 미확보','공개 목차만 확인했습니다. 세부 표는 구매·로그인 제한이 있습니다.','https://www.trendforce.com/research/download/RP261216WI'],
 ['기업용 SSD 브랜드별 자료','TrendForce Enterprise SSD Datasheet','2026-11-26','수치 미확보','목차의 출하량·평균 판매가·계약가격으로 재고 수량을 환산하지 않습니다.','https://www.trendforce.com/research/download/RP160412RH'],
 ['서버 DRAM·기업용 SSD','TrendForce','2026-12-29 공개판','미확보','가격 전망과 납품 기간은 공급사 재고 수량에 포함하지 않습니다.','https://www.trendforce.com/presscenter/news/20261229-13376.html']
];
function cite(box,title,source,date,kind,text,url){
 const item=el(box,'article');
 el(item,'b',title+' · '+kind);
 el(item,'p',date+' · '+text);
 const a=el(item,'a',source+' →');a.href=url;a.target='_blank';a.rel='noopener noreferrer';
}
export function sourceNotes(root){
 const box=fold(root,'트래커 출처 대조 · 선행 P/E, 신용, 반도체 재고');
 el(box,'small','2026-12-29 실화면 대조 기록과 1.5 보관 자료 기준 · 참고 전용');
 const current=creditBrief(CDX_LATEST_PUBLIC.asOf);
 cite(box,'CDX 완료 세션',current.source,current.date+' 기준 · '+current.checked+' 확인','보고·추정',current.text+' · '+CDX_LATEST_PUBLIC.note,current.url);
 cite(box,'HBM 혼합 ASP 가정',asp.source,asp.checkedOn+' 확인',asp.kind,aspDescription,asp.url);
 for(const row of notes)cite(box,...row);
 const inventory=fold(box,'공급사별 회계 재고와 유통·구매처 자료');
 el(inventory,'small',MUSE_HANDOFF);
 for(const r of inventoryReferences)cite(inventory,r.population,r.source,r.basis+' · '+r.publication,r.kind,r.metric+' '+r.value+' · '+r.note,r.url);
 const w=MEMORY_WIP_REPORT;
 for(const r of w.rows){
  const total=Number.isFinite(r.total)?'총재고 '+r.total+'조 원 (+'+r.totalChange+'%) · ':'';
  cite(inventory,r.name+' 재공품',w.source,w.asOf+' 기준 · '+w.published+' 보도',w.kind,
   total+'재공품 '+r.wip+'조 원 (+'+r.wipChange+'%) · '+w.basis,w.url);
 }
 const o=PC_OEM_INVENTORY;
 const amounts=o.rows.map(r=>r.name+' '+r.value+' (전년비 +'+r.yoy+'%) · '+r.basis+' '+
  (r.priorDays===null?'':r.priorDays+'일 → ')+(r.approxDays?'약 ':'')+r.days+'일');
 cite(inventory,'PC 제조사 연결 재고 장부금액',o.source,o.asOf+' 기준 · '+o.published+' 보도',o.kind,
  '3사 합계 '+o.total+' '+o.unit+' (전년비 약 +'+o.totalYoYApprox+'%) · '+amounts.join(' / ')+
  ' · 메모리 공급사별 실물 수량과 구분',o.url);
}

// Called only after owner recheck. No account rows returned in the audit.
export function ownerCitations(parent,h,report){
 const f=report?.view?.latest,r=h?.rows?.at(-1);
 if(report?.summary?.verified&&f?.date===FED_PE_REPORT_RECEIPT.last&&f.sourceUrl===FED_PE_REPORT_URL&&Number.isFinite(f.value))
  cite(parent,'S&P 500 선행 P/E','연준 FSR · LSEG IBES',FED_PE_REPORT_RECEIPT.dataClose,'추정',fmt(f.value)+'배 · 월별 원표',FED_PE_REPORT_URL);
 const row=notes.find(v=>v[0].startsWith('HBM3E'));
 if(r?.date==='2026-10-02'&&r.sourceUrl===row[5]&&h.unit==='USD/36GB 12-Hi stack'&&Number.isFinite(r.value))
  cite(parent,row[0],row[1],row[2],row[3],fmt(r.value)+' '+h.unit+' · 보도 환산',row[5]);
}
