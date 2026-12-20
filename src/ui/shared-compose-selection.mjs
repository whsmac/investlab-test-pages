import {normalizeResearchCompose} from '../analysis/shared-compose-context.mjs';
let selection=null;const listeners=new Set();
export function setResearchComposeSelection(module,input){const context=input?normalizeResearchCompose(module,input):null;selection=context?{module,context}:null;for(const listener of listeners)listener();}
export function currentResearchComposeSelection(module){return selection?.module===module?selection.context:null;}
export function onResearchComposeSelection(listener){listeners.add(listener);}
