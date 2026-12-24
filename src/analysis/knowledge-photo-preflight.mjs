// Read only bounded raster dimensions before invoking a browser image decoder.
export const PHOTO_FILE_LIMIT=8_000_000,PHOTO_PIXEL_LIMIT=32_000_000;
const MAX_SIDE=12000;
const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
export function boundedPhotoDimensions(width,height){
 return Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&width<=MAX_SIDE&&height<=MAX_SIDE&&width*height<=PHOTO_PIXEL_LIMIT;
}
export function inspectResearchPhoto(bytes,mime){
 if(!(bytes instanceof Uint8Array)||bytes.length<24||bytes.length>PHOTO_FILE_LIMIT)throw Error('사진 용량 또는 형식 오류');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let width,height;
 if(mime==='image/png'){
  if(![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)||d.getUint32(8)!==13||d.getUint32(12)!==0x49484452)throw Error('PNG 헤더 오류');
  width=d.getUint32(16);height=d.getUint32(20);
 }else if(mime==='image/jpeg'){
  if(bytes[0]!==0xff||bytes[1]!==0xd8)throw Error('JPEG 헤더 오류');
  let i=2;
  while(i<bytes.length){
   if(bytes[i++]!==0xff)throw Error('JPEG 표식 오류');
   while(bytes[i]===0xff)i++;
   const marker=bytes[i++];
   if(marker===0xd9||marker===0xda||marker===0x00||marker===undefined||i+2>bytes.length)break;
   const length=d.getUint16(i);
   if(length<2||i+length>bytes.length)throw Error('JPEG 구간 오류');
   if(sof.has(marker)){
    if(length<8)throw Error('JPEG 크기 오류');
    height=d.getUint16(i+3);width=d.getUint16(i+5);break;
   }
   i+=length;
  }
 }else throw Error('지원하지 않는 사진 형식');
 if(!boundedPhotoDimensions(width,height))throw Error('사진 크기 제한 초과 또는 헤더 오류');
 return {width,height};
}
