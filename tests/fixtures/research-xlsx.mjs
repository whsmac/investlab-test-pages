import {deflateRawSync} from 'node:zlib';
import {xlsxCrc32} from '../../src/analysis/knowledge-xlsx-preview.mjs';
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const r='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
export function researchZip(parts){
 const locals=[],central=[];let offset=0;
 for(const [name,text] of parts){
  const filename=Buffer.from(name),bytes=Buffer.from(text),data=deflateRawSync(bytes),crc=xlsxCrc32(bytes);
  const l=Buffer.alloc(30);l.writeUInt32LE(0x04034b50);l.writeUInt16LE(20,4);l.writeUInt16LE(8,8);l.writeUInt32LE(crc,14);l.writeUInt32LE(data.length,18);l.writeUInt32LE(bytes.length,22);l.writeUInt16LE(filename.length,26);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(bytes.length,24);c.writeUInt16LE(filename.length,28);c.writeUInt32LE(offset,42);
  locals.push(l,filename,data);central.push(c,filename);offset+=l.length+filename.length+data.length;
 }
 const c=Buffer.concat(central),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50);e.writeUInt16LE(parts.length,8);e.writeUInt16LE(parts.length,10);e.writeUInt32LE(c.length,12);e.writeUInt32LE(offset,16);
 return Buffer.concat([...locals,c,e]);
}
export function researchXlsx({external=false,oversized=false,dtd=false}={}){
 const sheet=(content)=>'<worksheet xmlns="'+ns+'"><sheetData>'+content+'</sheetData></worksheet>';
 return researchZip([
 ['xl/workbook.xml','<workbook xmlns="'+ns+'" xmlns:r="'+r+'"><sheets><sheet name="원본" sheetId="1" r:id="r1"/><sheet name="두번째" sheetId="2" r:id="r2"/><sheet name="숨긴원본" sheetId="3" state="hidden" r:id="r3"/></sheets></workbook>'],
 ['xl/_rels/workbook.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+[1,2,3].map(i=>'<Relationship Id="r'+i+'" Type="'+r+'/worksheet" Target="'+(external&&i===2?'https://untrusted.invalid/sheet.xml" TargetMode="External':'worksheets/sheet'+i+'.xml')+'"/>').join('')+'</Relationships>'],
 ['xl/sharedStrings.xml','<sst xmlns="'+ns+'"><si><r><t>공유</t></r><r><t>문자</t></r></si></sst>'],
 ['xl/worksheets/sheet1.xml',(dtd?'<!DOCTYPE worksheet [<!ENTITY a "unsafe">]>':'')+sheet('<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>001</t></is></c><c r="D1"><f>1+2</f><v>3</v></c></row><row r="3"><c r="A3"><v>45123</v></c><c r="B3" t="inlineStr"><is><t>&lt;script&gt;</t></is></c></row>')],
 ['xl/worksheets/sheet2.xml',sheet('<row r="'+(oversized?'1001':'1')+'"><c r="A'+(oversized?'1001':'1')+'" t="inlineStr"><is><t>선택 시트</t></is></c></row>')],
 ['xl/worksheets/sheet3.xml',sheet('<row r="1"><c r="A1" t="inlineStr"><is><t>숨긴 내용</t></is></c></row>')]
 ]);
}
