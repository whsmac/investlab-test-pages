import {confirmedReportWatchTargets} from '../analysis/phase2-confirmed-report-watch-targets.mjs';
import {RECOVERED_INSTITUTIONS,PRIORITY_DISCOVERY_LINKS} from '../analysis/phase2-institution-registry.mjs';
import {watchFormat,watchFields,readWatchlist,watchRows,watchFileLimit} from '../analysis/institution-watchlist.mjs';

export function mountWatchlist(section,cadence){
 const add=(p,tag,text='')=>{
  const n=document.createElement(tag);n.textContent=text;p.append(n);
  if(['button','select','summary'].includes(tag))n.style.cssText='min-height:48px;max-width:100%;font-size:17px';
  return n;
 };
 const button=(p,label,fn)=>{const b=add(p,'button',label);b.type='button';b.onclick=fn;return b;};
 const input=(p,label,type='text')=>{
  const l=add(p,'label',label+' '),n=add(l,'input');n.type=type;n.autocomplete='off';
  if(type!=='checkbox')n.style.cssText='display:block;box-sizing:border-box;min-width:0;width:100%;max-width:100%;min-height:44px';
  else l.style.cssText='display:inline-flex;align-items:center;min-height:44px;margin-right:12px';
  return n;
 };
 const select=(p,label,choices)=>{
  const n=add(add(p,'label',label+' '),'select');
  for(const [k,v] of choices)n.add(new Option(v,k));
  return n;
 };
 const host=add(section,'div'),panel=add(host,'details');
 panel.id='icWatchlist';panel.style.overflowWrap='anywhere';
 add(panel,'summary','개인 모니터링 기관 관리');
 add(panel,'p','기관·수집처를 분야별로 관리합니다. 비교 그래프의 표시 선택과는 별개입니다. 자동수집·결제·서버 전송은 없습니다. 탭 이동 전 개인 목록을 파일로 저장하세요.');
 const form=add(panel,'fieldset');form.style.minWidth='0';add(form,'legend','출처 추가');
 const pick=select(form,'입력한 수집 상태에서 선택',[['','직접 입력']]);
 add(form,'p','수집 상태에서 직접 추가한 출처 정보는 개인 목록에 복사됩니다. 입력 자료를 지워도 개인 목록은 남고 실패 내역만 해제됩니다.');
 const provider=select(form,'기존 기관에서 선택',[['','별도 선택 안 함'],...RECOVERED_INSTITUTIONS.map(s=>[s.id,s.name])]);
 add(form,'p','기존 기관은 등록된 그룹 ID를 사용합니다. 출처 주소가 있으면 입력란에만 채웁니다. 이용권과 비용은 별도로 확인하세요.');
 const reportConsent=input(form,'Hansuk 보존 목록을 개인 출처 선택에 사용','checkbox');
 const reportPick=select(form,'보존 보고서에서 선택',[['','별도 선택 안 함']]);
 const reportStatus=add(form,'p');reportStatus.setAttribute('role','status');
 let reportTargets=[];
 const name=input(form,'기관 또는 부문명'),url=input(form,'공개 HTTPS 주소','url');
 name.maxLength=300;url.maxLength=2048;
 const cycle=select(form,'확인 주기',Object.entries(cadence));cycle.value='on-release';
 const paid=input(form,'유료 자료 (수집 보류)','checkbox');
 const advanced=add(form,'details');add(advanced,'summary','식별자 지정 (선택)');
 add(advanced,'p','기존 기록과 연결하려면 같은 출처·그룹 ID를 사용하세요. 비워 두면 출처 ID는 자동 생성하고 그룹은 주소의 도메인으로 설정합니다.');
 const id=input(advanced,'출처 ID'),group=input(advanced,'그룹 ID');
 const fields=add(form,'div');add(fields,'p','분야 선택 (복수 가능)');
 const flags=watchFields.map(f=>input(fields,f,'checkbox'));
 let list={format:watchFormat,items:[]},review={sources:[],results:[]},epoch=0,page=0;
 function blank(){
  for(const n of [name,url,id,group])n.value='';
  for(const n of [paid,...flags])n.checked=false;
  cycle.value='on-release';pick.value=provider.value=reportPick.value='';reportStatus.textContent='';advanced.open=false;
 }
 pick.onchange=()=>{
  const s=review.sources.find(x=>x.id===pick.value);
  blank();if(!s)return;
  pick.value=id.value=s.id;group.value=s.groupId;name.value=s.name;url.value=s.sourceUrl;paid.checked=s.paid;cycle.value=s.cadence;
 };
 provider.onchange=()=>{
  const s=RECOVERED_INSTITUTIONS.find(x=>x.id===provider.value);
  blank();if(!s)return;
  provider.value=id.value=s.id;group.value=s.groupId;name.value=s.name;
  url.value=PRIORITY_DISCOVERY_LINKS.find(x=>x.providerId===s.id)?.url??'';
 };
 function updateReportConsent(){
  reportTargets=reportConsent.checked?confirmedReportWatchTargets({consent:true}):[];
  reportPick.replaceChildren(new Option('별도 선택 안 함',''));
  for(const r of reportTargets)reportPick.add(new Option(r.number+'번 '+r.name,r.id));
  reportPick.disabled=!reportConsent.checked;
  reportStatus.textContent=reportConsent.checked?'보존 대상 '+reportTargets.length+'개 · 기관 그룹 '+new Set(reportTargets.map(r=>r.groupId)).size+'개 · 선택만으로 자동 등록/수집하지 않음.':'';
 }
 reportConsent.onchange=()=>{if(reportPick.value)blank();updateReportConsent();};
 reportPick.onchange=()=>{
  const r=reportTargets.find(x=>x.id===reportPick.value);
  blank();if(!r)return;
  reportPick.value=id.value=r.id;group.value=r.groupId;name.value=r.name;url.value=r.sourceUrl??'';
  reportStatus.textContent='원래 X 주소 전체 미확인 · '+(r.sourceKind==='historical-summary'?'전체판 정확 URL 미확인; 기존 요약 공식 출처만 입력.':r.sourceKind==='official-landing'?'공식 대상 페이지 주소 입력; 보존 PDF 주소와 구분.':r.sourceKind==='retained-source'?'기존 보존판 공식 출처 입력.':'공개 주소 직접 확인 필요.')+' 이용권·자동 수집 미승인.';
 };
 button(form,'개인 목록에 추가',()=>{
  try{
   if(!name.value.trim()||!url.value.trim())throw Error('기관명과 공개 주소를 입력하세요.');
   let domain;
   try{domain=new URL(url.value.trim()).hostname;}catch{throw Error('공개 HTTPS 주소를 확인하세요.');}
   const item={id:id.value.trim()||crypto.randomUUID(),groupId:group.value.trim()||domain,name:name.value.trim(),
    sourceUrl:url.value.trim(),cadence:cycle.value,paid:paid.checked,fields:watchFields.filter((_,i)=>flags[i].checked),enabled:true};
   list=readWatchlist({...list,items:[...list.items,item]});
   epoch++;blank();clearFilters();draw();status.textContent=item.name+' 추가 완료 · 파일 저장 전';
  }catch(e){status.textContent=e.message;}
 });
 const status=add(panel,'p');status.setAttribute('role','status');
 const save=button(panel,'개인 목록 파일 저장',()=>{
  const href=URL.createObjectURL(new Blob([JSON.stringify(list)],{type:'application/json'}));
  const link=add(panel,'a');link.href=href;link.download='investlab-personal-sources.json';link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(href),1000);
  status.textContent='개인 목록 파일 저장 요청 · 이 기기의 다운로드를 확인하세요.';
 });
 const clear=button(panel,'현재 목록 비우기',()=>{confirm.hidden=false;});
 const confirm=add(panel,'div');confirm.hidden=true;
 add(confirm,'p','저장하지 않은 목록과 입력 내용이 지워집니다. 다운로드한 파일은 유지됩니다.');
 button(confirm,'비우기 확인',()=>reset());
 button(confirm,'취소',()=>{confirm.hidden=true;});
 const file=input(panel,'개인 목록 복원 (빈 목록에서만)','file');file.accept='.json,application/json';
 file.onchange=async()=>{
  const token=++epoch,f=file.files[0];file.value='';
  if(!f)return;
  try{
   if(list.items.length||!f.size||f.size>watchFileLimit)throw Error();
   const bytes=await f.arrayBuffer();
   if(token!==epoch||section.hidden||!section.isConnected)return;
   list=readWatchlist(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
   clearFilters();draw();status.textContent='개인 목록 복원 완료';
  }catch{if(token===epoch)status.textContent='복원 보류 · 개인 목록 파일의 형식과 용량을 확인하세요.';}
 };
 const filter=select(panel,'분야 필터',[['','모든 분야'],...watchFields.map(f=>[f,f])]);
 const search=input(panel,'기관명·ID·주소 검색','search'),excluded=input(panel,'제외한 출처도 보기','checkbox');
 const count=add(panel,'p'),rows=add(panel,'div');
 const prev=button(panel,'이전 10개',()=>{page--;draw();}),next=button(panel,'다음 10개',()=>{page++;draw();});
 function clearFilters(){page=0;filter.value=search.value='';excluded.checked=false;confirm.hidden=true;}
 function draw(){
  const data=watchRows(list,review,{field:filter.value,query:search.value,includeInactive:excluded.checked});
  page=Math.max(0,Math.min(page,Math.ceil(data.length/10)-1));
  prev.disabled=!page;next.disabled=(page+1)*10>=data.length;
  file.disabled=list.items.length>0;save.disabled=clear.disabled=!list.items.length;
  count.textContent='전체 '+list.items.length+'개 · 사용 '+list.items.filter(x=>x.enabled).length+'개 · 조회 '+data.length+'개'+(data.length?' · '+(page*10+1)+'~'+Math.min(data.length,page*10+10):'');
  rows.replaceChildren();
  for(const x of data.slice(page*10,page*10+10)){
   const a=add(rows,'article');a.dataset.watchId=x.id;
   add(a,'h4',x.name+' · '+(!x.enabled?'제외':x.paid?'유료 보류':'무료 우선'));
   add(a,'p',x.fields.join(' · ')+' · '+cadence[x.cadence]);
   add(a,'p',x.sourceUrl);
   if(/^captured-report-2027-\d{2}$/.test(x.id))add(a,'p','개인 출처 계획 · 이용권 및 자동수집 미확인');
   add(a,'p','출처 '+x.id+' · 그룹 '+x.groupId);
   if(x.conflict)add(a,'p','같은 ID의 출처 정보가 달라 연결 보류');
   else if(x.enabled&&!x.paid)add(a,'p','연결된 수집 요청 '+x.requests+'건 · 실제 수집 미실행');
   for(const m of x.manual)add(a,'p','수동 확보 검토 · '+m.title+' · '+m.reason+' · 요청 '+m.id);
   button(a,x.enabled?'목록에서 제외':'다시 포함',()=>{
    const source=list.items.find(row=>row.id===x.id);
    source.enabled=!source.enabled;draw();
    status.textContent=x.name+(source.enabled?' 다시 포함':' 제외')+' · 변경 후 파일 저장 필요';
   });
  }
 }
 filter.onchange=search.oninput=excluded.onchange=()=>{page=0;draw();};
 function reset(){
  epoch++;list={format:watchFormat,items:[]};blank();reportConsent.checked=false;updateReportConsent();clearFilters();file.value='';status.textContent='';panel.open=false;draw();
 }
 function update(data){
  if(pick.value)blank();
  review=data;pick.replaceChildren(new Option('직접 입력',''));
  for(const s of data.sources)pick.add(new Option(s.name+' · '+s.id,s.id));
  draw();
 }
 reset();
 return {reset,update};
}
