// Explicit local metadata from the existing module 15 archive producer. Not a signal/model input.
import {readInstitutionCase} from './institution-knowledge-case.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&instant(d+'T00:00:00Z')!==null;
export function reviewInstitutionLocalContext(raw,contexts,{consent=false,asOf}={}){
 const now=instant(asOf);if(!consent||now===null||!Array.isArray(contexts)||contexts.length>2||!contexts.every(c=>c&&['NDX','SPX'].includes(c.ticker)&&day(c.date))||new Set(contexts.map(c=>c.ticker)).size!==contexts.length)throw Error('연구 기준일 및 이용조건 확인');
 const c=readInstitutionCase(raw,{consent,asOf}).packet.case;
 const base={status:'no-context',reference:null,sourceVerified:false,firstAvailableVerified:false,actualModel:false,actualAlert:false,shared:false};
 if(c.kind!=='statement')return {...base,status:'no-index-statement'};
 const match=contexts.find(x=>x.ticker===c.source.ticker);
 if(!match)return {...base,status:contexts.length?'ticker-mismatch':'no-context'};
 const cutoff=instant(match.date+'T00:00:00Z');
 if(cutoff>now||instant(c.recordedAt)>cutoff||instant(c.source.publishedAt)>cutoff)return {...base,status:'after-cutoff'};
 return {...base,status:'local-reference-only',reference:{ticker:match.ticker,date:match.date,archiveId:c.archiveId,rootId:c.rootId,previousId:c.previousId,recordedAt:c.recordedAt,sourceUrl:c.sourceUrl,institution:c.source.institution,statementId:c.source.id,publishedAt:c.source.publishedAt,target:c.source.target,precision:c.source.precision,scenario:c.source.scenario,unit:c.source.unit,value:c.source.value}};
}
