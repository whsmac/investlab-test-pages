// Browse existing immutable local report versions. No generation, storage or transmission.
import {searchSharedReports,readSharedReport} from './shared-report-demo.mjs';
export function reportArchiveView(archive,{kind='',from='',to='',query='',versions='all',order='generated'}={}){
 if(!['all','latest'].includes(versions)||!['generated','period'].includes(order))throw Error('조회 방식 오류');
 const latest=new Map();for(const r of archive){if(!latest.has(r.id)||latest.get(r.id).version<r.version)latest.set(r.id,r);}
 const rows=searchSharedReports(versions==='latest'?[...latest.values()]:archive,{kind,from,to,query});
 if(order==='period')rows.sort((a,b)=>b.end.localeCompare(a.end)||b.start.localeCompare(a.start)||Date.parse(b.asOf)-Date.parse(a.asOf)||b.version-a.version||a.id.localeCompare(b.id));
 return {rows,matchedVersions:rows.length,matchedReports:new Set(rows.map(r=>r.id)).size,totalVersions:archive.length,totalReports:latest.size};
}
export function reportVersionNeighbors(archive,id,version){
 const rows=archive.filter(r=>r.id===id).sort((a,b)=>a.version-b.version),i=rows.findIndex(r=>r.version===version);
 return i<0?null:{current:rows[i],previous:rows[i-1]??null,next:rows[i+1]??null,total:rows.length};
}
export function compareReportVersionSelection(older,newer){
 if(!older||!newer||older.id!==newer.id||older.version>=newer.version||older.start!==newer.start||older.end!==newer.end||older.kind!==newer.kind)throw Error('동일 보고서의 이전 버전만 비교 가능');
 const prior=new Set(older.selectedIds),later=new Set(newer.selectedIds);
 return {added:newer.selectedIds.filter(id=>!prior.has(id)),removed:older.selectedIds.filter(id=>!later.has(id)),stanceChanged:newer.selectedIds.filter(id=>prior.has(id)&&older.stances[id]!==newer.stances[id]),orderChanged:older.selectedIds.filter(id=>later.has(id)).join('|')!==newer.selectedIds.filter(id=>prior.has(id)).join('|'),agendaChanged:older.agenda!==newer.agenda,sourceVerified:false};
}

 // Compare frozen context only; distinguish missing context from an empty verified result.
export function compareReportVersionContext(older,newer,{consent=false}={}){
 const a=readSharedReport(older,{consent}),b=readSharedReport(newer,{consent});
 compareReportVersionSelection(a,b);
 const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 const prior=new Map(a.records.map(x=>[x.id,x])),later=new Map(b.records.map(x=>[x.id,x]));
 const fields=['references','overview','marketContext','contributions','notices'];
 const contextChanges=fields.map(field=>({field,previousPresent:Object.hasOwn(a,field)&&a[field]!==null,currentPresent:Object.hasOwn(b,field)&&b[field]!==null,changed:canonical(a[field]??null)!==canonical(b[field]??null)}));
 return {added:b.records.filter(x=>!prior.has(x.id)).map(x=>x.id),removed:a.records.filter(x=>!later.has(x.id)).map(x=>x.id),
 changed:b.records.filter(x=>prior.has(x.id)&&canonical(prior.get(x.id))!==canonical(x)).map(x=>x.id),
 previousDiscussionCaptured:a.includeDiscussion===true,currentDiscussionCaptured:b.includeDiscussion===true,
 contextChanges,sourceVerified:false,modelEligible:false};
}
