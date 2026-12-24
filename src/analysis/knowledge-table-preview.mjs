// Local user-selected research text tables; no header assumptions or spreadsheet execution.
export const TABLE_PREVIEW_LIMIT=512*1024;
export const TABLE_MAX_ROWS=1000,TABLE_MAX_COLUMNS=50,TABLE_EXCERPT_LIMIT=5000;
export function readResearchTable(bytes,filename,{consent=false}={}){
 if(consent!==true)throw Error('본인 이용 권한이 있는 파일 확인이 필요합니다.');
 if(!(bytes instanceof Uint8Array)||bytes.byteLength<1||bytes.byteLength>TABLE_PREVIEW_LIMIT)throw Error('512KB 이하 CSV·TSV 파일을 선택하세요.');
 const extension=typeof filename==='string'?filename.match(/\.(csv|tsv)$/i)?.[1]?.toLowerCase():null;
 if(!extension)throw Error('Excel은 UTF-8 CSV 또는 TSV로 내보낸 뒤 선택하세요.');
 let text;
 try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes).replace(/^\uFEFF/,'');}
 catch{throw Error('UTF-8 문자 인코딩으로 다시 저장하세요.');}
 if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\uFFFD]/.test(text))throw Error('지원하지 않는 제어문자 또는 인코딩입니다.');
 const sep=extension==='csv'?',':'\t';
 const rows=[];let row=[],field='',quoted=false,closed=false,started=false;
 const pushField=()=>{
  if(row.length>=TABLE_MAX_COLUMNS)throw Error('최대 50열까지 읽을 수 있습니다.');
  row.push(field);field='';closed=false;
 };
 const pushRow=()=>{
  pushField();
  if(rows.length>=TABLE_MAX_ROWS)throw Error('최대 1,000행까지 읽을 수 있습니다.');
  rows.push(row);row=[];started=false;
 };
 for(let i=0;i<text.length;i++){
  const c=text[i];started=true;
  if(quoted){
   if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}
   else field+=c;
  }else if(c===sep)pushField();
  else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow();}
  else if(closed)throw Error('닫는 따옴표 뒤에 구분자 또는 줄바꿈이 필요합니다.');
  else if(c==='"'){if(field!=='')throw Error('따옴표 형식을 확인하세요.');quoted=true;}
  else field+=c;
 }
 if(quoted)throw Error('닫히지 않은 따옴표가 있습니다.');
 if(started)pushRow();
 if(!rows.length||!rows.some(r=>r.some(v=>v.trim())))throw Error('표에서 읽을 내용을 찾지 못했습니다.');
 return {rows,columns:Math.max(...rows.map(r=>r.length)),format:extension};
}
export function researchTableExcerpt(table,{firstRow,lastRow,firstColumn,lastColumn}={}){
 const rows=table?.rows,columns=table?.columns;
 if(!Array.isArray(rows)||rows.length<1||rows.length>TABLE_MAX_ROWS||!Number.isInteger(columns)||columns<1||columns>TABLE_MAX_COLUMNS||
 rows.some(row=>!Array.isArray(row)||row.length>columns||row.some(v=>v!==null&&typeof v!=='string')))throw Error('먼저 표 자료를 확인하세요.');
 const bounds=[firstRow,lastRow,firstColumn,lastColumn];
 if(bounds.some(v=>!Number.isInteger(v))||firstRow<1||lastRow<firstRow||lastRow>rows.length||firstColumn<1||lastColumn<firstColumn||lastColumn>columns)throw Error('행·열 범위를 확인하세요.');
 const lines=['표 자료 발췌 · 사용자 선택 · 원문 미검증','원본 행 '+firstRow+'~'+lastRow+' · 열 '+firstColumn+'~'+lastColumn+' · 빈 필드 "" / 해당 열 없음 null'];
 if(table.format==='xlsx'){
  if(typeof table.sheetName!=='string'||!table.sheetName||table.sheetName.length>31||/[\x00-\x1f]/.test(table.sheetName))throw Error('시트 이름을 확인하세요.');
  lines.splice(1,0,'XLSX 시트 '+JSON.stringify(table.sheetName)+' · 숫자/날짜는 원시값 · 수식 미평가');
 }
 for(let i=firstRow-1;i<lastRow;i++){
  const selected=Array.from({length:lastColumn-firstColumn+1},(_,j)=>rows[i][firstColumn-1+j]??null);
  lines.push((i+1)+'행: '+JSON.stringify(selected));
 }
 const result=lines.join('\n');
 if(result.length>TABLE_EXCERPT_LIMIT)throw Error('선택한 표가 5,000자 초과입니다. 행·열 범위를 줄이세요.');
 return result;
}
