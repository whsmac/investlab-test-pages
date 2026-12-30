import {pairReceipt,fileReceipt,policyReceipt} from './walk-receipts.mjs';
import {provenance} from './walk-provenance.mjs';
import {editionReader,editionErrors} from './walk-editions.mjs';
import {moneyWindows} from './weekly-macro.mjs';
import {compareLocalHistory} from '../market/phase15-local-history-compare.mjs';
import {btcTrailingUnconfirmedDates,farsideB174Disposition} from '../market/phase15-btc-farside-audit.mjs';
import {policyDirection} from './weekly-extension.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {el,fold} from './ui.mjs';

const files=[
 ['giw-nasdaq-b195','nasdaq','giw-sheet'],['giw-sox-b195','sox','giw-sheet'],
 ['fred-dow-b194','dow'],['cnn-b188','cnn_fear_greed'],['nq-b160','nasdaq100_futures'],
 ['fred-hy_spread-b194','hy_spread'],['btc-b147','btc_etf']
];
const fed=['fed_assets','fed_treasuries','bank_reserves','tga'];
const day=86400000;
const shift=(date,n)=>new Date(Date.parse(date)+n*day).toISOString().slice(0,10);
const valid=r=>Number.isFinite(r?.value)&&!r.private&&!r.provisional&&!r.estimated&&
 r.state!=='revision'&&r.modelEligible!==false&&r.historicalPointInTimeEligible!==false;

function index(rows){
 const map=new Map();
 for(const r of rows){
  if(!validDay(r.date)||map.has(r.date))return null;
  map.set(r.date,r);
 }
 return map;
}

// A fixed edition per ID. Never splice a different vendor into a gap.
export function extensionReader(chunks,items,references,context,through){
 if(!chunks?.length&&!context)return null;
 chunks=chunks??[];
 const editions=context&&editionReader(items,context.reports,context.facts);
 const groups=compareLocalHistory([],chunks).groups;
 const maps=new Map(),sources=[],receipts={};
 let held;
 for(const [key,id,proof='exact-receipt'] of files){
  const matches=chunks.filter(c=>c.key===key);
  const g=groups.find(c=>c.key===key);
  if(matches.length!==1||matches[0].proof!==proof||g?.id!==id||!g.numericEligible)continue;
  const rows=matches[0].rows,map=index(rows);
  if(!map||map.size!==g.sourceRows)continue;
  maps.set(id,map);
  receipts[id]=fileReceipt(key,rows);
  sources.push(g.source+' · '+g.edition);
  if(id==='btc_etf')held=new Set(btcTrailingUnconfirmedDates(rows));
 }
 const money=moneyWindows(items.get('m2'),through);
 const sentiment=items.get('fear_greed');
 const crypto=sentiment?.private&&sentiment.modelEligible===false&&sentiment.estimated===false&&
  sentiment.unit==='포인트'&&sentiment.rows.every(r=>r.source==='Alternative.me')?index(sentiment.rows):null;
 const policies=references.filter(r=>r.id==='fed_target_range'&&r.history&&r.kind==='보고'&&!r.held);
 for(const id of fed){
  const item=items.get(id);
  if(item?.private&&item.modelEligible===false&&item.estimated===false&&item.unit==='USD 백만'&&
   item.archiveCoverage?.complete===true&&item.rows.every(r=>r.source==='Federal Reserve Board'))
   maps.set(id,index(item.rows));
 }
 return {sources,read({start,end,origin,rolling=false}){
  const market=[],published={},issues=new Map();
  for(const [,id] of files){
   const a=maps.get(id)?.get(start),b=maps.get(id)?.get(end);
   const revisions=(id==='btc_etf'?[b]:[a,b]).filter(r=>r?.state==='revision');
   if(revisions.length)issues.set(id,'동일 출처 정정 보류 · '+revisions.map(r=>r.date).join(' / '));
   if(!valid(b)||b.breakBefore)continue;
   const dates=(id==='btc_etf'?[b]:[a,b]).map(r=>r?.sourcePublishedOn);
   if(dates.some(d=>d!=null&&(!validDay(d)||d>=origin)))continue;
   if(dates.every(validDay))published[id]=dates.sort().at(-1);
   if(id==='btc_etf'){
    if(b.value&&!held.has(end)&&farsideB174Disposition(end)==='not-flagged')market.push([id,Math.sign(b.value)]);
   }else if(valid(a)&&!a.breakBefore&&a.value>=0&&b.value>=0){
    market.push([id,Math.sign(b.value-a.value)*(id==='hy_spread'?-1:1)]);
   }
  }
  const rate=policies.length===1?policyDirection(policies[0].history,shift(end,-28),end):null;
  if(rate!==null)market.push(['fed_target_range',rate]);
  const pair=[crypto?.get(start),crypto?.get(end)];
  const mood=pair.every(r=>valid(r)&&!r.breakBefore&&r.value>=0&&r.value<=100&&
   (!r.sourcePublishedOn||validDay(r.sourcePublishedOn)&&r.sourcePublishedOn<origin))?
   Math.sign(pair[1].value-pair[0].value):null;
  const releases=money.filter(r=>r.date<origin&&origin<=r.until);
  const m2=releases.length===1?releases[0]:null;
  if(mood!=null&&pair.every(r=>validDay(r.sourcePublishedOn)))published.fear_greed=pair.map(r=>r.sourcePublishedOn).sort().at(-1);
  const received={...receipts,fear_greed:pairReceipt(...pair)};
  if(rate!==null)received.fed_target_range=policyReceipt(policies[0].history,end);
  return {issues,published,received,edition:editions?.(origin,start,end),market,weekly:(rolling&&publishedWeek(maps,origin))||weeklyVotes(maps,origin,rolling),mood,m2};
 }};
}

