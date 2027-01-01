// Use the same font to measure and draw both SVG and canvas labels.
export function axisFont(width){
 return width>=540?'16px system-ui':'14px system-ui';
}

// Preserve trading-session offsets. Only dated reports use elapsed calendar time.
export function positions(labels,calendar=false){
 const dates=labels.map(v=>Date.parse(v));
 const span=dates.at(-1)-dates[0];
 if(calendar&&dates.every((d,i)=>Number.isFinite(d)&&(!i||d>=dates[i-1])))
  return dates.map(d=>span ? (d-dates[0])/span : .5);
 return labels.map((_,i)=>labels.length===1 ? .5 : i/(labels.length-1));
}

// Fit labels to actual pixel widths, prioritizing the endpoints and reference.
export function axisTicks(labels,x,left,right,measure,reference=-1){
 const years=new Set(labels.filter(t=>/^\d{4}-/.test(t)).map(t=>t.slice(0,4)));
 const candidates=labels.map((label,i)=>{
  const text=/^\d{4}-\d\d-\d\d$/.test(label)?
   (years.size>1?label.slice(2):label.slice(5)):label.replace(/거래일$/,'일');
  const width=measure(text);
  const start=Math.max(left,Math.min(right-width,x(i)-width/2));
  return {i,text,start,end:start+width};
 });
 const ticks=[];
 function add(t){
  if(!t||t.end>right||ticks.some(u=>t.start<u.end+10&&t.end>u.start-10))return false;
  ticks.push(t);return true;
 }
 add(candidates.at(-1));add(candidates[0]);add(candidates[reference]);
 // Subdivide the widest unlabelled interval first.
 while(ticks.length){
  const ordered=ticks.slice().sort((a,b)=>a.i-b.i);
  let best=null,width=0;
  for(let k=1;k<ordered.length;k++){
   const a=ordered[k-1],b=ordered[k],gap=b.start-a.end;
   if(gap<=width)continue;
   let nearest=Infinity;
   for(let i=a.i+1;i<b.i;i++){
    const t=candidates[i];
    if(t.start<a.end+10||t.end>b.start-10)continue;
    const offset=Math.abs(t.start+t.end-a.end-b.start);
    if(offset<nearest){nearest=offset;best=t;width=gap;}
   }
  }
  if(!add(best))break;
 }
 return ticks.sort((a,b)=>a.i-b.i);
}

export function levelScale(values,height){
 const low=Math.min(...values),high=Math.max(...values);
 const pad=high===low?Math.max(.01,Math.abs(high)*.001):(high-low)*.09;
 const min=low-pad,max=high+pad;
 const rough=(max-min)/Math.max(3,Math.min(7,Math.floor(height/46)));
 const power=10**Math.floor(Math.log10(rough));
 const factor=[1,2,2.5,5,10].find(n=>n*power>=rough);
 const step=power*factor;
 const ticks=[];
 const first=Math.ceil(min/step);
 for(let i=0;i<12&&(first+i)*step<=max;i++)ticks.push((first+i)*step);
 const digits=Math.min(10,Math.max(0,Math.ceil(-Math.log10(step))+(factor===2.5?1:0)));
 const format=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:digits});
 return {ticks,format,ratio:v=>(max-v)/(max-min)};
}
