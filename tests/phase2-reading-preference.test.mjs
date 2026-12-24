import test from 'node:test';
import assert from 'node:assert/strict';
import {PHASE2_READING_KEY,mountReadingPreference} from '../src/ui/phase2-reading-preference.mjs';
function scopeFor(store=new Map()){
 const listeners={};
 return {store,sessionStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
  addEventListener:(type,fn)=>{listeners[type]=fn;},resume:()=>listeners.pageshow({persisted:true})};
}
function screen(scope){
 const attrs=new Map(),classes=new Set(),content={classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k)}};
 const button={getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v),textContent:''};
 mountReadingPreference(content,button,scope);
 return {button,large:()=>classes.has('phase2-large-text')&&attrs.get('aria-pressed')==='true',toggle:()=>button.onclick()};
}
test('explicit large-text choice is per-tab, survives research navigation, and restores on back/forward',()=>{
 const saved=new Map([['unrelated','preserve']]),a=scopeFor(saved),one=screen(a);
 assert.equal(one.large(),false);assert.deepEqual([...saved],[['unrelated','preserve']]);
 one.toggle();assert.equal(one.large(),true);assert.equal(one.button.textContent,'기본 글자로 복원');
 assert.equal(saved.get(PHASE2_READING_KEY),'large');assert.equal(screen(scopeFor()).large(),false);
 const b=scopeFor(saved),two=screen(b);assert.equal(two.large(),true);
 two.toggle();assert.equal(two.large(),false);assert.deepEqual([...saved],[['unrelated','preserve']]);
 a.resume();assert.equal(one.large(),false);assert.equal(one.button.textContent,'본문 글자 키우기');
});
test('unknown preference and unavailable storage fail closed without disabling local reading controls',()=>{
 const invalid=scopeFor(new Map([[PHASE2_READING_KEY,'other']]));assert.equal(screen(invalid).large(),false);
 const blocked=scopeFor();blocked.sessionStorage={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');},removeItem(){throw Error('blocked');}};
 const one=screen(blocked);assert.equal(one.large(),false);one.toggle();assert.equal(one.large(),true);blocked.resume();assert.equal(one.large(),true);one.toggle();assert.equal(one.large(),false);
});
