import {preliminary} from './observation-status.mjs';
import {monthlyWitness} from './walk-snapshots.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {releases} from './release-calendar.mjs';

const flows=['margin_debt','retail_buying','pension_buying','institutional_buying'];
const quarterEnd=date=>['03-31','06-30','09-30','12-31'].includes(date.slice(5));
const month=date=>Number(date.slice(0,4))*12+Number(date.slice(5,7));
const day=86400000;

// The latest stored vintage may contain revisions. Never backfill an old
// decision with rows from a newer release or mix headline/core editions.
function pair(items,id,source,quarter){
 const item=items.get(id);
 const unit=!quarter?'%':id==='margin_debt'?'USD 백만':'USD 백만·분기(계절조정)';
 if(!item?.private||item.modelEligible!==false||item.unit!==unit||item.estimated!==quarter||
    !Array.isArray(item.rows)||item.rows.length<2)return null;
 const [a,b]=item.rows.slice(-2);
 if(b.breakBefore!==false||[a,b].some(r=>!validDay(r.date)||r.source!==source||
   !Number.isFinite(r.value)||r.provisional||r.forecast||r.state==='single'||r.state==='revision'||r.historicalPointInTimeEligible===false||
   (quarter?r.estimated!==true:r.estimated===true)||
   (quarter?!quarterEnd(r.date):!r.date.endsWith('-01'))||
   (r.sourcePublishedOn!=null&&!validDay(r.sourcePublishedOn))))return null;
 if(month(b.date)-month(a.date)!==(quarter?3:1)||item.rows.at(-3)?.date>=a.date)return null;
 const printed=b.sourcePublishedOn;
 if(quarter&&(!printed||a.sourcePublishedOn!==printed))return null;
 if(a.sourcePublishedOn&&(!printed||a.sourcePublishedOn>printed))return null;
 return {id,preliminary:[a,b].some(preliminary),witness:quarter?null:monthlyWitness(a,b),start:a.date,end:b.date,printed,sign:Math.sign(b.value-a.value)*(quarter?1:-1)};
}

function edition(items,ids,source,quarter){
 const pairs=ids.map(id=>pair(items,id,source,quarter));
 if(pairs.some(p=>!p||p.end!==pairs[0].end))return null;
 const {start,end}=pairs[0];
 const known=quarter?null:releases.find(([keys,period,,agency])=>
  agency===source&&period===end.slice(0,7)&&keys.length===ids.length&&keys.every(k=>ids.includes(k)))?.[2];
 const published=known??pairs[0].printed;
 if(!published||pairs.some(p=>(p.printed??known)!==published)||
    (quarter?published<=end:month(published)<=month(end)))return null;
 const label=d=>quarter?d.slice(0,4)+'-Q'+Math.ceil(Number(d.slice(5,7))/3):d.slice(0,7);
 return {source:quarter?'Federal Reserve Board Z.1':source,basis:label(start)+' → '+label(end),
  preliminaryIds:new Set(pairs.filter(p=>p.preliminary).map(p=>p.id)),
  witnesses:new Map(pairs.map(p=>[p.id,p.witness&&{at:p.witness.at,
   note:p.witness.preliminary?'보관판 잠정치 · 수정 가능':'보관판 · 최초 발표값 일치 미확인'}])),
  published,quarter,votes:pairs.map(p=>[p.id,p.sign])};
}

export function macroEditions(items){
 const groups=releases.filter(([ids])=>ids.length===2&&/^(cpi|ppi|pce)_headline$/.test(ids[0]));
 const loaded=[edition(items,flows,'Federal Reserve Board',true),
  ...groups.map(([ids,,,source])=>edition(items,ids,source,false))].filter(Boolean);
 return origin=>loaded.filter(r=>r.published<origin&&
  Date.parse(origin)-Date.parse(r.published)<=(r.quarter?100:42)*day);
}
