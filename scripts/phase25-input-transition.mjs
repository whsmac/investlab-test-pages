import {unclosedMonth} from '../src/phase25/observation-status.mjs';
import {publicPairBinding} from '../src/phase25/public-inputs.mjs';
import {priorReview} from '../src/phase25/archived-reports.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {referenceRelease} from '../src/phase25/receipt-calendar.mjs';
import {referenceAvailability,observationSplit,observationComparison} from '../src/phase25/input-routes.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

const legacy='InvestLab-public-roles-1',format='InvestLab-public-roles-2';
const symbols=['NDX','SPX'];
const numeric=new Set(['직접 입력','혼합 ASP 가정','선행 배수 가정']);
const roles=new Set([...numeric,'변경 효력일 사용','발표일만 사용','미사용']);
const check=ok=>{if(!ok)throw Error('공개 입력 비교판의 시점·역할·47개 ID 확인 필요');};

// A reference may accompany a direct input (e.g. Yahoo versus H.10).
// Preserve its own precision and date, never substitute it for the model value.
// Keep the observation actually selected by the screen when a newer
// headline is displayed. This is retrospective evidence, never a v3 input.
function earlierObservation(id,ref,asOf){
 const row={route:{id},reference:ref};
 const r=observationSplit(row,asOf);
 if(!r.later||!r.date)return null;
 const c=observationComparison(row,r,asOf);
 const links=[r.url,c.url,r.excluded?.url,...(c.separate?.points??[]).map(p=>p.url)].filter(Boolean);
 check(links.every(url=>typeof url==='string'&&url.startsWith('https://')));
 return {
  date:r.date,source:r.source,kind:r.kind,display:r.value||null,
  ...(r.archivedComparison?{timing:r.note,event:r.event}:{}),
  comparison:c.change??c.hold,prior:c.prior??null,
  disagreement:c.separate?.points.map(p=>p.text)??[],links:[...new Set(links)]
 };
}
export function publicReference(id,ref,asOf){
 if(!ref||ref.private||ref.scope==='private-descriptive-only')return null;
 const {date,kind,source,display,url,comparisonHold=null}=ref;
 check(nonempty(date));
 const {later,label}=referenceAvailability(id,ref,asOf);
 const event=referenceRelease(id,ref);
 const release=event?{published:event.published,source:event.source,url:event.url,timing:event.timing}:null;
 return {date,kind,source,display,url:url?.startsWith('https://')?url:null,
  ...(later?{priorReview:priorReview(id,asOf)}:{}),
  comparisonHold,conflict:!!ref.conflict,afterCutoff:later,timing:label,release,earlier:later?earlierObservation(id,ref,asOf):null};
}
const nonempty=v=>typeof v==='string'&&!!v.trim();
function validEarlier(id,ref,asOf){
 if(ref.priorReview!=null){
  const expected=priorReview(id,asOf);
  if(!expected||!ref.afterCutoff||ref.earlier!==null||
     Object.keys(expected).some(k=>expected[k]!==ref.priorReview[k]))return false;
 }
 const e=ref.earlier;
 if(e===undefined)return true; // Older public snapshots only contain the headline.
 if(typeof ref.timing!=='string')return false;
 if(ref.release!==null){
  const event=ref.release;
  if(!validDay(event?.published)||!nonempty(event.source)||!nonempty(event.timing)||
     !nonempty(event.url)||!event.url.startsWith('https://'))return false;
 }
 if(e===null)return true;
 if(e?.event){
  const {published,source,timing,url}=e.event;
  if(!validDay(published)||published<e.date||published>asOf||!nonempty(source)||!nonempty(timing)||
     !nonempty(url)||!url.startsWith('https://'))return false;
 }
 return ref.afterCutoff&&validDay(e?.date)&&e.date<=asOf&&
  [e.source,e.kind,e.comparison].every(nonempty)&&
  (e.prior===null||nonempty(e.prior))&&Array.isArray(e.disagreement)&&
  e.disagreement.every(nonempty)&&(e.disagreement.length?e.disagreement.length===2&&e.display===null:
   e.display===null||nonempty(e.display))&&Array.isArray(e.links)&&e.links.length>0&&
  e.links.every(url=>nonempty(url)&&url.startsWith('https://'));
}
function validReference(id,ref,asOf){
 if(ref===null)return true;
 if(!ref||![ref.date,ref.kind,ref.source,ref.display].every(nonempty))return false;
 const day=ref.date.length===7?ref.date+'-01':ref.date.slice(0,10);
 return validEarlier(id,ref,asOf)&&validDay(day)&&(ref.date.length<=10||[' 발표',' 보도'].includes(ref.date.slice(10))||ref.date[10]==='T'&&Number.isFinite(Date.parse(ref.date)))&&
  (ref.url===null||ref.url?.startsWith?.('https://'))&&
  (ref.comparisonHold===null||nonempty(ref.comparisonHold))&&typeof ref.conflict==='boolean'&&
  typeof ref.afterCutoff==='boolean'&&(ref.afterCutoff||day<=asOf&&!unclosedMonth(ref.date,asOf));
}
function evidenceChanges(x,y){
 const changes=[];
 if(x.pair&&y.pair){
  if(!!x.binding!==!!y.binding)changes.push('직접 입력 게시 경로 연결 변경');
  if(['previous','current','unit'].some(k=>x.pair[k]!==y.pair[k]))changes.push('직접 입력 관측값·단위 변경');
 }else if(x.pair!==y.pair)changes.push('직접 입력 관측쌍 연결 변경');
 const a=x.reference,b=y.reference;
 if(!a||!b){
  if(a!==b)changes.push(b?'참고 근거 추가':'참고 근거 누락');
  return changes;
 }
 if(a.date!==b.date||a.afterCutoff!==b.afterCutoff)changes.push('참고 기준일·시점 변경');
 if(a.source!==b.source||a.url!==b.url||a.kind!==b.kind)changes.push('참고 출처·분류 변경');
 if(a.earlier!==undefined&&b.earlier!==undefined){
  if(a.timing!==b.timing)changes.push('참고 발표·확인 시점 변경');
  if(['published','source','url','timing'].some(k=>a.release?.[k]!==b.release?.[k]))
   changes.push('발표·보도 근거 변경');
  const keys=['date','source','kind','display','comparison','prior','disagreement','links','event','timing'];
  if(JSON.stringify(a.priorReview)!==JSON.stringify(b.priorReview)||keys.some(k=>JSON.stringify(a.earlier?.[k])!==JSON.stringify(b.earlier?.[k])))
   changes.push('기준일 이내 참고 근거 변경');
 }
 if(a.display!==b.display)changes.push('참고 표시값 변경');
 if(a.conflict!==b.conflict||a.comparisonHold!==b.comparisonHold)changes.push('참고 충돌·비교 보류 변경');
 return changes;
}

