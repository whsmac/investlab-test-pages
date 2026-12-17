// Research-only display policy: calendar dates remain actual observation dates.
// Relative session labels (D+5 etc.) are not converted into invented dates.
// Cadence changes with the calendar span, never by creating a missing session.
export function calendarTickPolicy(rows,capacity){
 if(!rows.length||!rows.every((r,i)=>/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&Number.isFinite(Date.parse(r.date))&&new Date(Date.parse(r.date)).toISOString().slice(0,10)===r.date&&(!i||rows[i-1].date<r.date)))return null;
 const days=(Date.parse(rows.at(-1).date)-Date.parse(rows[0].date))/86400000;
 const cadence=days<=35?(rows.length<=capacity?'day':'week'):days<=100?'week':days<=370?'month':days<=3*366?(days<=2*366&&capacity>=12?'month':'quarter'):days<=5*366?(capacity>=12?'quarter':'year'):days<=10*366?'year':days<=20*366?'2-year':'5-year';
 const key=r=>{const y=Number(r.date.slice(0,4)),m=Number(r.date.slice(5,7));switch(cadence){case 'day':return r.date;case 'week':return Math.floor((Date.parse(r.date)/86400000+3)/7);case 'month':return y*12+m;case 'quarter':return y*4+Math.floor((m-1)/3);case 'year':return y;case '2-year':return Math.floor(y/2);default:return Math.floor(y/5);}};
 const indices=[0];let last=key(rows[0]);for(let i=1;i<rows.length-1;i++){const k=key(rows[i]);if(k!==last){indices.push(i);last=k;}}
 if(rows.length>1)indices.push(rows.length-1);
 if(indices.length>capacity){const selected=new Set(Array.from({length:Math.max(2,capacity)},(_,i)=>indices[Math.round(i*(indices.length-1)/(Math.max(2,capacity)-1))]));return {cadence,indices:[...selected]};}
 return {cadence,indices};
}
// Visible finite values only. Fixed comparative axes remain intentionally fixed.
export function visibleValueBounds(rows,keys,{fixed=null,extra=null,flatPadding=.05}={}){
 let lo=Infinity,hi=-Infinity;
 const add=v=>{if(Number.isFinite(v)){lo=Math.min(lo,v);hi=Math.max(hi,v);}};
 for(const r of rows){for(const k of keys)add(r[k]);if(extra)for(const v of extra(r))add(v);}
 if(lo===Infinity)return null;
 if(Array.isArray(fixed)&&fixed.length===2&&fixed.every(Number.isFinite)&&fixed[0]<=lo&&fixed[1]>=hi&&fixed[0]<fixed[1])return fixed.slice();
 if(lo===hi){const d=Math.max(Math.abs(lo)*flatPadding,1);return [Math.max(-Number.MAX_VALUE,lo-d),Math.min(Number.MAX_VALUE,hi+d)];}
 return [lo,hi];
}
export function valueAxisFraction(value,lo,hi){const s=Math.max(Math.abs(lo),Math.abs(hi),1);const span=hi-lo;return Number.isFinite(span)&&span>0?(value-lo)/span:(value/s-lo/s)/(hi/s-lo/s);}
export function valueAxisTick(lo,hi,f){return lo*(1-f)+hi*f;}
export function researchDateTicks(rows,width,left,right,{fontSize=10,position=null,calendarCadence=false}={}){
 const n=rows.length;if(!n)return [];
 const label=i=>String(rows[i].date);
 if(n===1&&!position)return [{i:0,label:label(0),anchor:'middle'}];
 const plot=Math.max(0,width-left-right),gap=10;
 const span=i=>{let anchor=n===1?'middle':i===0?'start':i===n-1?'end':'middle';const text=label(i);
   const w=[...text].reduce((s,c)=>s+(/[^\x00-\x7f]/.test(c)?fontSize:fontSize*.65),0);
   const x=position?position(rows[i],i):left+plot*i/(n-1);
   if(position){const proposed=x-(anchor==='end'?w:anchor==='middle'?w/2:0);if(proposed<0)anchor='start';else if(proposed+w>width)anchor='end';}
   const a=x-(anchor==='end'?w:anchor==='middle'?w/2:0);
   return {i,label:text,anchor,a,b:a+w};
 };
 if(n===1){const {i,label,anchor}=span(0);return [{i,label,anchor,line:0}];}
 const count=Math.max(2,Math.min(n,Math.floor(plot/80)+1));const policy=calendarCadence?calendarTickPolicy(rows,count):null;
 const chosen=[span(0),span(n-1)];
 // On extremely narrow plots, keep endpoints on separate rows.
 if(chosen[0].b+gap>chosen[1].a)return [{...chosen[0],line:0},{...chosen[1],line:1}];
 const candidates=policy?policy.indices.slice(1,-1):Array.from({length:Math.max(0,count-2)},(_,j)=>Math.round((j+1)*(n-1)/(count-1)));
 for(const i of candidates){const c=span(i);if(chosen.every(v=>c.b+gap<=v.a||c.a>=v.b+gap))chosen.push(c);}
 return chosen.sort((a,b)=>a.i-b.i).map(({i,label,anchor})=>({i,label,anchor,line:0}));
}
export function previousObservedChange(rows,index,key='close'){
 const v=rows[index]?.[key],p=rows[index-1]?.[key];
 if(!Number.isFinite(v)||!Number.isFinite(p))return null;
 return {previousDate:rows[index-1].date,delta:v-p,pct:p>0?(v/p-1)*100:null};
}
export function signedNumber(v,digits=1){
 return Number.isFinite(v)?(v>0?'+':'')+v.toLocaleString('en-US',{maximumFractionDigits:digits,minimumFractionDigits:digits}):'미확인';
}
export function observedChangeText(rows,i,key='close',unit='',digits=1,{relativePercent=true}={}){
 const c=previousObservedChange(rows,i,key);
 return c?'직전 표시 관측일 '+c.previousDate+' 대비 '+signedNumber(c.delta,digits)+(unit?' '+unit:'')+(!relativePercent||c.pct===null?'':' ('+signedNumber(c.pct,2)+'%)'):'직전 표시 관측값 없음';
}
