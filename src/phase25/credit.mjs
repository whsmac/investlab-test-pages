import {CURATED_REPORT_FOLLOWUPS} from '../market/phase15-curated-report-policy.mjs';
import {IRATES_CDX_KEYS} from '../market/phase15-irates-cdx-policy.mjs';
import {CDX_PUBLIC_DAILY as daily,CDX_LATEST_PUBLIC as latest} from '../market/phase15-cdx-public-daily.mjs';
import {byId} from '../market/phase15-registry.mjs';

// B258 commit time, not the provider's publication time. The previous
// displayed bp figures are public references from B248 (IG) and B223 (HY).
export const creditAvailableAt='2026-12-29T13:49:19.000Z';
export function creditSignals(date,reviewed,now,precise=false){
 if(daily.asOf!==date||daily.checkedOn!==reviewed||now.toISOString().slice(0,10)!==reviewed||
    now.getTime()<Date.parse(creditAvailableAt))return null;
 const [ig,hy]=daily.rows;
 if(ig.id!=='cdx_ig'||ig.unit!=='bp'||hy.id!=='cdx_hy'||hy.unit!=='가격 포인트'||
    hy.spreadUnit!=='bp'||![ig.value,hy.equivalentSpread].every(v=>Number.isFinite(v)&&v>0))return null;
 if(precise&&(date!=='2026-12-28'||reviewed!=='2026-12-29'))return null;
 return [[ig,56.1,ig.value],[hy,346,hy.equivalentSpread]].map(([row,prior,value])=>{
  const estimated=row.id==='cdx_hy';
  // B248/B223 and B258 display IG to tenths, HY to units then tenths.
  // Assume nearest rounding only for these editions. This is not a bid/ask range.
  const delta=Math.round(Math.abs(value-prior)*100);
  const allowance=estimated?55:10;
  const strength=delta?Math.max(0,delta-allowance)/delta:0;
  const note=precise?' · 제안 v54 · 표시 정밀도 기준 반올림 가정 ±'+allowance/100+'bp(두 시점 합계) · 신호 반영 '+(100*strength).toFixed(1)+'%':'';
  return {...(precise?{strength}:{}),id:row.id,label:byId.get(row.id).label,group:'risk',date,previousDate:'2026-12-24',
   source:daily.source,url:daily.url,estimated,currentOnly:true,unit:'bp',fields:[prior,value],
   sign:precise&&!strength?0:Math.sign(prior-value),description:(estimated?'HY 거래가격 '+hy.value+'pt 보고 · 등가 스프레드 환산 추정':'IG 거래 스프레드 중앙값 보고')+
    ' · '+prior+' → '+value+'bp · 공개 표본, 공식 지수 마감 호가 미확인'+note};
 });
}

// 3f3da8c6 is when the 1.5 review became available, not the original
// publication time. This lookup is for on-screen conditions only.
const latestReviewedAt=Date.parse('2026-12-31T05:05:55+09:00');
export function creditConditionSample(id,day,now){
 if(day!==latest.asOf){
  const row=creditSignals(day,now.toISOString().slice(0,10),now)?.find(r=>r.id===id);
  return row&&{source:row.source,value:row.fields.at(-1),kind:row.estimated?'추정':'보고'};
 }
 const kst=new Date(+now+9*3600000).toISOString().slice(0,10);
 if(+now<latestReviewedAt||kst!==latest.checkedOn)return null;
 const row=latest.rows.find(r=>r.id===id);
 const hy=id==='cdx_hy',value=hy?row?.equivalentSpread:row?.value;
 if(!Number.isFinite(value)||value<=0||(hy?row.unit!=='가격 포인트'||row.spreadUnit!=='bp':row.unit!=='bp'))return null;
 return {value,source:latest.source,kind:hy?row.spreadKind:row.kind,checked:kst,rounded:hy};
}

export function creditBrief(end){
 const edition=[latest,daily].find(r=>r.asOf===end);
 if(!edition)return null;
 const [ig,hy]=edition.rows;
 return {source:edition.source,url:edition.url,date:edition.asOf,checked:edition.checkedOn,
  text:'CDX 5년 공개 거래 표본 · IG 중앙값 '+ig.value+'bp 보고 · HY 가격 '+hy.value+
   'pt 보고 / 등가 스프레드 '+hy.equivalentSpread+'bp '+hy.spreadKind+' · '+edition.reportStatus+' · 공식 지수 마감 호가 미확인'};
}

