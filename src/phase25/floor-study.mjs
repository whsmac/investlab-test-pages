// Compare two pre-specified rules on identical paths. Never include the
// maturity itself in the warning window or use its close to set a threshold.
export function firstCrossing(paths,closes,threshold,days=1){
 const horizon=closes.length-1;
 if(![1,2].includes(days)||paths.length!==3||paths.some(p=>p.length!==horizon+1||p[0]!==closes[0])||
    !(threshold>0&&Number.isFinite(threshold))||horizon<2)throw Error('경로 또는 이탈률 기준 확인');
 let floorDay=null,baseDay=null,floorRun=0,baseRun=0;
 for(let i=1;i<horizon;i++){
  const floor=Math.min(...paths.map(p=>p[i])),price=closes[i];
  if(![floor,price,closes[0]].every(v=>v>0&&Number.isFinite(v)))throw Error('이탈률 비교 종가 확인');
  floorRun=100*(floor-price)/floor>=threshold?floorRun+1:0;
  baseRun=100*(closes[0]-price)/closes[0]>=threshold?baseRun+1:0;
  if(floorDay===null&&floorRun>=days)floorDay=i;
  if(baseDay===null&&baseRun>=days)baseDay=i;
 }
 const last=closes[horizon];
 if(!(last>0&&Number.isFinite(last)))throw Error('만기 종가 확인');
 return {horizon,floorDay,baseDay,down:last<closes[0]};
}
export function crossingStats(events){
 const down=events.filter(e=>e.down);
 const stats=key=>{
  const lead=down.filter(e=>e[key]!=null).map(e=>e.horizon-e[key]).sort((a,b)=>a-b);
  const mid=Math.floor(lead.length/2);
  return {hits:lead.length,falseAlarms:events.filter(e=>!e.down&&e[key]!=null).length,
   median:lead.length?(lead[mid]+lead[Math.floor((lead.length-1)/2)])/2:null};
 };
 return {total:events.length,down:down.length,floor:stats('floorDay'),base:stats('baseDay')};
}

export function warningText(study){
 const {total,down,floor,base}=study;
 const rate=(n,d)=>d?n+'/'+d+'건':'표본 없음';
 const describe=(label,row)=>label+' · 하락 포착 '+rate(row.hits,down)+' · 보합·상승 중 경고 '+
  rate(row.falseAlarms,total-down)+(row.median==null?'':' · 하락 포착 시 만기까지 중앙값 '+row.median+'거래일');
 return [describe('세 경로 하단 대비',floor),describe('기준 종가 대비',base)];
}

// Compare exact pairs, not differences between two population medians.
export function confirmationCost(pairs){
 const delays=[];
 let missed=0,prevented=0;
 for(const [one,two] of pairs){
  if(one.down!==two.down||one.horizon!==two.horizon)throw Error('평가 구간 불일치');
  if(two.floorDay!=null){
   if(one.floorDay==null||two.floorDay<=one.floorDay)throw Error('연속 이탈 시점 확인');
   if(one.down)delays.push(two.floorDay-one.floorDay);
  }else if(one.floorDay!=null){
   if(one.down)missed++;
   else prevented++;
  }
 }
 delays.sort((a,b)=>a-b);
 const n=delays.length;
 return {prevented,missed,both:n,median:n?(delays[Math.floor(n/2)]+delays[Math.floor((n-1)/2)])/2:null,
  max:n?delays[n-1]:null};
}
export function costText(c){
 return '보합·상승 경고 '+c.prevented+'건 감소 · 하락 포착 '+c.missed+'건 감소'+
  (c.both?' · 둘 다 포착한 하락 '+c.both+'건에서 경고 지연 중앙값 '+c.median+'거래일, 최대 '+c.max+'거래일':'');
}
