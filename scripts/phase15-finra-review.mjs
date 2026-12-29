// Public monthly table review. Never writes to an account or replaces Z.1.
import {FINRA_REFERENCE,FINRA_URL} from '../src/market/phase15-finra-reference.mjs';
import {httpIssueFields} from './phase15-source-gate.mjs';
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const check=x=>{if(!x)throw Error('finra-table-or-definition');};
const clean=s=>s.replace(/<[^>]*>/g,' ').replace(/&(?:apos|#39|rsquo|#8217);/g,"'").replace(/’/g,"'").replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
const yearMonth=s=>{
 const m=/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)-(\d{2})$/.exec(s);
 check(m);return '20'+m[2]+'-'+String(months.indexOf(m[1])+1).padStart(2,'0');
};
const ordinal=m=>Number(m.slice(0,4))*12+Number(m.slice(5));
export function parseFinraTable(html,through){
 check(typeof html==='string'&&html.length<=2000000&&/^20\d\d-(0[1-9]|1[0-2])$/.test(through));
 check(/FINRA Statistics\s*(?:1\s*)?\(shown in \$ millions\)/i.test(clean(html)));
 const tables=[...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)].map(m=>m[1]);
 const matches=tables.filter(t=>/Debit Balances in Customers' Securities Margin Accounts/i.test(clean(t))&&/Free Credit Balances in Customers' Cash Accounts/i.test(clean(t)));
 check(matches.length===1);
 const raw=[...matches[0].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m=>[...m[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(x=>clean(x[1])));
 const header=['Month/Year',"Debit Balances in Customers' Securities Margin Accounts","Free Credit Balances in Customers' Cash Accounts","Free Credit Balances in Customers' Securities Margin Accounts"];
 check(raw.length>=3&&raw.length<=25&&raw[0].length===4&&raw[0].every((x,i)=>x===header[i]));
 const rows=raw.slice(1).map(c=>{
  check(c.length===4&&c.slice(1).every(v=>/^(?:\d{1,3}(?:,\d{3})+|\d+)$/.test(v)));
  const m=yearMonth(c[0]),values=c.slice(1).map(v=>Number(v.replaceAll(',','')));
  check(m<=through&&values.every(v=>Number.isSafeInteger(v)&&v>=0)&&values[0]>0);
  return [m,values[0]];
 });
 check(rows.every((r,i)=>i===0||ordinal(rows[i-1][0])-ordinal(r[0])===1));
 return rows;
}
export async function reviewFinra({now=new Date(),load,reuse=[]}={}){
 const feed='finra',base={feed,id:'margin_debt',definition:'FINRA 월말 차변잔고 · Z.1 별도',source:FINRA_URL};
 // Reuse only the explicit FINRA source; Z.1 reuse is a different definition.
 if(reuse.includes(feed))return {audit:{...base,status:'phase1-reuse'},pending:null};
 try{
  const r=await load(FINRA_URL,2000000);
  check(r.url===FINRA_URL&&r.body.byteLength>0&&r.body.byteLength<=2000000&&new Date(r.retrievedAt).toISOString()===r.retrievedAt&&r.retrievedAt.slice(0,10)>=now.toISOString().slice(0,10));
  const prior=new Date(r.retrievedAt);prior.setUTCDate(1);prior.setUTCMonth(prior.getUTCMonth()-1);
  const rows=parseFinraTable(new TextDecoder('utf-8',{fatal:true}).decode(r.body),prior.toISOString().slice(0,7));
  const known=new Map(FINRA_REFERENCE.rows),latest=FINRA_REFERENCE.rows[0][0];
  const additions=rows.filter(([m])=>m>latest),revisions=rows.filter(([m,v])=>known.has(m)&&known.get(m)!==v);
  const historical=rows.filter(([m])=>m<=latest&&!known.has(m));
  const gap=additions.length>0&&ordinal(additions.at(-1)[0])-ordinal(latest)!==1;
  const status=gap?'gap-review':revisions.length?'revision-review':additions.length?'candidate-review':rows[0][0]<latest?'source-behind':'no-new-month';
  return {audit:{...base,status,retrievedAt:r.retrievedAt,latest:rows[0][0],candidates:gap?0:additions.length,revisions:revisions.length,olderUnstored:historical.length},pending:additions.length||revisions.length?{format:'P15_FINRA_REVIEW_1',source:FINRA_URL,kind:'보고',unit:'USD 백만',retrievedAt:r.retrievedAt,publication:null,additions:gap?[]:additions,revisions:revisions.map(([m,v])=>({month:m,previous:known.get(m),reported:v})),gap,stored:false}:null};
 }catch(e){return {audit:{...base,status:'retry',reason:'finra-source-or-definition',...httpIssueFields(e)},pending:null};}
}
