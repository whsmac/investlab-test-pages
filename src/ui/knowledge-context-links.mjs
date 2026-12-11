import {attachKnowledgePopup} from './knowledge-context-popup.mjs';
import {CONTEXTS,contextLink} from '../analysis/knowledge-context.mjs';
for(const a of document.querySelectorAll('a[data-kc-module][data-kc-topic]')){
 const module=a.dataset.kcModule,topic=a.dataset.kcTopic,c=Object.hasOwn(CONTEXTS,module)?CONTEXTS[module]:null;
 if(!c)continue;
 const selector=c.selector?document.getElementById(c.selector):null;
 const update=()=>{a.setAttribute('href',contextLink(module,topic,selector?.disabled?'':selector?.value??''));};
 update();attachKnowledgePopup(a);selector?.addEventListener('change',update);a.addEventListener('focus',update);a.addEventListener('pointerdown',update);a.addEventListener('click',update);
}
