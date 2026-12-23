import {researchObservationPeriod} from './phase2-research-display.mjs';
import {followupBoard} from '../analysis/phase2-event-followup-board.mjs';

function add(root,tag,text=''){
 const el=document.createElement(tag);
 el.textContent=text;
 root.append(el);
 return el;
}
export function mountFollowupBoard(root,events,rows,options,{indexLabel,typeLabel,show,fmt}){
 if(!events.some(e=>e.follow?.some(f=>f.sessions===1)))return;
 const box=add(root,'details');
 box.dataset.followupBoard=options.ticker;
 box.style.overflowWrap='anywhere';
 add(box,'summary',indexLabel(options.ticker)+' · 목록 전체 후속 관측 현황');
 box.ontoggle=()=>{
  if(!box.open||box.childElementCount>1)return;
  const board=followupBoard(events,rows,options);
  add(box,'p','일별 후속 관측 대상 '+board.total+'건 · 그 외 '+board.other+'건 제외. 같은 날의 여러 신호도 각각 셉니다. 입력 관측 수이며 공식 거래일은 미확인입니다.');
  if(board.repeated)add(box,'p','동일 사건 ID 반복 입력 '+board.repeated+'건을 별도 집계하지 않았습니다. 사건 정보나 기간별 계산이 일치하지 않으면 대조를 보류합니다.');
  add(box,'p','사건 탐색 종료일 '+board.scopeEnd+' · 마지막 입력일 '+board.last+' · 각 사건의 시작 신호일 기준입니다. 종료일 이후 결과는 사후 자료입니다.');
  for(const {sessions,counts:c} of board.periods){
   add(box,'p',researchObservationPeriod(sessions)+' · 완료 '+c.completed+'건 · 대기 '+c.pending+'건 · 공백 '+c.gap+'건 · 대조 보류 '+c.unmatched+'건').dataset.followupPeriod=sessions;
  }
  const period=add(add(box,'label','후속 기간 '),'select');
  for(const p of board.periods)period.add(new Option(researchObservationPeriod(p.sessions),String(p.sessions)));
  const filter=add(add(box,'label','표시 대상 '),'select');
  const titles={completed:'완료',pending:'대기',gap:'자료 공백',unmatched:'대조 보류'};
  for(const [value,label] of Object.entries({all:'전체',latest:'마지막 입력일 완료',afterScope:'탐색 종료일 이후 완료',...titles}))filter.add(new Option(label,value));
  const status=add(box,'p'),list=add(box,'div'),more=add(box,'button','후속 결과 더 보기');
  status.setAttribute('role','status');more.type='button';
  function render(){
   const p=board.periods[period.selectedIndex],key=filter.value;
   const items=p.records.filter(x=>key==='all'||x.state===key||
    key==='latest'&&x.observation?.date===board.last||
    key==='afterScope'&&x.observation?.date>board.scopeEnd);
   status.textContent='표시 대상 '+items.length+'건 · 완료 중 마지막 입력일 '+p.counts.latest+'건 · 탐색 종료일 이후 '+p.counts.afterScope+'건';
   list.replaceChildren();
   let i=0;
   more.onclick=()=>{
    const end=Math.min(i+15,items.length);
    for(;i<end;i++){
     const {event,ambiguous,state,remaining,observation:f}=items[i];
     const line=add(list,'article');
     if(ambiguous){
      add(line,'p','사건 ID '+event.id+' · 사건 정보 충돌로 상세 연결 및 대조 보류');
      continue;
     }
     const button=add(line,'button',event.date+' · '+typeLabel(event));
     button.type='button';button.style.minHeight='44px';
     button.onclick=()=>show(event);
     add(line,'p',f?f.date+' · 수익률 '+fmt(f.returnPct)+'% · 최대 낙폭 '+fmt(f.maxDrawdownPct)+'%'+(f.date>board.scopeEnd?' · 탐색 종료 후':''):
      titles[state]+(remaining===null?'':' · 추가 관측 '+remaining+'개 필요'));
    }
    more.hidden=i>=items.length;
   };
   more.onclick();
  }
  period.onchange=filter.onchange=render;
  render();
 };
}
