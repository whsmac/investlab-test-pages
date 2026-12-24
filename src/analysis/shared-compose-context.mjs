import {manualEventPeriod} from './phase2-event-discovery.mjs';
import {readEventResearchNumber,eventResearchNumber,marketEventResearchLink} from './phase2-event-research-identity.mjs';
import {researchIndexLabel,researchModelLabel} from './phase2-research-labels.mjs';
import {scenarioTargetDate,LONG_HORIZONS} from './phase2-scenario-calendar.mjs';
import {parseResearchInstant,researchPeriodLabel} from './phase2-common-contracts.mjs';
import {researchModelDefinition} from './phase2-model-definitions.mjs';
// Only fixed module identity and explicitly public index selection cross pages.
export const SHARED_MODULES=Object.freeze({
 '01':'내 투자현황','02':'투자성과 분석','03':'가상거래 시뮬레이터','04':'실시간 투자전략 추적','05':'기업 투자분석','06':'시장 동향','07':'계좌·매매 기록 관리','08':'시장 종합현황','09':'과거 유사패턴 연구','10':'시장 구조·중장기 전망','11':'시장 주요 이벤트 연구','12':'예측성과·자료 관리','13':'공동 투자 지식센터','14':'기관 전망·투자동향'
});
export const PUBLIC_INDEX_SELECTORS=Object.freeze({'09':'symbol','10':'lsTicker','11':'ticker','12':'fvTicker','14':'institutionTicker'});
const validModule=m=>typeof m==='string'&&Object.hasOwn(SHARED_MODULES,m);
const validIndex=t=>['NDX','SPX'].includes(t);
export function sharedComposeLink(module,ticker=''){
 if(!validModule(module))throw Error('공통 연구 화면 오류');
 const p=new URLSearchParams({compose:module});
 if(Object.hasOwn(PUBLIC_INDEX_SELECTORS,module)&&validIndex(ticker))p.set('ticker',ticker);
 return 'knowledge-center.html#'+p.toString();
}
export function parseSharedCompose(hash){
 if(typeof hash!=='string'||!hash.startsWith('#')||hash.length>320)return null;
 const p=new URLSearchParams(hash.slice(1)),keys=[...p.keys()];
 if(!keys.includes('compose')||new Set(keys).size!==keys.length)return null;
 if(p.has('research')){
  const module=p.get('compose'),kind=p.get('research'),fields=researchFields(module);
  if(!fields||kind!==researchKinds[module]||keys.some(k=>!['compose','research',...fields].includes(k))||fields.some(k=>!p.has(k)))return null;
  const x=Object.fromEntries(fields.map(k=>[k,['window','horizon','months','observations'].includes(k)?(/^(0|[1-9]\d*)$/.test(p.get(k))?Number(p.get(k)):NaN):k==='models'?(p.get(k)?p.get(k).split(','):[]):p.get(k)]));
  const research=normalizeResearchCompose(module,x);return research?{module,ticker:research.ticker,research}:null;
 }
 if(p.get('compose')==='12'&&p.has('mode')){if(keys.some(k=>!['compose','ticker','mode','base','target','from','to','version','models','date','event'].includes(k))||!p.has('models'))return null;const x=normalizeForecastCompose({...Object.fromEntries([...p].filter(([k])=>k!=='compose'&&k!=='models')),models:p.get('models')?p.get('models').split(','):[]});return x?{module:'12',ticker:x.ticker,forecast:x}:null;}
 if(p.get('compose')==='11'&&p.has('date')){if(keys.some(k=>!['compose','ticker','date','number'].includes(k)))return null;const x=normalizeEventCompose({ticker:p.get('ticker'),date:p.get('date'),...(p.has('number')?{number:p.get('number')}:{})});return x?{module:'11',ticker:x.ticker,event:x}:null;}
 if(keys.some(k=>!['compose','ticker'].includes(k)))return null;
 const module=p.get('compose'),ticker=p.get('ticker')??'';
 if(!validModule(module)||(p.has('ticker')&&(!Object.hasOwn(PUBLIC_INDEX_SELECTORS,module)||!validIndex(ticker))))return null;
 return {module,ticker};
}

