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
