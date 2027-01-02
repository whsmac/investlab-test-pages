// Only headline YoY is comparable. The second source confirms the publication
// link and headline monthly change, not the vintage of the YoY observation.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {validDay} from '../src/market/phase15-model.mjs';

export function ppiEditions(releases,links,saved,calendar=[],late=[]){
 const dates=new Map(calendar.filter(r=>r[0]==='PPI').map(([,day,url])=>[day,url]));
 const proof=new Map(links.filter(r=>/^(2021-12|202[234]-)/.test(r[0])).map(r=>[r[0],r]));
 const stored=new Map(saved.map(([date,day,value])=>[date.slice(0,7),{day,value}]));
 const rows=[];
 for(const [day,,period,report,kind,mom,,yoy,,url] of releases){
  if(kind!=='ppi'||(!proof.has(period)&&(!calendar.length||period<'2024-12'||period>'2026-05')))continue;
  const stamp=day.slice(5,7)+day.slice(8)+day.slice(0,4);
  const evidence=proof.get(period),old=stored.get(period);
  const corroborated=dates.get(day)===url;
  if(!evidence&&(!old||old.day!==day||dates.has(day)&&!corroborated))throw Error('PPI 공개일 충돌 '+period);
  if(!validDay(day)||!validDay(period+'-01')||day.slice(0,7)<=period||!report.startsWith('USDL-')||
     url!=='https://www.bls.gov/news.release/archives/ppi_'+stamp+'.htm'||evidence&&(url!==evidence[5]&&url.slice(0,-3)+'pdf'!==evidence[5])||
     !mom||evidence&&(!evidence[1]||+mom!==+evidence[1])||!yoy||!Number.isFinite(+yoy)||
     rows.at(-1)?.period>=period||rows.at(-1)?.day>=day)throw Error('PPI 판본 확인 '+period);
  const comparable=old?.day===day&&old.value!==''&&Number.isFinite(+old.value);
  const prior=rows.at(-1);
  const savedValue=comparable?+old.value:null;
  const consecutive=prior&&Date.parse(period+'-01')-Date.parse(prior.period+'-01')<=31*86400000;
  const direction=consecutive&&savedValue!==null&&prior.saved!==null?
   {reported:Math.sign(+yoy-prior.reported),saved:Math.sign(savedValue-prior.saved)}:null;
  rows.push({period,day,report,url,...(!evidence?{calendarMatch:corroborated}:{}),reported:+yoy,saved:savedValue,direction});
 }
 for(const {period,day,reported,source} of late){
  const old=stored.get(period),stamp=day.slice(5,7)+day.slice(8)+day.slice(0,4);
  const url='https://www.bls.gov/news.release/archives/ppi_'+stamp+'.htm';
  const prior=rows.at(-1);
  if(!validDay(day)||!validDay(period+'-01')||prior.period>=period||prior.day>=day||
     !(Date.parse(period+'-01')-Date.parse(prior.period+'-01')<=31*86400000)||
     !old||old.day!==day||!old.value||!Number.isFinite(+old.value)||!Number.isFinite(reported)||
     !source.startsWith('https://github.com/')||dates.get(day)!==url)throw Error('재게시 PPI 확인 '+period);
  rows.push({period,day,reported,source,url,calendarMatch:true,saved:+old.value,
   direction:{reported:Math.sign(reported-prior.reported),saved:Math.sign(+old.value-prior.saved)}});
 }
 if(rows.length!==(calendar.length?53:36)+late.length||proof.size!==36)throw Error('PPI 공통 판본 누락');
 return rows;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const read=file=>readFileSync(process.argv[2]+'/'+file,'utf8').trim().split(/\r?\n/).map(s=>s.split(','));
 const sources=new Map(readFileSync(process.argv[2]+'/ppi311/sources.tsv','utf8').trim().split(/\r?\n/).map(line=>{
  const fields=line.split('\t');
  return [fields[1],fields[4]];
 }));
 const late=[
  ['07152026-0.md','07-15',5.5,'5.5% year over year'],
  ['08132026-1.md','08-13',4.7,'未季调同比 **+4.7%'],
  ['08132026-1.md','09-10',5.4,'未季调同比 **+5.4%'],
  ['10152026-0.md','10-15',6.3,'6.3% year over year'],
  ['11132026-0.md','11-13',6.5,'6.5% unadjusted year over year'],
  ['dec.md','12-15',5.7,'5.7% year over year']
 ].map(([file,date,reported,phrase],i)=>{
  const raw=readFileSync(process.argv[2]+'/ppi311/'+file,'utf8');
  if(!raw.includes(phrase)||!raw.includes('ppi_'+date.replace('-','')+'2026.htm'))throw Error(file);
  return {period:'2026-'+String(i+6).padStart(2,'0'),day:'2026-'+date,reported,source:sources.get(file)};
 });
 const rows=ppiEditions(read('ppi310/2.csv'),read('ppi310/6.csv'),read('ppi_headline-245.csv'),read('ppi311/calendar.csv'),late);
 console.log('export const ppiEditions='+JSON.stringify(rows,null,1)+';');
}
