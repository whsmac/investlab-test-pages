import {HBM_ASP_REFERENCE as asp} from '../market/phase15-hbm-asp-reference.mjs';
import {aspDescription} from './hbm.mjs';
import {creditBrief} from './credit.mjs';
import {releaseSessions} from './release-calendar.mjs';
import {reportingCalendar} from './receipt-calendar.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {publicReports} from './public-news.mjs';
import {validDay} from '../market/phase15-model.mjs';
export const kinds={study:'연구 근거',news:'일간 뉴스',target:'기관 전망'};
export const screens={study:'11',news:'14',target:'14'};
import {AUTH_STORAGE,CONFIG_STORAGE} from '../market/phase15-private-m2.mjs';
// The browser cache is only a working set. Never reuse another login's tab.
export function libraryKey(){
 let id;
 try{id=JSON.parse(localStorage.getItem(AUTH_STORAGE))?.user?.id;}catch{}
 return 'investlab.25.private.'+(id||'offline');
}
if(typeof window!=='undefined')window.addEventListener('storage',e=>{
 if([AUTH_STORAGE,CONFIG_STORAGE,null].includes(e.key)&&['#11','#13','#14'].includes(location.hash)){
  if(e.key===AUTH_STORAGE&&e.oldValue&&e.newValue){
   try{if(JSON.parse(e.oldValue).user.id===JSON.parse(e.newValue).user.id)return;}catch{}
  }
  location.reload();
 }
});
// A single tab-local pointer. No titles, text or account identifiers in the URL.
export function pointToMaterial(index){
 sessionStorage.setItem(libraryKey()+'.focus',String(index));
}
export function takeMaterial(items,screen){
 const key=libraryKey()+'.focus',value=sessionStorage.getItem(key);
 sessionStorage.removeItem(key);
 if(value==null||!/^\d+$/.test(value))return null;
 const item=items[Number(value)];
 return item&&screens[item.kind]===screen?item:null;
}
export const library=()=>JSON.parse(sessionStorage.getItem(libraryKey())||'[]');
// Civil dates on imported Korean research material, independent of market clocks.
export const researchDay=(now=new Date())=>now.toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
export function validate(raw){
 const {title,source,date,body,kind}=raw;
 if(!Object.hasOwn(kinds,kind)||!validDay(date)||date>researchDay()||
  ![title,source,body].every(s=>typeof s==='string'&&s.trim()&&s.length<=200000))throw Error('자료의 출처·기준일·본문을 확인하세요.');
 const entry={title,source,date,body,kind};
 if(kind==='target'){
  const {index,target,level}=raw;
  const yearEnd=raw.precision==='year-end';
  const end=yearEnd&&typeof target==='string'&&/^\d{4}년 말$/.test(target)?target.slice(0,4)+'-12-31':target;
  if(yearEnd&&end===target)throw Error('연말 목표 연도를 확인하세요.');
  if(yearEnd)entry.precision='year-end';
  if(!['NDX','SPX'].includes(index)||!validDay(end)||end<=date||!Number.isFinite(level)||level<=0)throw Error('목표 지수와 목표일을 확인하세요.');
  if(raw.url){
   const url=new URL(raw.url);
   if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('공개 HTTPS 원문 주소만 허용합니다.');
   entry.url=url.href;
  }
  if(raw.published){
   if(!validDay(raw.published)||raw.published<date||raw.published>=end||raw.published>researchDay())throw Error('기관 전망 공개일을 확인하세요.');
   entry.published=raw.published;
  }
  Object.assign(entry,{index,target,level});
 }
 return entry;
}
export function store(items){
 sessionStorage.removeItem(libraryKey()+'.focus');
 sessionStorage.setItem(libraryKey(),JSON.stringify(items.map(r=>r.personal?{...validate(r),personal:true}:validate(r))));
}
export function packet(items,selected){
 return JSON.stringify({format:'InvestLab-25',items:items.filter((r,i)=>!r.personal&&selected.has(i)).map(validate)},null,2);
}
export function report(market,items,monthly){
 const rows=market.indices.get('NDX'),end=rows.at(-1).date;
 const start=new Date(end);
 if(monthly)start.setUTCDate(1);
 else start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7);
 const from=start.toISOString().slice(0,10);
 const lines=[(monthly?'월간 회의 레포트':'주간 브리핑')+' · '+from+' ~ '+end,'Yahoo Finance · 보고 종가'];
 const changes=new Map();
 for(const [symbol,series] of market.indices){
  const period=series.filter(r=>r.date>=from&&r.date<=end);
  const base=series.filter(r=>r.date<from).at(-1);
  const last=period.at(-1);
  if(!last){
   lines.push(symbol+' · 해당 기간 게시 종가 없음');
   continue;
  }
  // Match the continuity rule used for issued outcomes. A gap is not a daily move.
  if(!base||period.some((r,i)=>{
   const prior=i?period[i-1]:base;
   return r.breakBefore||r.date<=prior.date||Date.parse(r.date)-Date.parse(prior.date)>7*86400000;
  })){
   lines.push(symbol+' '+last.date+' '+last.close.toFixed(2)+' · '+(base?'관측 공백':'직전 기준 종가 없음')+' · 기간 등락과 최대 하락폭 계산 보류');
   continue;
  }
  const change=100*(last.close/base.close-1);
  lines.push(symbol+' '+last.date+' '+last.close.toFixed(2)+' ('+change.toFixed(2)+'%)');
  let peak=base.close,drawdown=0,prior=base,up=0,down=0,worst=null;
  for(const r of period){
   const daily=100*(r.close/prior.close-1);
   if(daily>0)up++;else if(daily<0)down++;
   if(!worst||daily<worst.daily)worst={date:r.date,daily};
   peak=Math.max(peak,r.close);
   drawdown=Math.min(drawdown,100*(r.close/peak-1));
   prior=r;
  }
  lines.push('직전 기준 '+base.date+' · 상승 '+up+'일 / 하락 '+down+'일 / 보합 '+(period.length-up-down)+'일 · 최대 하락폭 '+Math.abs(drawdown).toFixed(2)+'%');
  if(worst.daily<0)lines.push('가장 크게 하락한 날 '+worst.date+' ('+worst.daily.toFixed(2)+'%)');
  changes.set(symbol,{from:base.date,to:last.date,change});
  for(const day of releaseSessions(series.filter(r=>r.date<=end),Infinity,reportingCalendar)){
   if(day.date<from)continue;
   for(const event of day.events){
    const names=event.ids.map(id=>trackerDefinitions.find(v=>v.id===id).label);
    lines.push(names.join(' · ')+' · '+event.period+(event.ids.includes('fed_target_range')?' 효력':' 기준')+
     ' · '+event.date+' 발표 · '+event.source+' · '+symbol+' '+day.date+' 종가 등락 '+day.change.toFixed(2)+'% (발표 인과관계 미확인)\n'+event.url);
   }
  }
  if(monthly)lines.push('종가 범위 '+Math.min(...period.map(r=>r.close)).toFixed(2)+' ~ '+Math.max(...period.map(r=>r.close)).toFixed(2));
 }
 if(asp.publishedOn>=from&&asp.publishedOn<=end)lines.push(asp.source+' · '+aspDescription+'\n'+asp.url);
 const credit=creditBrief(end);
 if(credit)lines.push(credit.date+' 기준 · '+credit.checked+' 확인 · '+credit.source+' · '+credit.text+'\n'+credit.url);
 const ndx=changes.get('NDX'),spx=changes.get('SPX');
 if(ndx&&spx&&ndx.from===spx.from&&ndx.to===spx.to)
  lines.push('나스닥100과 S&P 500의 수익률 차이 (NDX − SPX) '+(ndx.change-spx.change).toFixed(2)+'%p');
 for(const r of publicReports
    .filter(r=>r.date>=from&&r.date<=end).sort((a,b)=>a.date.localeCompare(b.date))){
  const date=r.observationBasis?'보도 '+r.date:r.date;
  lines.push([date,r.source,r.kind,r.observationBasis,r.title].filter(Boolean).join(' · ')+'\n'+r.text+'\n'+r.url);
 }
 for(const r of items.filter(r=>!r.personal&&r.date>=from&&r.date<=end)){
  lines.push(r.date+' · '+r.source+' · '+r.title+'\n'+r.body.slice(0,240));
  if(r.kind==='target')lines.push(r.index+' 목표 '+r.level+' · '+r.target+' 추정');
 }
 return lines.join('\n');
}

// Generate current and previous periods from the same validated observations.
// No scheduled network access, private uploads or forecast backfills.
export function drafts(market,items,monthly){
 const rows=market.indices.get('NDX');
 const date=new Date(rows.at(-1).date);
 if(monthly)date.setUTCDate(1);
 else date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
 const cutoff=date.toISOString().slice(0,10);
 const prior=new Map([...market.indices].map(([k,series])=>[k,series.filter(r=>r.date<cutoff)]));
 const result=[report(market,items,monthly)];
 if(prior.get('NDX').length)result.push(report({indices:prior},items,monthly));
 return result;
}
