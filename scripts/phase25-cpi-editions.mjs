// Compare reported one-decimal CPI-U rates with the existing NSA index
// calculations. Never feed rounded or missing rates back to the matcher.
import {readFileSync} from 'node:fs';
import {validDay} from '../src/market/phase15-model.mjs';
const read=name=>readFileSync(process.argv[2]+'/'+name,'utf8');
const rows=name=>read(name).trim().split(/\r?\n/).map(line=>line.split(name.endsWith('.tsv')?'\t':','));
const sources=new Map(rows('cpi312/sources.tsv').map(r=>[r[1],r.at(-1)]));
const earlier=rows('ppi310/sources.tsv').find(v=>v[1]==='2.csv').at(-1);
const stored=['headline','core'].map(id=>new Map(rows('cpi_'+id+'-243.csv').map(([date,day,value])=>[date.slice(0,7),{day,value}])));
const editions=[];
function add(period,day,values,source,url){
 if(!validDay(day)||!validDay(period+'-01')||period>=day.slice(0,7)||day<=editions.at(-1)?.day||
    period<=editions.at(-1)?.period||!source?.startsWith('https://github.com/'))throw Error('CPI 시점 '+period);
 const stamp=day.slice(5,7)+day.slice(8)+day.slice(0,4);
 if(url&&url!=='https://www.bls.gov/news.release/archives/cpi_'+stamp+'.htm')throw Error('CPI 출처 '+period);
 const prev=editions.at(-1);
 const continuous=prev&&Date.parse(period+'-01')-Date.parse(prev.period+'-01')<=31*86400000;
 const checks=values.map((v,i)=>{
  const x=stored[i].get(period);
  if(!x||x.day!==day)throw Error('CPI 발표일 '+period);
  if(v===null&&x.value===''&&period==='2026-10')return null;
  if(!Number.isFinite(v)||!x.value||Number((+x.value).toFixed(1))!==v)throw Error('CPI 수치 '+period);
  const last=continuous&&prev.checks[i];
  return {reported:v,saved:+x.value,...(last?{publishedDirection:Math.sign(v-last.reported),savedDirection:Math.sign(+x.value-last.saved)}:{})};
 });
 editions.push({period,day,source,url,checks});
}
for(const [day,,period,,kind,,,a,b,url] of rows('ppi310/2.csv')){
 if(kind==='cpi'&&a&&b)add(period,day,[+a,+b],earlier,url);
}
for(const [month,date,file,values,snippet] of [
 ['06','07-14','07142026-2.md',[3.5,2.6],'3.5% YoY; core CPI +2.6% YoY'],
 ['07','08-12','07142026-2.md',[3.4,2.5],'July CPI 3.4% YoY (down from 3.5% June); core CPI 2.5%'],
 ['08','09-11','07142026-2.md',[3.4,2.4],'3.4% y/y; core CPI rose 0.3% m/m and 2.4% y/y'],
 ['09','10-14','10142026-1.md',[3.7,2.6],'3.7% year-on-year; core inflation was 0.3% and 2.6%'],
 ['10','11-10','11102026-1.md',[null,null],'headline and core October annual rates were unavailable'],
 ['11','12-10','dec7.md',[3.7,2.9],'3.7% year over year, with core CPI up 0.2% on the month and 2.9% on the year']
]){
 const raw=read('cpi312/'+file);
 if(!raw.includes(snippet))throw Error('CPI 재게시 확인 '+file);
 const url='https://www.bls.gov/news.release/archives/cpi_'+date.replace('-','')+'2026.htm';
 add('2026-'+month,'2026-'+date,values,sources.get(file),raw.includes(url)?url:null);
}
if(editions.length!==59)throw Error('발표판 누락');
console.log('export const cpiEditions='+JSON.stringify(editions,null,1)+';');
