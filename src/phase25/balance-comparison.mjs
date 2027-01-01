// Display only. Compare adjacent balances within one saved series. H.4.1
// weekly averages have their own published change, never a chart endpoint.
import {h41BasisReference} from '../market/phase15-h41-basis-reference.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {adjacentPeriods,isBoardBalance} from './observation-status.mjs';

const signed=value=>(value>0?'+':'')+value.toLocaleString('ko-KR');

// The Wednesday balance and weekly average share a release but not a basis.
// Require the stored review as well as the post-close publication.
export function reviewedWeek(id,date,value,release,asOf){
 const ref=h41BasisReference(id,date);
 if(!ref||!validDay(asOf)||ref.wednesday!==value||ref.publication>=asOf||
    ref.checkedOn>asOf||release?.day!==ref.publication||release.link!==ref.sourceUrl||
    ![ref.average,ref.averageWeeklyChange].every(Number.isSafeInteger))return;
 return ref;
}

export function balanceComparisons(id,plot,asOf){
 const weekly=isBoardBalance(id);
 if(!plot?.samples||(!weekly&&id!=='m2'&&id!=='margin_debt'))return plot;
 const unit=id==='m2'?'USD 십억':'USD 백만';
 if(!plot.lines[unit])return plot;
 const cadence=weekly?'주간':'월간';
 const basis=weekly?'수요일 잔액':id==='m2'?'계절조정 M2':'월말 잔고';
 const scale=id==='m2'?10:1;
 for(let i=1;i<plot.samples.length;i++){
  const a=plot.samples[i-1],b=plot.samples[i];
  if(plot.breaks[i]||a.source!==b.source||!adjacentPeriods(cadence,a,b)||
     ![a,b].every(p=>Number.isSafeInteger(p.value*scale)&&p.date<=asOf&&
       (!weekly||new Date(p.date).getUTCDay()===3)))continue;
  const delta=(b.value*scale-a.value*scale)/scale;
  const prior=plot.labels[i-1];
  const detail=basis+' · '+prior+' 대비 '+signed(delta)+' '+unit+' (계산)';
  b.balance={prior,delta,unit,detail};
  // FRED uses a stable series URL. Link the dated Board release separately.
  const release=a.release;
  if(weekly&&prior===a.date&&validDay(release?.day)&&release.day>=a.date&&release.day<asOf&&
     release.day<b.release?.day&&release.link==='https://www.federalreserve.gov/releases/h41/'+release.day.replaceAll('-','')+'/'){
   b.balance.priorReceipt={source:'전주 H.4.1',url:release.link,
    detail:prior+' 수요일 잔액 '+a.value.toLocaleString('ko-KR')+' '+unit+' (보고) · '+
     release.day+(release.afterClose?' 장 마감 후':'')+' 발표 · 최초 발표값 여부 미확인'};
  }
  const ref=weekly&&reviewedWeek(id,b.date,b.value,b.release,asOf);
  if(!ref)continue;
  const {average,averageWeeklyChange:change}=ref;
  const opposite=delta*change<0;
  b.balance.week={average,change,opposite,url:ref.sourceUrl,
   detail:b.date+' 관측 · '+ref.publication+' 장 마감 후 발표 · '+detail+' / 주간 평균 '+
    average.toLocaleString('ko-KR')+' '+unit+' · 전주 대비 '+signed(change)+' '+unit+
    ' (보고)'+(opposite?' · 증감 방향 반대':'')+' · 모델 제외'};
 }
 return plot;
}
