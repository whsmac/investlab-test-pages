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

const assets=['fed_assets','fed_treasuries'];
const deposits=['bank_reserves','tga'];
const seriesCodes={fed_assets:'WALCL',fed_treasuries:'WSHOTSL',bank_reserves:'WRBWFRBL',tga:'WDTGAL'};

// Match the two Wednesday endpoints and both releases. Never treat the
// Treasury portfolio as an additional asset or infer transfers from balances.
export function balanceBreakdown(id,ref,event,asOf,plotFor){
 const keys=assets.includes(id)?assets:deposits.includes(id)?deposits:null;
 if(!keys||!validDay(asOf)||!validDay(ref?.date)||ref.conflict||ref.comparisonHold||
    ref.kind!=='보고'||!event?.afterClose||!validDay(event.published)||event.published<ref.date||event.published>=asOf||
    event.url!==ref.url||event.url!=='https://www.federalreserve.gov/releases/h41/'+event.published.replaceAll('-','')+'/')return;
 const pairs=[];
 for(const key of keys){
  const plot=plotFor(key,asOf);
  const [a,b]=plot?.samples?.slice(-2)??[];
  if(!a||!b||plot.breaks.at(-1)||b.date!==ref.date||!adjacentPeriods('주간',a,b)||
     new Date(b.date).getUTCDay()!==3||b.balance?.unit!=='USD 백만'||b.balance.prior!==a.date||
     !b.balance.priorReceipt||b.balance.priorReceipt.url!==a.release?.link||
     b.release?.day!==event.published||b.release.link!==event.url||
     ![a,b].every(p=>p.release?.afterClose&&Number.isSafeInteger(p.value)&&p.value>=0&&
       p.url==='https://fred.stlouisfed.org/'+(key==='tga'?'data/':'series/')+seriesCodes[key])||b.balance.delta!==b.value-a.value)return;
  if(key===id&&ref.display!==b.value+' USD 백만')return;
  if(keys===deposits&&!reviewedWeek(key,b.date,b.value,b.release,asOf))return;
  pairs.push([a,b]);
 }
 const [[start,end],[otherStart,otherEnd]]=pairs;
 if(start.date!==otherStart.date||start.release.link!==otherStart.release.link)return;
 const x=end.balance.delta,y=otherEnd.balance.delta;
 let detail=start.date+' → '+end.date+' 수요일 잔액 증감 (보고값으로 계산 · USD 백만) · ';
 if(keys===assets){
  if(start.value<otherStart.value||end.value<otherEnd.value)return;
  detail+='총자산 '+signed(x)+' (보유 국채 '+signed(y)+' · 국채 외 자산 '+signed(x-y)+')';
 }else{
  detail+='은행 지급준비금 '+signed(x)+' · 미 재무부 계좌 '+signed(y)+' · 직접 이체 여부는 알 수 없음';
  if(end.balance.week?.opposite&&otherEnd.balance.week?.opposite)detail+=' · 두 항목 모두 주간 평균과 증감 방향 반대';
 }
 return {detail:detail+' · 모델 입력 제외',comparisonSource:'전주 H.4.1',comparisonUrl:start.release.link};
}
