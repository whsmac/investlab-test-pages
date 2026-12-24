import {readResearchTable,researchTableExcerpt,TABLE_PREVIEW_LIMIT} from '../analysis/knowledge-table-preview.mjs';

// No file upload, original-byte retention, formula evaluation or automatic registration.
export function mountKnowledgeTableImport(body,{canUse,begin,valid,onTransfer}){
 const panel=document.createElement('details');panel.id='quickTableImport';
 panel.innerHTML='<summary>표 자료 가져오기 (CSV·TSV)</summary><p>Excel에서 UTF-8 CSV·TSV로 내보낸 표를 읽습니다. 최대 512KB·1,000행·50열. 본인 이용 권한이 있는 파일만 선택하세요. 수식은 실행하지 않고 문자 그대로 표시합니다. XLSX/PDF 원본은 지원하지 않으며 서버로 보내거나 원본 파일을 보관하지 않습니다.</p><label class="check"><input type="checkbox" id="quickTableConsent" autocomplete="off"> 본인 이용 권한 확인 · 이 탭에서 표 읽기</label><label>CSV·TSV 파일 선택<input id="quickTableFile" type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" disabled></label><div data-table-range hidden><p id="quickTableShape"></p><div class="quick-table-range"><label>시작 행<input id="quickTableFirstRow" type="number" min="1" step="1"></label><label>끝 행<input id="quickTableLastRow" type="number" min="1" step="1"></label><label>시작 열<input id="quickTableFirstColumn" type="number" min="1" step="1"></label><label>끝 열<input id="quickTableLastColumn" type="number" min="1" step="1"></label></div><label for="quickTablePreview">선택한 행·열 미리보기</label><textarea id="quickTablePreview" rows="6" readonly></textarea><button type="button" id="quickTableMove" disabled>선택한 표를 본문으로 옮기기</button></div><button type="button" id="quickTableClear">표 자료 지우기</button><p id="quickTableStatus" role="status"></p>';
 body.after(panel);
 const $=id=>panel.querySelector('#'+id);
 const consent=$('quickTableConsent'),file=$('quickTableFile'),shape=$('quickTableShape'),range=panel.querySelector('[data-table-range]'),preview=$('quickTablePreview'),move=$('quickTableMove'),status=$('quickTableStatus');
 const controls=['quickTableFirstRow','quickTableLastRow','quickTableFirstColumn','quickTableLastColumn'].map($);
 let table=null,token=null,generation=0;
 function clear(message=''){
  generation++;table=null;token=null;consent.checked=false;file.value='';file.disabled=true;
  range.hidden=true;shape.textContent='';preview.value='';move.disabled=true;
  controls.forEach(n=>{n.value='';n.removeAttribute('max');});
  status.textContent=message;
 }
 const current=()=>table&&consent.checked&&canUse()&&valid(token)&&body.value==='';
 function render(){
  move.disabled=true;preview.value='';
  if(!current()){clear('표 읽기 조건이 변경되었습니다. 빈 입력란에서 파일을 다시 선택하세요.');return;}
  const [firstRow,lastRow,firstColumn,lastColumn]=controls.map(n=>n.valueAsNumber);
  try{preview.value=researchTableExcerpt(table,{firstRow,lastRow,firstColumn,lastColumn});move.disabled=false;status.textContent='선택 범위 확인 · 아직 미등록';}
  catch(e){status.textContent=e.message;}
 }
 consent.onchange=()=>{
  if(!consent.checked){clear('표 선택을 해제했습니다. 본문은 유지됩니다.');return;}
  if(!canUse()||body.value!==''){clear('사진·연결 정보가 없는 빈 입력란에서 파일을 읽으세요.');return;}
  generation++;table=null;token=null;file.value='';file.disabled=false;range.hidden=true;preview.value='';move.disabled=true;status.textContent='파일 선택 가능';
 };
 file.onchange=async()=>{
  const f=file.files[0];file.value='';
  const g=++generation;table=null;token=null;range.hidden=true;shape.textContent='';preview.value='';move.disabled=true;
  if(!f)return;
  try{
   if(!consent.checked||!canUse()||body.value!=='')throw Error('빈 입력란과 이용 권한을 확인하세요.');
   if(!/\.(csv|tsv)$/i.test(f.name)||f.size<1||f.size>TABLE_PREVIEW_LIMIT)throw Error('512KB 이하 UTF-8 CSV·TSV 파일을 선택하세요.');
   const epoch=begin();
   status.textContent='표 읽는 중';
   const bytes=new Uint8Array(await f.arrayBuffer());
   if(g!==generation)return;
   if(!consent.checked||!canUse()||!valid(epoch)||body.value!==''){clear('표 읽기 조건이 변경되었습니다. 다시 선택하세요.');return;}
   table=readResearchTable(bytes,f.name,{consent:true});token=epoch;
   shape.textContent=table.rows.length+'행 · 최대 '+table.columns+'열 · 첫 행도 원문 그대로';
   const values=[1,Math.min(5,table.rows.length),1,Math.min(8,table.columns)];
   controls.forEach((n,i)=>{n.max=String(i<2?table.rows.length:table.columns);n.value=String(values[i]);});
   range.hidden=false;render();
  }catch(e){if(g===generation)status.textContent=e.message||'표 파일을 읽지 못했습니다.';}
 };
 controls.forEach(n=>n.addEventListener('input',render));
 move.onclick=()=>{
  if(!current()){clear('표 읽기 조건이 변경되었습니다. 다시 선택하세요.');return;}
  const [firstRow,lastRow,firstColumn,lastColumn]=controls.map(n=>n.valueAsNumber);
  try{
   const text=researchTableExcerpt(table,{firstRow,lastRow,firstColumn,lastColumn});
   clear();onTransfer(text);status.textContent='선택 범위만 옮겼습니다. 직접 검토한 후 등록하세요.';
  }catch(e){status.textContent=e.message;}
 };
 $('quickTableClear').onclick=()=>clear('읽은 표를 지웠습니다. 본문은 유지됩니다.');
 function scopeChanged(){if(!canUse()||body.value!==''){if(consent.checked||table)clear('표 읽기 조건이 변경되었습니다. 본문은 유지됩니다.');}}
 panel.addEventListener('toggle',()=>{if(!panel.open)clear();});
 body.addEventListener('input',scopeChanged);
 window.addEventListener('pagehide',()=>clear());
 return {clear,scopeChanged};
}
