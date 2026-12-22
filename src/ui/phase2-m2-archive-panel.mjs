import {m2GrowthReview,archiveEnd,openM2Archive} from '../analysis/phase2-m2-archive.mjs'
export function mountM2Archive(root,add){
 const box=add(root,'details')
 add(box,'summary','미국 M2 · 기준일별 수정 이력')
 add(box,'p','ALFRED M2SL 보관 ZIP 2개에서 각각 꺼낸 CSV를 함께 선택하세요. 이 기기에서만 읽습니다.')
 const files=add(box,'input');files.type='file';files.multiple=true;files.accept='.csv';files.setAttribute('aria-label','M2 보관 CSV 2개')
 const label=add(box,'label','조회 기준일 ')
 const date=add(label,'input');date.type='date';date.min='2000-01-01';date.max=archiveEnd;date.value=archiveEnd
 const clear=add(box,'button','자료 지우기');clear.type='button'
 add(box,'p','미 연준 자료 · 세인트루이스 연은 ALFRED 제공. 날짜 단위 기록이며 장중 공표 시각과 최초 발표 여부는 미확인입니다.')
 const status=add(box,'p');status.setAttribute('role','status')
 const list=add(box,'div')
 let read=null,revision=0
 function reset(){
  revision++;read=null;list.replaceChildren();status.textContent=''
 }
 function render(){
  list.replaceChildren()
  if(!read)return
  try{
   const {recent:rows,terms,annual,pace}=m2GrowthReview(read,date.value)
   if(terms.length){
    const panel=add(list,'details')
    add(panel,'summary',rows[0].month+' 기준 M2 기간별 증가율과 수정 영향')
    add(panel,'p','마지막 관측월이 보관본에 처음 나타난 날과 조회 기준일 각각에서 두 달의 값을 함께 찾습니다. 최초 공표 시각이나 당시 거래 가능성을 확인한 자료가 아닙니다.')
    add(panel,'p','누적 변화율이며 연율로 환산하지 않습니다. 수정 영향은 조회일 증가율에서 첫 기록일 증가율을 뺀 값입니다.')
    for(const term of terms)add(panel,'p',term.months+'개월 · '+term.start+' → '+term.end+' · '+growthText(term))
   }
   if(pace.length)renderM2Pace(list,add,pace)
   const changed=rows.filter(r=>Number(r.first)!==Number(r.asOf)).length
   status.textContent='기준일까지 최근 '+rows.length+'개월 · 첫 기록과 값이 다른 달 '+changed+'개 · 단위 십억 달러'
   for(const [i,row] of rows.entries()){
    const d=add(list,'details')
    add(d,'summary',row.month+' · '+row.asOf+' · 기록 '+row.versions+'개')
    add(d,'p','전년 동월 대비 · '+growthText(annual[i]))
    add(d,'p','첫 기록 '+row.firstDate+' · '+row.first+' / 기준일 내 마지막 기록 '+row.asOfDate+' · '+row.asOf)
   }
  }catch{status.textContent='2000-01-01부터 '+archiveEnd+'까지의 날짜를 선택하세요.'}
 }
 files.onchange=async()=>{
  reset()
  const id=revision
  if(!files.files.length)return
  try{
   const selected=await openM2Archive([...files.files])
   if(id!==revision)return
   read=selected;render()
  }catch{if(id===revision)status.textContent='2026-12-10 보관본의 서로 다른 CSV 두 개와 보안 연결 환경을 확인하세요.'}
 }
 date.oninput=render
 clear.onclick=()=>{reset();files.value=''}
}

function growthText(x){
 const fmt=(n,unit)=>n===null?'미확인':n.toLocaleString('ko-KR',{maximumFractionDigits:3})+unit
 return '첫 기록일 '+x.recordDate+' 기준 '+fmt(x.initialPct,'%')+' · 조회일 기준 '+fmt(x.asOfPct,'%')+' · 수정 영향 '+fmt(x.revisionPp,'%p')
}


export function renderM2Pace(root,add,pace){
 const box=add(root,'details')
 const paired=pace.filter(x=>x.initial&&x.current)
 const changed=paired.filter(x=>x.initial.direction!==x.current.direction)
 add(box,'summary','M2 전년 동월 증가율의 방향 변화 · 수정 후 분류 변경 '+changed.length+'/'+paired.length+'건')
 add(box,'p','같은 보관일의 전년 동월 증가율을 전월과 비교합니다. 직전 달의 변화폭과 다시 비교한 값이 속도 차이입니다. 통화량 자체의 증가·감소나 경기 국면과 구분합니다.')
 add(box,'p','같은 방향이 이어진 기간은 최대 36개월입니다. 자료 공백이나 조회 한도에서 멈춘 경우 최소 기간만 표시합니다. 두 시점을 비교할 수 없는 달 '+(pace.length-paired.length)+'개입니다.')
 const fmt=x=>x===null?'미확인':Math.abs(x)>1e-9&&Math.abs(x)<.0005?(x<0?'음수':'양수')+' 0.0005%p 미만':x.toLocaleString('ko-KR',{maximumFractionDigits:3})+'%p'
 const describe=x=>!x?'미확인':(['둔화','보합','가속'][x.direction+1])+' '+x.months+'개월'+(x.stop==='different'?'':' 이상')+' · 전월 대비 '+fmt(x.changePp)+' · 속도 차이 '+fmt(x.accelerationPp)
 const releases=pace.filter(x=>x.release)
 add(box,'p','직전 관측월의 첫 기록과 비교 가능한 '+releases.length+'쌍 중 수정분을 합치면 방향 분류가 달라지는 경우 '+releases.filter(x=>x.release.changed).length+'쌍입니다.')
 add(box,'p','첫 기록 사이의 차이 = 같은 보관본의 증가율 변화 + 직전 관측월 증가율 수정분입니다. 월이 빠지거나 첫 기록일이 같으면 비교를 보류합니다.')
 add(box,'p','당해 수준과 전년 기저의 기여는 두 값을 교체하는 순서에 따라 생기는 차이를 절반씩 나눈 산술 분해입니다.')
 for(const row of pace){
  add(box,'h5',row.month+(row.initial&&row.current&&row.initial.direction!==row.current.direction?' · 분류 변경':''))
  add(box,'p','첫 기록일 '+row.recordDate+' · '+describe(row.initial))
  if(row.initial)add(box,'p','첫 기록 기준 당해 수준 기여 '+fmt(row.initial.levelEffect)+' · 전년 기저 기여 '+fmt(row.initial.baseEffect))
  const r=row.release
  add(box,'p',r?'직전 첫 기록 '+r.from+' 대비 '+fmt(r.difference)+' · 직전 관측월 수정분 '+fmt(r.revision)+(r.changed?' · 수정 포함 시 방향 분류 변경':''):'직전 첫 기록과 비교 보류')
  add(box,'p','조회 기준일 · '+describe(row.current))
 }
}