// Prefer two actual H.4.1 editions to a calendar approximation. Require
// matching releases for all four series and exclude same-day (after close).
export function publishedWeek(maps,origin){
 if(!validDay(origin))return null;
 const latest=[...(maps.get('fed_assets')?.values()??[])].filter(r=>
  validDay(r.date)&&r.date<origin&&r.date>=shift(origin,-14)&&validDay(r.sourcePublishedOn)&&r.sourcePublishedOn<origin
 ).sort((a,b)=>b.date.localeCompare(a.date))[0];
 if(!latest||new Date(latest.date).getUTCDay()!==3)return null;
 const end=latest.date,start=shift(end,-7);
 let previous=null;
 for(const date of [start,end]){
  const release=maps.get('fed_assets').get(date)?.sourcePublishedOn;
  if(!validDay(release)||release<=date||release>=origin||(previous&&previous>=release))return null;
  const url='https://www.federalreserve.gov/releases/h41/'+release.replaceAll('-','')+'/';
  if(fed.some(id=>{
   const row=maps.get(id)?.get(date);
   return !valid(row)||row.breakBefore||row.sourcePublishedOn!==release||row.sourceUrl!==url;
  }))return null;
  previous=release;
 }
 const week=weekAt(maps,origin,false,start,end);
 return week?.remainder!=null?{...week,verified:true}:null;
}

// Four H.4.1 series share the same two Wednesdays. Lag by at least 14 days
// even when an archive has no publication timestamp. Not vintage-safe.
export function weeklyVotes(maps,origin,partial=false){
 const limit=shift(origin,-14);
 const end=shift(limit,-((new Date(limit).getUTCDay()+4)%7)),start=shift(end,-7);
 return weekAt(maps,origin,partial,start,end);
}

function weekAt(maps,origin,partial,start,end){
 const votes=[],published={};
 for(const id of fed){
  const rows=[maps.get(id)?.get(start),maps.get(id)?.get(end)];
  if(rows.some(r=>!valid(r)||r.breakBefore||r.sourcePublishedOn!=null&&
    (!validDay(r.sourcePublishedOn)||r.sourcePublishedOn>=origin))){
   if(partial)continue;
   return null;
  }
  if(rows.every(r=>validDay(r.sourcePublishedOn)))published[id]=rows.map(r=>r.sourcePublishedOn).sort().at(-1);
  votes.push([id,Math.sign(rows[1].value-rows[0].value)*(id==='tga'?-1:1)]);
 }
 // A missing Treasury leg prevents the non-Treasury subtraction only.
 if(!votes.some(([id])=>id==='fed_assets')||!votes.some(([id])=>id==='fed_treasuries'))
  return {start,end,votes,published,remainder:null};
 const residual=[start,end].map(date=>{
  const assets=maps.get('fed_assets').get(date).value,bonds=maps.get('fed_treasuries').get(date).value;
  return assets>=bonds&&bonds>=0?assets-bonds:null;
 });
 if(!published.fed_treasuries)delete published.fed_assets;
 else if(published.fed_assets)published.fed_assets=[published.fed_assets,published.fed_treasuries].sort().at(-1);
 return {start,end,votes,published,remainder:residual.includes(null)?null:Math.sign(residual[1]-residual[0])};
}

