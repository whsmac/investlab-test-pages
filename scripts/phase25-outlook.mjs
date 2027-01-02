import {jointCoverage} from '../src/phase25/joint-coverage.mjs';
import {nextIndexSession,consecutiveIndexCloses} from '../src/phase25/index-sessions.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

// Export derived estimates and input provenance only. No quote series or issue records.
export function archiveOutlook(symbol,base,h,v){
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 const used=new Map(v.inputs.map(x=>[x.id,x]));
 const held=new Map(v.held.map(x=>[x.id,x]));
 const ready=v.predicted!=null;
 if(ready&&(!Number.isFinite(v.predicted)||v.predicted<=0||used.size<2||v.groups<2))throw Error('산출 기준 확인');
 const roles=trackerDefinitions.map(({id})=>{
  const x=used.get(id)??held.get(id);
  if(x?.date&&(!validDay(x.previousDate)||!validDay(x.date)||x.previousDate>=x.date||x.date>base.date||
    x.published!=null&&(!validDay(x.published)||x.published>base.date)))throw Error('보관 지표 시점 확인 '+id);
  const direct=ready&&(used.has(id)||id===index);
  if(used.has(id)&&(!x.source||typeof x.estimated!=='boolean'||x.comparable<v.minimum||x.comparable>v.cases))throw Error('입력 근거 확인 '+id);
  return {id,role:direct?'직접 입력':x?.date&&!used.has(id)?'참고':'보류',
   reason:direct?(id===index?'기준 종가와 지수 경로'+(used.has(id)?' · 방향 가중':''):'방향 가중'):
   used.has(id)?'전망 산출 보류':x?.reason??'보관 비교 이력 없음',
   ...(x?.date?{source:x.source,date:x.date,previous:x.previousDate,published:x.published,estimated:x.estimated,comparable:x.comparable}:{})};
 });
 const pct=ready?+((v.predicted/base.close-1)*100).toFixed(4):null;
 const joint=ready?jointCoverage(v.inputs.map(x=>x.id),v.inputs.map(x=>x.comparable),v.caseMasks,v.cases):undefined;
 if(ready&&v.caseMasks&&joint?.groups!==v.groups)throw Error('지표군 동시 비교 확인');
 return {h,pct,joint,n:v.cases,minimum:v.minimum,groups:v.groups,roles};
}

// Last completed interval is part of the existing simulation, not a new issue.
export function priorInterval(symbol,rows,h,run){
 if(rows.length<=h)return null;
 const term=rows.slice(-h-1);
 if(term.slice(1).some((r,i)=>!consecutiveIndexCloses(term[i],r,7)||nextIndexSession(term[i].date)!==r.date))return null;
 const history=rows.slice(0,-h),base=history.at(-1);
 const v=run(history,h);
 if(v.predicted==null)return null;
 const {pct,roles,joint}=archiveOutlook(symbol,base,h,v);
 const actual=rows.at(-1).close;
 if(!(actual>0&&Number.isFinite(actual)))throw Error('만기 종가 확인');
 const ids=role=>roles.filter(v=>v.role===role).map(v=>v.id);
 const evidence=roles.filter(x=>x.date).map(({id,source,previous,date,published,estimated,comparable})=>
  [id,source,previous,date,published??null,estimated,comparable]);
 return {evidence,joint,minimum:v.minimum,direct:ids('직접 입력'),reference:ids('참고'),n:v.cases,from:base.date,through:rows.at(-1).date,pct,actual:+(100*(actual/base.close-1)).toFixed(4),
  hit:Math.sign(v.predicted-base.close)===Math.sign(actual-base.close),
  error:+(100*Math.abs(v.predicted/actual-1)).toFixed(4),hold:+(100*Math.abs(base.close/actual-1)).toFixed(4)};
}
