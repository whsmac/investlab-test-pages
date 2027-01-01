import {positions} from './chart-axis.mjs';

// These cards use a different spelling of the chart unit or add the
// quote basis. Never interchange chip and wafer prices on a numeric match.
const cardUnits=new Map([
 ['m2',['USD 십억','십억 USD']],
 ['dram_price',['USD/칩','USD (공개 호가 세션 평균)']],
 ['nand_price',['USD/wafer','USD (공개 호가 세션 평균)']]
]);

// A compact trace must end at the displayed observation, including its precision.
// A related series with another unit, date or basis stays in the detail view.
export function trendPoints(chart,date,display,id){
 if(!chart||!date||chart.labels.length<3||Object.keys(chart.lines).length!==1)return;
 const {labels,breaks=[]}=chart;
 const last=labels.at(-1);
 if(![7,10].includes(last.length)||date.slice(0,last.length)!==last)return;
 const values=Object.values(chart.lines)[0];
 if(values.length!==labels.length||!values.every(Number.isFinite))return;
 const match=/^([+−-]?[\d,]+(?:\.(\d+))?)(?=\s|%|$)/.exec(display);
 if(!match)return;
 if(id){
  const [unit]=Object.keys(chart.lines);
  const [expected,shownUnit]=cardUnits.get(id)??[unit,unit];
  if(unit!==expected||display.slice(match[0].length).trim()!==shownUnit)return;
  if(chart.samples?.length!==labels.length||labels.some((label,i)=>{
   const point=chart.samples[i];
   return point?.date?.slice(0,label.length)!==label||point.value!==values[i];
  }))return;
 }
 const shown=Number(match[1].replaceAll(',','').replace('−','-'));
 if(!Number.isFinite(shown)||Math.abs(shown-values.at(-1))>0.5*10**-(match[2]?.length??0))return;
 if(labels.some((day,i)=>i&&day<=labels[i-1]))return;
 return scale(labels,values,breaks,Math.min(...values),Math.max(...values));
}

function scale(labels,values,breaks,low,high){
 const ratios=positions(labels,true);
 return values.map((v,i)=>({
  x:2+ratios[i]*196,y:low===high?22:40-36*(v-low)/(high-low),
  start:!i||!!breaks[i]
 }));
}

// Draw both limits on the same scale, stopping at the effective date.
// A later repeat of the range is not another policy decision.
export function policyRange(chart,date,display){
 const end=chart?.labels.indexOf(date)??-1;
 const match=/^(\d+\.\d+)~(\d+\.\d+)%$/.exec(display);
 if(end<2||!match)return;
 const labels=chart.labels.slice(0,end+1);
 const bounds=['하한 %','상한 %'].map(k=>chart.lines[k]?.slice(0,end+1));
 if(bounds.some((v,i)=>!v||v.length!==labels.length||!v.every(Number.isFinite)||v[end]!==Number(match[i+1])))return;
 if(labels.some((d,i)=>bounds[0][i]>bounds[1][i]||(i&&d<=labels[i-1])))return;
 return bounds.map(v=>scale(labels,v,chart.breaks??[],Math.min(...bounds[0]),Math.max(...bounds[1])));
}

export function priorQuote(id,chart,date,display){
 if(!['sp500_forward_pe','gpu_price'].includes(id)||chart?.labels.length!==2)return;
 const [first,last]=chart.labels;
 const gpu=id==='gpu_price';
 const values=chart.lines[gpu?'USD':'배'];
 if(last!==date||first>=last||values?.length!==2||!values.every(Number.isFinite))return;
 const format=v=>gpu?v.toLocaleString('en-US')+' USD/card':v.toFixed(2)+' 배';
 const quote=gpu?display.split(' · ').at(-1):display;
 if(quote!==format(values[1])||chart.samples?.length!==2||chart.samples.some((s,i)=>s.date!==chart.labels[i]||s.value!==values[i]||s.comparisonHold))return;
 return first+(gpu?' 호가 ':' ')+format(values[0]);
}

export function addTrend(card,chart,date,display,id){
 const range=id==='fed_target_range';
 const lines=range?policyRange(chart,date,display):[trendPoints(chart,date,display,id)];
 if(!lines?.[0])return;
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 200 44');
 svg.setAttribute('preserveAspectRatio','none');
 svg.setAttribute('aria-hidden','true');
 svg.classList.add('route-trace');
 for(const points of lines){
  const line=document.createElementNS(ns,'path');
  const path=points.map(({x,y,start})=>{
   const step=range&&!start;
   return (start?'M':step?'H':'L')+x.toFixed(2)+(step?'V':' ')+y.toFixed(2);
  });
  line.setAttribute('d',path.join(' '));
  svg.append(line);
  for(const [i,p] of points.entries()){
   if(i<points.length-1&&!(p.start&&points[i+1].start))continue;
   const dot=document.createElementNS(ns,'circle');
   dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);
   dot.setAttribute('r',i===points.length-1?2:1.5);
   svg.append(dot);
  }
 }
 const period=document.createElement('span');
 period.className='route-period';
 period.textContent=(range?'하한·상한 ':'')+chart.labels[0]+' ~ '+(range?date:chart.labels.at(-1));
 card.append(svg,period);
 return true;
}
