// Shared compose controller, independent of DOM and backend. No storage or automatic retry.
import {prepareSharedText} from './shared-knowledge-demo.mjs';
import {prepareLinkedResearch} from './linked-research-compose.mjs';
export function createSharedComposeReview({isCurrent=()=>true}={}){
 let preview=null,busy=false,closed=false,generation=0;
 const active=()=>!closed&&isCurrent()===true;
 const requireActive=()=>{if(!active())throw Error('등록 연결 종료');};
 function invalidate(){generation++;preview=null;}
 function stage(draft,context=null){
  requireActive();if(busy)throw Error('등록 처리 중');invalidate();
  const original=structuredClone(draft),scope=context===null?null:structuredClone(context);
  const payload=scope?prepareLinkedResearch(original,{...scope,consent:true}):prepareSharedText(original,{consent:true});
  preview={original,scope,payload};return structuredClone(payload);
 }
 async function submit({consent=false,publish}={}){
  requireActive();if(!preview||busy||consent!==true||typeof publish!=='function')throw Error('미리보기 및 공개 동의 필요');
  const p=preview,g=generation;busy=true;preview=null;
  try{
   const result=await publish(structuredClone(p.original),p.scope===null?{consent:true}:{...structuredClone(p.scope),consent:true});
   if(!active()||g!==generation)return {status:'uncertain',requestId:p.payload.request_id};
   return result;
  }catch{return {status:'uncertain',requestId:p.payload.request_id};}
  finally{busy=false;}
 }
 return Object.freeze({stage,submit,invalidate,close(){closed=true;invalidate();}});
}
