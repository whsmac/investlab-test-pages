// Only headline YoY is comparable. The second source confirms the publication
// link and headline monthly change, not the vintage of the YoY observation.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {validDay} from '../src/market/phase15-model.mjs';

export function ppiEditions(releases,links,saved){
 const proof=new Map(links.filter(r=>/^(2021-12|202[234]-)/.test(r[0])).map(r=>[r[0],r]));
 const stored=new Map(saved.map(([date,day,value])=>[date.slice(0,7),{day,value}]));
 const rows=[];
 for(const [day,,period,report,kind,mom,,yoy,,url] of releases){
  if(kind!=='ppi'||!proof.has(period))continue;
  const stamp=day.slice(5,7)+day.slice(8)+day.slice(0,4);
  const evidence=proof.get(period),old=stored.get(period);
  if(!validDay(day)||!validDay(period+'-01')||day.slice(0,7)<=period||!report.startsWith('USDL-')||
     url!=='https://www.bls.gov/news.release/archives/ppi_'+stamp+'.htm'||(url!==evidence[5]&&url.slice(0,-3)+'pdf'!==evidence[5])||
     !mom||!evidence[1]||+mom!==+evidence[1]||!yoy||!Number.isFinite(+yoy)||
     rows.at(-1)?.period>=period||rows.at(-1)?.day>=day)throw Error('PPI 판본 확인 '+period);
  const comparable=old?.day===day&&old.value!==''&&Number.isFinite(+old.value);
  const prior=rows.at(-1);
  const savedValue=comparable?+old.value:null;
  const consecutive=prior&&Date.parse(period+'-01')-Date.parse(prior.period+'-01')<=31*86400000;
  const direction=consecutive&&savedValue!==null&&prior.saved!==null?
   {reported:Math.sign(+yoy-prior.reported),saved:Math.sign(savedValue-prior.saved)}:null;
  rows.push({period,day,report,url,reported:+yoy,saved:savedValue,direction});
 }
 if(rows.length!==36||proof.size!==36)throw Error('PPI 공통 판본 누락');
 return rows;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const read=file=>readFileSync(process.argv[2]+'/'+file,'utf8').trim().split(/\r?\n/).map(s=>s.split(','));
 const rows=ppiEditions(read('ppi310/2.csv'),read('ppi310/6.csv'),read('ppi_headline-245.csv'));
 console.log('export const ppiEditions='+JSON.stringify(rows,null,1)+';');
}
