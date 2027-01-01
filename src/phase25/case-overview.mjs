import {el,select} from './ui.mjs';

export function caseStats({input,caseCounts:c}){
 if(input?.windows){
  const {total,short,discontinuous,stale}=input.windows;
  const reasons=[['관측 쌍 부족',short],['출처·기준 또는 시계열 단절',discontinuous],['허용 간격 초과',stale]];
  const [topReason,topCount]=reasons.sort((a,b)=>b[1]-a[1])[0];
  return {total,pairs:input.comparable,singles:0,held:total-input.comparable,topReason,topCount,direct:true};
 }
 if(c)return {...c,total:c.pairs+c.singles+c.held};
}

function notes(s){
 return [s.topCount&&'주요 사유 · '+s.topReason+' '+s.topCount+'건',
  !s.direct&&s.held&&('보류 중 별도 수치 '+s.supportedHolds+' · 문서 위치만 '+s.documentHolds+' · 별도 근거 없음 '+s.unmatched),
  s.publication&&s.pairs&&('두 값 공개 시점 · 종료일 전 '+s.publication.before+' / 이후 포함 '+s.publication.after+' / 미확인 '+s.publication.unknown),
  s.unconfirmed&&'별도 자료 중 종료일 전 공개 미확인 '+s.unconfirmed+'건',
  !s.pairs&&s.late&&'종료일 이후 공개판 포함 '+s.late+'건'].filter(Boolean);
}

export function caseSummary(card,s){
 if(!s)return;
 const panel=el(card,'div');
 panel.className='case-overview';
 const caption=el(panel,'div',s.direct?'v3 직접 비교':'사후 참고 · 모델 제외');
 el(caption,'em',s.pairs+' / '+s.total+'건');
 const track=el(panel,'div');
 track.className='case-track';
 track.setAttribute('aria-hidden','true');
 for(const n of [s.pairs,s.singles,s.held])el(track,'i').style.flexGrow=String(n);
 el(panel,'div','두 값 '+s.pairs+' · 단일값 '+s.singles+' · '+(s.direct?'제외 ':'보류 ')+s.held);
 for(const line of notes(s))el(panel,'div',line);
}

export function caseOverview(parent,rows,state,refresh){
 const items=rows.map(caseStats);
 if(!items.some(s=>s?.total))return;
 const modes={
  current:['현재값',()=>true],
  history:['과거 사례 전체',s=>!!s],
  complete:['모든 사례에서 두 값 대조',s=>s&&s.pairs===s.total],
  partial:['일부 사례에서 두 값 대조',s=>s?.pairs>0&&s.pairs<s.total],
  missing:['두 값 대조 없음',s=>s?.pairs===0],
  evidence:['보류 중 별도 수치 있음',s=>s?.supportedHolds>0],
  documents:['보류 중 문서 위치만 확인',s=>s?.documentHolds>0],
  unmatched:['보류 중 별도 근거 없음',s=>s?.unmatched>0],
  before:['두 값 모두 종료일 전 공개',s=>s?.publication?.before>0],
  unknown:['두 값 공개 시점 미확인',s=>s?.publication?.unknown>0],
  citation:['별도 자료 중 종료일 전 공개 미확인',s=>s?.unconfirmed>0],
  late:['종료일 이후 공개판 포함',s=>s?.late>0]
 };
 const choices=Object.fromEntries(Object.entries(modes).map(([key,[label]])=>[key,label]));
 const picker=select(parent,'목록 보기',choices);
 picker.parentElement.className='case-mode';
 picker.value=Object.hasOwn(modes,state.caseMode)?state.caseMode:'current';
 function sync(){
  state.caseMode=picker.value;
  parent.classList.toggle('show-cases',picker.value!=='current');
 }
 sync();
 picker.onchange=()=>{sync();refresh();};
 return {items,include:i=>modes[picker.value][1](items[i]),active:()=>picker.value!=='current',
  text:i=>notes(items[i]).join(' '),reset(){picker.value='current';sync();}};
}
