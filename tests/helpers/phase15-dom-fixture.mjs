// Minimal synthetic DOM for offline page integration (not a browser).
export class Node{
 constructor(tag){this.tag=tag;this.attrs={};this.children=[];this.dataset={};this.style={};this.events={};this.className='';this._text='';this.open=false;this.classList={add:(...names)=>{this.className=[this.className,...names].filter(Boolean).join(' ');}};}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
 set textContent(v){this._text=String(v);this.children=[];}
 append(...values){for(const v of values)this.children.push(v);}
 replaceChildren(...values){this._text='';this.children=[...values];}
 insertBefore(node,ref){this.children.splice(this.children.indexOf(ref),0,node);}
 setAttribute(k,v){this.attrs[k]=String(v);}
 removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,f){this.events[k]=f;}
 focus(){this.focused=true;}
 getBoundingClientRect(){return {left:0,width:400};}
 querySelectorAll(selector){
  const match={
   '[data-indicator-id]':n=>!!n.dataset.indicatorId,
   'details[open][data-detail-key]':n=>n.tag==='details'&&n.open&&!!n.dataset.detailKey,
   '[aria-pressed="true"]':n=>n.attrs['aria-pressed']==='true'
  }[selector];
  if(!match)throw Error('Unsupported fixture selector '+selector);
  return descendants(this).filter(match);
 }
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
}
export const descendants=n=>n.children.flatMap(c=>[c,...descendants(c)]);
export const by=(node,predicate)=>descendants(node).find(predicate);
export const cls=(node,c)=>node.className.split(' ').includes(c);
