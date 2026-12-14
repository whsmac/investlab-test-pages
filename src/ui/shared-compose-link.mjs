import {PUBLIC_INDEX_SELECTORS,sharedComposeLink} from '../analysis/shared-compose-context.mjs';
const a=document.getElementById('commonResearchEntry');
if(a){
 const module=a.dataset.sharedPublicModule;
 const selector=Object.hasOwn(PUBLIC_INDEX_SELECTORS,module)?document.getElementById(PUBLIC_INDEX_SELECTORS[module]):null;
 if(selector?.tagName==='SELECT'){
  const update=()=>a.setAttribute('href',sharedComposeLink(module,selector.disabled?'':selector.value));
  update();selector.addEventListener('change',update);for(const event of ['focus','pointerdown','click'])a.addEventListener(event,update);
 }
}
