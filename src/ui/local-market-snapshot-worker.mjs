import {buildLocalMarketSnapshot} from '../analysis/local-market-snapshot.mjs';
self.onmessage=e=>{try{self.postMessage({ok:true,result:buildLocalMarketSnapshot(e.data,{consent:true})});}catch{self.postMessage({ok:false});}};
