import {positions} from './chart-axis.mjs';

// A compact trace must end at the displayed observation, including its precision.
// A related series with another unit, date or basis stays in the detail view.
export function trendPoints(chart,date,display){
 if(!chart||!date||chart.labels.length<3||Object.keys(chart.lines).length!==1)return;
 const {labels,breaks=[]}=chart;
 const last=labels.at(-1);
 if(![7,10].includes(last.length)||date.slice(0,last.length)!==last)return;
 const values=Object.values(chart.lines)[0];
 if(values.length!==labels.length||!values.every(Number.isFinite))return;
 const match=/^([+−-]?[\d,]+(?:\.(\d+))?)(?=\s|%|$)/.exec(display);
 if(!match)return;
 const shown=Number(match[1].replaceAll(',','').replace('−','-'));
 if(!Number.isFinite(shown)||Math.abs(shown-values.at(-1))>0.5*10**-(match[2]?.length??0))return;
 if(labels.some((day,i)=>i&&day<=labels[i-1]))return;
 const ratios=positions(labels,true),low=Math.min(...values),high=Math.max(...values);
 return values.map((v,i)=>({
  x:2+ratios[i]*196,y:low===high?22:40-36*(v-low)/(high-low),
  start:!i||!!breaks[i]
 }));
}

export function addTrend(card,chart,date,display){
 const points=trendPoints(chart,date,display);
 if(!points)return;
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 200 44');
 svg.setAttribute('preserveAspectRatio','none');
 svg.setAttribute('aria-hidden','true');
 svg.classList.add('route-trace');
 const line=document.createElementNS(ns,'path');
 line.setAttribute('d',points.map(({x,y,start})=>(start?'M':'L')+x.toFixed(2)+' '+y.toFixed(2)).join(' '));
 svg.append(line);
 for(const [i,p] of points.entries()){
  if(i<points.length-1&&!(p.start&&points[i+1].start))continue;
  const dot=document.createElementNS(ns,'circle');
  dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);
  dot.setAttribute('r',i===points.length-1?2:1.5);
  svg.append(dot);
 }
 const period=document.createElement('span');
 period.className='route-period';
 period.textContent=chart.labels[0]+' ~ '+chart.labels.at(-1);
 card.append(svg,period);
 return true;
}
