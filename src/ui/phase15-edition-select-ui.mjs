import {LATEST_EDITION} from '../market/phase15-edition-selection.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
export function editionSelect(view,{id,onSelect}={}){
 if(!onSelect||!view.history?.length||view.history.length===1&&view.selection===LATEST_EDITION)return null;
 const label=el('label','phase15-edition-select','보존 판본'),select=el('select');
 if(id)select.id=id;
 const latest=el('option','','최신 보존판');latest.value=LATEST_EDITION;select.append(latest);
 for(const h of view.history){const o=el('option','',h.asOf+' · '+h.version+' · '+h.collectedAt);o.value=h.key;select.append(o);}
 // A missing historical selection cannot silently become the latest edition.
 if(view.selection!==LATEST_EDITION&&!view.history.some(h=>h.key===view.selection)){const missing=el('option','','선택 판본 확인 불가');missing.value=view.selection;missing.disabled=true;select.append(missing);}
 select.value=view.selection||LATEST_EDITION;select.onchange=()=>onSelect(select.value);label.append(select);
 return label;
}
