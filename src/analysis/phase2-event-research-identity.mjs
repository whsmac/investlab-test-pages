// One reversible LOCAL event number. Not a durable registry or source authentication.
import {isLocalResearchCandidateId} from './phase2-local-candidate-identity.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='2000-01-01'&&parseResearchInstant(d+'T00:00:00Z')!==null;
const check=ok=>{if(!ok)throw Error('사건 연구번호 또는 조회 식별자 불일치');};
const prefix={decline:'DD-',surge:'UP-',weekly:'MA-'};
export function eventResearchNumber(event){
 check(event&&['NDX','SPX'].includes(event.ticker)&&validDay(event.date)&&isLocalResearchCandidateId(event.id,{ticker:event.ticker,date:event.date}));
 return 'EVR/'+event.ticker+'/'+event.date+'/'+encodeURIComponent(event.id);
}
export function readEventResearchNumber(number){
 check(typeof number==='string'&&number.length<=600);
 const parts=number.split('/');
 check(parts.length===4&&parts[0]==='EVR');
 const event={ticker:parts[1],date:parts[2],id:decodeURIComponent(parts[3])};
 check(eventResearchNumber(event)===number);
 return event;
}
export function marketEventResearchLink(ticker,event){
 const mode=event.kind==='weekly_below'||event.kind==='weekly_above'?'weekly':event.kind;
 const number=eventResearchNumber({ticker,id:event.id,date:event.date});
 check(Object.hasOwn(prefix,mode)&&event.id===prefix[mode]+event.date);
 return 'market-inflection-research.html#'+new URLSearchParams({ticker,mode,event:event.id,number});
}
// Old links remain usable. New numbered links must identify exactly the same tuple.
export function parseMarketEventResearchLink(hash){
 const p=new URLSearchParams(hash.startsWith('#')?hash.slice(1):hash);
 if(!p.has('event')&&!p.has('number'))return null;
 check([...p.keys()].every(k=>['ticker','mode','event','number'].includes(k))&&['ticker','mode','event'].every(k=>p.getAll(k).length===1)&&p.getAll('number').length<=1);
 const ticker=p.get('ticker'),mode=p.get('mode'),id=p.get('event'),date=id.slice(3);
 check(Object.hasOwn(prefix,mode)&&id===prefix[mode]+date);
 const number=eventResearchNumber({ticker,id,date});
 if(p.has('number'))check(p.get('number')===number);
 return {ticker,mode,id,date,number};
}
export function findVisibleEventResearchNumber(number,ticker,events){
 const e=readEventResearchNumber(number);
 if(e.ticker!==ticker)return null;
 const matches=events.filter(x=>x.id===e.id&&x.date===e.date&&x.key===ticker+'|'+e.id);
 check(matches.length<=1);
 return matches[0]??null;
}
