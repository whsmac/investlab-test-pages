// Page-local shared input state; the existing overview consent/import owns the packets.
let state={packets:[],asOf:null,kind:'all',show:true};
const listeners=new Set();
export function publishOverviewEvents(next){state=next;for(const cb of listeners)cb(state);}
export function currentOverviewEvents(){return state;}
export function subscribeOverviewEvents(cb,signal){if(signal?.aborted)return;listeners.add(cb);signal?.addEventListener('abort',()=>listeners.delete(cb),{once:true});}
