import {mountEventRange} from './phase2-event-range-chart.mjs';
import {describeManualVolume} from '../analysis/phase2-manual-event-csv.mjs';
import {compareHikePaths,currentHikeComparisonPath} from '../analysis/phase2-rate-hike-study.mjs';
import {compareHikeEvidence,compareCompoundHikeEvidence} from '../analysis/phase2-hike-evidence-comparison.mjs';
import {readEventRiskPacket} from '../analysis/phase2-event-risk-study.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const svg=(t,a={},s)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',t);for(const [k,v] of Object.entries(a))n.setAttribute(k,String(v));if(s!==undefined)n.textContent=s;return n;};
const fmt=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
const colors=['#80b6ff','#f3bc68','#74d5b4','#d6a0ff','#ff8e98','#a6d66e','#f4a7d3','#62cbd9'];
const labels={'threshold-met':'하락 기준 충족','threshold-not-met':'기준 미충족','incomplete':'기간 미확보'};
let visibleReview=null,visibleIds=[];
let review=null,ids=[],packet=null,epoch=0,currentContext=null;
function resetEvidence(){document.querySelector('[data-hike-transitions]')?.remove();++epoch;packet=null;$('rhRiskFile').value='';$('rhRiskSeries').replaceChildren();$('rhRiskSeries').disabled=true;$('rhRiskRows').replaceChildren();$('rhRiskCases').replaceChildren();$('rhCompoundRules').replaceChildren();$('rhCompoundRows').replaceChildren();$('rhCompoundStatus').textContent='복합 조건 미연결';$('rhRiskStatus').textContent='위험자료 미연결';}
export function setHikeComparison(next,{clearPacket=false,current=null}={}){
 currentContext=current;$('rhCurrentAnchor').value='';$('rhCurrentStatus').textContent='현재 비교 기준일 미선택';review=next;ids=next?.cases.filter(c=>c.path.length).slice(0,5).map(c=>c.id)??[];
 if(clearPacket){resetEvidence();$('rhRiskConsent').checked=false;$('rhRiskFile').disabled=true;}
 $('rhCompare').hidden=!next;$('rhElapsed').value='full';controls();draw();
}
function controls(){const s=$('rhChoose');s.replaceChildren();if(!review)return;for(const c of review.cases){const l=add(s,'label'),i=document.createElement('input');i.type='checkbox';i.checked=ids.includes(c.id);i.disabled=!c.path.length;i.dataset.hikeId=c.id;l.append(i,document.createTextNode(' '+c.id+' · '+c.preCloseDate));i.onchange=()=>{if(i.checked&&ids.length>=20){i.checked=false;$('rhPathStatus').textContent='최대 20개 사례 선택 가능';return;}ids=i.checked?[...ids,c.id]:ids.filter(x=>x!==c.id);draw();};}}
function draw(){visibleReview=null;visibleIds=[];for(const id of ['rhPathChart','rhPathLegend','rhPathRows'])$(id).replaceChildren();if(!review){drawEvidence();return;}
 let current=null;const anchor=$('rhCurrentAnchor').value;
 $('rhCurrentStatus').textContent='현재 비교 기준일 미선택';
 if(anchor&&currentContext)try{
  current=currentHikeComparisonPath(currentContext.rows,{anchor,asOf:currentContext.asOf});
  const v=describeManualVolume(currentContext.series,[...new Set([anchor,current.through])]);
  $('rhCurrentStatus').textContent='사용자 지정 기준일 '+anchor+' · 제공 관측 '+current.latest+'까지 '+current.actualElapsed+'간격 · 비교 '+current.elapsed+'간격 · 공식 달력/금리 정책 기준 미검증'+(v?' · 입력 거래량 '+v.source+' / '+v.definition+' / '+v.unit+' · '+v.rows.map(z=>z.date+' 직전20 대비 '+fmt(z.ratio)+'배').join(' / ')+' · 최초 가용성 미검증':' · 거래량 미확보');
 }catch(e){$('rhCurrentStatus').textContent='현재 구간 비교 보류: '+e.message;$('rhPathStatus').textContent='현재 기준일 확인 필요';$('rhElapsed').disabled=false;drawEvidence();return;}
 $('rhElapsed').disabled=Boolean(current);
 const elapsed=current?current.elapsed:$('rhElapsed').value==='full'?null:Number($('rhElapsed').value),r=compareHikePaths(review,{ids,elapsed,before:current?.anchor??null});
 visibleIds=r.paths.map(p=>p.id);
 visibleReview={...review,cases:r.paths.map(p=>({id:p.id,status:p.status,overlap:p.overlap,publishedAt:review.cases.find(c=>c.id===p.id).publishedAt}))};
 $('rhPathStatus').textContent='선택 '+ids.length+'개 · 기준 종가=0% · '+(elapsed===null?'선택 후속기간 '+review.horizon:'동일 경과 '+elapsed)+' 관측일 · 표시 기간 기준 · 독립 표본 아님'+(current?' · 현재 기준일 전까지 완료되지 않은 사례 제외 '+r.excluded.length+'건':'')+(elapsed===0?' · 기준일만 표시하므로 하락 판정 보류':'');
 const values=[...r.paths.flatMap(p=>p.points.map(x=>x.returnPct)),...(current?.points.map(x=>x.returnPct)??[])];if(!values.length){add($('rhPathChart'),'p','표시할 관측 경로 없음');drawEvidence();return;}
 const end=elapsed??review.horizon,lo=Math.min(-1,...values),hi=Math.max(1,...values);
 for(const [i,p] of r.paths.entries()){const color=colors[i%colors.length];const l=add($('rhPathLegend'),'p',p.id+' · '+(labels[p.status]??p.status)+(p.overlap?' · 중첩':''));l.style.borderLeft='4px solid '+color;l.style.paddingLeft='6px';const dates=[...new Set([p.points.find(z=>z.offset===0)?.date,p.points.at(-1)?.date].filter(Boolean))];const volume=currentContext?.series&&dates.length?describeManualVolume(currentContext.series,dates):null;if(volume)add($('rhPathLegend'),'p','입력 거래량 '+volume.source+' / '+volume.definition+' / '+volume.unit+' · '+volume.rows.map(z=>z.date+' 직전20 대비 '+fmt(z.ratio)+'배').join(' / ')+' · 최초 가용성 미검증');}
 if(current){const l=add($('rhPathLegend'),'p','현재 지정 관측 구간 · '+current.anchor+' → '+current.through+' · 과거 중앙값 산정 제외');l.style.borderLeft='4px solid #f7a5e7';l.style.paddingLeft='6px';}
 mountEventRange($('rhPathChart'),r.distribution.map(d=>({...d,date:String(d.offset)})),[],{},{
  coordinateMode:'ordered',coordinateLabel:'관측 순번',
  description:'0은 금리 인상 비교 기준입니다. 보이는 구간만 바뀌며 선택 사례와 경과 기간, 수익률 기준은 유지됩니다.',
  renderChart(surface,visible){
   const first=visible[0].offset,last=visible.at(-1).offset;
   const inside=n=>n>=first&&n<=last;
   const x=n=>first===last?193:42+302*(n-first)/(last-first),y=v=>192-162*(v-lo)/(hi-lo);
   const g=svg('svg',{viewBox:'0 0 360 225',role:'img','aria-label':'금리 인상 전후 동일 경과 관측일 수익률 비교'});
   g.style.cssText='width:100%;height:auto;display:block;max-width:760px';
   for(const v of [lo,0,hi])g.append(svg('line',{x1:42,x2:344,y1:y(v),y2:y(v),stroke:'#536785'}),svg('text',{x:38,y:y(v)+3,'text-anchor':'end','font-size':10,fill:'#bac8df'},fmt(v)+'%'));
   if(inside(0))g.append(svg('line',{x1:x(0),x2:x(0),y1:24,y2:192,stroke:'#e9b66e','stroke-dasharray':'4 4','data-hike-anchor':'true'}));
   for(const n of new Set([first,last,0,-30])){
    if(!inside(n)||(n!==first&&n!==last&&Math.min(x(n)-x(first),x(last)-x(n))<32))continue;
    g.append(svg('text',{x:x(n),y:211,'text-anchor':'middle','font-size':10,fill:'#bac8df'},String(n)));
   }
   let count=0;
   function path(points,key,color,width,attrs){
    let segment=[];
    function flush(){
     if(!segment.length)return;
     const [one]=segment;
     if(segment.length===1)g.append(svg('circle',{cx:x(one.offset),cy:y(one[key]),r:3,fill:color,...attrs}));
     else g.append(svg('polyline',{points:segment.map(z=>x(z.offset)+','+y(z[key])).join(' '),fill:'none',stroke:color,'stroke-width':width,...attrs}));
     count++;segment=[];
    }
    for(const d of points){
     if(!inside(d.offset))continue;
     if(!Number.isFinite(d[key])){flush();continue;}
     if(segment.length&&segment.at(-1).offset+1!==d.offset)flush();
     segment.push(d);
    }
    flush();
   }
   for(const [i,p] of r.paths.entries())path(p.points,'returnPct',colors[i%colors.length],1.7,{'data-hike-path':p.id,'stroke-dasharray':p.overlap?'5 3':'none'});
   if(current)path(current.points,'returnPct','#f7a5e7',3,{'data-hike-current':'true'});
   path(visible,'median','#edf3ff',2.8,{'data-hike-median':'true'});
   surface.replaceChildren(count?g:'표시 구간에 관측 수익률이 없습니다.');
  }
 });
 for(const d of r.distribution.filter(z=>[-60,-20,-5,0,5,10,20,60,end].includes(z.offset))){const tr=add($('rhPathRows'),'tr');for(const v of [d.offset,d.n+'/'+visibleIds.length,fmt(d.median)])add(tr,'td',String(v));}drawEvidence();
}
function drawTransitions(r){
 const box=document.createElement('div');$('rhCompoundStatus').after(box);
 box.dataset.hikeTransitions='';
 box.style.cssText='display:block;overflow-wrap:anywhere';
 const line=(root,s)=>{const n=add(root,'span',s);n.style.display='block';return n;};
 line(box,'두 시점 모두 모든 조건을 확인한 사례만 비교합니다. 중첩을 먼저 제외합니다. 양쪽 일치는 중간 기간의 지속을 보장하지 않습니다.');
 const states={both:'양쪽 일치',lost:'일치 해제',gained:'일치 전환',neither:'양쪽 불일치',unknown:'미확인'};
 const updates={same:'동일 자료',changed:'비교 자료 변경',new:'새 관측',unknown:'미확인'};
 for(const t of [...r.transitions].reverse()){
  const block=add(box,'details');block.open=t.to===1;add(block,'summary','발표 '+t.from+'일 전 → '+t.to+'일 전');
  for(const g of t.groups)line(block,labels[g.status]+' · 공통 '+g.paired+'건 · 일치 전환 '+g.gained+' · 해제 '+g.lost+' · 양쪽 일치 '+g.both+' · 양쪽 불일치 '+g.neither+' · 중첩 제외 '+g.overlap+' · 미확인 '+g.unknown);
  for(const row of t.rows){
   const item=line(block,row.id+' · '+labels[row.status]+' · '+states[row.state]+(row.overlap?' · 중첩 제외':''));
   const match=v=>v===null?'미확인':v?'일치':'불일치';
   for(const x of row.changes)line(item,x.seriesId+' '+match(x.from)+' → '+match(x.to)+' · '+updates[x.update]+' · 일당 변화 '+fmt(x.rate)+' · 같은 방향 기간(일) '+fmt(x.streakDays));
  }
 }
}
function drawEvidence(){document.querySelector('[data-hike-transitions]')?.remove();$('rhCompoundStatus').textContent='복합 조건 미연결';for(const id of ['rhRiskRows','rhRiskCases','rhCompoundRows'])$(id).replaceChildren();if(!visibleReview||!visibleIds.length||!packet||!$('rhRiskConsent').checked||!$('rhRiskSeries').value){$('rhCompoundStatus').textContent='복합 조건 미연결';$('rhRiskStatus').textContent='위험자료 및 지표 선택 필요';return;}
 try{const r=compareHikeEvidence(visibleReview,packet,{consent:true,ids:visibleIds,seriesId:$('rhRiskSeries').value,rawDirection:$('rhRiskDirection').value});
 $('rhRiskStatus').textContent='선택 사례의 원수치 방향 비교 · 최초 관측 시점은 실제 신호 시작일 아님 · 위험점수/확률 없음';
 for(const s of r.summary)for(const a of s.groups){const tr=add($('rhRiskRows'),'tr');for(const v of [s.leadDays,labels[a.status],a.total,a.matched,a.oppositeOrFlat,a.unknown,a.overlap])add(tr,'td',String(v));}
 for(const c of r.cases){const tr=add($('rhRiskCases'),'tr'),last=c.checkpoints.at(-1);for(const v of [c.id,labels[c.status]??c.status,c.firstObservedLeadDays??'—',last?.observationDate??'—',fmt(last?.value),fmt(last?.change),fmt(last?.rate),fmt(last?.streakDays),last?.availableAt??'—'])add(tr,'td',String(v));}
  drawCompound();
 }catch(e){$('rhRiskStatus').textContent='비교 보류: '+e.message;}
}
function drawCompound(){const root=$('rhCompoundRows');root.replaceChildren();const rules=[{seriesId:$('rhRiskSeries').value,rawDirection:$('rhRiskDirection').value}];for(const group of $('rhCompoundRules').children){const [series,direction]=group.querySelectorAll('select');if(series.value)rules.push({seriesId:series.value,rawDirection:direction.value});}
 if(rules.length<2){$('rhCompoundStatus').textContent='추가 지표를 선택하세요.';return;}
 try{const r=compareCompoundHikeEvidence(visibleReview,packet,{consent:true,ids:visibleIds,rules});$('rhCompoundStatus').textContent='서로 다른 '+rules.length+'개 지표의 동일 기준시각 조건 비교 · 연구후보';drawTransitions(r);for(const s of r.summary)for(const a of s.groups){const tr=add(root,'tr');for(const v of [s.leadDays,labels[a.status],a.total,a.allMatched,a.notAllMatched,a.unknown])add(tr,'td',String(v));}}
 catch(e){$('rhCompoundStatus').textContent='비교 보류: '+e.message;}
}
function compoundControls(bindings){const root=$('rhCompoundRules');root.replaceChildren();for(let i=0;i<Math.min(4,Math.max(0,bindings.length-1));i++){const row=add(root,'div'),l=add(row,'label','추가 지표 '+(i+1)),s=add(l,'select');s.append(new Option('선택 안 함',''));for(const b of bindings)s.append(new Option(b.seriesId+' · '+b.unit,b.seriesId));const ld=add(row,'label','원수치 방향'),d=add(ld,'select');d.append(new Option('증가','increasing'),new Option('감소','decreasing'));s.onchange=d.onchange=drawEvidence;}}

