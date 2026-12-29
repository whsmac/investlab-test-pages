import {HBM_ASP_REFERENCE as asp} from '../market/phase15-hbm-asp-reference.mjs';

// First reviewed in 1.5 B272 (86e8deb7). This time is not the press date.
export const aspAvailableAt='2026-12-29T14:24:40.000Z';
export const aspDescription=asp.reportAsOf+' 추정 · '+asp.publishedOn+' 보도 · '+asp.population+
 ' '+asp.target+' '+asp.comparison+' '+asp.value+asp.unit+' · '+asp.definition;
export function mixSignal(date,review,now){
 if(date!=='2026-12-28'||review!==asp.checkedOn||now.toISOString().slice(0,10)!==review||
    +now<Date.parse(aspAvailableAt)||asp.kind!=='추정'||asp.target!=='CY2027'||
    asp.unit!=='% 상승'||!(Number.isFinite(asp.value)&&asp.value>0))return null;
 return {id:asp.id,label:'HBM · 삼성전자 혼합 ASP 가정',group:'chips',mix:true,
  scenario:true,estimated:true,currentOnly:true,sign:1,date:asp.publishedOn,previousDate:null,
  fields:[asp.value],unit:asp.unit,source:asp.source,url:asp.url,description:aspDescription};
}