// 1.5 B603 (92604b69). No daily quote or observation date is inferred.
export function weeklyCreditReference(now){
 if(!(+now>=Date.parse('2026-12-29T22:20:21Z')))return null;
 return {source:'Columbia Threadneedle Investments · In Credit',
  url:'https://docs.columbiathreadneedle.com/documents/In%20Credit%20_14_12_26.pdf?inline=true#page=3',
  text:'2026-12-14 발표 · CDX IG 5년 60.9bp, 전주 대비 +1.5bp 보고. 12월 11일 주간 종료는 추정이며 관측일·호가 시각·시리즈·버전은 미확인입니다. 같은 문서의 ICE BofA 글로벌 고수익 채권 지수는 CDX HY에서 제외했습니다. 일별 거래 집계와 합산하지 않습니다.'};
}

// The owner archive can corroborate a public input, never replace it.
// Return only match flags and differences between already public paths.
export function creditReview(items,paths,now=Date.now()){
 if(paths.length!==2||!['NDX','SPX'].every(symbol=>paths.some(p=>p.symbol===symbol)))return [];
 return ['cdx_ig','cdx_hy'].flatMap(id=>{
  const item=items?.get(id);
  if(item?.unit!=='bp'||!item.private)return [];
  const [a,b]=paths.map(p=>p.credit?.find(s=>s.id===id));
  if(!a||!b||a.date!==b.date||a.previousDate!==b.previousDate||a.url!==b.url||
     !a.url?.startsWith('https://')||a.fields.length!==2||b.fields.length!==2||
     !a.fields.every((v,i)=>Number.isFinite(v)&&v===b.fields[i])||
     paths.some(p=>p.date!==a.date||!p.ids.includes(id)))return [];
  const kind=id==='cdx_ig'?'보고':'추정';
  // B248 and B258 display IG to tenths. A boundary tie is ambiguous.
  let rounding=null,basis=null;
  const matches=[a.previousDate,a.date].map((date,i)=>{
   const rows=item.rows.filter(r=>r.date===date&&r.sourceUrl===a.url);
   const r=rows[0];
   if(rows.length!==1||!Number.isFinite(r.value)||r.kind&&r.kind!==kind)return null;
   if(!i&&id==='cdx_ig'&&date==='2026-12-24'&&a.fields[i]===56.1&&r.value!==a.fields[i]){
    const distance=Math.abs(r.value-a.fields[i]);
    if(Math.abs(distance-0.05)>1e-9)rounding=distance<0.05;
   }
   if(i===1&&+now>=Date.parse('2026-12-29T23:33:08Z')){
    const refs=CURATED_REPORT_FOLLOWUPS.filter(e=>e.id===id&&e.observation===date&&
     e.url===a.url&&e.kind===kind&&e.reviewMode==='tracker-public-report');
    if(refs.length===1){
     const ref=refs[0];
     // Display the reviewed public metadata only. Missing fields are
     // unknown, not a contradiction and never proof of a dealer quote.
     const keys={kind,expiration:ref.maturity,printCount:ref.prints,quoteModel:IRATES_CDX_KEYS[id].model};
     const status=Object.entries(keys).map(([k,v])=>r[k]==null?null:r[k]===v);
     basis={prints:ref.prints,maturity:ref.maturity,
      matched:status.includes(false)?false:status.includes(null)?null:true};
    }
   }
   return r.value===a.fields[i];
  });
  if(matches.every(m=>m===null))return [];
  const effects=[];
  for(const p of paths){
   const arms=p.sensitivity?.filter(s=>s.key===id&&s.ids.length===1&&s.ids[0]===id);
   if(arms?.length!==1||arms[0].closes.length!==10||p.path.length!==10)return [];
   const delta=[0,4,9].map(i=>arms[0].closes[i]-p.path[i]);
   if(!delta.every(Number.isFinite))return [];
   effects.push({symbol:p.symbol,delta});
  }
  return [{id,kind,url:a.url,previous:a.previousDate,date:a.date,matches,rounding,basis,effects}];
 });
}

// 1.5 B632–633. The public methodology page and an indexed quote have
// different evidentiary status. Neither supplies a dealer spread.
export function settlementReference(now){
 if(!(+now>=Date.parse('2026-12-29T23:10:06Z')))return null;
 return {source:'LSEG / LCH · Markit 청산가격',
  url:'https://www.lseg.com/en/post-trade/clearing/lch-services/cdsclear/essentials/pricing-data',
  ig:'IG47V1 · 2026-12-24 평가 · 12-28 10:40 UTC 발표 · 원표 청산가격 1.019349 보고. 거래 스프레드와 단위가 달라 bp로 환산하지 않습니다.',
  hy:'HY47V1 · 2026-12-30 KST 점검 · 검색 색인의 12-28 평가행을 원문에서 확인하지 못했습니다. HY47V2와 계약 판본도 달라 관측일·공표일·수치 모두 미확정입니다.'};
}
