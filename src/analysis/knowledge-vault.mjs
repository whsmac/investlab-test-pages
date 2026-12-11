// Explicit password-protected local vault. No account binding or server sync.
import {exportBackup,restoreBackup} from './knowledge-backup.mjs';
export const VAULT_KEY='investlab_knowledge_encrypted_local_v1';
const FORMAT='INVESTLAB_KNOWLEDGE_ENCRYPTED_V1',ITERATIONS=600000,MAX_RAW=3_500_000,MAX_PLAIN=2_500_000;
const req=(x,m)=>{if(!x)throw Error(m);};
const enc=new TextEncoder();
function b64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);}
function un64(s,max){req(typeof s==='string'&&s.length<=Math.ceil(max/3)*4&&/^[A-Za-z0-9+/]*={0,2}$/.test(s),'암호화 파일 형식');const a=Uint8Array.from(atob(s),c=>c.charCodeAt(0));req(a.length<=max&&b64(a)===s,'암호화 파일 형식');return a;}
async function key(pass,salt){
 req(typeof pass==='string'&&pass.length>=12&&pass.length<=256,'암호는 12~256자');
 const base=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITERATIONS,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function encryptKnowledge(records,pass){
 const raw=enc.encode(exportBackup(records,{consent:true}));req(raw.length<=MAX_PLAIN,'암호화 보관 용량 초과 · JSON 백업 이용');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const data=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(FORMAT)},await key(pass,salt),raw));
 return JSON.stringify({format:FORMAT,salt:b64(salt),iv:b64(iv),data:b64(data)});
}
export async function decryptKnowledge(raw,pass){
 req(typeof raw==='string'&&raw.length<=MAX_RAW,'암호화 보관함 없음 또는 용량 오류');
 const p=JSON.parse(raw);
 req(p&&Object.keys(p).sort().join('|')==='data|format|iv|salt'&&p.format===FORMAT,'암호화 보관함 형식');
 const salt=un64(p.salt,16),iv=un64(p.iv,12),data=un64(p.data,MAX_PLAIN+16);
 req(salt.length===16&&iv.length===12&&data.length>=16,'암호화 보관함 형식');
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:enc.encode(FORMAT)},await key(pass,salt),data);
 return restoreBackup(new TextDecoder('utf-8',{fatal:true}).decode(plain),[],{consent:true});
}
export function readVault(){return localStorage.getItem(VAULT_KEY);}
export async function saveVault(records,pass,expected){
 // Web Locks coordinates same-origin tabs; no unlocked/plaintext write.
 req(typeof navigator.locks?.request==='function','이 브라우저는 안전한 보관함 쓰기를 지원하지 않습니다. JSON 백업 이용');
 return navigator.locks.request(VAULT_KEY,async()=>{
  req(readVault()===expected,'다른 탭에서 보관함 변경 · 먼저 백업 후 다시 열기');
  if(expected!==null)await decryptKnowledge(expected,pass);
  const raw=await encryptKnowledge(records,pass);
  req(readVault()===expected,'보관함 변경 · 다시 열기');
  localStorage.setItem(VAULT_KEY,raw);return raw;
 });
}
