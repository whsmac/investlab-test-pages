// Each offset is its own sequence of disjoint maturities. Never pool offsets.
export function startMonths(full,symbol,h,replay,span=5760){
 const end=full.length-1;
 if(end<span||span%h||![20,60,120,240].includes(h))throw Error('평가 기간 확인');
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 const cohorts=[];
 for(let offset=0;offset<h;offset+=20){
  let n=0,falls=0,fallHits=0,hits=0,up=0,error=0,hold=0,fallError=0,fallHold=0;
  const direct={},ref={},declines=[];
  const first=end-span+offset;
  let scheduled=0;
  for(let i=first;i+h<=end;i+=h){
   scheduled++;
   const {date,close:base}=full[i];
   const v=replay(full.slice(0,i+1),h);
   if(v.predicted==null)continue;
   if(!Number.isFinite(v.predicted)||v.predicted<=0||v.inputs.some(x=>x.date>date||x.published>date||x.previousDate>=x.date||x.comparable<v.minimum))throw Error('전망 입력 시점 확인');
   const used=new Set([index,...v.inputs.map(x=>x.id)]);
   for(const id of used)direct[id]=(direct[id]??0)+1;
   for(const x of v.held)if(x.date&&!used.has(x.id))ref[x.id]=(ref[x.id]??0)+1;
   const {date:through,close:actual}=full[i+h];
   if(through<=date||![actual,base].every(x=>Number.isFinite(x)&&x>0))throw Error('만기 확인');
   const a=100*Math.abs(v.predicted-actual)/actual,b=100*Math.abs(base-actual)/actual;
   const hit=Math.sign(v.predicted-base)===Math.sign(actual-base);
   n++;hits+=Number(hit);up+=Number(actual>base);error+=a;hold+=b;
   if(actual<base){
    falls++;fallHits+=Number(hit);fallError+=a;fallHold+=b;
    if(h===240)declines.push({date,through,hit});
   }
  }
  const avg=(v,count)=>count?+(v/count).toFixed(4):null;
  cohorts.push({offset,from:full[first].date,through:full[first+h*scheduled].date,scheduled,n,hits,up,falls,fallHits,
   error:avg(error,n),hold:avg(hold,n),fallError:avg(fallError,falls),fallHold:avg(fallHold,falls),direct,ref,declines});
 }
 return cohorts;
}
