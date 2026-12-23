import {assetNames,makePositionTransfer} from '../analysis/phase2-position-transfer.mjs';

// Retain selections on a quote-only redraw. Keep the session key out of the DOM and file.
const rendered=new WeakMap();
export function renderPositionExport(allocation,{asOf,authorized=false,revision=null}={}){
 const panel=document.getElementById('positionExport');
 if(!panel)return;
 const available=authorized===true&&!!asOf&&!!revision&&allocation?.complete===true&&allocation.mode==='KRW'&&allocation.total>0;
 const key=available?JSON.stringify([revision,asOf,allocation.selected,allocation.total,
  allocation.rows.map(r=>[r.kind,r.ticker,r.quantity,r.amount])]):null;
 if(available&&rendered.get(panel)===key&&!panel.hidden)return;
 rendered.delete(panel);
 panel.hidden=true;
 panel.open=false;
 panel.replaceChildren();
 if(!available)return;
 const add=(root,tag,text)=>{
  const node=document.createElement(tag);
  node.textContent=text;
  root.append(node);
  return node;
 };
 const won=n=>Math.round(n).toLocaleString('ko-KR')+'원';
 const scope=allocation.selected==='ALL'?'전체 계좌':'선택 계좌';
 add(panel,'summary','중장기 전망용 자산군 합계 만들기');
 add(panel,'p',asOf+' · '+scope+' · 잠정 평가액 '+won(allocation.total)+' · 조회일에 적용된 종가와 환율 기준');
 add(panel,'p','종목별 자산군을 직접 선택하세요. 계좌와 종목 정보는 파일에 넣지 않습니다. 기준일과 원화 합계가 포함된 개인 파일이므로 공유하지 마세요.');
 const controls=new Map();
 for(const row of allocation.rows){
  if(row.kind!=='security')continue;
  const label=add(panel,'label',row.ticker+' · '+won(row.amount)+' ');
  label.style.display='block';
  const field=add(label,'select','');
  field.style.cssText='min-height:48px;font-size:17px;max-width:100%';
  field.add(new Option('자산군 선택',''));
  for(const k of ['growth','defensive','leveraged'])field.add(new Option(assetNames[k],k));
  controls.set(row.ticker,field);
  field.onchange=refresh;
 }
 const status=add(panel,'p','');
 status.setAttribute('role','status');
 const save=add(panel,'button','자산군 합계 파일 저장');
 save.type='button';
 save.style.minHeight='48px';
 add(panel,'p','시장 구조·중장기 전망에서 같은 기준일로 설정한 후 보유자산 평가액 비교에서 이 파일을 여세요. 원 단위 차이는 소수 부분이 큰 자산군부터 배분합니다.');
 function refresh(){
  save.disabled=true;
  try{
   const classes=new Map([...controls].map(([ticker,field])=>[ticker,field.value]));
   const result=makePositionTransfer(allocation,asOf,classes);
   status.textContent=Object.entries(result.totals).map(([k,v])=>assetNames[k]+' '+won(v)).join(' · ');
   save.disabled=false;
   return result;
  }catch(error){status.textContent=error.message;}
 }
 save.onclick=()=>{
  if(!panel.isConnected||panel.hidden||!panel.contains(save)||document.getElementById('portfolioPrivate')?.hidden!==false)return;
  const result=refresh();
  if(!result)return;
  const url=URL.createObjectURL(new Blob(['\uFEFF',result.text],{type:'text/csv;charset=utf-8'}));
  const link=add(panel,'a','');
  link.href=url;link.download='investlab-allocation-'+asOf+'.csv';
  link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 refresh();
 rendered.set(panel,key);
 panel.hidden=false;
}
