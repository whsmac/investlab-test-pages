import {compareLocalHistory} from '../market/phase15-local-history-compare.mjs';
import {NQ_SENTIMENT_SOURCES} from '../market/phase15-nq-sentiment-local-history.mjs';
import {NQ_YAHOO_SOURCE} from '../market/phase15-nq-yahoo-local-history.mjs';
import {MUSE_PUBLIC_RECEIPT,MUSE_PUBLIC_SOURCES} from '../market/phase15-muse-public-reference.mjs';

// Sign stability across two files; no inferred settlement, roll or volume.
export function futuresDirection(chunks,sessions,now){
 const [start,end,date]=sessions;
 if(start!=='2026-12-23'||end!=='2026-12-24'||date!=='2026-12-28')return null;
 const pairs=[];
 for(const [key,receipt] of [['nq-b151',NQ_SENTIMENT_SOURCES.nasdaq100_futures.receipt],['nq-b160',NQ_YAHOO_SOURCE.receipt]]){
  const files=chunks.filter(c=>c.key===key);
  if(files.length!==1||files[0].proof!=='exact-receipt'||receipt.retrievedOn>now.toISOString().slice(0,10))return null;
  const [g]=compareLocalHistory([],files).groups;
  if(!g?.numericEligible||g.sourceRows!==receipt.count||g.first!==receipt.first||g.last!==receipt.last)return null;
  const pair=files[0].rows.slice(-2);
  if(pair[0].date!==start||pair[1].date!==end||pair.some(r=>r.value<=0||r.breakBefore||r.private||r.estimated||
    r.provisional||r.state==='revision'||r.modelEligible===false||r.historicalPointInTimeEligible===false))return null;
  pairs.push(pair.map(r=>r.value));
 }
 const [[a,b],[x,y]]=pairs;
 if(a!==x||b-y!==26||a===b||Math.sign(b-a)!==Math.sign(y-x))return null;
 return {id:'nasdaq100_futures',source:'Trading-Commodity · Yahoo NQ=F 2차 판본',date:end,previousDate:start,
  classification:'방향 추정',sign:Math.sign(b-a),url:NQ_SENTIMENT_SOURCES.nasdaq100_futures.page,
  secondUrl:NQ_YAHOO_SOURCE.page,description:'나스닥100 선물 · 두 판본 일치 방향만 사용 · 종가 26포인트 차이 · 월물과 롤 기준 미확인'};
}

// Use only the two conditional scenarios from the same article. The flat
// desk commentary belongs to another edition and is never a third vote.
export function ctaDirection(view,now){
 if(view?.status!=='ready'||!Array.isArray(view.rows)||!(Date.parse(MUSE_PUBLIC_RECEIPT.recordedAt)<=now.getTime()))return null;
 const rows=view.rows.filter(r=>r.scenario==='up'||r.scenario==='down');
 const url=MUSE_PUBLIC_SOURCES.algo_buying[1];
 if(rows.length!==2||rows[0].scenario===rows[1].scenario||!rows[0].edition||rows[0].edition!==rows[1].edition||
   rows.some(r=>r.id!=='algo_buying'||r.url!==url||r.horizon!=='1m'||r.target!=='미국 주식'||r.unit!=='USD billion'||
    r.classification!=='reported-conditional-model-forecast'||r.publishedOn!=='2026-12-22'||r.memoDate!==null||
    !Number.isFinite(r.value)||!r.value||Math.sign(r.value)!==Math.sign(rows[0].value)))return null;
 return {id:'algo_buying',date:rows[0].publishedOn,previousDate:null,classification:'조건부 전망 추정',sign:Math.sign(rows[0].value),
  source:'Goldman Sachs CTA · Wallstreetcn / Bitget',url,
  description:'미국 주식 1개월 상승·하락 가정의 공통 매매 방향 · 실제 매수 및 원메모일 미확인 · 보도일'};
}
