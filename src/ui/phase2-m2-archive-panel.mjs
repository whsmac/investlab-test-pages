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
   const {recent:rows,terms,annual}=m2GrowthReview(read,date.value)
   if(terms.length){
    const panel=add(list,'details')
    add(panel,'summary',rows[0].month+' 기준 M2 기간별 증가율과 수정 영향')
    add(panel,'p','마지막 관측월이 보관본에 처음 나타난 날과 조회 기준일 각각에서 두 달의 값을 함께 찾습니다. 최초 공표 시각이나 당시 거래 가능성을 확인한 자료가 아닙니다.')
    add(panel,'p','누적 변화율이며 연율로 환산하지 않습니다. 수정 영향은 조회일 증가율에서 첫 기록일 증가율을 뺀 값입니다.')
    for(const term of terms)add(panel,'p',term.months+'개월 · '+term.start+' → '+term.end+' · '+growthText(term))
   }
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