// Explicitly selected public research coordinates only; never record IDs, hashes, values or account data.
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='2000-01-01'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString().slice(0,10)===v;
export function normalizeForecastCompose(x){
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!['ticker','mode','base','target','from','to','version','models','date','event'].includes(k)))return null;
 const {ticker,mode,base,target,from,to,version,models}=x,d=x.date??'',e=x.event??'';
 if(!validIndex(ticker)||!['declared-issued','historical-simulation'].includes(mode)||!['first','latest','all'].includes(version)||![base,target,from,to].every(date)||!(base<target&&base<=from&&from<=to&&to<=target)||!Array.isArray(models)||models.length>6||models.some(m=>!['A','B','C','D','E','F'].includes(m))||new Set(models).size!==models.length)return null;
 if(d&&(!date(d)||d<from||d>to))return null;
 if(e&&(typeof e!=='string'||!/^(DD|UP|MA)-/.test(e)||!date(e.slice(3))||e.slice(3)<from||e.slice(3)>to))return null;
 return {ticker,mode,base,target,from,to,version,models:[...models].sort(),date:d,event:e};
}
export function forecastComposeLink(input){const x=normalizeForecastCompose(input);if(!x)return null;const p=new URLSearchParams({compose:'12',ticker:x.ticker,mode:x.mode,base:x.base,target:x.target,from:x.from,to:x.to,version:x.version,models:x.models.join(',')});if(x.date)p.set('date',x.date);if(x.event)p.set('event',x.event);return 'knowledge-center.html#'+p.toString();}
export function forecastComposeText(input){const x=normalizeForecastCompose(input);if(!x)return '';return ['[예측 조회 조건 · 입력 연구자료, 독립 검증 전]',researchIndexLabel(x.ticker)+' · '+(x.mode==='declared-issued'?'발행 입력자료':'과거 모의예측')+' · '+({first:'최초',latest:'최신',all:'전체'}[x.version])+' 버전','예측 기준 '+x.base+' ~ '+x.target,'조회 '+x.from+' ~ '+x.to,'선택 모델 '+(x.models.map(researchModelLabel).join(', ')||'없음'),...(x.date?['선택 날짜 '+x.date]:[]),...(x.event?['이벤트 후보 '+x.event]:[])].join('\n');}

// Reopen only a strict canonical context reference. Text is a research declaration, not authenticated provenance.
export function forecastContextReference(x){const link=forecastComposeLink(x);return link?'조회 조건 참조: '+link.slice(link.indexOf('#')):'';}
export function forecastReopenLink(body){if(typeof body!=='string'||body.length>30000)return null;const refs=body.split('\n').filter(l=>l.startsWith('조회 조건 참조: '));if(refs.length!==1)return null;const hash=refs[0].slice('조회 조건 참조: '.length),x=parseSharedCompose(hash)?.forecast;if(!x||forecastContextReference(x)!==refs[0])return null;return 'model-review.html'+hash;}

