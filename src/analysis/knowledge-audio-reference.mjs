// User-selected voice evidence only: a local fingerprint, not speech recognition,
// verification of the content, or a permission to transmit the recording.
export const AUDIO_FILE_LIMIT=16*1024*1024;
export const AUDIO_TAB_LIMIT=40*1024*1024;
const formats=['wav','m4a','mp3'];
const prefix='음성 원본 지문: ';
const valid=x=>!!x&&typeof x.sha256==='string'&&/^[a-f0-9]{64}$/.test(x.sha256)&&formats.includes(x.format)&&Number.isSafeInteger(x.size)&&x.size>=12&&x.size<=AUDIO_FILE_LIMIT;
export const privateAudioReference=x=>valid(x)?prefix+x.sha256+' / '+x.size+' bytes / '+x.format:'';
export function readPrivateAudioReference(body){
 if(typeof body!=='string'||body.length>30000)return undefined;
 const lines=body.split('\n').filter(x=>x.trimStart().startsWith('음성 원본 지문:'));
 if(!lines.length)return null;
 if(lines.length!==1)return undefined;
 const m=/^음성 원본 지문: ([a-f0-9]{64}) \/ ([1-9][0-9]*) bytes \/ (wav|m4a|mp3)$/.exec(lines[0]);
 if(!m)return undefined;
 const x={sha256:m[1],size:Number(m[2]),format:m[3]};
 return valid(x)&&privateAudioReference(x)===lines[0]?x:undefined;
}
export function appendPrivateAudioReference(body,meta){
 const prior=readPrivateAudioReference(body),line=privateAudioReference(meta);
 if(prior===undefined||!line)return null;
 if(prior)return privateAudioReference(prior)===line?body:null;
 const next=(body.trim()?body.trimEnd():'음성 연구자료')+'\n'+line;return next.length<=5000?next:null;
}
const ascii=(b,i,n)=>String.fromCharCode(...b.subarray(i,i+n));
const mime={wav:['audio/wav','audio/x-wav','audio/wave','audio/vnd.wave'],m4a:['audio/mp4','audio/m4a','audio/x-m4a'],mp3:['audio/mpeg','audio/mp3']};
export function inspectAudioHeader(bytes,format){
 if(!(bytes instanceof Uint8Array)||bytes.length<12||bytes.length>AUDIO_FILE_LIMIT)return false;
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(format==='wav'){
  if(ascii(bytes,0,4)!=='RIFF'||ascii(bytes,8,4)!=='WAVE'||v.getUint32(4,true)!==bytes.length-8)return false;
  let fmt=false,data=false;for(let p=12;p+8<=bytes.length;){
   const id=ascii(bytes,p,4),size=v.getUint32(p+4,true),end=p+8+size;if(end>bytes.length)return false;
   if(id==='fmt '){if(size<16)return false;fmt=true;}if(id==='data'&&size>0)data=true;
   p=end+(size%2);if(p>bytes.length)return false;
  }return fmt&&data;
 }
 if(format==='m4a'){
  const size=v.getUint32(0);if(ascii(bytes,4,4)!=='ftyp'||size<16||size>bytes.length||size>256||size%4!==0)return false;
  return ascii(bytes,8,4)==='M4A '||Array.from({length:(size-16)/4},(_,i)=>ascii(bytes,16+i*4,4)).includes('M4A ');
 }
 if(format==='mp3'){
  let i=0;if(ascii(bytes,0,3)==='ID3'){
   if(bytes[3]<2||bytes[3]>4||bytes.subarray(6,10).some(x=>x>=128))return false;
   i=10+bytes.subarray(6,10).reduce((n,x)=>n*128+x,0)+(bytes[3]===4&&(bytes[5]&16)?10:0);
  }
  return i+4<=bytes.length&&bytes[i]===255&&(bytes[i+1]&224)===224&&(bytes[i+1]&24)!==8&&(bytes[i+1]&6)!==0&&(bytes[i+2]&240)!==0&&(bytes[i+2]&240)!==240&&(bytes[i+2]&12)!==12;
 }
 return false;
}
export async function inspectPrivateAudio(file){
 const format=file?.name?.split('.').at(-1)?.toLowerCase();
 if(!file||typeof file.name!=='string'||file.name.length>180||file.name.trim()!==file.name||/[\\/\x00-\x1f\x7f]/.test(file.name)||!formats.includes(format)||
 !file.name.includes('.')||!(file.type===''||mime[format].includes(file.type))||!Number.isSafeInteger(file.size)||file.size<12||file.size>AUDIO_FILE_LIMIT)throw Error('16MB 이하 WAV·M4A·MP3 음성파일을 선택하세요.');
 const b=new Uint8Array(await file.arrayBuffer());if(b.length!==file.size||!inspectAudioHeader(b,format))throw Error('파일 형식 또는 헤더가 일치하지 않습니다.');
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',b));
 return {sha256:Array.from(digest,x=>x.toString(16).padStart(2,'0')).join(''),size:b.length,format};
}
