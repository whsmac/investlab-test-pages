import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

const format='InvestLab-public-roles-1';
const symbols=['NDX','SPX'];
const numeric=new Set(['직접 입력','혼합 ASP 가정','선행 배수 가정']);
const roles=new Set([...numeric,'변경 효력일 사용','발표일만 사용','미사용']);
const check=ok=>{if(!ok)throw Error('공개 입력 비교판의 시점·역할·47개 ID 확인 필요');};

// Project only public coordinates, excluding file names and account coverage.
// Compare input status, never returns, model performance or raw private data.
export function publicRoles(audit){
 const results={};
 for(const symbol of symbols){
  const {asOf,model,definitions}=audit.results[symbol];
  results[symbol]={asOf,model,rows:definitions.map(d=>{
   const o=d.observation;
   return {id:d.id,role:d.role,date:o?.date??d.window?.effective??null,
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
 check(data?.format===format&&validDay(data.reviewed));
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
  const changes=new Map();
  for(const {id,label} of trackerDefinitions){
   const x=old[symbol].get(id),y=next[symbol].get(id);
   const reason=x.role!==y.role?numeric.has(x.role)&&!numeric.has(y.role)?'수치 입력 제외':
    !numeric.has(x.role)&&numeric.has(y.role)?'수치 입력 추가':'역할 변경':
    x.date!==y.date?'기준일 변경':x.previous!==y.previous?'비교 기준일 변경':
    x.kind!==y.kind||x.source!==y.source?'출처·분류 변경':
    JSON.stringify(x.events)!==JSON.stringify(y.events)?'발표 대응 변경':
    x.basis!==y.basis?'입력 설명 변경':null;
   if(!reason)continue;
   if(!changes.has(reason))changes.set(reason,[]);
   changes.get(reason).push(label+' ('+x.role+' → '+y.role+')');
  }
  if(!changes.size)lines.push('47개 지표의 역할과 근거 표기가 같습니다.');
  for(const [key,list] of changes)lines.push('- '+key+' '+list.length+'개 · '+list.join(', '));
 }
 return lines.join('\n');
}