// Retain legacy date-only references. The optional public anchor number must
// be a canonical DD/UP/MA or declared manual-period coordinate, never arbitrary note IDs.
function publicAnchor(number,ticker,day){
 try{
  const e=readEventResearchNumber(number);
  if(e.ticker!==ticker||e.date!==day)return null;
  const kind=e.id==='DD-'+day?'decline':e.id==='UP-'+day?'surge':e.id==='MA-'+day?'weekly_below':null;
  if(kind)return {...e,kind};
  const period=manualEventPeriod(e);return period?{...e,kind:'manual-event',...period}:null;
 }catch{return null;}
}
export function normalizeEventCompose(x){
 if(!x||typeof x!=='object'||Array.isArray(x)||!Object.hasOwn(x,'ticker')||!Object.hasOwn(x,'date')||Object.keys(x).some(k=>!['ticker','date','number'].includes(k))||!validIndex(x.ticker)||!date(x.date))return null;
 if(Object.hasOwn(x,'number')&&!publicAnchor(x.number,x.ticker,x.date))return null;
 return {ticker:x.ticker,date:x.date,...(Object.hasOwn(x,'number')?{number:x.number}:{})};
}
export function eventComposeLink(input){
 const x=normalizeEventCompose(input);return x?'knowledge-center.html#'+new URLSearchParams({compose:'11',ticker:x.ticker,date:x.date,...(x.number?{number:x.number}:{})}):null;
}
export function eventCandidateComposeLink(ticker,e){
 try{
  if(e?.kind==='manual-event'){const p=manualEventPeriod(e);if(!p||e.ticker!==ticker||e.from!==p.from||e.to!==p.to)return null;}
  else marketEventResearchLink(ticker,e); // verifies kind and exact date-specific public anchor ID
  return eventComposeLink({ticker,date:e.date,number:eventResearchNumber({ticker,date:e.date,id:e.id})});
 }catch{return null;}
}
export function manualEventComposePeriod(input){const x=normalizeEventCompose(input),a=x?.number?publicAnchor(x.number,x.ticker,x.date):null;return a?.kind==='manual-event'?{from:a.from,date:a.date,to:a.to}:null;}
export function eventComposeText(input){
 const x=normalizeEventCompose(input),p=manualEventComposePeriod(input);return x?'[이벤트 연구 조회 조건 · 입력 연구자료, 독립 검증 전]\n'+researchIndexLabel(x.ticker)+' · 선택 관측일 '+x.date+(x.number?'\n사건 연구번호 (로컬) '+x.number+' · 동일 후보 좌표의 사용자 선언, 원인·원본 검증 아님':'')+(p?'\n사용자 지정 관측 구간 '+p.from+' ~ '+p.to+' · 자동 발견/실제 사건 아님':''):'';
}
// Exact canonical reference; date-only references retain their previous behavior.
export function eventContextReference(input){const link=eventComposeLink(input);return link?'이벤트 조회 조건 참조: '+link.slice(link.indexOf('#')):'';}
export function parseEventReopen(hash){const x=parseSharedCompose(hash)?.event;if(!x)return null;return eventContextReference(x)==='이벤트 조회 조건 참조: '+hash?x:null;}
export function eventReopenLink(body,ticker){
 if(typeof body!=='string'||body.length>30000)return null;
 const prefix='이벤트 조회 조건 참조: ',refs=body.split('\n').filter(l=>['이벤트 조회 조건 참조:','연구 조회 조건 참조:','조회 조건 참조:'].some(p=>l.trimStart().startsWith(p)));
 if(refs.length!==1||!refs[0].startsWith(prefix))return null;
 const hash=refs[0].slice(prefix.length),x=parseEventReopen(hash);
 if(!x||x.ticker!==ticker)return null;
 if(!x.number)return 'market-inflection-research.html'+hash;
 const anchor=publicAnchor(x.number,x.ticker,x.date);
 return anchor?.kind==='manual-event'?'market-inflection-research.html'+hash:anchor?marketEventResearchLink(x.ticker,anchor):null;
}

