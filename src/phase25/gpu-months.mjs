import {gpuUrl} from '../market/phase15-account-gpu.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {GPU_PUBLIC_MONTHS} from '../market/phase15-use-followup.mjs';

// Only public completed-month estimates. A month-end label is not a release date.
export function gpuMonthCitations(asOf,points=GPU_PUBLIC_MONTHS){
 const months=new Map();
 for(const p of points){
  if(!validDay(p.date))continue;
  const month=p.date.slice(0,7);
  const next=new Date(p.date+'T00:00:00Z');
  next.setUTCDate(next.getUTCDate()+1);
  if(months.has(month)||next.getUTCDate()!==1||p.estimated!==true||
     p.sourceUrl!==gpuUrl(month)||!Number.isFinite(p.value)||p.value<=0){
   months.set(month,null);
   continue;
  }
  months.set(month,p);
 }
 const rows=[];
 for(const month of [...months.keys()].sort().reverse()){
  const p=months.get(month);
  if(!p||(validDay(asOf)&&p.date>asOf))continue;
  const before=new Date(month+'-01T00:00:00Z');
  before.setUTCDate(0);
  const prior=months.get(before.toISOString().slice(0,7));
  const change=prior?(p.value-prior.value)/prior.value*100:null;
  const display=value=>value.toLocaleString('en-US')+' USD/카드';
  rows.push({gpuMonth:month,source:'GPU Poet · H100 PCIe',url:p.sourceUrl,
   detail:month+' 월간 매물 호가 추정 · '+display(p.value)+
    (prior?' · 전월 '+display(prior.value)+' 대비 '+(change>0?'+':'')+change.toFixed(2)+'% (계산)':'')+
    ' · 최초 게시일 미확인 · 체결가 및 모델 입력 제외',
   ...(prior&&{comparisonSource:prior.date.slice(0,7)+' 호가 원문',comparisonUrl:prior.sourceUrl})});
 }
 return rows;
}

// The archived note was committed after the publisher's sales cutoff.
// Seven sold listings are not seven individual cards or a PCIe price.
export const sxmArchive=Object.freeze({
 source:'CCIR · Atlas Research Library 재인용 · H100 SXM5',
 url:'https://github.com/atlas-ignota/Atlas-Research-Library/blob/bb6556d03673d7f96c8037e34ce337591ccf9c1b/sources/AI%20infrastructure%20security/2026-10-17/CCIR%20The%20Secondary%20Market%20-%20Executed%20used%20GPU%20prices.md',
 detail:'2026-10-12 기준 · H100 80GB SXM5 중고 판매 목록 7건 · 90일 체결 중앙값 11,700 USD 보고 · 10월 17일 원표 열람 기록, 12월 2일 보관판 · 원거래·묶음 수량 미확인 · PCIe 비교와 모델 입력 제외'
});
// Keep unlike aggregation windows out of price-direction inputs.
export const novemberSxm=Object.freeze({
 source:'CCIR · BuySellRam · InvestmentVault 재인용',
 url:'https://api.github.com/repositories/1213464073/git/blobs/b94205c1979c5b1a791cbca10b2d30cf7499e54c',
 detail:'2026-11-23 기준 · 중고 H100 SXM 단품 · CCIR 180일 판매 14건 중앙값 17,025 USD 보고 · BuySellRam 8월 27일~11월 25일 16건 21,275 USD, 개봉품 제외 11건 20,000 USD 보고 · 12월 4일 보관 · 표본·기간이 달라 등락 산출 제외'
});
export function sxmCitations(asOf){
 if(validDay(asOf)&&asOf>='2026-12-05')return [sxmArchive,novemberSxm];
 return validDay(asOf)&&asOf>='2026-12-02'?[sxmArchive]:[];
}
