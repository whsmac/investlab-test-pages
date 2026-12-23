// Byte-exact local configuration comparison. No new model, parameter calculation, or forecast application.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const MODEL_PARAMETER_FORMAT='INVESTLAB_MODEL_PARAMETERS_LOCAL_V1';
export const MAX_PARAMETER_BYTES=256000,MAX_PARAMETER_FILES=8;
const kinds=['technical','macro','wave','derivatives'];
const exact=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const id=s=>typeof s==='string'&&/^[A-Za-z0-9_.-]{1,100}$/.test(s);
const txt=(s,max)=>typeof s==='string'&&s.length>=1&&s.length<=max&&s===s.trim()&&!/[\u0000-\u001f\u007f]/.test(s);
const req=(x,msg)=>{if(!x)throw Error(msg);};
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
// JSON.parse silently takes the last duplicate property. For a historical
// record review, do not attach an ambiguous object even if its bytes match.
function rejectDuplicateKeys(text){
 let i=0;const space=()=>{while(i<text.length&&/\s/.test(text[i]))i++;};
 function string(){const start=i++;while(i<text.length){const ch=text[i++];if(ch==='\\'){i++;continue;}if(ch==='"')return JSON.parse(text.slice(start,i));}throw Error('JSON 문자열 오류');}
 function value(depth){req(depth<=12,'설정 JSON 깊이 초과');space();const ch=text[i];
  if(ch==='{'){i++;const seen=new Set();space();if(text[i]==='}'){i++;return;}
   for(;;){space();const k=string();req(!seen.has(k),'설정 JSON 속성 중복');seen.add(k);space();i++;value(depth+1);space();if(text[i++]==='}')return;}}
  if(ch==='['){i++;space();if(text[i]===']'){i++;return;}for(;;){value(depth+1);space();if(text[i++]===']')return;}}
  if(ch==='"'){string();return;}while(i<text.length&&!/[\s,\]}]/.test(text[i]))i++;
 }
 value(0);
}
// A copied digest is not evidence that the displayed fields came from those bytes.
const parsed=new WeakSet();
export async function readLocalForecastParameters(bytes,options={}){
 const descriptor=options&&Object.getOwnPropertyDescriptor(options,'consent');
 const consent=descriptor?.value===true&&Reflect.ownKeys(options).length===1&&
  [Object.prototype,null].includes(Object.getPrototypeOf(options));
 req(consent===true&&(bytes instanceof ArrayBuffer||bytes instanceof Uint8Array),'원본 설정 검토 이용조건 확인 필요');
 const raw=new Uint8Array(bytes instanceof Uint8Array?bytes:new Uint8Array(bytes));
 req(raw.length>=2&&raw.length<=MAX_PARAMETER_BYTES,'설정 파일 크기 확인 필요');
 let o,text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(raw);o=JSON.parse(text);}catch{throw Error('유효한 UTF-8 설정 JSON 필요');}rejectDuplicateKeys(text);
 const baseFields=['format','modelId','modelVersion','components'],optionalFields=['characteristics','availableAt'].filter(k=>Object.hasOwn(o??{},k));
 req(exact(o,[...baseFields,...optionalFields])&&o.format===MODEL_PARAMETER_FORMAT&&id(o.modelId)&&id(o.modelVersion)&&Array.isArray(o.components)&&o.components.length>=1&&o.components.length<=4,'설정 형식 및 모델 식별정보 확인 필요');
 if(Object.hasOwn(o,'characteristics'))req(typeof o.characteristics==='string'&&o.characteristics.trim().length>0&&o.characteristics.length<=2000&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(o.characteristics),'원본 모델 특징 형식 오류');
 if(Object.hasOwn(o,'availableAt'))req(instant(o.availableAt)!==null,'설정 가용시각 형식 오류');
 const seen=new Set();let total=0;
 for(const c of o.components){
  req(exact(c,['kind','weightPct','method','indicators'])&&kinds.includes(c.kind)&&!seen.has(c.kind)&&Number.isFinite(c.weightPct)&&c.weightPct>0&&c.weightPct<=100&&txt(c.method,400)&&Array.isArray(c.indicators)&&c.indicators.length>=1&&c.indicators.length<=30&&c.indicators.every(s=>txt(s,120))&&new Set(c.indicators).size===c.indicators.length,'분석방법·지표·가중치 형식 오류');
  seen.add(c.kind);total+=c.weightPct;
 }
 req(Math.abs(total-100)<1e-8,'분석 가중치 합계 100% 필요');
 const byteHash=hex(await globalThis.crypto.subtle.digest('SHA-256',raw));
 for(const component of o.components){
  Object.freeze(component.indicators);
  Object.freeze(component);
 }
 const manifest=Object.freeze({byteHash,modelId:o.modelId,modelVersion:o.modelVersion,
  components:Object.freeze(o.components),characteristics:o.characteristics??null,availableAt:o.availableAt??null,
  issuerVerified:false,issueTimeVerified:false,modelEligible:false});
 parsed.add(manifest);
 return manifest;
}
export function matchLocalForecastParameters(manifests,record){
 req(Array.isArray(manifests)&&manifests.length<=MAX_PARAMETER_FILES&&record&&id(record.modelId)&&id(record.modelVersion)&&typeof record.parametersHash==='string'&&/^[a-f0-9]{64}$/.test(record.parametersHash),'설정 비교 조건 오류');
 const base={status:'not-supplied',manifest:null,issuerVerified:false,issueTimeVerified:false,modelEligible:false};
 const inputs=Array.from(manifests);
 if(inputs.some(m=>!parsed.has(m)))return {...base,status:'unverified-input'};
 const sameHash=inputs.filter(m=>m.byteHash===record.parametersHash);
 if(sameHash.length>1)return {...base,status:'duplicate'};
 if(sameHash.length===1){
  const m=sameHash[0];if(m.modelId!==record.modelId||m.modelVersion!==record.modelVersion)return {...base,status:'identity-mismatch'};
  if(m.availableAt!=null){if(instant(record.issuedAt)===null)return {...base,status:'issue-time-unavailable'};if(instant(m.availableAt)>instant(record.issuedAt))return {...base,status:'post-issue'};}
  return {...base,status:'byte-match',manifest:m,timeStatus:m.availableAt==null?'not-declared':'declared-preissue'};
 }
 if(inputs.some(m=>m.modelId===record.modelId&&m.modelVersion===record.modelVersion))return {...base,status:'hash-mismatch'};
 return base;
}
