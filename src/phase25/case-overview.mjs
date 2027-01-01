import {directionReason} from './case-date.mjs';
import {el,select} from './ui.mjs';

export function shortReasons(input){
 const short=input.windows.short;
 const ends=input.shortHistory?.ends;
 if(!short)return [];
 if(!Array.isArray(ends)||ends.length!==short||new Set(ends).size!==short)return [['관측 쌍 부족',short]];
 const counts=new Map();
 for(const end of ends){
  const reason=directionReason(input,end,'short');
  counts.set(reason,(counts.get(reason)??0)+1);
 }
 return [...counts];
}

export function caseStats({input,caseCounts:c}){
 if(input?.windows){
  const {total,discontinuous,stale}=input.windows;
  const reasons=[...shortReasons(input),['출처·기준 또는 시계열 단절',discontinuous],['허용 간격 초과',stale]];
  const [topReason,topCount]=reasons.sort((a,b)=>b[1]-a[1])[0];
  return {total,pairs:input.comparable,singles:0,held:total-input.comparable,directions:input.directions,offsets:input.sessionOffsets?.length??0,topReason,topCount,direct:true};
 }
 if(c)return {...c,total:c.pairs+c.singles+c.held};
}

// Mutually exclusive by the strongest available historical evidence.
export function evidenceLevel(s){
 if(!s?.total)return;
 if(s.pairs)return 'paired';
 if(s.singles)return 'singleOnly';
 if(s.supportedHolds)return 'supportOnly';
 if(s.held===s.total&&(s.direct||s.documentHolds+s.unmatched===s.held))return 'noValue';
}
export const levels={paired:'두 값 대조 가능',singleOnly:'단일값까지 확인',supportOnly:'별도 수치만 확인',noValue:'과거 수치 미확보'};

export const evidenceLabel=s=>levels[evidenceLevel(s)]??'';

// Append only public aggregates to the existing download. Empty means
// inapplicable or unavailable, while a measured zero stays numeric.
export const caseColumns=['과거 사례 수','두 값 대조','단일값','비교 제외·보류','주요 제외·보류 사유','주요 사유 건수',
 '직접 입력 · 같은 방향','직접 입력 · 반대 방향','직접 입력 · 보합 포함',
 '참고 대조 · 종료일 전 공개','참고 대조 · 이후 공개판 포함','참고 대조 · 공개 시점 미확인',
 '보류 · 별도 수치','보류 · 문서 위치만','보류 · 별도 근거 없음','별도 수치 중 종료일 전 공개 미확인 사례 수','직접 입력 · 지수와 관측일이 다른 비교(중복 합산 제외)','과거 사례 수치 분류'];
export function caseFields(row){
 const s=caseStats(row);
 if(!s)return Array(caseColumns.length).fill('');
 const d=s.directions,p=s.publication;
 return [s.total,s.pairs,s.singles,s.held,s.topCount?s.topReason:'',s.topCount||'',
  d?.same,d?.opposite,d?.flat,p?.before,p?.after,p?.unknown,
  s.supportedHolds,s.documentHolds,s.unmatched,s.unconfirmed,s.offsets,evidenceLabel(s)];
}

function notes(s){
 return [!s.pairs&&levels[evidenceLevel(s)],s.topCount&&'주요 사유 · '+s.topReason+' '+s.topCount+'건',
  s.offsets&&'지수와 관측일이 다른 비교 '+s.offsets+'건',
  s.directions&&('같은 방향 '+s.directions.same+' · 반대 방향 '+s.directions.opposite+' · 보합 포함 '+s.directions.flat),
  !s.direct&&s.held&&('보류 중 별도 수치 '+s.supportedHolds+' · 문서 위치만 '+s.documentHolds+' · 별도 근거 없음 '+s.unmatched),
  s.publication&&s.pairs&&('두 값 공개 시점 · 종료일 전 '+s.publication.before+' / 이후 포함 '+s.publication.after+' / 미확인 '+s.publication.unknown),
  s.mixed&&'두 값의 공개 시점 구분이 다른 사례 '+s.mixed+'건',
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

export function caseOverview(parent,rows,state,refresh,dated=false){
 const items=rows.map(caseStats);
 if(!items.some(s=>s?.total))return;
 const modes={
  current:['현재값',()=>true],
  ...(dated?{date:['사례 종료일별 대조',()=>true]}:{}),
  history:['과거 사례 전체',s=>!!s],
  ...Object.fromEntries(Object.entries(levels).map(([key,label])=>[key,[label,s=>evidenceLevel(s)===key]])),
  complete:['모든 사례에서 두 값 대조',s=>s&&s.pairs===s.total],
  partial:['일부 사례에서 두 값 대조',s=>s?.pairs>0&&s.pairs<s.total],
  missing:['두 값 대조 없음',s=>s?.pairs===0],
  evidence:['보류 중 별도 수치 있음',s=>s?.supportedHolds>0],
  documents:['보류 중 문서 위치만 확인',s=>s?.documentHolds>0],
  unmatched:['보류 중 별도 근거 없음',s=>s?.unmatched>0],
  mixed:['두 값 공개 시점 구분이 다름',s=>s?.mixed>0],
  before:['두 값 모두 종료일 전 공개',s=>s?.publication?.before>0],
  unknown:['두 값 공개 시점 미확인',s=>s?.publication?.unknown>0],
  citation:['별도 자료 중 종료일 전 공개 미확인',s=>s?.unconfirmed>0],
  late:['종료일 이후 공개판 포함',s=>s?.late>0]
 };
 const choices=Object.fromEntries(Object.entries(modes).map(([key,[label]])=>[key,label]));
 const picker=select(parent,'목록 보기',choices);
 picker.parentElement.className='case-mode';
 const summary=el(parent,'div');
 summary.className='case-levels';
 const buttons=new Map();
 for(const [key,label] of Object.entries(levels)){
  const button=el(summary,'button');
  button.type='button';
  el(button,'strong');
  el(button,'span',label);
  button.onclick=()=>{
   picker.value=picker.value===key?'history':key;
   picker.onchange();
  };
  buttons.set(key,button);
 }
 picker.value=Object.hasOwn(modes,state.caseMode)?state.caseMode:'current';
 function sync(){
  state.caseMode=picker.value;
  parent.classList.toggle('by-case-level',buttons.has(picker.value));
  summary.hidden=picker.value!=='history'&&!buttons.has(picker.value);
  for(const [key,button] of buttons)button.setAttribute('aria-pressed',String(key===picker.value));
  parent.classList.toggle('show-cases',picker.value!=='current');
 }
 sync();
 picker.onchange=()=>{sync();refresh();};
 function updateCounts(visible){
  if(summary.hidden)return;
  for(const [key,button] of buttons){
   const n=items.filter((s,i)=>visible(i)&&evidenceLevel(s)===key).length;
   button.disabled=!n&&picker.value!==key;
   button.firstElementChild.textContent=n+'개';
  }
 }
 return {items,updateCounts,include:i=>modes[picker.value][1](items[i]),active:()=>picker.value!=='current',
  text:i=>notes(items[i]).join(' '),reset(){picker.value='current';sync();},showDate(){picker.value='date';sync();}};
}
