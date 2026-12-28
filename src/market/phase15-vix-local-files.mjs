import {historyChunk} from './phase15-local-history-compare.mjs';
// Shared B125 parser — matching user-held closes only, no external I/O.
import {byId,PERIODS} from './phase15-registry.mjs';
import {periodView,validDay} from './phase15-model.mjs';

const sources={
 cboe:{header:'DATE,OPEN,HIGH,LOW,CLOSE',columns:5},
 fred:{header:'observation_date,VIXCLS',columns:2}
};
const number=s=>{
 if(!/^\d+(?:\.\d+)?$/.test(s)||!Number.isFinite(Number(s))||Number(s)<=0)throw Error('비수치 또는 양수가 아닌 지수값');
 return Number(s);
};
function parse(text,type,asOf){
 const spec=sources[type],lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);
 if(lines.at(-1)==='')lines.pop();
 if(lines.shift()!==spec.header||lines.length===0)throw Error('VIX 보관 파일 헤더 또는 행 확인 실패');
 const rows=new Map();let previous=null,missing=0,ohlcRangeExceptions=0;
 for(const line of lines){
  const cols=line.split(',');if(cols.length!==spec.columns)throw Error('VIX 보관 파일 열 수 오류');
  let date=cols[0];
  if(type==='cboe'){
   const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date);
   if(!m)throw Error('미국 날짜 표기 확인 실패');date=m[3]+'-'+m[1]+'-'+m[2];
  }
  if(!validDay(date)||date>asOf||previous&&date<=previous)throw Error('관측 날짜 중복·역행·미래 관측 오류');
  previous=date;
  if(type==='fred'&&(cols[1]===''||cols[1]==='.')){rows.set(date,null);missing++;continue;}
  const close=number(cols[spec.columns-1]);
  if(type==='cboe'){
   const [open,high,low]=cols.slice(1,4).map(number);
   if(high<Math.max(open,close,low)||low>Math.min(open,close,high))ohlcRangeExceptions++;
  }
  if([0,6].includes(new Date(date+'T00:00:00Z').getUTCDay()))throw Error('주말 종가 관측 검토 필요');
  rows.set(date,close);
 }
 return {rows,missing,ohlcRangeExceptions};
}
const extent=rows=>({records:rows.size,observed:[...rows.values()].filter(v=>v!==null).length,first:[...rows.keys()][0],last:[...rows.keys()].at(-1),lastObserved:[...rows].filter(([,v])=>v!==null).at(-1)?.[0]??null});
export function projectExistingVixFiles(cboeCsv,fredCsv,asOf){
 if(!validDay(asOf)||typeof cboeCsv!=='string'||typeof fredCsv!=='string'||cboeCsv.length>2_000_000||fredCsv.length>2_000_000)throw Error('오프라인 검토 기준일/파일 크기 오류');
 const cboe=parse(cboeCsv,'cboe',asOf),fred=parse(fredCsv,'fred',asOf);
 const union=[...new Set([...cboe.rows.keys(),...fred.rows.keys()])].sort();
 const joint=[],onlyCboe=[],onlyFred=[],different=[];let matched=0;
 for(const date of union){
  const a=cboe.rows.get(date),b=fred.rows.get(date);
  if(a!=null&&b!=null){joint.push(date);if(a===b)matched++;else different.push(date);}
  else if(a!=null)onlyCboe.push(date);
  else if(b!=null)onlyFred.push(date);
 }
 const first=joint[0]??null,last=joint.at(-1)??null;
 const gaps=new Set([...onlyCboe,...onlyFred,...different].filter(d=>first&&d>=first&&d<=last));
 // Do not bridge an unmatched or conflicting observed date; shared missing dates
 // are not manufactured into prices. Use only matched close, never OHLC or FRED fill.
 let interrupted=false;const common=[];
 for(const date of union){
  if(gaps.has(date)){interrupted=true;continue;}
  if(cboe.rows.get(date)==null||fred.rows.get(date)==null)continue;
  common.push({date,value:cboe.rows.get(date),breakBefore:interrupted&&common.length>0});interrupted=false;
 }
 const periods={};
 for(const {id} of PERIODS){
  const v=last&&common.at(-1)?.date===last?periodView(byId.get('vix'),common,id):null;
  periods[id]={available:!!v?.change&&v.change.unit==='pt',baseline:v?.baseline??null,asOf:v?.latest?.date??null,points:v?.points.length??0,unit:v?.change?.unit??null,status:v?.status??'공통 최종 관측 검증 불가'};
 }
 const audit={scope:'offline-personal-file-audit-only',reviewOn:asOf,cboeFormat:{...extent(cboe.rows),ohlcRangeExceptions:cboe.ohlcRangeExceptions},fredFormat:{...extent(fred.rows),missing:fred.missing},overlap:{first,last,dates:joint.length,matchingCloses:matched,differentCloses:different.length,cboeOnly:onlyCboe.length,fredOnly:onlyFred.length,interiorUnmatched:gaps.size,tailCboeOnly:onlyCboe.filter(d=>last&&d>last).length,tailFredOnly:onlyFred.filter(d=>last&&d>last).length},periods,webConnected:false,collectionPerformed:false,acceptance:false};
 return {audit,rows:common};
}

