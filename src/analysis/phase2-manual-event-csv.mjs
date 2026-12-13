// Local descriptive import. Original source/rights declaration is not verification.
import {splitEventRows} from './phase2-event-discovery.mjs';
export function parseManualEventCsv(raw,{ticker,source,consent=false,through=new Date().toISOString().slice(0,10)}={}){
 if(consent!==true||!['NDX','SPX'].includes(ticker)||typeof source!=='string'||!source.trim()||source.length>500||typeof raw!=='string'||raw.length>4000000)throw Error('지수·출처·이용조건 확인 필요');
 const lines=raw.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/),header=lines.shift()?.trim().toLowerCase();
 if(!['date,close','observation_date,close','날짜,종가'].includes(header)||lines.length<2||lines.length>12000)throw Error('CSV 열은 Date,Close 또는 날짜,종가 (오름차순)');
 const rows=lines.map(l=>{
  const v=l.split(',');if(v.length!==2)throw Error('CSV 열수 오류');
  const [date,value]=v.map(s=>s.trim());
  if(!['','.'].includes(value)&&!/^\d+(?:\.\d+)?$/.test(value))throw Error('종가 숫자 형식 오류');
  return {date,close:['','.'].includes(value)?null:Number(value)};
 });
 if(rows.at(-1).date>through)throw Error('미래 날짜는 관측자료로 등록할 수 없습니다.');
 if(rows[0].date<'1990-01-01')throw Error('1990년 이후 자료만 등록');
 const segments=splitEventRows(rows),observed=segments.flat();
 if(observed.length<2)throw Error('관측 종가 부족');
 return {local:true,manual:true,source:source.trim(),calendar:'사용자 자료 · 거래일 달력 미검증',asOf:observed.at(-1).date,series:{[ticker]:{status:'ok',ticker,source:source.trim(),first:observed[0].date,last:observed.at(-1).date,count:observed.length,missing:rows.length-observed.length,segments}},modelEligible:false};
}
