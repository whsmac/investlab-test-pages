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

// Compare only two validated frozen report versions; no live notebook, reforecast or source authentication.
// Match on ticker + declared ID, irrespective of attachment or research-choice array ordering.
export function compareReportLongScenarios(older,newer,{consent=false}={}){
 const a=readSharedReport(older,{consent}),b=readSharedReport(newer,{consent});
 compareReportVersionSelection(a,b);
 if(Date.parse(a.asOf)>Date.parse(b.asOf))throw Error('보고서 생성시각 역전');
 const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 const list=r=>r.marketContext?.longScenarios??[],present=r=>Object.hasOwn(r.marketContext??{},'longScenarios'),key=p=>JSON.stringify([p.context.ticker,p.context.id]);
 const left=new Map(list(a).map(p=>[key(p),p])),right=new Map(list(b).map(p=>[key(p),p]));
 const safe=c=>c?{version:c.version,disposition:c.disposition,impact:c.impact}:null;
 const rows=[...new Set([...left.keys(),...right.keys()])].sort().map(k=>{
  const p=left.get(k),q=right.get(k),previous=p?.context??null,current=q?.context??null;
  const l=new Map((p?.choices??[]).map(x=>[x.researchId,x])),r=new Map((q?.choices??[]).map(x=>[x.researchId,x]));
  const choices=[...new Set([...l.keys(),...r.keys()])].sort().map(researchId=>{
   const x=l.get(researchId),y=r.get(researchId);
   return {researchId,status:!x?'added':!y?'removed':canonical(x)!==canonical(y)?'changed':'same',previous:safe(x),current:safe(y),reasonChanged:!!x&&!!y&&x.reason!==y.reason};
  });
  const contextChanged=!!p&&!!q&&canonical(previous)!==canonical(current),snapshotChanged=!!p&&!!q&&canonical(p.snapshot)!==canonical(q.snapshot);
  const status=!p?'added':!q?'removed':contextChanged||snapshotChanged||choices.some(x=>x.status!=='same')?'changed':'same';
  return {key:k,ticker:(current??previous).ticker,id:(current??previous).id,status,previous,current,contextChanged,snapshotChanged,choices};
 });
 return {previousVersion:a.version,currentVersion:b.version,previousPresent:present(a),currentPresent:present(b),rows,counts:Object.fromEntries(['added','removed','changed','same'].map(s=>[s,rows.filter(x=>x.status===s).length])),sourceVerified:false,actualForecast:false,modelEligible:false,actualDelivery:false};
}

// Reopen exactly the original selected producer packet, not a report wrapper or reconstructed forecast.
// Both general consent and explicit full-snapshot export consent are mandatory.
export function extractReportLongScenario(raw,{archive,key,consent=false,exportConsent=false}={}){
 if(consent!==true||exportConsent!==true||!Array.isArray(archive)||archive.length>100||typeof key!=='string')throw Error('보존 전망 전체 스냅샷 저장 확인 필요');
 const r=readSharedReport(raw,{consent:true});
 if(!archive.some(x=>x.id===r.id&&x.version===r.version&&JSON.stringify(x)===JSON.stringify(r)))throw Error('저장된 동일 보고서 버전 필요');
 const p=r.marketContext?.longScenarios?.find(x=>JSON.stringify([x.context.ticker,x.context.id])===key);
 if(!p)throw Error('보존 보고서의 전망 선택 필요');
 return structuredClone(p);
}

// Keep every version of a period together even if a revision was generated later.
export function archivePeriods(rows){
 const periods=new Map();
 for(const {kind,start,end,label} of rows){
  const key=[kind,start,end].join('/');
  if(!periods.has(key))periods.set(key,{key,kind,start,end,label,count:0});
  periods.get(key).count++;
 }
 return [...periods.values()].sort((a,b)=>b.end.localeCompare(a.end)||b.start.localeCompare(a.start)||a.kind.localeCompare(b.kind));
}
