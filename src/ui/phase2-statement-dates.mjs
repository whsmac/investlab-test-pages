import {statementDates} from '../analysis/phase2-statement-dates.mjs';
// Separate historical references from error attribution and event-anchor selection.
const tag=(parent,name,text)=>{
 const el=document.createElement(name);
 el.textContent=text;
 parent.append(el);
 return el;
};
const names={hike:'인상',cut:'인하',hold:'동결'};
const fmt=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:4});
export function showStatementDates(root,graph,events,{x,y,top,bottom,markers=true,models=[],describeSession=null,plottedValue=e=>e.value}){
 if(!events.length)return;
 const panel=tag(root,'details','');
 panel.dataset.policyDates='';
 panel.style.overflowWrap='anywhere';
 tag(panel,'summary','미 연준 금리 결정 · 보관 발표 '+events.length+'건');
 tag(panel,'p','뉴욕 발표일 기준 일부 기록입니다. '+(markers?'금색 세로선은 발표일, 원은 같은 날의 관측 위치입니다. ':'')+'예측오차의 원인이나 당시 이용 가능성을 확인한 자료는 아닙니다.');
 const group=document.createElementNS(graph.namespaceURI,'g');
 group.setAttribute('pointer-events','none');
 group.setAttribute('aria-hidden','true');
 const mark=(name,attrs)=>{
  const node=document.createElementNS(graph.namespaceURI,name);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
  group.append(node);
  return node;
 };
 const entries=[];
 for(const e of events){
  const xx=x(e.date);
  const path=markers&&Number.isFinite(xx)?mark('line',{x1:xx,x2:xx,y1:top,y2:bottom,stroke:'#f6c452','stroke-width':1.3,'stroke-dasharray':'3 3','data-policy-date':e.date}):null;
  const value=plottedValue(e);
  if(path&&Number.isFinite(value))mark('circle',{cx:xx,cy:y(value),r:5,fill:'none',stroke:'#f6c452','stroke-width':1.8,'data-policy-observed':e.date});
  const block=tag(panel,'div','');
  const title=e.date+(!Number.isFinite(xx)?' (날짜 좌표 없음)':'')+' · '+names[e.action]+(e.changeBp?' '+Math.abs(e.changeBp)/100+'%p':'')+' · '+e.lowerPct+'~'+e.upperPct+'%';
  const toggle=tag(block,'button',title);
  toggle.type='button';
  toggle.style.cssText='min-height:48px;font-size:17px;max-width:100%;white-space:normal;text-align:left';
  const detail=tag(block,'div','');
  tag(detail,'p','뉴욕 발표 시각 '+e.publishedAt.slice(11,16)+(e.effectiveDate?' · 금리 적용일 '+e.effectiveDate:' · 별도 적용일 미기재'));
  tag(detail,'p',e.value===null?'발표일 지수 미확인 · 다른 날짜로 대체하지 않습니다.':'발표일 입력 지수 '+fmt(e.value));
  if(describeSession)describeSession(tag(detail,'p',''),e.date);
  for(const m of models)for(const p of m.points){
   if(p.date===e.date&&Number.isFinite(p.value))tag(detail,'p',m.label+' · 입력 전망 '+fmt(p.value));
  }
  const link=tag(detail,'a','미 연준 발표 원문 열기');
  link.href=e.statementUrl;link.target='_blank';link.rel='noopener noreferrer';
  function expand(open){
   detail.hidden=!open;
   toggle.setAttribute('aria-expanded',String(open));
   if(path){
    path.setAttribute('stroke-width',open?'3':'1.3');
    path.setAttribute('stroke-dasharray',open?'none':'3 3');
   }
  }
  expand(false);
  entries.push(expand);
  toggle.onclick=()=>{
   const open=detail.hidden;
   for(const reset of entries)reset(false);
   expand(open);
  };
 }
 if(markers)graph.append(group);
 panel.ontoggle=()=>{if(!panel.open)for(const reset of entries)reset(false);};
}

// A tracker spaces observations by index. Without a matching row, only list the date.
export function statementTracker(rows,{through=rows.at(-1)?.date,prices=rows,returnChart=false}={}){
 if(!rows.length||!prices.length)return null;
 const from=rows[0].date,to=rows.at(-1).date;
 const plotted=new Set(rows.map(p=>p.date));
 const observed=prices.filter(p=>plotted.has(p.date)).map(p=>({date:p.date,value:p.close}));
 const events=statementDates({from,to,observed,baseDate:through,asOf:new Date().toISOString()});
 if(!events.length)return null;
 const returns=returnChart?new Map(rows.map(p=>[p.date,p.actual])):null;
 return (root,graph,axis)=>showStatementDates(root,graph,events,{...axis,
  plottedValue:e=>returns&&e.value!==null?returns.get(e.date):e.value});
}