// Project only public coordinates, excluding file names and account coverage.
// Compare input status, never returns, model performance or raw private data.
export function publicRoles(audit){
 const results={};
 for(const symbol of symbols){
  const {asOf,model,definitions}=audit.results[symbol];
  results[symbol]={asOf,model,rows:definitions.map(d=>{
   const o=d.observation;
   const pair=o?.publishedPair&&d.role==='직접 입력'?{previous:o.publishedPair.previousValue,current:o.values[0],unit:o.unit}:null;
   const binding=pair&&(o.publishedPair.file!==undefined||o.publishedPair.ticker!==undefined)?
    {file:o.publishedPair.file,ticker:o.publishedPair.ticker}:null;
   return {id:d.id,label:d.label,role:d.role,pair,binding,reference:publicReference(d.id,d.reference,asOf),date:o?.date??d.window?.effective??null,
    previous:o?.previousDate??null,source:o?.source??d.window?.source??d.intake?.source??null,
    kind:o?.classification??(d.role==='미사용'?null:'보고 일정'),
    events:d.sessions.map(s=>s.split(' · ')[0]),basis:o?.description??null};
  })};
 }
 const result={format,reviewed:audit.date,results};
 validate(result);
 return result;
}
function validate(data){
 check([format,legacy].includes(data?.format)&&validDay(data.reviewed));
 const maps={};
 for(const symbol of symbols){
  const r=data.results?.[symbol];
  check(validDay(r?.asOf)&&r.asOf<=data.reviewed&&typeof r.model==='string'&&!!r.model&&
    Array.isArray(r.rows)&&r.rows.length===47);
  const byId=new Map(r.rows.map(row=>[row?.id,row]));
  for(const {id} of trackerDefinitions){
   const d=byId.get(id);
   check(roles.has(d?.role)&&Array.isArray(d.events)&&d.events.every(e=>typeof e==='string')&&
    [d.date,d.previous,d.source,d.kind,d.basis].every(s=>s===null||typeof s==='string')&&
    (!numeric.has(d.role)||d.date&&d.source&&['보고','추정'].includes(d.kind)));
   if(data.format===format){
    if(!validReference(id,d.reference,r.asOf))throw Error(id+" 참고 근거 확인 필요");
    if(d.pair===null){
     check(d.binding==null);
    }else{
     const expected=publicPairBinding(id);
     check(expected&&d.role==='직접 입력'&&d.kind==='보고'&&d.pair?.unit===expected.unit&&
      validDay(d.previous)&&validDay(d.date)&&d.previous<d.date&&d.date<=r.asOf&&
      Number.isFinite(d.pair.previous)&&Number.isFinite(d.pair.current));
     // Older exports did not include the file and ticker. A partial
     // binding must not pass as an older export.
     if(d.binding!=null)check(d.binding.file===expected.file&&d.binding.ticker===expected.ticker&&
      d.source===expected.source);
    }
   }
  }
  maps[symbol]=byId;
 }
 return maps;
}
export function compareRoles(before,after){
 const old=validate(before),next=validate(after);
 check(before.reviewed<=after.reviewed);
 const lines=['# 제안 v101 · 47개 지표 공개 입력 변화','',
  before.reviewed+' → '+after.reviewed+' UTC 검토 · 지표 ID 기준 대조',
  '', '모델 선택이나 적용 시한에 따라 역할이 바뀔 수 있습니다. 수치 입력 제외만으로 수집 장애를 판정하지 않습니다.'];
 for(const symbol of symbols){
  const a=before.results[symbol],b=after.results[symbol];
  check(a.asOf<=b.asOf);
  lines.push('','## '+symbol+' · '+a.asOf+' → '+b.asOf,'',a.model+' → '+b.model,'');
  if(a.asOf===b.asOf&&a.model!==b.model){
   lines.push('제안 v232 · 종가 기준일이 같은 상태에서 모델 선택이 바뀌었습니다. 새 거래일의 수익률 비교에서 제외합니다.','');
   const count=r=>[...roles].flatMap(role=>{
    const n=r.rows.filter(x=>x.role===role).length;
    return n?[role+' '+n+'개']:[];
   }).join(' · ');
   lines.push('- 이전 검토판 · '+count(a),'- 현재 검토판 · '+count(b),'');
  }
  if(after.format===format){
   const paired=b.rows.filter(d=>d.pair).length;
   const refs=b.rows.filter(d=>!d.pair&&d.reference).length;
   const late=b.rows.filter(d=>d.reference?.afterCutoff).map(d=>d.id);
   lines.push('게시 관측쌍 '+paired+'개 · 별도 참고만 '+refs+'개 · 두 근거 모두 없음 '+(47-paired-refs)+'개');
   if(late.length)lines.push('기준일 이후 참고 · '+trackerDefinitions.filter(d=>late.includes(d.id)).map(d=>d.label).join(', '));
   for(const {id,label} of trackerDefinitions){
    const ref=next[symbol].get(id).reference;
    const e=ref?.earlier;
    if(e){
     const detail=e.disagreement.length?e.disagreement.join(' / '):
      [e.date+' 관측',e.source,e.display].filter(Boolean).join(' · ');
     lines.push('- '+label+' · '+e.kind+' · '+detail+' · '+e.comparison+' · 모델 제외');
    }
    if(ref?.conflict)lines.push('- '+label+' · '+(ref.comparisonHold||'출처 대조 보류'));
   }
  }
  const full=before.format===format&&after.format===format;
  if(!full)lines.push('이전 형식 포함 · 참고 근거와 직접 입력 관측쌍의 값은 비교하지 않았습니다.');
  const partial=full&&[a,b].some(r=>r.rows.some(d=>d.reference&&d.reference.earlier===undefined));
  if(partial)lines.push('이전 자료에 발표 시점·이전 관측 구분 없음 · 해당 항목은 공통 필드만 비교합니다.');
  const changes=new Map();
  for(const {id,label} of trackerDefinitions){
   const x=old[symbol].get(id),y=next[symbol].get(id);
   const reason=x.role!==y.role?numeric.has(x.role)&&!numeric.has(y.role)?'수치 입력 제외':
    !numeric.has(x.role)&&numeric.has(y.role)?'수치 입력 추가':'역할 변경':
    x.date!==y.date?'기준일 변경':x.previous!==y.previous?'비교 기준일 변경':
    x.kind!==y.kind||x.source!==y.source?'출처·분류 변경':
    JSON.stringify(x.events)!==JSON.stringify(y.events)?'발표 대응 변경':
    x.basis!==y.basis?'입력 설명 변경':null;
   const reasons=full?evidenceChanges(x,y):[];
   if(reason)reasons.unshift(reason);
   for(const key of reasons){
    if(!changes.has(key))changes.set(key,[]);
    changes.get(key).push(key===reason?label+' ('+x.role+' → '+y.role+')':label);
   }
  }
  if(!changes.size){
   const unchanged=full?'47개 지표의 역할과 근거 표기가 같습니다.':'기존 형식의 역할·일정 표기가 같습니다.';
   lines.push('',partial?'공통 비교 항목의 변동이 없습니다.':unchanged);
  }
  for(const [key,list] of changes)lines.push('- '+key+' '+list.length+'개 · '+list.join(', '));
 }
 return lines.join('\n');
}
