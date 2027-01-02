// H.10 posts the previous business week's daily quotes after Monday's
// equity close, or after the next business close on a federal holiday.
// This is an earliest-use guard, not evidence of the actual publication.
const day=86400000;
const iso=t=>new Date(t).toISOString().slice(0,10);
export function h10ReleaseFloor(date){
 const t=Date.parse(date);
 if(!Number.isFinite(t))return null;
 const monday=t+(7-((new Date(t).getUTCDay()+6)%7))*day;
 const md=iso(monday).slice(5);
 const holiday=['01-01','01-02','07-04','07-05','11-11','11-12','12-25','12-26'].includes(md)||
  (md>='01-15'&&md<='01-21')||(md>='02-15'&&md<='02-21')||
  (md>='05-25'&&md<='05-31')||(md>='09-01'&&md<='09-07')||
  (md>='10-08'&&md<='10-14')||(date>='2021-06-01'&&['06-19','06-20'].includes(md));
 return iso(monday+(holiday?day:0));
}