// Public research coordinates from a completed local result; no raw price, return, portfolio,
// case record, source URL, personal data or automatically published draft crosses pages.
const researchKinds=Object.freeze({'08':'overview','09':'pattern','10':'scenario','14':'institution'});
const researchFields=m=>Object.hasOwn(researchKinds,m)?({'08':['ticker','base','from','observations','horizon','models'],'09':['ticker','base','from','window','horizon'],'10':['ticker','base','target','months'],'14':['ticker','base','cutoff','since','months','unit','mode','target','selectedTarget','published']})[m]:null;
const institutionMonths=[0,1,3,6,12],validTarget=t=>typeof t==='string'&&(t===''||date(t)||/^\d{4}-\d{2}$/.test(t)&&date(t+'-01')||/^\d{4}$/.test(t)&&date(t+'-01-01'));
export function institutionPublicationSince(cutoff,months){const time=parseResearchInstant(cutoff);if(time===null||!institutionMonths.includes(months))return null;if(!months)return '';const d=new Date(time),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-months);d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));return d.toISOString();}
const countFits=(n,from,to)=>Number.isInteger(n)&&n>0&&n<=(Date.parse(to)-Date.parse(from))/86400000+1;
export function normalizeResearchCompose(module,x){
 const fields=researchFields(module);if(!fields||!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==fields.length||fields.some(k=>!Object.hasOwn(x,k))||!validIndex(x.ticker)||!date(x.base))return null;
 if(module==='08'){if(!date(x.from)||x.from>x.base||!countFits(x.observations,x.from,x.base)||x.observations>252||![20,63,126,252].includes(x.horizon)||!Array.isArray(x.models)||x.models.length>4||x.models.some(m=>!['A','B','C','D'].includes(m))||new Set(x.models).size!==x.models.length)return null;
  return {ticker:x.ticker,base:x.base,from:x.from,observations:x.observations,horizon:x.horizon,models:[...x.models].sort()};}
 if(module==='09'){if(!date(x.from)||x.from>=x.base||!countFits(x.window,x.from,x.base)||x.window<3||x.window>240||![5,10,20,60,120,240].includes(x.horizon))return null;return {ticker:x.ticker,base:x.base,from:x.from,window:x.window,horizon:x.horizon};}
 if(module==='14'){
  const cut=parseResearchInstant(x.cutoff),published=x.published===''?null:parseResearchInstant(x.published);
  if(cut===null||new Date(cut).toISOString()!==x.cutoff||x.base!==x.cutoff.slice(0,10)||!institutionMonths.includes(x.months)||institutionPublicationSince(x.cutoff,x.months)!==x.since||!['index_points','return_pct','qualitative'].includes(x.unit)||!['target','history'].includes(x.mode)||(x.mode==='target'&&x.unit!=='index_points')||!validTarget(x.target)||!validTarget(x.selectedTarget)||((x.selectedTarget==='')!==(x.published===''))||(x.selectedTarget&&(x.mode!=='target'||x.target&&x.target!==x.selectedTarget||published===null||published>cut||x.since&&published<parseResearchInstant(x.since))))return null;
  return {ticker:x.ticker,base:x.base,cutoff:x.cutoff,since:x.since,months:x.months,unit:x.unit,mode:x.mode,target:x.target,selectedTarget:x.selectedTarget,published:x.published};
 }
 if(!date(x.target)||!LONG_HORIZONS.includes(x.months)||scenarioTargetDate(x.base,x.months)!==x.target)return null;
 return {ticker:x.ticker,base:x.base,target:x.target,months:x.months};
}
export function researchComposeLink(module,input){const x=normalizeResearchCompose(module,input);if(!x)return null;return 'knowledge-center.html#'+new URLSearchParams({compose:module,research:researchKinds[module],...Object.fromEntries(Object.entries(x).map(([k,v])=>[k,Array.isArray(v)?v.join(','):String(v)]))});}
const labelDate=(n)=>researchPeriodLabel(n)?researchPeriodLabel(n)+' ('+n+'관측일)':n+'관측일';
export function researchComposeText(module,input){const x=normalizeResearchCompose(module,input);if(!x)return '';const idx=x.ticker==='NDX'?'나스닥100 (NDX)':'S&P500 (SPX)';const head='[연구 조회 조건 · 로컬 입력/사용자 가정, 독립 검증 전]\n'+idx;
 if(module==='08')return head+'\n관측 '+x.from+' ~ '+x.base+' · '+x.observations+'개 관측일\n후속 연구 '+labelDate(x.horizon)+(researchPeriodLabel(x.horizon)?'':' (기존 연구 프로필)')+' · 선택 모델 '+(x.models.map(m=>researchModelDefinition(m).label+' ('+m+')').join(', ')||'없음')+'\n유사사례 중앙 경로, 실제 발행 전망 아님';
 if(module==='09')return head+'\n패턴 분석 구간 '+x.from+' ~ '+x.base+' · '+labelDate(x.window)+'\n후속 비교 기간 '+labelDate(x.horizon)+' · 실제 예측 아님';
 if(module==='14')return head+'\n기관 전망 조회 · '+(x.mode==='target'?'목표일 그래프':'발표/이력 조회')+' · '+({index_points:'목표지수',return_pct:'예상수익률',qualitative:'정성 전망'}[x.unit])+'\n발표 조회 '+(x.since?x.since+' ~ ':'전체 확보자료 · 종료 ')+x.cutoff+' (UTC 기준)\n목표시점 '+(x.target||'전체')+(x.selectedTarget?' · 선택 발표 목표 '+x.selectedTarget+' · 원 발표 '+x.published:'')+'\n원문·최초 가용성 미검증 · 기관명/자료 ID/전망 수치 미전달';
 return head+'\n기준 '+x.base+' ~ 목표 '+x.target+' (달력 기준, 거래일 미확인)\n사용자 가정 기간 '+({3:'3개월',6:'6개월',12:'1년',24:'2년',36:'3년'}[x.months])+' · 자산/현금/수익률 가정 미전달';
}
export function researchContextReference(module,x){const link=researchComposeLink(module,x);return link?'연구 조회 조건 참조: '+link.slice(link.indexOf('#')):'';}
