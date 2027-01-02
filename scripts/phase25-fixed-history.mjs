import {jointCoverage} from '../src/phase25/joint-coverage.mjs';
import {minimumCases} from '../src/analysis/forecast-periods.mjs';

// Keep the current 1.5 history length constant as the forecast origin moves.
// Compare the same v3 rule with older observations available at that origin.
export function fixedHistory(full,symbol,h,width,replay,span=5760,details=false){
 const gaps=[],nearest={};
 const policy=[];
 const first=full.length-1-span;
 if(first<width-1||width<1||span%h)throw Error('이동 이력 범위 확인');
 const group=()=>({n:0,hits:0,up:0,falls:0,fallHits:0,error:0,hold:0,direct:{},ref:{},credit:[],partial:0,partialLoss:0,joint:{short:0,thin:0,cases:0,complete:0,all:0}});
 const fixed=group(),restored=group(),common=group(),extended=group();
 let caseShort=0,inputShort=0,unresolved=0;
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 for(let i=first;i+h<full.length;i+=h){
  const {date,close:base}=full[i];
  const short=replay(full.slice(i+1-width,i+1),h);
  const long=replay(full.slice(0,i+1),h);
  const actual=full[i+h].close;
  if(![actual,base].every(v=>Number.isFinite(v)&&v>0)||full[i+h].date<=date)throw Error('만기 종가 확인');
  function add(g,v){
   if(!Number.isFinite(v.predicted)||v.predicted<=0||v.inputs.some(x=>x.date>date||x.published>date||x.previousDate>=x.date||x.comparable<v.minimum))throw Error('입력 시점 확인');
   const joint=jointCoverage(v.inputs.map(x=>x.id),v.inputs.map(x=>x.comparable),v.caseMasks,v.cases);
   if(!joint||joint.groups!==v.groups)throw Error('동시 비교 기록 확인 '+date);
   g.joint.short+=Number(joint.complete<v.minimum);
   g.joint.thin+=Number(joint.thin>0);
   g.joint.cases+=joint.n;
   g.joint.complete+=joint.complete;
   g.joint.all+=joint.all;
   const used=new Set([index,...v.inputs.map(x=>x.id)]);
   for(const x of v.inputs)if(x.id==="cdx_ig"||x.id==="cdx_hy")g.credit.push({id:x.id,origin:date,date:x.date,previousDate:x.previousDate,comparable:x.comparable,minimum:v.minimum});
   const early=v.inputs.find(x=>x.id==='cnn_fear_greed'&&x.source.startsWith('CNN 정수 재게시'));
   if(early){
    if(!early.estimated||early.date>=date||early.published!==date||early.date>'2020-09-18')throw Error('CNN 과거판 시점 확인');
    g.earlyCnn={n:(g.earlyCnn?.n??0)+1,date,observed:early.date,previous:early.previousDate,comparable:early.comparable,minimum:v.minimum};
   }
   for(const id of used)g.direct[id]=(g.direct[id]??0)+1;
   for(const x of v.held)if(x.date&&!used.has(x.id))g.ref[x.id]=(g.ref[x.id]??0)+1;
   if(v.inputs.some(x=>x.comparable<v.cases)){
    g.partial++;
    g.partialLoss+=Number(Math.abs(v.predicted-actual)>Math.abs(base-actual));
   }
   const hit=Math.sign(v.predicted-base)===Math.sign(actual-base);
   g.n++;g.hits+=Number(hit);g.up+=Number(actual>base);
   if(actual<base){g.falls++;g.fallHits+=Number(hit)}
   g.error+=100*Math.abs(v.predicted/actual-1);
   g.hold+=100*Math.abs(base/actual-1);
  }
  if(details&&short.predicted!=null){
   const target=short.inputs.find(x=>x.id==="fed_target_range");
   if(target)policy.push({...target,origin:date,minimum:short.minimum});
   for(const x of short.held){
    if(!x.date||x.id===index)continue;
    const missing=short.minimum-x.comparable;
    if(missing<=0)throw Error('참고 지표 기준 확인 '+x.id);
    if(!nearest[x.id]||nearest[x.id].missing>=missing)
     nearest[x.id]={date,observed:x.date,missing,minimum:short.minimum,source:x.source,estimated:x.estimated};
   }
  }
  if(short.predicted==null){
   if(details){
    const counts=v=>({cases:v.cases,inputs:v.inputs.length,groups:v.groups});
    gaps.push({date,end:full[i+h].date,limited:counts(short),all:counts(long),restored:long.predicted!=null});
   }
   if(short.cases<minimumCases[h])caseShort++;else inputShort++;
   if(long.predicted==null)unresolved++;else add(restored,long);
  }else{
   add(fixed,short);
   if(long.predicted!=null){add(common,short);add(extended,long)}
  }
 }
 for(const g of [fixed,common,extended,restored])for(const key of ['error','hold'])g[key]=g.n?+(g[key]/g.n).toFixed(4):null;
 return {...(details?{gaps,nearest,policy}:{}),h,width,from:full[first].date,through:full.at(-1).date,scheduled:span/h,caseShort,inputShort,unresolved,fixed,common,extended,restored};
}

// Check missing public comparisons on exactly the same historical cases.
// Retain counts only. Never copy private quotes or revise a saved forecast.
export function originCheck(f,replay,chosen,rows){
 const prior=new Map(rows.slice(1).map((v,i)=>[v.date,rows[i].date]));
 if(f.cases.length!==replay.cases)throw Error('기준 사례 수 불일치');
 const date=f.actual.at(-1).date;
 return f.coverage.used.flatMap(v=>{
  if(!v.shortHistory?.ends.length||!['us10y','wti'].includes(v.id))return [];
  const read=chosen.get(v.id),now=read(date);
  if(!now||now.date!==v.date||now.previousDate!==v.previousDate||now.signs[0]!==v.signs[0])return [];
  const missing=new Set(v.shortHistory.ends);
  const eligible=f.cases.filter(c=>{
   if(!missing.has(c.end))return false;
   const x=read(c.end);
   return x&&x.date===c.end&&x.previousDate===prior.get(c.end)&&x.source===now.source&&x.estimated===now.estimated;
  });
  const used=replay.predicted!=null&&replay.inputs.find(x=>x.id===v.id);
  return [{id:v.id,first:v.shortHistory.first,n:f.cases.length,public:v.comparable,short:missing.size,
   matched:eligible.length,archive:used?used.comparable:null}];
 });
}
