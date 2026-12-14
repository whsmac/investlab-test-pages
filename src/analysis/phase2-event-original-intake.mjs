// Local byte integrity only. A supplied hash is not an authenticated source or permission.
import {reviewNotebookContribution} from './phase2-event-notebook.mjs';
import {buildEventSourceQueue} from './phase2-event-source-queue.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const filename=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/.test(x)&&!x.includes('..');
const MAX_BYTES=16_000_000,MAX_FILES=40;
export async function reviewEventOriginalIntake(notebook,bundle,manifest,files,{consent=false,asOf,subtle=globalThis.crypto?.subtle}={}){
 req(consent===true&&subtle&&bundle?.format==='INVESTLAB_EVENT_CONTRIBUTION_LOCAL_V2','V2 자료와 로컬 원본 이용 확인 필요');
 const linked=reviewNotebookContribution(notebook,bundle,{consent,asOf});
 req(exact(manifest,['format','items'])&&manifest.format==='INVESTLAB_EVENT_ORIGINAL_INTAKE_V1'&&Array.isArray(manifest.items)&&manifest.items.length<=2000,'원본 목록 형식 오류');
 req(Array.isArray(files)&&files.length<=MAX_FILES,'원본 파일 최대 40개');
 const fileMap=new Map();let size=0;
 for(const file of files){req(filename(file?.name)&&Number.isSafeInteger(file.size)&&file.size>0&&typeof file.arrayBuffer==='function'&&!fileMap.has(file.name),'원본 파일명/크기 오류 또는 중복');size+=file.size;req(size<=MAX_BYTES,'원본 합계 16MB 초과');fileMap.set(file.name,file);}
 const planned=new Map(bundle.ablation.windows.map(w=>[w.baseDate+'|'+w.targetDate,w])),provenance=new Map(bundle.provenance.map(p=>[p.baseDate+'|'+p.targetDate,p])),items=new Map(),declaredFiles=new Map();
 for(const x of manifest.items){
  const k=x?.baseDate+'|'+x?.targetDate,w=planned.get(k),p=provenance.get(k);
  req(exact(x,['baseDate','targetDate','role','sourceRef','filename','sha256','classification','rights'])&&w&&p&&['indicator','observation'].includes(x.role)&&filename(x.filename)&&hash(x.sha256)&&['synthetic','research-original-unverified'].includes(x.classification)&&['unknown','local-use-declared'].includes(x.rights),'원본 목록 항목 오류');
  req(x.role==='indicator'?x.sourceRef===p.sourceRef&&x.sha256===p.evidenceHash&&x.sha256===w.evidence?.evidenceHash:x.sourceRef===p.observationSourceRef,'평가 연결과 원본 출처/해시 선언 불일치');
  const key=k+'|'+x.role;req(!items.has(key),'원본 역할 중복');items.set(key,x);
  const prior=declaredFiles.get(x.filename);req(!prior||['sha256','classification','rights','sourceRef','role'].every(k=>prior[k]===x[k]),'동일 파일 선언 충돌');declaredFiles.set(x.filename,x);
 }
 for(const name of fileMap.keys())req(declaredFiles.has(name),'목록에 없는 파일은 읽지 않습니다');
 const digests=new Map();
 for(const [name,file] of fileMap){const bytes=await file.arrayBuffer();req(bytes instanceof ArrayBuffer&&bytes.byteLength===file.size,'원본 바이트 크기 불일치');const digest=await subtle.digest('SHA-256',bytes);digests.set(name,Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join(''));}
 const rows=[];
 for(const [k,w] of planned)for(const role of ['indicator','observation']){
  const x=items.get(k+'|'+role),match=x&&digests.get(x.filename),link=linked.audit.find(r=>r.baseDate===w.baseDate&&r.targetDate===w.targetDate);
  const status=!x?'manifest-missing':!match?'file-missing':match!==x.sha256?'hash-mismatch':x.classification==='synthetic'?'synthetic-byte-match':x.rights==='unknown'?'rights-unconfirmed':'declared-byte-match';
  rows.push({baseDate:w.baseDate,targetDate:w.targetDate,role,sourceRef:x?.sourceRef??null,filename:x?.filename??null,expectedSha256:x?.sha256??null,rights:x?.rights??null,status,linkStatus:link.status,classification:x?.classification??null,byteMatch:!!match&&match===x?.sha256,rightsVerified:false,sourceVerified:false});
 }
 const counts={};for(const r of rows)counts[r.status]=(counts[r.status]??0)+1;
 return {plannedWindows:planned.size,requiredOriginals:rows.length,byteMatches:rows.filter(r=>r.byteMatch).length,counts,rows,collectionQueue:buildEventSourceQueue(rows,{signalId:bundle.ablation.signal.id,ticker:bundle.ablation.plan.ticker}),actualVerifiedOriginals:0,actualEvaluatedWindows:0,rightsVerified:false,firstAvailableVerified:false,forecastIssuanceVerified:false,calendarVerified:false,independentHoldoutVerified:false,modelPromotionAllowed:false};
}
