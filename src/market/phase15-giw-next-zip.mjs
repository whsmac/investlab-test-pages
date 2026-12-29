// B180: bounded read-only inspection of the known GIW XLSX export template.
// Never opens Excel, evaluates formulae, follows relationships or uploads bytes.
const check=ok=>{if(!ok)throw Error('GIW 신규 XLSX 형식 오류');};
const names=['[Content_Types].xml','_rels/.rels','xl/worksheets/sheet1.xml','xl/styles.xml','xl/worksheets/sheet2.xml','xl/worksheets/_rels/sheet2.xml.rels','xl/drawings/drawing2.xml','xl/drawings/_rels/drawing2.xml.rels','xl/charts/chart1.xml','docProps/core.xml','docProps/app.xml','docProps/custom.xml','EPPlusLicense.txt','xl/workbook.xml','xl/_rels/workbook.xml.rels','xl/sharedStrings.xml'];
const template=Object.freeze({
 '[Content_Types].xml':'5ee30d2bdb6796e46da6e706e75db85a5930ddcf9c166994b84f5f0719f2ee4a',
 'xl/styles.xml':'19be19c294dd1aac5bbe7627449f1693c7ee60a79461ac9d6e2aeb1b454f9354',
 'xl/workbook.xml':'9e1f2ef6972f656e7a9a91e114cc34755871f25a42745957340e412095b3ebd2',
 'xl/_rels/workbook.xml.rels':'bf3207497c36d8bf43d9dec67711dd7a692675fc9c094e87ec1f3ef377d598a9',
 'xl/sharedStrings.xml':'eea1991b282f5a7e34c3526f2ff1820a2f6c3dea01b49c3f45d116f2ac73af2b'
});
const maxFile=524288,maxSheet=250000,decoder=new TextDecoder('utf-8',{fatal:true});
export function inspectGiwZip(b){
 check(b instanceof ArrayBuffer&&b.byteLength>=22&&b.byteLength<=maxFile);
 const d=new DataView(b),u16=p=>d.getUint16(p,true),u32=p=>d.getUint32(p,true),str=(p,n)=>decoder.decode(b.slice(p,p+n));
 // Known export has an un-commented, single-disk ZIP32 central directory.
 const end=b.byteLength-22;check(u32(end)===0x06054b50&&u16(end+4)===0&&u16(end+6)===0&&u16(end+8)===names.length&&u16(end+10)===names.length&&u16(end+20)===0);
 const start=u32(end+16);check(start>0&&start+u32(end+12)===end);
 const map=new Map(),ranges=[];let p=start;
 for(let i=0;i<names.length;i++){
  check(p+46<=end&&u32(p)===0x02014b50);
  const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),compressed=u32(p+20),expanded=u32(p+24),n=u16(p+28),extra=u16(p+30),comment=u16(p+32),offset=u32(p+42);
  // UTF-8, deflate level 2 and no encryption/data descriptor. Accept normal deflate flags as well.
  check([0,2,4,6,2048,2050,2052,2054].includes(flags)&&method===8&&u16(p+34)===0&&n>0&&n<=100&&p+46+n+extra+comment<=end&&compressed>0&&expanded>0&&expanded<=maxSheet);
  const name=str(p+46,n);check(names.includes(name)&&!map.has(name)&&offset+30<=start&&u32(offset)===0x04034b50);
  check(u16(offset+6)===flags&&u16(offset+8)===method&&u32(offset+14)===crc&&u32(offset+18)===compressed&&u32(offset+22)===expanded&&u16(offset+26)===n);
  const loc=offset+30+n+u16(offset+28);check(loc+compressed<=start&&str(offset+30,n)===name);
  ranges.push([offset,loc+compressed]);map.set(name,{loc,compressed,expanded,crc});p+=46+n+extra+comment;
 }
 check(p===end&&map.size===names.length);
 ranges.sort((a,b)=>a[0]-b[0]);check(ranges[0][0]===0&&ranges.at(-1)[1]===start&&ranges.every((r,i)=>!i||ranges[i-1][1]===r[0]));
 return map;
}
const crc32=b=>{let crc=0xffffffff;for(const x of b){crc^=x;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;};
async function extract(b,e){
 const reader=new Blob([b.slice(e.loc,e.loc+e.compressed)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
 const out=new Uint8Array(e.expanded);let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;check(size+value.length<=out.length);out.set(value,size);size+=value.length;}}
 catch(err){await reader.cancel().catch(()=>{});throw err;}finally{reader.releaseLock();}
 check(size===out.length&&crc32(out)===e.crc);return out;
}
export async function readGiwNextSheetBytes(file){
 check(file&&typeof file.arrayBuffer==='function'&&file.size>0&&file.size<=maxFile);
 const b=await file.arrayBuffer();check(b.byteLength===file.size);const map=inspectGiwZip(b);
 for(const [name,sha] of Object.entries(template)){
  const bytes=await extract(b,map.get(name)),digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  check(digest===sha);
 }
 return extract(b,map.get('xl/worksheets/sheet1.xml'));
}
export async function readGiwNextSheet(file){return decoder.decode(await readGiwNextSheetBytes(file));}
