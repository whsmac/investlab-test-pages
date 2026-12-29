// Only the public written note, not individual trades, official quote or account receipt.
import {CDX_PUBLIC_DAILY as BASE} from '../src/market/phase15-cdx-public-daily.mjs';
import {isoDay} from '../src/market/phase15-account-daily.mjs';
const check=x=>{if(!x)throw Error('credit-note-definition');};
const num='(\\d{1,4}(?:\\.\\d{1,4})?)';
export function parseCreditNote(plain,{retrievedAt,finalThrough}){
 check(typeof plain==='string'&&plain.length<=1500000&&isoDay(finalThrough)&&typeof retrievedAt==='string'&&new Date(retrievedAt).toISOString()===retrievedAt);
 plain=plain.replace(/&middot;|&#183;|&#x0*b7;/gi,'·').replace(/&nbsp;|&#160;|&#x0*a0;/gi,' ').replace(/\s+/g,' ');
 check(!/Series through \d{4}-\d\d-\d\d\s*(?:[·—-]\s*)?provisional\b/i.test(plain));
 const through=[...plain.matchAll(/Series through (\d{4}-\d\d-\d\d)\b/gi)].map(m=>m[1]);
 const dates=[...plain.matchAll(/Morning note\s*·\s*data through (\d{4}-\d\d-\d\d)\b/gi)];
 check(through.length===1&&dates.length===1&&isoDay(through[0])&&dates[0][1]===through[0]&&through[0]<=finalThrough&&through[0]<=retrievedAt.slice(0,10));
 const asOf=through[0],section=plain.slice(dates[0].index,dates[0].index+1600).split(/Every number in this note|Index board/i)[0];
 const ig=[...section.matchAll(new RegExp('CDX\\.NA\\.IG five-year closed at '+num+' basis points','gi'))];
 const hy=[...section.matchAll(new RegExp('CDX\\.NA\\.HY five-year priced at '+num+'[\\s\\S]{0,350}?with the equivalent spread at '+num+' basis points','gi'))];
 // Page text must explicitly identify both daily note values and units.
 check(ig.length===1&&hy.length===1&&[ig[0][1],hy[0][1],hy[0][2]].every(x=>Number.isFinite(+x)&&+x>0));
 return {format:'P15_CDX_NOTE_REVIEW_1',source:BASE.url,kind:'보고',asOf,retrievedAt,publication:null,stored:false,status:'candidate-review',
   rows:[{id:'cdx_ig',value:+ig[0][1],unit:'bp',kind:'보고'},{id:'cdx_hy',value:+hy[0][1],unit:'가격 포인트',kind:'보고',equivalentSpread:+hy[0][2],spreadUnit:'bp',spreadKind:'환산 추정'}]};
}
const equalRow=(a,b)=>a.id===b.id&&a.value===b.value&&a.equivalentSpread===b.equivalentSpread;
export function chooseCreditNote(note,facts=[],pendingIds=['cdx_ig','cdx_hy']){
 if(!note)return {pending:null,audit:null};
 const feed='cdx-note',common={feed,asOf:note.asOf,source:note.source,retrievedAt:note.retrievedAt,stored:false};
 if(note.asOf<BASE.asOf)return {pending:null,audit:{...common,status:'source-behind'}};
 const sameKnown=note.asOf===BASE.asOf&&note.rows.every(r=>BASE.rows.some(b=>equalRow(r,b)));
 const targets=note.rows.filter(r=>pendingIds.includes(r.id));
 if(!targets.length)return {pending:null,audit:null};
 const mismatch=targets.filter(r=>{
  const typed=facts.find(f=>f.feed===r.id&&f.asOf===note.asOf);
  const spread=r.equivalentSpread??r.value;
  return typed&&Math.round(+typed.row[1]*10)!==Math.round(spread*10);
 }).map(r=>r.id);
 if(sameKnown)return {pending:null,audit:{...common,status:mismatch.length?'saved-note-typed-discrepancy':'saved-public-note-reuse',...(mismatch.length?{mismatch}:{})}};
 const uncovered=targets.filter(r=>!facts.some(f=>f.feed===r.id&&f.asOf===note.asOf)).map(r=>r.id);
 const revision=note.asOf===BASE.asOf||mismatch.length>0;
 if(!revision&&!uncovered.length)return {pending:null,audit:{...common,status:'typed-candidate-reuse'}};
 return {pending:{...note,status:revision?'revision-review':'candidate-review',uncovered,mismatch},audit:{...common,status:revision?'public-note-revision':'public-note-candidate',uncovered,mismatch}};
}
