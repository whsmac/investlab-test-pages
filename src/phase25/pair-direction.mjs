// Flat is a separate direction, not a vote for either side.
export function pairDirection(base,first,second){
 const a=Math.sign(first-base),b=Math.sign(second-base);
 return a===b?'same':a*b<0?'opposite':'flat';
}
export function directionCounts(){
 return Object.fromEntries(['same','opposite','flat'].map(k=>[k,{n:0,first:0,second:0,down:0,bothMissed:0}]));
}
export function countDirections(groups,base,first,second,actual){
 const row=groups[pairDirection(base,first,second)];
 const sign=Math.sign(actual-base);
 const a=Math.sign(first-base)===sign,b=Math.sign(second-base)===sign;
 row.n++;row.first+=Number(a);row.second+=Number(b);
 row.down+=Number(sign<0);row.bothMissed+=Number(!a&&!b);
}
export function directionText(groups){
 return Object.entries({same:'같은 방향',opposite:'상승·하락 엇갈림',flat:'한쪽 보합'}).map(([k,label])=>{
  const g=groups[k];
  return label+' '+g.n+'건'+(g.n?' · 방향 적중 1위 '+g.first+'건 / 2위 '+g.second+'건 · 모두 빗나감 '+g.bothMissed+'건 · 실제 하락 '+g.down+'건':'');
 });
}
