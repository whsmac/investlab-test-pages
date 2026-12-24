// Bounded local OOXML reading, never execute formulas, fetch relationships or retain files.
import {TABLE_PREVIEW_LIMIT,TABLE_MAX_ROWS,TABLE_MAX_COLUMNS} from './knowledge-table-preview.mjs';
const MAX_EXPANDED=4*1024*1024,MAX_PART=1024*1024,MAX_ENTRIES=200,MAX_SHEETS=12;
const error=()=>Error('지원 범위를 벗어난 XLSX 구조입니다. UTF-8 CSV로 내보내세요.');
const decode=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
const check=(condition)=>{if(!condition)throw error();};
const alive=active=>{if(!active())throw Error('표 읽기 조건이 변경되었습니다.');};
export function xlsxCrc32(bytes){
 let crc=0xffffffff;
 for(const b of bytes){crc^=b;for(let n=0;n<8;n++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
 return (crc^0xffffffff)>>>0;
}
export function openResearchXlsxZip(bytes,{active=()=>true}={}){
 check(bytes instanceof Uint8Array&&bytes.length>=22&&bytes.length<=TABLE_PREVIEW_LIMIT);
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const u16=i=>d.getUint16(i,true),u32=i=>d.getUint32(i,true);
 let end=bytes.length-22;
 while(end>=Math.max(0,bytes.length-65557)&&(u32(end)!==0x06054b50||end+22+u16(end+20)!==bytes.length))end--;
 check(end>=Math.max(0,bytes.length-65557)&&u16(end+4)===0&&u16(end+6)===0);
 const count=u16(end+10),size=u32(end+12),offset=u32(end+16);
 check(count>0&&count<=MAX_ENTRIES&&u16(end+8)===count&&offset+size===end);
 let p=offset,total=0;const entries=new Map(),spans=[];
 for(let n=0;n<count;n++){
  check(p+46<=end&&u32(p)===0x02014b50&&u16(p+34)===0);
  const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),compressed=u32(p+20),expanded=u32(p+24),nameSize=u16(p+28),next=p+46+nameSize+u16(p+30)+u16(p+32),start=u32(p+42);
  check(next<=end&&!(flags&0x2041)&&[0,8].includes(method)&&expanded<=MAX_PART&&(total+=expanded)<=MAX_EXPANDED);
  const name=decode(bytes.subarray(p+46,p+46+nameSize));
  check(name.length>0&&name.length<=240&&/^[A-Za-z0-9_./\[\]-]+$/.test(name)&&!name.startsWith('/')&&!name.split('/').some(x=>x==='..'||x==='.')&&!entries.has(name));
  check(start+30<=offset&&u32(start)===0x04034b50&&u16(start+6)===flags&&u16(start+8)===method);
  const localNameSize=u16(start+26),data=start+30+localNameSize+u16(start+28);
  check(data+compressed<=offset&&localNameSize===nameSize&&decode(bytes.subarray(start+30,start+30+localNameSize))===name);
  if(!(flags&8))check(u32(start+14)===crc&&u32(start+18)===compressed&&u32(start+22)===expanded);
  if(method===0)check(compressed===expanded);
  spans.push([start,data+compressed]);entries.set(name,{data,compressed,expanded,crc,method});p=next;
 }
 check(p===end);spans.sort((a,b)=>a[0]-b[0]);check(spans.every((s,i)=>!i||s[0]>=spans[i-1][1]));
 return {has:name=>entries.has(name),async read(name){
  alive(active);const e=entries.get(name);check(e);
  const source=bytes.subarray(e.data,e.data+e.compressed);
  let out;
  if(e.method===0)out=source;
  else{
   let stream;try{stream=new Blob([source]).stream().pipeThrough(new DecompressionStream('deflate-raw'));}catch{throw Error('XLSX 압축 읽기를 지원하지 않는 브라우저입니다. UTF-8 CSV로 내보내세요.');}
   const reader=stream.getReader();out=new Uint8Array(e.expanded);let position=0;
   try{for(;;){const {value,done}=await reader.read();alive(active);if(done)break;check(position+value.length<=out.length);out.set(value,position);position+=value.length;}check(position===out.length);}
   catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
  }
  check(out.length===e.expanded&&xlsxCrc32(out)===e.crc);alive(active);return out;
 }};
}
const SS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL='http://schemas.openxmlformats.org/package/2006/relationships';
const R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const children=(n,name,ns=SS)=>Array.from(n.children).filter(c=>c.localName===name&&c.namespaceURI===ns);
const single=(n,name,required=false)=>{const list=children(n,name);check(list.length<2&&(!required||list.length===1));return list[0];};
const content=n=>n?.textContent??'';
function stringValue(n){
 return children(n,'t').map(content).concat(children(n,'r').flatMap(r=>children(r,'t').map(content))).join('');
}
function xml(bytes,root,ns=SS){
 const source=decode(bytes);check(!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(source));
 const d=new DOMParser().parseFromString(source,'application/xml'),n=d.documentElement;
 check(n?.localName===root&&n.namespaceURI===ns&&!d.doctype&&!d.getElementsByTagName('parsererror').length);return n;
}
function sheetRows(node,strings,name){
 const data=single(node,'sheetData',true),rows=[];let columns=0,last=0;
 for(const row of children(data,'row')){
  const ri=Number(row.getAttribute('r'));check(Number.isInteger(ri)&&ri>last&&ri<=TABLE_MAX_ROWS);last=ri;
  while(rows.length<ri)rows.push([]);
  const values=rows[ri-1];let previous=0;
  for(const cell of children(row,'c')){
   const ref=cell.getAttribute('r')?.match(/^([A-Z]{1,2})([1-9][0-9]*)$/);
   check(ref&&Number(ref[2])===ri);const ci=Array.from(ref[1]).reduce((v,c)=>v*26+c.charCodeAt(0)-64,0);
   check(ci>previous&&ci<=TABLE_MAX_COLUMNS);previous=ci;columns=Math.max(columns,ci);
   while(values.length<ci-1)values.push(null);
   const f=single(cell,'f'),v=single(cell,'v'),t=cell.getAttribute('t')||'n';
   let value;
   if(f)value='[수식 미평가]'+(content(f)?' ='+content(f):'');
   else if(t==='s'){const raw=content(v);check(/^\d+$/.test(raw)&&Number(raw)<strings.length);value=strings[Number(raw)];}
   else if(t==='inlineStr'){const inline=single(cell,'is');check(!v);value=inline?stringValue(inline):'';}
   else {check(['n','str','b','e','d'].includes(t));value=content(v);}
   values.push(value);
  }
 }
 if(!columns||!rows.some(r=>r.some(v=>typeof v==='string'&&v.trim())))return null;
 return {rows,columns,format:'xlsx',sheetName:name};
}
export async function readXlsxResearchWorkbook(bytes,filename,{consent=false,active=()=>true}={}){
 if(consent!==true)throw Error('본인 이용 권한이 있는 파일 확인이 필요합니다.');
 check(typeof filename==='string'&&/\.xlsx$/i.test(filename));
 const zip=openResearchXlsxZip(bytes,{active});
 const wb=xml(await zip.read('xl/workbook.xml'),'workbook');
 const rels=xml(await zip.read('xl/_rels/workbook.xml.rels'),'Relationships',REL);
 const paths=new Map();
 for(const rel of children(rels,'Relationship',REL)){
  const id=rel.getAttribute('Id'),type=rel.getAttribute('Type'),target=rel.getAttribute('Target');
  check(id&&target&&!paths.has(id));paths.set(id,{type,target,external:rel.getAttribute('TargetMode')==='External'});
 }
 const sheets=children(single(wb,'sheets',true),'sheet');check(sheets.length>0&&sheets.length<=MAX_SHEETS);
 const strings=zip.has('xl/sharedStrings.xml')?children(xml(await zip.read('xl/sharedStrings.xml'),'sst'),'si').map(stringValue):[];
 const tables=[],names=new Set(),parts=new Set();let cells=0,stringSize=0;
 for(const sheet of sheets){
  alive(active);
  const name=sheet.getAttribute('name'),rel=paths.get(sheet.getAttributeNS(R,'id'));
  check(name&&name.length<=31&&!/[\x00-\x1f]/.test(name)&&!names.has(name)&&rel&&!rel.external&&rel.type===R+'/worksheet');
  names.add(name);
  const part=rel.target.startsWith('/')?rel.target.slice(1):'xl/'+rel.target;
  check(/^xl\/worksheets\/[A-Za-z0-9_.-]+\.xml$/.test(part)&&!parts.has(part));parts.add(part);
  // Hidden sheets are not surfaced as selectable research material.
  if(['hidden','veryHidden'].includes(sheet.getAttribute('state')))continue;
  const table=sheetRows(xml(await zip.read(part),'worksheet'),strings,name);
  if(table){for(const row of table.rows){cells+=row.length;for(const v of row)stringSize+=v?.length??0;}check(cells<=100000&&stringSize<=MAX_EXPANDED);tables.push(table);}
 }
 alive(active);if(!tables.length)throw Error('표에서 읽을 내용을 찾지 못했습니다.');
 return tables;
}
