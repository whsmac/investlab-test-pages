// Research-only display policy: calendar dates remain actual observation dates.
// Relative session labels (D+5 etc.) are not converted into invented dates.
export function researchDateTicks(rows,width,left,right,{fontSize=10,position=null}={}){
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
 const chosen=[span(0),span(n-1)];
 // On extremely narrow plots, keep endpoints on separate rows.
 if(chosen[0].b+gap>chosen[1].a)return [{...chosen[0],line:0},{...chosen[1],line:1}];
 const count=Math.max(2,Math.min(n,Math.floor(plot/80)+1));
 for(let j=1;j<count-1;j++){const c=span(Math.round(j*(n-1)/(count-1)));if(chosen.every(v=>c.b+gap<=v.a||c.a>=v.b+gap))chosen.push(c);}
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