$('rhCurrentAnchor').onchange=draw;$('rhCurrentClear').onclick=()=>{$('rhCurrentAnchor').value='';draw();};$('rhElapsed').onchange=draw;$('rhNone').onclick=()=>{ids=[];controls();draw();};$('rhRiskSeries').onchange=drawEvidence;$('rhRiskDirection').onchange=drawEvidence;
$('rhRiskConsent').onchange=()=>{resetEvidence();$('rhRiskFile').disabled=!$('rhRiskConsent').checked;drawEvidence();};
$('rhRiskFile').onchange=async()=>{const f=$('rhRiskFile').files[0];resetEvidence();const token=epoch;try{if(!f||f.size>4000000||!$('rhRiskConsent').checked)throw Error('파일 및 이용조건 확인');const raw=JSON.parse(await f.text());if(token!==epoch||!$('rhRiskConsent').checked)return;const p=readEventRiskPacket(raw,{consent:true});packet=raw;for(const b of p.bindings)$('rhRiskSeries').append(new Option(b.seriesId+' · '+b.unit+' · '+b.sourceId,b.seriesId));$('rhRiskSeries').disabled=!p.bindings.length;compoundControls(p.bindings);drawEvidence();}catch(e){if(token===epoch)$('rhRiskStatus').textContent='등록 보류: '+e.message;}};
