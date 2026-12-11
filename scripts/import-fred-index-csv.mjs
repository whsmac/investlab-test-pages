// Offline converter for manually acquired personal-use files. No FRED requests or rights certification.
import {createHash} from 'node:crypto';
import {readFile,writeFile,stat,mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {parseIndexCsv,MAX_BYTES} from './audit-index-history.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const series={NDX:'NASDAQ100',SPX:'SP500'};
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
export function importFredIndex(raw,config,{personalResearchConfirmed=false}={}){
 req(personalResearchConfirmed===true,'explicit personal research confirmation required');
 req(raw instanceof Uint8Array&&raw.byteLength>0&&raw.byteLength<=MAX_BYTES,'source byte limit');
 req(config&&Object.keys(config).sort().join('|')==='acquiredDate|endDate|rightsEvidenceRef|startDate|ticker'&&Object.hasOwn(series,config.ticker)&&[config.startDate,config.endDate,config.acquiredDate].every(day)&&config.startDate>='1990-01-01'&&config.startDate<=config.endDate&&config.endDate<=config.acquiredDate&&typeof config.rightsEvidenceRef==='string'&&config.rightsEvidenceRef.trim().length>0&&config.rightsEvidenceRef.length<=300,'source scope/permission declaration');
 const text=new TextDecoder('utf-8',{fatal:true}).decode(raw),lines=text.trimEnd().split(/\r?\n/);
 const header=lines.shift();
 req(header==='observation_date,'+series[config.ticker]||header==='DATE,'+series[config.ticker],'FRED series header mismatch');
 // Validate all rows first; preserve blanks and dots, no fabricated prices or cross-source splice.
 const normalized='date,close\n'+lines.join('\n')+'\n',map=parseIndexCsv(normalized);
 const selected=lines.filter(line=>{const d=line.split(',')[0];return d>=config.startDate&&d<=config.endDate;});
 req(selected.length>0,'no observations in requested scope');
 const csv='date,close\n'+selected.join('\n')+'\n',output=parseIndexCsv(csv);
 const metadata={ticker:config.ticker,priceBasis:'index_close',currency:'USD',sourceUrl:'https://fred.stlouisfed.org/series/'+series[config.ticker],sourceName:'FRED '+series[config.ticker]+' (user-supplied CSV)',acquiredDate:config.acquiredDate,rightsScope:'LOCAL_RESEARCH_DECLARED',rightsEvidenceRef:config.rightsEvidenceRef,fileSha256:sha(csv)};
 const receipt={format:'INVESTLAB_FRED_LOCAL_IMPORT_RECEIPT_V1',ticker:config.ticker,sourceFileHash:sha(raw),normalizedFileHash:metadata.fileSha256,requestedStart:config.startDate,requestedEnd:config.endDate,sourceRows:map.size,retainedRows:output.size,excludedOutsideScope:map.size-output.size,explicitMissing:[...output.values()].filter(v=>v===null).length,first:[...output.keys()][0],last:[...output.keys()].at(-1),rightsVerified:false,sourceIdentityVerified:false,calendarVerified:false,firstAvailableVerified:false,publicReleaseAllowed:false,modelPromotionAllowed:false,requests:0,databaseWrites:0};
 return {csv,metadata,receipt};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [source,configPath,outputDir,confirm]=process.argv.slice(2);
 req(source&&configPath&&outputDir&&confirm==='--confirm-personal-research','usage: import-fred-index-csv.mjs source.csv config.json new-output-directory --confirm-personal-research');
 for(const p of [source,configPath])req((await stat(p)).size<=MAX_BYTES,'local file size');
 const r=importFredIndex(await readFile(source),JSON.parse(await readFile(configPath,'utf8')),{personalResearchConfirmed:true});
 // New private directory only; preserve original separately. Receipt is not a permission grant.
 await mkdir(outputDir,{mode:0o700});
 await writeFile(join(outputDir,r.metadata.ticker+'.csv'),r.csv,{flag:'wx',mode:0o600});
 await writeFile(join(outputDir,'metadata.json'),JSON.stringify(r.metadata,null,2)+'\n',{flag:'wx',mode:0o600});
 await writeFile(join(outputDir,'receipt.json'),JSON.stringify(r.receipt,null,2)+'\n',{flag:'wx',mode:0o600});
}
