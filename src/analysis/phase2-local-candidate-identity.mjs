// Local candidate identity only, not a permanent registry or a path.
// Preserve all previous opaque ASCII token IDs. The structure engine also generates slash-delimited
// numeric parameter keys; accept only its explicit MAS grammar, never arbitrary path separators.
const periods=new Set(['5','10','20','50','60','120','200','240']);
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='2000-01-01'&&Number.isFinite(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d;
export function isLocalResearchCandidateId(id,{ticker,date,maxLength=160}={}){
 if(typeof id!=='string'||id.length<1||id.length>maxLength)return false;
 if(/^[A-Za-z0-9._-]+$/.test(id))return true;
 const m=/^MAS-(NDX|SPX)-(ma-pair|ma-gap|ma-sequence|ma-order)-(.+)-(\d{4}-\d{2}-\d{2})-(up|down|flat)$/.exec(id);
 if(!m||!day(m[4])||(ticker!==undefined&&m[1]!==ticker)||(date!==undefined&&m[4]!==date))return false;
 const [,index,kind,key,,direction]=m,parts=key.split('/');
 if(parts.length<2||parts.length>8)return false;
 if(kind==='ma-gap'){const v=Number(parts[1]);return parts.length===2&&periods.has(parts[0])&&Number.isFinite(v)&&v>0&&String(v)===parts[1]&&direction!=='flat';}
 if(!parts.every(p=>periods.has(p))||new Set(parts).size!==parts.length)return false;
 if(kind==='ma-pair')return parts.length===2&&Number(parts[0])<Number(parts[1])&&direction!=='flat';
 if(kind==='ma-sequence'&&direction==='flat')return false;
 return parts.every((p,i)=>i===0||Number(parts[i-1])<Number(p));
}
