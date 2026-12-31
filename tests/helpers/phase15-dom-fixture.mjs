// Minimal synthetic DOM for offline page integration (not a browser).
export class Node{
 constructor(tag){this.tag=tag;this.tagName=tag.toUpperCase();this.parentNode=null;this.attrs={};this.children=[];this.dataset={};this.style={};this.events={};this.className='';this._text='';this.open=false;this.classList={add:(...names)=>{this.className=[this.className,...names].filter(Boolean).join(' ');}};}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
 get childNodes(){return this.children;}
 set textContent(v){this.replaceChildren();this._text=String(v);}
 append(...values){for(const v of values)this.insertBefore(v,null);}
 prepend(...values){const first=this.children[0]||null;for(const v of values)this.insertBefore(v,first);}
 replaceChildren(...values){for(const c of this.children)c.parentNode=null;this._text='';this.children=[];this.append(...values);}
 insertBefore(node,ref){if(node===ref)return;node.remove();const i=ref===null?this.children.length:this.children.indexOf(ref);if(i<0)throw Error('fixture reference not a child');this.children.splice(i,0,node);node.parentNode=this;}
 remove(){if(this.parentNode){const a=this.parentNode.children;a.splice(a.indexOf(this),1);this.parentNode=null;}}
 before(...nodes){const p=this.parentNode;if(p)for(const n of nodes)p.insertBefore(n,this);}
 after(...nodes){const p=this.parentNode;if(p){const ref=p.children[p.children.indexOf(this)+1]||null;for(const n of nodes)p.insertBefore(n,ref);}}

 setAttribute(k,v){this.attrs[k]=String(v);}
 removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,f){this.events[k]=f;}
 focus(){this.focused=true;}
 getBoundingClientRect(){return {left:0,width:400};}
 querySelectorAll(selector){
  const match={
   '[data-indicator-id]':n=>!!n.dataset.indicatorId,
   'details[open][data-detail-key]':n=>n.tag==='details'&&n.open&&!!n.dataset.detailKey,
   '[aria-pressed="true"]':n=>n.attrs['aria-pressed']==='true',
   '.tracker-etf-tabs':n=>n.className.split(' ').includes('tracker-etf-tabs'),
   '.il-panel[id]':n=>n.id&&n.className.split(' ').includes('il-panel'),
   'svg':n=>n.tag==='svg','g':n=>n.tag==='g','title':n=>n.tag==='title','rect':n=>n.tag==='rect'
  }[selector];
  if(!match)throw Error('Unsupported fixture selector '+selector);
  return descendants(this).filter(match);
 }
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
}
export const descendants=n=>n.children.flatMap(c=>[c,...descendants(c)]);
export const by=(node,predicate)=>descendants(node).find(predicate);
export const cls=(node,c)=>node.className.split(' ').includes(c);

