import {reviewRegimeHistory} from '../analysis/phase2-regime-review.mjs';
import {LONG_HORIZONS} from '../analysis/phase2-long-scenarios.mjs';

let selected=null,refresh=null;
export function selectOutlookSource(source){
 selected=source;
 refresh?.();
}

export function outlookGrounds({baseDate,ticker,months},source){
 if(!LONG_HORIZONS.includes(months))throw Error('전망기간 오류');
 const long=months>=24;
 // The date input has no time. Include only records available by the beginning of the Korean date.
 const asOf=new Date(baseDate+'T00:00:00+09:00').toISOString();
 const result={asOf,long,assessment:null};
 if(!source||source.ticker!==ticker)return result;
 const r=reviewRegimeHistory(source.records,{ticker,methodVersion:source.methodVersion,asOf});
 if(!r.latest)return result;
 const order=long?['earnings','economy','credit','liquidity','valuation','institution','technical','flows']:r.evidence.map(g=>g.id);
 result.assessment={at:r.latest.asOf,method:r.methodVersion,score:r.riskScore,change:r.riskChange,conflict:r.conflict,
  evidence:order.map(id=>r.evidence.find(g=>g.id===id))};
 return result;
}

export function mountOutlookGrounds(){
 const get=id=>document.getElementById(id);
 function add(root,tag,text=''){
  const el=document.createElement(tag);el.textContent=text;root.append(el);return el;
 }
 const detail=document.createElement('details');
 detail.id='lsGrounds';
 get('lsOutput').before(detail);
 const title=add(detail,'summary');
 const controls=add(detail,'div');controls.className='wave-controls';
 const notes=Array.from({length:3},()=>{
  const label=add(controls,'label'),caption=add(label,'span'),field=add(label,'textarea');
  field.maxLength=400;field.rows=2;
  field.addEventListener('input',()=>report.replaceChildren());
  return {caption,field};
 });
 const context=add(detail,'div');
 const report=add(detail,'div');report.id='lsGroundsReport';
 const directions={worsening:'악화',improving:'개선',unchanged:'보합',mixed:'상충'};
 function refreshContext(){
  context.replaceChildren();report.replaceChildren();
  const baseDate=get('lsDate').value,ticker=get('lsTicker').value,months=Number(get('lsHorizon').value);
  title.textContent=months>=24?'장기 산업구조·투자환경 가정':'중기 위험 근거·핵심 판단';
  const prompts=months>=24?['산업구조 변화 가정','장기 투자환경 가정','가정이 깨지는 조건']:['위험수준과 근거','핵심 판단','전망 재검토 조건'];
  notes.forEach((n,i)=>n.caption.textContent=prompts[i]);
  if(!baseDate||baseDate<'2000-01-01'){add(context,'p','분석 기준일을 선택하세요.');return;}
  const {assessment:a}=outlookGrounds({baseDate,ticker,months},selected);
  add(context,'p',ticker+' · '+baseDate+' 한국시간 0시까지의 입력 기록만 반영합니다. 메모는 작성자의 가정이며 당시 발행 자료로 인정하지 않습니다.');
  if(!a){add(context,'p','해당 시점의 국면 자료 미연결 · 위험수준 미확인');return;}
  add(context,'p','입력 판단 '+a.at+' · 방법 '+a.method+' · 위험점수 '+(a.score??'미확인')+' · 이전 대비 '+(a.change===null?'미확인':a.change.toFixed(2))+(a.conflict?' · 근거 상충':''));
  for(const {label,record} of a.evidence){
   add(context,'p',label+' · '+(record?[directions[record.direction],record.source,record.availableAt,record.note].join(' · '):'미확인'));
  }
 }
 refresh=refreshContext;
 function reset(){
  for(const n of notes)n.field.value='';
  refreshContext();
 }
 for(const id of ['lsTicker','lsDate','lsHorizon']){
  for(const event of ['input','change'])get(id).addEventListener(event,reset);
 }
 get('lsClear').addEventListener('click',reset);
 reset();
 return {
  clear:()=>report.replaceChildren(),
  show:r=>{
   report.replaceChildren();
   add(report,'h4',r.ticker+' · '+r.months+'개월 · '+r.targetDate+' 목표일 가정');
   for(const n of notes)add(report,'p',n.caption.textContent+' · '+(n.field.value.trim()||'미입력'));
   const names={optimistic:'낙관',base:'기준',pessimistic:'비관'};
   for(const row of r.rows)add(report,'p',names[row.scenario]+' · 지수 '+(row.indexReturnPct===null?'미입력':row.indexReturnPct+'%')+' · 위험자산 '+(row.assetReturnPct===null?'미입력':row.assetReturnPct+'%'));
   add(report,'p','입력 가정을 정리한 자료입니다. 위험점수로 수익률이나 발생 확률을 산출하지 않습니다.');
  }
 };
}
