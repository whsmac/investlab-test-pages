import {evaluateLocalBundle} from '../analysis/local-factorial-review.mjs';
self.onmessage=e=>{try{const {bundle,profile,sample}=e.data;const result=evaluateLocalBundle(bundle,{consent:true,profile,startDate:sample?'2020-01-01':'2010-01-01'});self.postMessage({ok:true,result});}catch{self.postMessage({ok:false});}};
