import {attachExactKnowledgeLookup} from './knowledge-exact-lookup.mjs';
import {attachSharedLookup} from './shared-knowledge-lookup-panel.mjs';
import {currentResearchComposeSelection,onResearchComposeSelection} from './shared-compose-selection.mjs';
import {PUBLIC_INDEX_SELECTORS,sharedComposeLink,researchComposeLink} from '../analysis/shared-compose-context.mjs';
const a=document.getElementById('commonResearchEntry');
if(a){
 const module=a.dataset.sharedPublicModule??new URLSearchParams(a.hash.slice(1)).get('compose');
 attachSharedLookup(a,module);
 attachExactKnowledgeLookup(a,{dynamic:true});
 const selector=Object.hasOwn(PUBLIC_INDEX_SELECTORS,module)?document.getElementById(PUBLIC_INDEX_SELECTORS[module]):null;
 const update=()=>{const context=currentResearchComposeSelection(module),ticker=selector?.tagName==='SELECT'&&!selector.disabled?selector.value:'';a.setAttribute('href',(context&&(!selector||context.ticker===ticker)?researchComposeLink(module,context):null)||sharedComposeLink(module,ticker));};
 update();onResearchComposeSelection(update);if(selector?.tagName==='SELECT')selector.addEventListener('change',update);for(const event of ['focus','pointerdown','click'])a.addEventListener(event,update);
}