export function extensionErrors(w,apply,actual,used,close){
 if(!w.extension)return null;
 const {market,weekly,mood,m2}=w.extension;
 const entries=[...w.votes,...market,...(weekly?.votes??[])];
 if(new Set(entries.map(([id])=>id)).size!==entries.length)return null;
 const error=list=>apply(list).slice(0,actual.length).reduce((s,x,i)=>s+100*Math.abs(x/actual[i]-1),0)/actual.length;
 const split=market.length===8&&weekly?.remainder!=null?
  entries.map(([id,v])=>[id,id==='fed_assets'?weekly.remainder:v]):null;
 const withMood=split&&mood!=null?[...split,['fear_greed',mood]]:null;
 const base=withMood&&m2?[...withMood,['m2',m2.sign]]:null;
 const evidence=base&&provenance(w,used);
 return {edition:editionErrors(base,w.extension.edition,error,apply,actual,evidence?{origin:w.origin,evidence,close}:null),split:split?error(split):null,mood:withMood?error(withMood):null,
  money:base?error(base):null,
  market:market.length===8?error([...w.votes,...market]):null,
  weekly:weekly?error([...w.votes,...weekly.votes]):null,
  combined:market.length===8&&weekly?error(entries):null};
}

export function extensionPanel(card,studies){
 const view=fold(card,'제안 v257~259 · 추가 자료별 공통 구간');
 el(view,'small','같은 구간의 12개 기준 → 확대 후 10일 평균 절대백분율오차 · 감소/동일/증가 구간 수');
 for(const [name,key] of [['시장·정책 20개','market'],['연준 주간 포함 16개','weekly'],['모두 포함 24개','combined']]){
  const x=studies[key];
  el(view,'small',name+' · '+(x?x.base.toFixed(4)+'% → '+x.test.toFixed(4)+'% · '+[x.better,x.tied,x.worse].join('/'):'공통 표본 없음'));
 }
 const split=fold(card,'제안 v261~263 · 연준 자산 중복과 추가 자료 비교');
 el(split,'small','각 단계에서 두 방식 모두 계산 가능한 구간만 비교합니다. 공포·탐욕 상승과 M2 증가를 우호적으로 가정합니다.');
 for(const [key,name] of [['split','24개 · 총자산 → 국채 제외 자산'],['mood','24 → 25개 · 비트코인 심리 추가'],['money','25 → 26개 · M2 발표판 추가']]){
  const x=studies[key];
  el(split,'small',name+' · '+(x?(x.better+x.worse+x.tied)+'구간 · '+x.base.toFixed(4)+'% → '+x.test.toFixed(4)+'%':'공통 표본 없음'));
 }
}

export function extensionSources(parent,sources,runs){
 const box=fold(parent,'제안 v260 · 확대 구간별 출처와 기준일');
 el(box,'small','1.5 보관 보고 자료 · '+sources.join(' / '));
 el(box,'small','추정 가정 · 두 거래일 전까지 종합지수·SOX·다우·CNN 심리·NQ 상승, HY 스프레드 축소, 해당일 BTC ETF 순유입, 최근 28일 연준 목표금리 인하를 우호적으로 봅니다. ETF 미확정·0·Farside 차이와 정책 이력 공백은 제외합니다.');
 el(box,'small','Federal Reserve Board H.4.1 보고 · 최소 14일 전 수요일까지 1주 변화. 자산·국채·지급준비금 증가, TGA 감소를 우호적으로 가정합니다. 발표일 미확인·사후 정정 가능성이 있습니다. 자산 총계와 국채는 일부 중복됩니다.');
 el(box,'small','Alternative.me 비트코인 심리 보고 지수는 부분 복원한 자료에서 양일을 확인합니다. 연준 H.6 M2 보고는 추정 시작일 전 발표판의 마지막 두 달을 비교합니다. 이후 수정값은 반영하지 않습니다.');
 for(const r of runs){
  const x=r.results[0].extension;
  el(box,'small',r.origin+' 기준 · 시장·정책 '+(x?.market!=null?r.start+' → '+r.end:'제외')+' · 주간 '+(x?.weekly!=null?r.week.join(' → '):'제외')+' · 비트코인 심리 '+(x?.mood!=null?'포함':'제외')+' · M2 '+(x?.money!=null?r.release:'제외'));
 }
}