// The browser File API is invoked only after the user selects both files and
// explicitly opens them. No network/persistence/market-state mutation.
export function createLocalVixReader({onChange=()=>{},now=()=>new Date()}={}){
 let request=0,state={status:'idle',message:'본인 보관 CSV 미선택',readAt:null,data:null};
 const publish=(next)=>{state=next;onChange();};
 const clear=()=>{request++;if(state.status!=='idle')publish({status:'idle',message:'본인 보관 CSV 해제',readAt:null,data:null});};
 const validFile=f=>f&&typeof f.text==='function'&&Number.isSafeInteger(f.size)&&f.size>0&&f.size<=2_000_000;
 async function open(cboe,fred){
  const id=++request;
  if(!validFile(cboe)||!validFile(fred)){publish({status:'error',message:'CSV 두 파일을 각각 선택해 주세요 (파일당 2 MB 이하).',readAt:null,data:null});return;}
  publish({status:'loading',message:'장치 파일 읽는 중…',readAt:null,data:null});
  try{
   const csv=await Promise.all([cboe.text(),fred.text()]);
   if(id!==request)return;
   const at=now();if(!Number.isFinite(at.getTime()))throw Error('날짜');
   const day=new Date(at.getTime()+9*3600000).toISOString().slice(0,10);
   const data=projectExistingVixFiles(csv[0],csv[1],day);
   const {overlap}=data.audit;
   if(!overlap.last||data.rows.at(-1)?.date!==overlap.last||data.rows.length<2){
    publish({status:'error',message:'두 파일의 마지막 공통 종가 또는 관측 이력 확인 실패.',readAt:null,data:null});return;
   }
   const addSource=r=>({...r,source:'본인 보유 Cboe/FRED 형식 CSV 일치 종가',sourceUrl:null,estimated:false});
   data.rows=data.rows.map(addSource);
   publish({status:'ready',message:'두 보관 CSV의 일치 종가만 복원 · 현재 탭의 장치 파일',readAt:at.toISOString(),data});
  }catch{if(id===request)publish({status:'error',message:'VIX CSV 형식 또는 관측 데이터 확인 실패 · 저장/전송 없음.',readAt:null,data:null});}
 }
 return {open,clear,nativeHistory(){return state.data?[historyChunk('vix-pair','paired-unverified',state.data.rows)]:[];},view(period){
  const {status,message,readAt,data}=state;
  if(status!=='ready')return {status,message,readAt:null,audit:null,view:null};
  return {status,message,readAt,audit:data.audit,view:periodView(byId.get('vix'),data.rows,period)};
 },summary(){
  if(state.status!=='ready')return null;
  return '장치 CSV 일치 종가 '+state.data.audit.overlap.matchingCloses.toLocaleString('ko-KR')+'일 · 보관 종료 '+state.data.audit.overlap.last+' · 파일 열기 '+state.readAt+' · 정기 수집 아님';
 }};
}
