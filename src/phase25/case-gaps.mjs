// Missing dates are review targets, never observations or model inputs.
import {reviewColumns,reviewRange} from './case-reports.mjs';
import {validDay} from '../market/phase15-model.mjs';

// The retained side identifies the series, never the missing value or its release.
export function partialGap(index,{start,end},record){
 const kept=record.partial||record.singleDay;
 if(!record.reason||!['from','to'].includes(kept)||record[kept+'Value']==null)return;
 const side=kept==='from'?'to':'from';
 const date=record[side],url=record[kept+'Url'],source=record.source;
 if(!date||(!validDay(date)&&!validDay(date+'-01'))||record[side+'Value']!=null)return;
 const status=record.reason+(record.alternateSession?' · 4개 시계열 공동 미관측 · 휴무 여부 미확인':'');
 const key=JSON.stringify([date,url,source,status,record.kind]);
 if(!index.has(key))index.set(key,{date,url,source,status,uses:[],kind:record.kind,
  note:'확인된 한쪽 값의 출처 · 미확인 값과 발표일은 보충하지 않음'});
 index.get(key).uses.push({start,end,position:(side==='from'?'A':'B')+' 미확인 · '+record[kept]+'만 확인'});
}

// A series URL describes the retained sample, not a release for the missing month.
export function missingMonthGaps(index,{start,end},r){
 const range=r.missingMonths;
 if(!range||!r.reason||r.fromValue!=null||r.toValue!=null||!range.first||!range.last)return;
 const {first,last,url}=range;
 const valid=d=>d?.length===first.length&&validDay(d.length===7?d+'-01':d);
 if(![first,last,r.from,r.to].every(valid)||first>last||r.from>=r.to)return;
 for(const [date,position] of [[r.from,'A'],[r.to,'B']]){
  const status=date<first?'보관 시작일 이전':date>last?'보관 종료일 이후':'보관판 관측값 미확인';
  const key=JSON.stringify([date,url,r.source,r.kind,first,last]);
  if(!index.has(key))index.set(key,{date,source:r.source,url,kind:r.kind,status,uses:[],missingBoth:true,
   note:'보관 표본 '+first+' ~ '+last+' · 링크는 표본 출처이며 해당 월 수치·발표일 미확인'});
  index.get(key).uses.push({start,end,position:position+' 미확인 · 두 값 모두 없음'});
 }
}

export function caseGaps(reader,sessions,windows){
 const {id}=reader;
 if(!['vix','hy_spread','btc_etf','sp500_growth_margin'].includes(id))return [];
 const [checked,source,note,urls]=reviewColumns(id);
 const [first,last]=reviewRange(id);
 const targets=new Map();
 for(const {start,end,prior} of sessions){
  const add=(date,position,status,url=urls,published='')=>{
   const key=date+'|'+url;
   if(!targets.has(key))targets.set(key,{date,status,url,published,checked,source,note,uses:[]});
   targets.get(key).uses.push({start,end,position});
  };
  if(id==='sp500_growth_margin'){
   const docs=reader.read({start,end}).points.filter(p=>p.value===null&&p.url?.startsWith('https://'));
   if(!docs.length)add(start+' ~ '+end,'사례 구간','동일 전망 연도 성장률·순이익률 발표판 미확인','');
   for(const p of docs)add(p.date,p.metric,'문서 위치만 확인 · 성장률 수치·순이익률 미확인',p.url,p.published);
   continue;
  }
  const dates=[[end,'종료일']];
  if(validDay(prior)&&prior>=start&&prior<end)dates.push([prior,'직전 거래일']);
  for(const [date,role] of dates){
   const day=windows.get(end)?.days.find(d=>d.date===date);
   const status=id==='btc_etf'?(day?.status==='합계 불일치 구간'?'불일치 구간 내 · 해당 일자 불일치 여부 미확인':day?.status??'대조 기록 없음'):
    first&&(date<first||date>last)?'대조 기록 기간 밖':id==='vix'?'일별 종가 미보존':'일별 스프레드 미보존';
   add(date,role,status);
  }
 }
 return [...targets.values()].sort((a,b)=>b.date.localeCompare(a.date));
}

// Monthly targets can occur on either side of overlapping case windows.
// Keep the original case-to-source mapping, even for different editions.
function groupedTargets(targets){
 const result=[],months=new Map();
 for(const t of targets){
  if(!t.kind||!validDay(t.date+'-01')){
   result.push([t]);
   continue;
  }
  if(!months.has(t.date)){
   const group=[];
   months.set(t.date,group);
   result.push(group);
  }
  months.get(t.date).push(t);
 }
 return result;
}

export function gapRows(symbol,asOf,groups){
 const rows=[['지수','검토 기준일','코드','지표','확인 대상일 또는 구간','구분','상태','출처','출처 확인일','문서 발표일','URL','대조 범위','관련 사례 시작 → 종료 (용도)','추가 출처 URL','관련 사례 수','사례별 출처 구분']];
 const distinct=values=>[...new Set(values.filter(Boolean))].join(' / ');
 const kind=t=>t.missingBoth?'보관 표본 · '+t.kind:'확인된 쪽 · '+t.kind;
 for(const [reader,targets] of groups)for(const group of groupedTargets(targets)){
  const [t]=group,estimate=reader.id==='sp500_growth_margin';
  const uses=group.flatMap(item=>item.uses);
  const urls=[...new Set(group.map(item=>item.url).filter(Boolean))];
  const mapping=group.length>1?distinct(group.flatMap(item=>item.uses.map(u=>
   u.start+' → '+u.end+' · '+kind(item)+' · '+item.source+' · '+item.url))):'';
  rows.push([symbol,asOf,reader.id,reader.label,t.date,t.kind?distinct(group.map(kind)):estimate?'추정 대상':'보고 대상',
   distinct(group.map(item=>item.status)),estimate?(t.url?'FactSet Earnings Insight':'출처 미확인'):distinct(group.map(item=>item.source)),
   estimate?'':t.checked,t.published,urls[0],estimate?'동일 연도 전망판':distinct(group.map(item=>item.note)),
   distinct(uses.map(u=>u.start+' → '+u.end+' ('+u.position+')')),urls.slice(1).join(' '),
   new Set(uses.map(u=>u.start+'|'+u.end)).size,mapping]);
 }
 return rows;
}
