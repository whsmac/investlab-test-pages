// Read one public board for both indicators, preserve per-board session timestamps.
// Staged reference candidates only: no account write or tracker parity assertion.
import {MEMORY_SPOT} from '../src/market/phase15-memory-spot-reference.mjs';
import {httpIssueFields} from './phase15-source-gate.mjs';
const check=x=>{if(!x)throw Error('memory-spot-source-or-definition');};
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const clean=s=>s.replace(/<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&minus;|−/g,'-').replace(/\s+/g,' ').trim();
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const price='(\\d+(?:\\.\\d+)?)';
function spotText(html,asAt){
 check(typeof html==='string'&&html.length<=3000000&&Number.isFinite(Date.parse(asAt)));
 return clean(html);
}
function readGroup(text,asAt,g){
  const heading=new RegExp('(?:^| )'+esc(g.board)+'\\s+Last\\s*Update:?\\s*([A-Za-z]{3})\\.?\\s*(\\d{1,2})[, ]+\\s*(20\\d{2})\\s+(\\d{1,2}):(\\d{2})\\s*\\(GMT\\+8\\)','gi');
  const matches=[...text.matchAll(heading)];check(matches.length===1);
  const m=matches[0],month=months.indexOf(m[1])+1;check(month>0&&+m[2]>=1&&+m[2]<=31&&+m[4]<24&&+m[5]<60);
  const asOf=m[3]+'-'+String(month).padStart(2,'0')+'-'+m[2].padStart(2,'0')+'T'+m[4].padStart(2,'0')+':'+m[5]+':00+08:00';
  const t=Date.parse(asOf);check(Number.isFinite(t)&&t<=Date.parse(asAt)&&new Date(t+8*3600000).toISOString().slice(0,10)===asOf.slice(0,10));
  const tail=text.slice(m.index+m[0].length),end=tail.search(/(?:Module Spot Price|Flash Spot Price|GDDR Spot Price|LPDDR Spot Price|Wafer Spot Price|eMMC Spot Price|Memory Card Price)\s+Last\s*Update/i),segment=end<0?tail:tail.slice(0,end);
  check(/Session Average/i.test(segment));
  const rows=g.rows.map(([sku])=>{
   const label=sku.replace(/ wafer$/,'');
   const re=new RegExp('(?:^| )'+esc(label)+'\\s+'+Array(5).fill(price).join('\\s+')+'\\s*(?:[▼▲—]\\s*)?([+-]?\\d+(?:\\.\\d+)?)\\s*%','g');
   const hits=[...segment.matchAll(re)];check(hits.length===1);const [,hi,lo,shi,slo,avg,change]=hits[0].map((x,i)=>i?Number(x):x);
   check(lo>0&&slo>0&&hi>=lo&&shi>=slo&&avg>=slo&&avg<=shi&&Number.isFinite(change));
   return [sku,avg,change];
  });
  return {id:g.id,board:g.board,asOf,rows};
}
export function parseSpotBoard(html,asAt){const text=spotText(html,asAt);return MEMORY_SPOT.groups.map(g=>readGroup(text,asAt,g));}
export async function reviewMemorySpot({now=new Date(),load,reuse=[]}={}){
 const feed='memory-spot',url=MEMORY_SPOT.url;
 if(reuse.includes(feed))return {audit:[{feed,status:'phase1-reuse'}],pending:null};
 try{
  const r=await load(url,3000000);
  check(r.url===url&&r.body.byteLength>0&&r.body.byteLength<=3000000&&new Date(r.retrievedAt).toISOString()===r.retrievedAt&&r.retrievedAt.slice(0,10)>=now.toISOString().slice(0,10));
  const text=spotText(new TextDecoder('utf-8',{fatal:true}).decode(r.body),r.retrievedAt),pending=[],audit=[];
  for(const base of MEMORY_SPOT.groups){
   let g;try{g=readGroup(text,r.retrievedAt,base);}catch{audit.push({feed,id:base.id,board:base.board,source:url,retrievedAt:r.retrievedAt,status:'retry',reason:'memory-spot-source-or-definition'});continue;}
   const same=g.asOf===base.asOf,older=Date.parse(g.asOf)<Date.parse(base.asOf),changed=same?g.rows.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(base.rows[i])):g.rows;
   const status=older?'source-behind':same?(changed.length?'revision-review':'no-new-session'):'candidate-review';
   if(!older&&changed.length)pending.push({...g,rows:changed,status});
   audit.push({feed,id:g.id,board:g.board,source:url,retrievedAt:r.retrievedAt,asOf:g.asOf,status,candidates:older?0:changed.length});
  }
  return {audit,pending:pending.length?{format:'P15_MEMORY_SPOT_REVIEW_1',source:url,kind:'보고',unit:MEMORY_SPOT.unit,retrievedAt:r.retrievedAt,groups:pending,stored:false}:null};
 }catch(e){return {audit:[{feed,ids:['dram_price','nand_price'],status:'retry',reason:'memory-spot-source-or-definition',...httpIssueFields(e)}],pending:null};}
}
